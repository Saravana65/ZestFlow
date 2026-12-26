"""Phase 11A: Security, RBAC, Rate Limiting, Config Validation, and Solver Optimization Tests."""
from __future__ import annotations

from dataclasses import replace
from pathlib import Path
import random
import sys
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest
from starlette.websockets import WebSocketDisconnect

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config as config_module  # noqa: E402
from core.allocation import hungarian_solve, scipy_hungarian_solve, solve_assignment  # noqa: E402
import main as main_module  # noqa: E402
from security.auth import Role, hash_password, verify_password  # noqa: E402
from security.rate_limit import RateLimitPolicy  # noqa: E402


def test_hungarian_scipy_and_educational_cost_equivalence() -> None:
    rng = random.Random(42)
    for rows, cols in [(6, 6), (8, 15), (15, 7), (25, 25)]:
        mat = [[round(rng.uniform(1.0, 20.0), 3) for _ in range(cols)] for _ in range(rows)]
        ed_pairs = hungarian_solve(mat)
        sc_pairs = scipy_hungarian_solve(mat)
        assert len(ed_pairs) == min(rows, cols)
        assert len(sc_pairs) == min(rows, cols)
        ed_cost = sum(mat[r][c] for r, c in ed_pairs)
        sc_cost = sum(mat[r][c] for r, c in sc_pairs)
        assert abs(ed_cost - sc_cost) < 1e-6

    auto_small, used_small = solve_assignment([[1.0, 2.0], [3.0, 1.0]], solver_backend="auto", auto_threshold=20)
    assert used_small == "educational"
    assert len(auto_small) == 2
    big_mat = [[float((i + j) % 7 + 1) for j in range(25)] for i in range(25)]
    auto_big, used_big = solve_assignment(big_mat, solver_backend="auto", auto_threshold=20)
    assert used_big == "scipy"
    assert len(auto_big) == 25


def test_scrypt_password_hashing_and_verification() -> None:
    hashed = hash_password("StrongPass#2026")
    assert hashed.startswith("scrypt$")
    assert verify_password("StrongPass#2026", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_production_config_fails_fast_on_insecure_defaults() -> None:
    bad_cfg = replace(
        main_module.settings,
        environment="production",
        debug=True,
        jwt_secret_key="short",
        admin_api_key="",
    )
    with pytest.raises(RuntimeError):
        config_module.validate_production_settings(bad_cfg)

    good_cfg = replace(
        main_module.settings,
        environment="production",
        debug=False,
        jwt_secret_key="x" * 40,
        admin_api_key="y" * 24,
    )
    with patch.dict("os.environ", {"DATABASE_URL": "postgresql+asyncpg://prod_app:real_secret@db:5432/zestflow"}, clear=False):
        config_module.validate_production_settings(good_cfg)


def test_auth_login_refresh_rotation_logout_and_rbac() -> None:
    main_module.rate_limiter.reset()
    with TestClient(main_module.app) as client:
        # Bad credentials
        r_bad = client.post("/auth/login", json={"email": "customer@zestflow.local", "password": "wrong"})
        assert r_bad.status_code == 401

        # Customer login
        r_cust = client.post("/auth/login", json={"email": "customer@zestflow.local", "password": "CustDev#2026"})
        assert r_cust.status_code == 200
        cust_tokens = r_cust.json()
        cust_hdr = {"Authorization": f"Bearer {cust_tokens['access_token']}"}

        # Own order check allowed, cross-account order check forbidden
        assert client.get("/auth/rbac-check/orders/CUST-1", headers=cust_hdr).status_code == 200
        assert client.get("/auth/rbac-check/orders/CUST-2", headers=cust_hdr).status_code == 403
        # Fleet endpoint & metrics forbidden for customer
        assert client.get("/auth/rbac-check/fleet", headers=cust_hdr).status_code == 403
        assert client.get("/metrics", headers=cust_hdr).status_code == 403

        # Fleet operator login
        r_fleet = client.post("/auth/login", json={"email": "fleet@zestflow.local", "password": "FleetDev#2026"})
        assert r_fleet.status_code == 200
        fleet_tokens = r_fleet.json()
        fleet_hdr = {"Authorization": f"Bearer {fleet_tokens['access_token']}"}
        assert client.get("/auth/rbac-check/fleet", headers=fleet_hdr).status_code == 200
        r_metrics = client.get("/metrics", headers=fleet_hdr)
        assert r_metrics.status_code == 200
        assert "zestflow_http_requests_total" in r_metrics.text

        # Refresh token rotation
        r_ref = client.post("/auth/refresh", json={"refresh_token": fleet_tokens["refresh_token"]})
        assert r_ref.status_code == 200
        new_tokens = r_ref.json()
        # Reusing old rotated refresh token must fail
        r_reuse = client.post("/auth/refresh", json={"refresh_token": fleet_tokens["refresh_token"]})
        assert r_reuse.status_code == 401

        # Logout revokes access token
        r_out = client.post("/auth/logout", headers={"Authorization": f"Bearer {new_tokens['access_token']}"}, json={"refresh_token": new_tokens["refresh_token"]})
        assert r_out.status_code == 200
        assert client.get("/auth/me", headers={"Authorization": f"Bearer {new_tokens['access_token']}"}).status_code == 401


def test_rate_limiter_returns_429_with_retry_after() -> None:
    main_module.rate_limiter.reset()
    with patch("main.classify_request_policy", return_value=RateLimitPolicy("test_tight", max_requests=2, window_seconds=60)):
        with TestClient(main_module.app) as client:
            assert client.get("/health/live").status_code == 200
            assert client.get("/health/live").status_code == 200
            r3 = client.get("/health/live")
            assert r3.status_code == 429
            assert int(r3.headers["Retry-After"]) >= 1
    main_module.rate_limiter.reset()


def test_websocket_rejects_customer_role_token() -> None:
    main_module.rate_limiter.reset()
    with TestClient(main_module.app) as client:
        r_cust = client.post("/auth/login", json={"email": "customer@zestflow.local", "password": "CustDev#2026"})
        tok = r_cust.json()["access_token"]
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(f"/ws/simulation?token={tok}", headers={"origin": "http://localhost:5173"}):
                pass

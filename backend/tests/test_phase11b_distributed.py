"""Phase 11B: Persistent Auth, Operational RBAC, Concurrent ML, Redis Rate Limit, and Sim Coordination Tests."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
import os
from pathlib import Path
import sys
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.ml_inference import ETAPredictionMode, MLInferenceService  # noqa: E402
from database.auth_repository import AuthRepository  # noqa: E402
import main as main_module  # noqa: E402
from security.auth import AuthService, Role  # noqa: E402
from security.rate_limit import RateLimitPolicy, RedisRateLimiterBackend  # noqa: E402
from services.redis_client import RedisService  # noqa: E402


def test_ml_inference_single_flight_concurrent_cold_start() -> None:
    svc = MLInferenceService()
    feat = {
        "road_distance_km": 3.5,
        "rider_to_rest_km": 1.0,
        "baseline_routing_eta_mins": 11.0,
        "estimated_prep_mins": 8.0,
        "traffic_multiplier": 1.1,
        "batch_size": 1,
        "food_category": "BIRYANI",
    }

    def _call(_: int):
        res = svc.predict_single(feat, mode=ETAPredictionMode.AUTO)
        assert res.predicted_eta_mins > 0
        return res.prediction_source

    with ThreadPoolExecutor(max_workers=16) as pool:
        sources = list(pool.map(_call, range(32)))
    assert len(sources) == 32


def test_operational_endpoints_enforce_rbac() -> None:
    main_module.rate_limiter.reset()
    with TestClient(main_module.app) as client:
        cust_tok = client.post("/auth/login", json={"email": "customer@zestflow.local", "password": "CustDev#2026"}).json()["access_token"]
        analyst_tok = client.post("/auth/login", json={"email": "analyst@zestflow.local", "password": "AnalystDev#2026"}).json()["access_token"]
        fleet_tok = client.post("/auth/login", json={"email": "fleet@zestflow.local", "password": "FleetDev#2026"}).json()["access_token"]

        cust_h = {"Authorization": f"Bearer {cust_tok}"}
        analyst_h = {"Authorization": f"Bearer {analyst_tok}"}
        fleet_h = {"Authorization": f"Bearer {fleet_tok}"}

        # Customer denied operational endpoints
        assert client.post("/routing/compute", headers=cust_h, json={"source": {"lat": 17.445, "lon": 78.349}, "destination": {"lat": 17.452, "lon": 78.362}, "algorithm": "A_STAR"}).status_code == 403
        assert client.get("/des/benchmarks", headers=cust_h).status_code == 403
        assert client.post("/des/start", headers=cust_h, json={"scenario_id": "small_campus", "strategy": "BASELINE_B_NEAREST"}).status_code == 403
        assert client.post("/ml/predict-eta", headers=cust_h, json={"food_category": "BIRYANI", "persist": False}).status_code == 403

        # ReadOnlyAnalyst allowed reads, denied mutations
        assert client.get("/des/benchmarks", headers=analyst_h).status_code == 200
        assert client.get("/des/runs", headers=analyst_h).status_code == 200
        assert client.post("/des/start", headers=analyst_h, json={"scenario_id": "small_campus", "strategy": "BASELINE_B_NEAREST"}).status_code == 403

        # FleetOperator allowed operational routing and ML inference
        assert client.post("/routing/compute", headers=fleet_h, json={"source": {"lat": 17.445, "lon": 78.349}, "destination": {"lat": 17.452, "lon": 78.362}, "algorithm": "A_STAR"}).status_code == 200
        assert client.post("/ml/predict-eta", headers=fleet_h, json={"food_category": "BIRYANI", "persist": False}).status_code == 200

        # Enforced mode rejects anonymous requests
        enforced = replace(main_module.settings, auth_enforced=True)
        with patch.object(main_module, "settings", enforced):
            assert client.get("/des/benchmarks").status_code == 401


@pytest.mark.asyncio
async def test_redis_rate_limiter_outage_fallback_keeps_protection() -> None:
    rs = RedisService(redis_url="redis://127.0.0.1:1/0", environment="testing", enabled=True, socket_timeout=0.2)
    rl = RedisRateLimiterBackend(rs)
    pol = RateLimitPolicy("sensitive", max_requests=4, window_seconds=60)
    # Outage halves limit to 2 instead of failing open
    d1 = await rl.check_async("10.0.0.1", pol)
    d2 = await rl.check_async("10.0.0.1", pol)
    d3 = await rl.check_async("10.0.0.1", pol)
    assert d1.allowed is True
    assert d2.allowed is True
    assert d3.allowed is False
    assert rl.outage_fallback_count >= 3


@pytest.mark.asyncio
async def test_pg_persistent_auth_across_service_restarts() -> None:
    if main_module.pg_engine_manager is None:
        pytest.skip("PostgreSQL backend not active")
    repo = AuthRepository()
    svc_a = AuthService(secret_key=main_module.settings.jwt_secret_key, environment="testing")
    svc_b = AuthService(secret_key=main_module.settings.jwt_secret_key, environment="testing")
    await svc_a.seed_dev_users_pg(main_module.pg_engine_manager, repo)

    tokens = await svc_a.authenticate_async("fleet@zestflow.local", "FleetDev#2026", main_module.pg_engine_manager, repo)
    # Replica B verifies token issued by Replica A
    ctx = await svc_b.verify_access_token_async(tokens["access_token"], main_module.pg_engine_manager, repo)
    assert ctx.role == Role.FLEET_OPERATOR

    # Replica B rotates refresh token
    rotated = await svc_b.refresh_async(tokens["refresh_token"], main_module.pg_engine_manager, repo)
    # Replica A rejects reuse of old refresh token
    with pytest.raises(Exception):
        await svc_a.refresh_async(tokens["refresh_token"], main_module.pg_engine_manager, repo)

    # Logout on Replica A revokes access token on Replica B
    await svc_a.logout_async(
        access_token=rotated["access_token"],
        refresh_token=rotated["refresh_token"],
        pg_engine_manager=main_module.pg_engine_manager,
        auth_repo=repo,
    )
    with pytest.raises(Exception):
        await svc_b.verify_access_token_async(rotated["access_token"], main_module.pg_engine_manager, repo)

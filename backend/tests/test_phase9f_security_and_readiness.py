"""Phase 9F: Production security, WebSocket hardening, session isolation, and deployment config tests."""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta
import os
from pathlib import Path
import sys
from unittest.mock import patch

from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config as config_module  # noqa: E402
import main as main_module  # noqa: E402


import pytest


@pytest.fixture
def isolated_review_db(tmp_path: Path):
    original_path = main_module.review_repository.db_path
    main_module.review_repository.db_path = tmp_path / "phase9f_test.db"
    try:
        yield
    finally:
        main_module.review_repository.db_path = original_path


def test_port_env_fallback_in_load_settings() -> None:
    with patch.dict(os.environ, {"PORT": "9123", "BACKEND_PORT": "8000"}, clear=False):
        loaded = config_module.load_settings()
        assert loaded.backend_port == 9123


def test_simulation_controls_and_ws_reset_require_admin_key_when_configured(
    isolated_review_db: None,
) -> None:
    patched_settings = replace(
        main_module.settings,
        admin_api_key="super-secret-admin-key",
        chaos_enabled=True,
    )
    with patch.object(main_module, "settings", patched_settings):
        with TestClient(main_module.app) as client:
            for endpoint in ("/simulation/start", "/simulation/pause", "/simulation/reset"):
                r_unauth = client.post(endpoint)
                assert r_unauth.status_code == 403
                r_wrong = client.post(endpoint, headers={"X-Admin-Key": "wrong-key"})
                assert r_wrong.status_code == 403
                r_ok = client.post(endpoint, headers={"X-Admin-Key": "super-secret-admin-key"})
                assert r_ok.status_code == 200

            with client.websocket_connect(
                "/ws/simulation",
                headers={"origin": "http://localhost:5173"},
            ) as ws:
                _ = ws.receive_json()
                ws.send_text("RESET")
                err = ws.receive_json()
                assert err["type"] == "error"
                assert "X-Admin-Key" in err["detail"]


def test_chaos_and_simulation_controls_blocked_when_chaos_disabled(
    isolated_review_db: None,
) -> None:
    patched_settings = replace(main_module.settings, chaos_enabled=False)
    with patch.object(main_module, "settings", patched_settings):
        with TestClient(main_module.app) as client:
            assert client.post("/simulation/start").status_code == 403
            assert client.post("/simulation/reset").status_code == 403
            assert (
                client.post(
                    "/chaos/traffic",
                    json={
                        "rider_id": "R1",
                        "route_version": 1,
                        "segment_index": 0,
                        "traffic_multiplier": 2.0,
                    },
                ).status_code
                == 403
            )


def test_websocket_rejects_unauthorized_origin_and_cleans_up_clients(
    isolated_review_db: None,
) -> None:
    with TestClient(main_module.app) as client:
        try:
            with client.websocket_connect(
                "/ws/simulation",
                headers={"origin": "https://evil-site.example.com"},
            ) as ws:
                ws.receive_text()
            raise AssertionError("Expected unauthorized origin to be rejected")
        except WebSocketDisconnect as exc:
            assert exc.code == 1008


def test_oversized_payload_rejected_with_413(isolated_review_db: None) -> None:
    patched_settings = replace(main_module.settings, max_request_body_bytes=128)
    with patch.object(main_module, "settings", patched_settings):
        with TestClient(main_module.app) as client:
            oversized = "X" * 512
            resp = client.post(
                "/orders/create",
                json={
                    "restaurant": oversized,
                    "food_item": "Chicken Dum Biryani",
                    "location": "Hostel Gate A",
                },
            )
            assert resp.status_code == 413


def test_customer_session_mismatch_blocked_on_cancel(isolated_review_db: None) -> None:
    with TestClient(main_module.app) as client:
        client.post("/simulation/reset")
        target = (main_module.engine.sim_clock + timedelta(hours=3)).isoformat()
        created = client.post(
            "/orders/create",
            headers={"X-Customer-Session": "session-alpha"},
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate A",
                "route_coords": [[17.519, 78.630], [17.521, 78.632]],
                "target_time": target,
            },
        )
        assert created.status_code == 201
        order_id = created.json()["order_id"]

        denied = client.post(
            f"/orders/{order_id}/cancel",
            headers={"X-Customer-Session": "session-beta"},
        )
        assert denied.status_code == 403

        allowed = client.post(
            f"/orders/{order_id}/cancel",
            headers={"X-Customer-Session": "session-alpha"},
        )
        assert allowed.status_code == 200
        assert allowed.json()["state"] == "CANCELLED"

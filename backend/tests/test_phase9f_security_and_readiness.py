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


def _create_scheduled_order(client: TestClient, session_id: str | None) -> str:
    target = (main_module.engine.sim_clock + timedelta(hours=3)).isoformat()
    headers = {"X-Customer-Session": session_id} if session_id is not None else {}
    created = client.post(
        "/orders/create",
        headers=headers,
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate A",
            "route_coords": [[17.519, 78.630], [17.521, 78.632]],
            "target_time": target,
        },
    )
    assert created.status_code == 201
    return created.json()["order_id"]


def test_cancellation_authorization_matrix_and_no_state_mutation(isolated_review_db: None) -> None:
    with TestClient(main_module.app) as client:
        client.post("/simulation/reset")
        order_id = _create_scheduled_order(client, "session-alpha")

        # Unknown order -> 404 (with or without headers)
        assert client.post("/orders/ORD_DOES_NOT_EXIST/cancel").status_code == 404
        assert (
            client.post("/scheduling/cancel", json={"order_id": "ORD_DOES_NOT_EXIST"}).status_code
            == 404
        )

        # Missing, empty, and whitespace-only X-Customer-Session -> 401
        for bad_headers in ({}, {"X-Customer-Session": ""}, {"X-Customer-Session": "   \t  "}):
            assert client.post(f"/orders/{order_id}/cancel", headers=bad_headers).status_code == 401
            assert (
                client.post(
                    "/scheduling/cancel",
                    headers=bad_headers,
                    json={"order_id": order_id},
                ).status_code
                == 401
            )

        # Cross-customer / incorrect session -> 403
        assert (
            client.post(
                f"/orders/{order_id}/cancel",
                headers={"X-Customer-Session": "session-beta"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/scheduling/cancel",
                headers={"X-Customer-Session": "session-beta"},
                json={"order_id": order_id},
            ).status_code
            == 403
        )

        # No order state mutation after rejected requests
        detail = client.get(f"/orders/{order_id}")
        assert detail.status_code == 200
        detail_json = detail.json()
        assert detail_json["state"] == "SCHEDULED_HOLD"
        assert detail_json["cancelled_at"] is None
        assert detail_json["can_cancel"] is True
        assert "customer_session_id" not in detail_json

        # WebSocket snapshot must not leak customer_session_id
        with client.websocket_connect(
            "/ws/simulation",
            headers={"origin": "http://localhost:5173"},
        ) as ws:
            snap = ws.receive_json()
            assert all("customer_session_id" not in o for o in snap["orders"])

        # Correct owner session -> 200
        allowed = client.post(
            f"/orders/{order_id}/cancel",
            headers={"X-Customer-Session": "session-alpha"},
        )
        assert allowed.status_code == 200
        first_cancelled_at = allowed.json()["cancelled_at"]
        assert allowed.json()["state"] == "CANCELLED"
        assert first_cancelled_at is not None

        # Authorized repeated cancellation -> idempotent 200 with original timestamp
        repeat_ok = client.post(
            "/scheduling/cancel",
            headers={"X-Customer-Session": "session-alpha"},
            json={"order_id": order_id},
        )
        assert repeat_ok.status_code == 200
        assert repeat_ok.json()["schedule_status"] == "CANCELLED"

        repeat_canonical = client.post(
            f"/orders/{order_id}/cancel",
            headers={"X-Customer-Session": "session-alpha"},
        )
        assert repeat_canonical.status_code == 200
        assert repeat_canonical.json()["cancelled_at"] == first_cancelled_at

        # Unauthorized repeated cancellation -> still rejected (401 missing, 403 wrong)
        assert client.post(f"/orders/{order_id}/cancel").status_code == 401
        assert (
            client.post(
                f"/orders/{order_id}/cancel",
                headers={"X-Customer-Session": "session-beta"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/scheduling/cancel",
                headers={"X-Customer-Session": "session-beta"},
                json={"order_id": order_id},
            ).status_code
            == 403
        )


def test_legacy_order_without_session_blocked_on_public_cancel_and_allowed_for_admin(
    isolated_review_db: None,
) -> None:
    patched_settings = replace(main_module.settings, admin_api_key="super-secret-admin-key")
    with patch.object(main_module, "settings", patched_settings):
        with TestClient(main_module.app) as client:
            client.post("/simulation/reset", headers={"X-Admin-Key": "super-secret-admin-key"})
            legacy_oid = _create_scheduled_order(client, None)

            # Public endpoints cannot cancel unowned legacy orders
            assert client.post(f"/orders/{legacy_oid}/cancel").status_code == 401
            assert (
                client.post(
                    f"/orders/{legacy_oid}/cancel",
                    headers={"X-Customer-Session": "attacker-session"},
                ).status_code
                == 403
            )
            assert (
                client.post(
                    "/scheduling/cancel",
                    headers={"X-Customer-Session": "attacker-session"},
                    json={"order_id": legacy_oid},
                ).status_code
                == 403
            )
            assert client.get(f"/orders/{legacy_oid}").json()["state"] == "SCHEDULED_HOLD"

            # Valid admin key can cancel legacy order
            admin_cancel = client.post(
                f"/orders/{legacy_oid}/cancel",
                headers={"X-Admin-Key": "super-secret-admin-key"},
            )
            assert admin_cancel.status_code == 200
            assert admin_cancel.json()["state"] == "CANCELLED"

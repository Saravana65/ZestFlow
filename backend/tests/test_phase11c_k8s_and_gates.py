"""Phase 11C: Corrective Gate Verification (Cache Integrity, Operational RBAC, Idempotency, WS Replay Ring)."""
from __future__ import annotations

from pathlib import Path
import sys
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main as main_module  # noqa: E402
from services.websocket_manager import ConnectionManager  # noqa: E402


def test_history_and_sim_lifecycle_endpoints_enforce_rbac() -> None:
    main_module.rate_limiter.reset()
    with TestClient(main_module.app) as client:
        cust_tok = client.post("/auth/login", json={"email": "customer@zestflow.local", "password": "CustDev#2026"}).json()["access_token"]
        analyst_tok = client.post("/auth/login", json={"email": "analyst@zestflow.local", "password": "AnalystDev#2026"}).json()["access_token"]
        cust_h = {"Authorization": f"Bearer {cust_tok}"}
        analyst_h = {"Authorization": f"Bearer {analyst_tok}"}

        assert client.get("/allocation/history", headers=cust_h).status_code == 403
        assert client.get("/batching/history", headers=cust_h).status_code == 403
        assert client.get("/ml/predictions/history", headers=cust_h).status_code == 403
        assert client.get("/des/runs/nonexistent/status", headers=cust_h).status_code == 403
        assert client.post("/des/runs/nonexistent/pause", headers=cust_h).status_code == 403

        assert client.get("/allocation/history", headers=analyst_h).status_code == 200
        assert client.get("/batching/history", headers=analyst_h).status_code == 200
        assert client.get("/ml/predictions/history", headers=analyst_h).status_code == 200
        assert client.post("/des/runs/nonexistent/pause", headers=analyst_h).status_code == 403


def test_eta_cache_strips_order_id_and_reconstructs_per_request() -> None:
    main_module.rate_limiter.reset()
    store: dict[str, dict] = {}

    async def _fake_get(k: str):
        return store.get(k)

    async def _fake_set(k: str, v: dict, *, ttl_seconds: int = 300):
        store[k] = dict(v)
        return True

    with patch.object(main_module.redis_service, "enabled", True), \
         patch.object(main_module.redis_service, "get_json", side_effect=_fake_get), \
         patch.object(main_module.redis_service, "set_json", side_effect=_fake_set):
        with TestClient(main_module.app) as client:
            r1 = client.post("/ml/predict-eta", json={"order_id": "ORD-AAA", "food_category": "BIRYANI", "persist": False})
            assert r1.status_code == 200
            assert r1.json()["order_id"] == "ORD-AAA"
            assert r1.json()["cache_hit"] is False

            # Cached entry must NOT contain order_id
            assert len(store) == 1
            cached_val = next(iter(store.values()))
            assert "order_id" not in cached_val

            r2 = client.post("/ml/predict-eta", json={"order_id": "ORD-BBB", "food_category": "BIRYANI", "persist": False})
            assert r2.status_code == 200
            assert r2.json()["order_id"] == "ORD-BBB"
            assert r2.json()["cache_hit"] is True


@pytest.mark.asyncio
async def test_websocket_manager_replay_ring_tracks_sequence() -> None:
    mgr = ConnectionManager(send_timeout_seconds=0.5)
    await mgr.broadcast({"type": "ev1"})
    await mgr.broadcast({"type": "ev2"})
    recent = mgr.get_recent_events(since_seq=1)
    assert len(recent) == 1
    assert recent[0]["seq"] == 2
    assert recent[0]["payload"]["type"] == "ev2"

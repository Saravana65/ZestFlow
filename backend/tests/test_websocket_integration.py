from __future__ import annotations

import asyncio

import pytest
from starlette.websockets import WebSocketDisconnect

import main as main_module


def test_websocket_origin_validation_multi_client_reset_and_reconnect(client):
    # 1. Invalid origin rejected cleanly with policy violation (1008)
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with client.websocket_connect(
            "/ws/simulation", headers={"Origin": "http://malicious.local"}
        ) as ws_bad:
            ws_bad.receive_json()
    assert exc_info.value.code == 1008

    # 2. Valid Vite origin connects, receives initial snapshot, supports multiple clients & RESET
    with (
        client.websocket_connect(
            "/ws/simulation", headers={"Origin": "http://localhost:5173"}
        ) as ws1,
        client.websocket_connect(
            "/ws/simulation", headers={"Origin": "http://127.0.0.1:5173"}
        ) as ws2,
    ):
        s1 = ws1.receive_json()
        s2 = ws2.receive_json()
        assert s1["active_algorithm"] in ("A_STAR", "GREEDY_BEST_FIRST")
        assert len(s2["riders"]) >= 2

        r = client.post(
            "/orders/create",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        assert r.status_code == 201
        u1 = ws1.receive_json()
        u2 = ws2.receive_json()
        assert len(u1["orders"]) == 1
        assert len(u2["orders"]) == 1

        # Send RESET text frame from ws1 -> both clients receive cleared snapshot
        ws1.send_text("RESET")
        rst1 = ws1.receive_json()
        rst2 = ws2.receive_json()
        assert rst1["orders"] == []
        assert rst2["orders"] == []

    # 3. Reconnecting after disconnect immediately receives full current snapshot
    with client.websocket_connect("/ws/simulation") as ws3:
        reconnected = ws3.receive_json()
        assert reconnected["orders"] == []


@pytest.mark.asyncio
async def test_connection_manager_disconnects_slow_broken_clients_without_blocking():
    mgr = main_module.ConnectionManager()

    class _GoodWS:
        def __init__(self):
            self.sent = []

        async def accept(self):
            return None

        async def send_json(self, payload):
            self.sent.append(payload)

    class _BrokenWS:
        async def accept(self):
            return None

        async def send_json(self, payload):
            raise RuntimeError("socket closed")

    good = _GoodWS()
    broken = _BrokenWS()
    await mgr.connect(good)
    await mgr.connect(broken)
    await mgr.broadcast({"sim_time": "2026-12-12T13:00:00+05:30"})
    assert len(good.sent) == 1
    assert broken not in mgr.active_connections

from __future__ import annotations

import json
from datetime import datetime, timedelta
from pathlib import Path

import jsonschema

from config import IST_TZ

SCHEMA_PATH = Path(__file__).resolve().parents[2] / "contracts" / "simulation.schema.json"
SIM_SCHEMA = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def _assert_valid_snapshot(snapshot: dict) -> None:
    jsonschema.validate(instance=snapshot, schema=SIM_SCHEMA)
    for rider in snapshot["riders"]:
        assert 0.0 <= rider["bearing"] < 360.0
        if rider["state"] == "IDLE":
            assert rider["route_coords"] == []
            assert rider["segment_traffic_multipliers"] == []
        else:
            assert len(rider["route_coords"]) >= 2
            assert len(rider["segment_traffic_multipliers"]) == len(rider["route_coords"]) - 1
            assert 0 <= rider["current_segment_idx"] < len(rider["segment_traffic_multipliers"])


def test_rest_and_ws_snapshots_match_authoritative_schema(client):
    _assert_valid_snapshot(client.get("/simulation/state").json())

    r_create = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert r_create.status_code == 201
    create_data = r_create.json()
    assert set(create_data.keys()) == {"success", "order_id", "state"}

    # Scheduled order & chaos endpoints preserve strict JSON schema
    future_iso = (datetime.now(IST_TZ) + timedelta(minutes=45)).isoformat()
    r_sched = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": future_iso,
        },
    )
    assert r_sched.status_code == 201
    assert r_sched.json()["state"] == "SCHEDULED_HOLD"

    r_pool = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Girls Hostel Gate",
            "target_time": None,
        },
    )
    assert r_pool.status_code == 200
    assert set(r_pool.json().keys()) == {"success", "order_id", "state", "rider_id", "is_pooled"}

    snap = client.get("/simulation/state").json()
    _assert_valid_snapshot(snap)
    for ord_obj in snap["orders"]:
        assert ord_obj["live_pulse_score"] is None
        assert ord_obj["review_tags"] == []

    with client.websocket_connect("/ws/simulation") as ws:
        ws_snap = ws.receive_json()
        _assert_valid_snapshot(ws_snap)

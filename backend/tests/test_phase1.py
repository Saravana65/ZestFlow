from __future__ import annotations

import asyncio
import json
from datetime import datetime, timedelta
from pathlib import Path

import jsonschema
import pytest

import main as main_module
from sim.state_machine import SimulationEngine

SCHEMA_PATH = Path(__file__).resolve().parents[2] / "contracts" / "simulation.schema.json"
SIMULATION_SCHEMA = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def assert_snapshot_valid(snapshot: dict, allow_live_pulse: bool = False) -> None:
    jsonschema.validate(instance=snapshot, schema=SIMULATION_SCHEMA)
    # Cross-field invariants beyond pure JSON Schema
    for rider in snapshot["riders"]:
        if rider["state"] == "IDLE":
            assert rider["route_coords"] == []
            assert rider["segment_traffic_multipliers"] == []
            assert rider["pooled_order_ids"] == []
        else:
            assert len(rider["route_coords"]) >= 2
            assert len(rider["segment_traffic_multipliers"]) == len(rider["route_coords"]) - 1
            assert 0 <= rider["current_segment_idx"] <= len(rider["route_coords"]) - 1
            assert 0.0 <= rider["segment_progress"] <= 1.0

    for order in snapshot["orders"]:
        if not allow_live_pulse:
            assert order["live_pulse_score"] is None
            assert order["review_tags"] == []
        else:
            if order["live_pulse_score"] is not None:
                assert 1.0 <= order["live_pulse_score"] <= 5.0
            assert isinstance(order["review_tags"], list)
        assert "+05:30" in order["created_at"]
        assert "+05:30" in order["kot_trigger_time"]
        if order["target_time"] is not None:
            assert "+05:30" in order["target_time"]
        if order["state"] == "SCHEDULED_HOLD":
            assert order["kot_fired"] is False
            assert order["rider_id"] is None
        else:
            assert order["kot_fired"] is True


def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["active_algorithm"] == "A_STAR"
    assert body["riders"] == 2
    assert body["active_orders"] == 0
    assert "+05:30" in body["sim_time"]


def test_immediate_order_creation_and_schema(client):
    resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["success"] is True
    assert data["order_id"].startswith("ORD_")
    assert data["state"] == "KOT_FIRED_PREPARING"

    snap = client.get("/simulation/state").json()
    assert_snapshot_valid(snap)
    order = snap["orders"][0]
    assert order["target_time"] is None
    assert order["rider_id"] == "R1"
    assert order["kot_fired"] is True


def test_scheduled_order_creation_hold(client):
    state_resp = client.get("/simulation/state").json()
    sim_now = datetime.fromisoformat(state_resp["sim_time"])
    future_target = (sim_now + timedelta(minutes=45)).isoformat()

    resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": future_target,
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["success"] is True
    assert data["state"] == "SCHEDULED_HOLD"

    snap = client.get("/simulation/state").json()
    assert_snapshot_valid(snap)
    order = snap["orders"][0]
    assert order["rider_id"] is None
    assert order["kot_fired"] is False
    assert order["target_time"] is not None


@pytest.mark.parametrize(
    "bad_payload",
    [
        # Empty restaurant
        {"restaurant": "   ", "food_item": "Biryani", "location": "Gate 2", "target_time": None},
        # Naive timestamp (missing timezone)
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "target_time": "2026-12-11T15:30:00",
        },
        # Latitude out of bounds
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "route_coords": [[95.0, 78.6], [17.5, 78.6]],
        },
        # Longitude out of bounds
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "route_coords": [[17.5, 190.0], [17.5, 78.6]],
        },
        # Route with fewer than 2 coordinates
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "route_coords": [[17.5, 78.6]],
        },
        # restaurant_coords without drop_coords
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "restaurant_coords": [17.5, 78.6],
        },
        # Unknown extra field
        {
            "restaurant": "Mehfil",
            "food_item": "Biryani",
            "location": "Gate 2",
            "extra_field": "bad",
        },
    ],
)
def test_invalid_order_requests_return_422(client, bad_payload):
    resp = client.post("/orders/create", json=bad_payload)
    assert resp.status_code == 422


def test_past_target_time_rejected_422(client):
    sim_now = datetime.fromisoformat(client.get("/simulation/state").json()["sim_time"])
    past_target = (sim_now - timedelta(minutes=10)).isoformat()
    resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": past_target,
        },
    )
    assert resp.status_code == 422


def test_traffic_injection_and_error_cases(client):
    # Unknown rider -> 404
    r_404 = client.post(
        "/chaos/traffic",
        json={
            "rider_id": "R999",
            "route_version": 1,
            "segment_index": 0,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_404.status_code == 404

    # Idle rider -> 409
    r_idle = client.post(
        "/chaos/traffic",
        json={
            "rider_id": "R1",
            "route_version": 1,
            "segment_index": 0,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_idle.status_code == 409

    # Create order on R1 (route_version=1, 5 points -> 4 segments: 0..3)
    create_resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert create_resp.status_code == 201

    snap_before = client.get("/simulation/state").json()
    r1_before = next(r for r in snap_before["riders"] if r["rider_id"] == "R1")
    eta_before = r1_before["live_eta_mins"]
    assert r1_before["route_version"] == 1
    assert len(r1_before["segment_traffic_multipliers"]) == len(r1_before["route_coords"]) - 1
    assert len(r1_before["segment_traffic_multipliers"]) >= 2

    # Stale route_version -> 409
    r_stale = client.post(
        "/chaos/traffic",
        json={
            "rider_id": "R1",
            "route_version": 99,
            "segment_index": 1,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_stale.status_code == 409

    # Out-of-bounds segment_index -> 422 (must NOT clamp)
    r_oob = client.post(
        "/chaos/traffic",
        json={
            "rider_id": "R1",
            "route_version": 1,
            "segment_index": 10,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_oob.status_code == 422

    # Valid traffic injection -> 200
    r_ok = client.post(
        "/chaos/traffic",
        json={
            "rider_id": "R1",
            "route_version": 1,
            "segment_index": 1,
            "traffic_multiplier": 3.0,
        },
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["success"] is True

    snap_after = client.get("/simulation/state").json()
    assert_snapshot_valid(snap_after)
    r1_after = next(r for r in snap_after["riders"] if r["rider_id"] == "R1")
    assert r1_after["segment_traffic_multipliers"][1] == 3.0
    assert r1_after["live_eta_mins"] > eta_before


def test_kitchen_delay_validation_and_state_guards(client):
    # Unknown order -> 404
    r_404 = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": "ORD_999", "delay_minutes": 5},
    )
    assert r_404.status_code == 404

    # Invalid delay <= 0 -> 422
    r_422 = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": "ORD_101", "delay_minutes": 0},
    )
    assert r_422.status_code == 422

    # Scheduled hold order cannot receive kitchen delay -> 409
    sim_now = datetime.fromisoformat(client.get("/simulation/state").json()["sim_time"])
    sched_resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": (sim_now + timedelta(minutes=50)).isoformat(),
        },
    )
    sched_id = sched_resp.json()["order_id"]
    r_hold_409 = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": sched_id, "delay_minutes": 5},
    )
    assert r_hold_409.status_code == 409

    # Active kitchen order -> 200
    active_resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    active_id = active_resp.json()["order_id"]
    r_ok = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": active_id, "delay_minutes": 12},
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["success"] is True


def test_provisional_pooling_compat_and_unrelated_routes(client):
    # Order 1: Mehfil Biryani -> Hostel Gate 2
    o1 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert o1.status_code == 200
    assert o1.json()["is_pooled"] is False
    r1_id = o1.json()["rider_id"]

    # Order 2: Compatible same restaurant & gate -> pools onto R1
    o2 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Paneer Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert o2.status_code == 200
    assert o2.json()["is_pooled"] is True
    assert o2.json()["rider_id"] == r1_id

    # Order 3: Unrelated distant restaurant & gate -> must NOT pool onto R1 even with freshness >= 20
    o3 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Waffle Cone",
            "location": "Girls Hostel Gate",
            "target_time": None,
            "freshness_limit_mins": 30.0,
        },
    )
    assert o3.status_code == 200
    assert o3.json()["is_pooled"] is False
    assert o3.json()["rider_id"] != r1_id

    # Order 4: triggers GREEDY_BEST_FIRST mode indicator at >= 4 active orders
    o4 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Mutton Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert o4.status_code == 200
    snap = client.get("/simulation/state").json()
    assert snap["active_algorithm"] == "GREEDY_BEST_FIRST"
    assert_snapshot_valid(snap)


def test_cors_headers_strict_origins(client):
    allowed = client.options(
        "/orders/create",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

    allowed_loopback = client.options(
        "/orders/create",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert allowed_loopback.status_code == 200
    assert allowed_loopback.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"

    disallowed = client.options(
        "/orders/create",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert disallowed.headers.get("access-control-allow-origin") is None


def test_simulation_start_pause_reset_single_task(client):
    task_initial = main_module._simulation_task
    assert task_initial is not None and not task_initial.done()

    pause_resp = client.post("/simulation/pause")
    assert pause_resp.status_code == 200
    assert pause_resp.json()["running"] is False

    start_resp = client.post("/simulation/start")
    assert start_resp.status_code == 200
    assert start_resp.json()["running"] is True
    assert main_module._simulation_task is task_initial

    client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    reset_resp = client.post("/simulation/reset")
    assert reset_resp.status_code == 200
    assert reset_resp.json()["success"] is True
    assert main_module._simulation_task is task_initial

    snap = client.get("/simulation/state").json()
    assert snap["orders"] == []
    assert all(r["state"] == "IDLE" for r in snap["riders"])
    assert_snapshot_valid(snap)


def test_websocket_connection_schema_and_reset(client):
    with client.websocket_connect("/ws/simulation") as ws:
        initial = ws.receive_json()
        assert_snapshot_valid(initial)

        client.post(
            "/orders/create",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": None,
            },
        )
        # Periodic snapshots can already be queued when a command is sent.
        # Verify every frame and require the requested state within a bounded
        # number of ticks, rather than assuming the next frame is the reply.
        for _ in range(10):
            created_msg = ws.receive_json()
            assert_snapshot_valid(created_msg)
            if len(created_msg["orders"]) == 1:
                break
        assert len(created_msg["orders"]) == 1

        ws.send_text("RESET")
        for _ in range(10):
            reset_msg = ws.receive_json()
            assert_snapshot_valid(reset_msg)
            if reset_msg["orders"] == []:
                break
        assert reset_msg["orders"] == []


@pytest.mark.asyncio
async def test_rider_and_order_full_state_transitions():
    engine = SimulationEngine(time_scale=60.0, demo_mode=True)
    order = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        kpt_mins=3.0,
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
    )
    order_id = order["order_id"]

    order_states = [engine.orders[order_id].state.value]
    rider_states = [engine.riders["R1"].state.value]

    for _ in range(12):
        await engine.step(real_dt_seconds=1.0)
        snap = engine.get_snapshot()
        assert_snapshot_valid(snap)

        os_val = engine.orders[order_id].state.value
        rs_val = engine.riders["R1"].state.value
        if os_val != order_states[-1]:
            order_states.append(os_val)
        if rs_val != rider_states[-1]:
            rider_states.append(rs_val)

    assert order_states == [
        "KOT_FIRED_PREPARING",
        "RIDER_WAITING_AT_RESTAURANT",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
    ]
    assert rider_states == [
        "EN_ROUTE_TO_PICKUP",
        "RIDER_WAITING_AT_RESTAURANT",
        "OUT_FOR_DELIVERY",
        "IDLE",
    ]

    # Kitchen delay on DELIVERED order must fail with ConflictError (HTTP 409)
    with pytest.raises(Exception) as exc_info:
        await engine.inject_kitchen_delay(order_id=order_id, delay_minutes=5.0)
    assert "ConflictError" in type(exc_info.value).__name__


@pytest.mark.asyncio
async def test_scheduled_order_transitions_at_kot_trigger_and_demo_mode_off():
    # Scheduled order should transition from SCHEDULED_HOLD -> KOT_FIRED_PREPARING
    engine = SimulationEngine(time_scale=60.0, demo_mode=True)
    target = engine.sim_clock + timedelta(minutes=15)
    scheduled = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=target,
        kpt_mins=5.0,
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
    )
    oid = scheduled["order_id"]
    assert engine.orders[oid].state.value == "SCHEDULED_HOLD"
    assert engine.orders[oid].kot_fired is False

    # Step 5 simulated minutes -> should release KOT cleanly into preparing/dispatch
    for _ in range(5):
        await engine.step(real_dt_seconds=1.0)
    assert engine.orders[oid].kot_fired is True
    assert engine.orders[oid].state.value in (
        "KOT_FIRED_PREPARING",
        "RIDER_WAITING_AT_RESTAURANT",
        "OUT_FOR_DELIVERY",
    )

    # With demo_mode=False, omitting coordinates must raise ValidationDomainError (no silent fallback)
    strict_engine = SimulationEngine(time_scale=10.0, demo_mode=False)
    with pytest.raises(Exception) as exc_info:
        await strict_engine.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
        )
    assert "ValidationDomainError" in type(exc_info.value).__name__


def test_websocket_1s_broadcast_tick(client):
    with client.websocket_connect("/ws/simulation") as ws:
        first = ws.receive_json()
        second = ws.receive_json()
        assert_snapshot_valid(first)
        assert_snapshot_valid(second)
        assert second["sim_time"] != first["sim_time"]

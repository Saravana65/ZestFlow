from __future__ import annotations

import asyncio
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

import main as main_module
from core.food_profile import build_rule_based_food_intelligence
from models.responses import AlgorithmMode, OrderState
from sim.state_machine import ConflictError, SimulationEngine


def test_long_nominatim_display_name_normalized() -> None:
    long_address = (
        "Bawarchi Restaurant, RTC Cross Roads, Chikkadpally, Musheerabad mandal, "
        "Hyderabad, Hyderabad District, Telangana, 500020, India, "
        "Near Sandhya Theatre Main Road Opposite Metro Pillar 1122 Extra Long Suffix"
    )
    assert len(long_address) > 200
    res = build_rule_based_food_intelligence(
        restaurant="Bawarchi",
        food_item="Chicken Dum Biryani",
        campus_location="Hostel Gate 2",
        resolved_branch=long_address,
        restaurant_location=long_address,
    )
    assert len(res.resolved_branch) <= 200
    assert len(res.restaurant_location) <= 200
    assert "Bawarchi" in res.resolved_branch


def test_scheduling_estimate_supports_names_and_catalogue_ids() -> None:
    with TestClient(main_module.app) as client:
        client.post("/simulation/reset")
        health = client.get("/health").json()
        sim_dt = main_module.engine.sim_clock
        target_iso = (sim_dt + timedelta(minutes=60)).isoformat()

        # 1. Name-based request
        r_name = client.post(
            "/scheduling/estimate",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Chicken Dum Biryani",
                "location": "Hostel Gate 2",
                "target_time": target_iso,
            },
        )
        assert r_name.status_code == 200
        assert r_name.json()["feasible"] is True

        # 2. Catalogue ID-based request
        r_id = client.post(
            "/scheduling/estimate",
            json={
                "restaurant_id": "REST_MEHFIL",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "target_time": target_iso,
            },
        )
        assert r_id.status_code == 200
        assert r_id.json()["feasible"] is True
        assert r_id.json()["restaurant"] == "Mehfil Biryani"
        assert r_id.json()["food_item"] == "Chicken Dum Biryani"

        # 3. Unknown catalogue ID -> 404
        r_404 = client.post(
            "/scheduling/estimate",
            json={
                "restaurant_id": "REST_DOES_NOT_EXIST",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "target_time": target_iso,
            },
        )
        assert r_404.status_code == 404

        # 4. Mismatched name and ID -> 422
        r_422 = client.post(
            "/scheduling/estimate",
            json={
                "restaurant_id": "REST_MEHFIL",
                "restaurant": "Cream Stone",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "target_time": target_iso,
            },
        )
        assert r_422.status_code == 422
        assert health["status"] == "ok"


@pytest.mark.asyncio
async def test_cancellation_lifecycle_deadlines_idempotency_and_exclusions() -> None:
    engine = SimulationEngine(time_scale=10.0, demo_mode=False)
    route = [[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]]

    # 1. Create scheduled order 60m in the future
    target_dt = engine.sim_clock + timedelta(minutes=60)
    sched = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=target_dt,
        route_coords=route,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    oid = sched["order_id"]
    assert sched["state"] == OrderState.SCHEDULED_HOLD.value
    order = engine.orders[oid]
    assert order.to_dict(engine.sim_clock)["can_cancel"] is True

    # 2. Cancel before deadline -> CANCELLED with cancelled_at
    cancelled_order, _ = await engine.cancel_order(oid)
    assert cancelled_order.state == OrderState.CANCELLED
    first_cancelled_at = cancelled_order.cancelled_dt
    assert first_cancelled_at is not None

    # 3. Repeated cancellation is idempotent and keeps original cancelled_at
    repeat_order, _ = await engine.cancel_order(oid)
    assert repeat_order.state == OrderState.CANCELLED
    assert repeat_order.cancelled_dt == first_cancelled_at

    # 4. Advance simulation past kot_trigger_dt -> cancelled order never fires KOT or gets a rider
    engine.sim_clock = order.kot_trigger_dt + timedelta(minutes=5)
    await engine.step(1.0)
    assert engine.orders[oid].state == OrderState.CANCELLED
    assert engine.orders[oid].kot_fired is False
    assert engine.orders[oid].rider_id is None
    assert engine._active_order_count() == 0
    assert engine.active_algorithm == AlgorithmMode.A_STAR

    # 5. Immediate order cannot be cancelled
    imm = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=route,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    with pytest.raises(ConflictError):
        await engine.cancel_order(imm["order_id"])

    # 6. Delivered order cannot be cancelled
    engine.orders[imm["order_id"]].state = OrderState.DELIVERED
    with pytest.raises(ConflictError):
        await engine.cancel_order(imm["order_id"])


@pytest.mark.asyncio
async def test_cancellation_rejected_at_and_after_exact_deadline_and_concurrent_kot() -> None:
    engine = SimulationEngine(time_scale=10.0, demo_mode=False)
    route = [[17.5165, 78.6272], [17.5198, 78.6305], [17.5230, 78.6338]]

    # Exact deadline rejection
    s1 = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=engine.sim_clock + timedelta(minutes=50),
        route_coords=route,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    o1 = engine.orders[s1["order_id"]]
    engine.sim_clock = o1.kot_trigger_dt
    assert o1.to_dict(engine.sim_clock)["can_cancel"] is False
    with pytest.raises(ConflictError):
        await engine.cancel_order(o1.order_id)

    # Concurrent cancellation + step at KOT trigger boundary
    s2 = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=engine.sim_clock + timedelta(minutes=50),
        route_coords=route,
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    o2 = engine.orders[s2["order_id"]]
    engine.sim_clock = o2.kot_trigger_dt - timedelta(seconds=1)
    cancel_res, _ = await asyncio.gather(
        engine.cancel_order(o2.order_id),
        engine.step(1.0),
        return_exceptions=True,
    )
    # Either cancellation won first (CANCELLED, kot_fired=False) or step fired KOT first (ConflictError)
    if isinstance(cancel_res, ConflictError):
        assert o2.kot_fired is True
        assert o2.state != OrderState.CANCELLED
    else:
        assert o2.state == OrderState.CANCELLED
        assert o2.kot_fired is False


def test_rest_cancellation_endpoints_history_filtering_and_stale_route_version() -> None:
    with TestClient(main_module.app) as client:
        client.post("/simulation/reset")
        sim_dt = main_module.engine.sim_clock
        target_iso = (sim_dt + timedelta(minutes=60)).isoformat()

        # Unknown order -> 404
        assert client.post("/orders/ORD_UNKNOWN/cancel").status_code == 404

        # Create scheduled order
        created = client.post(
            "/orders/create",
            json={
                "restaurant_id": "REST_MEHFIL",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "target_time": target_iso,
            },
        ).json()
        oid = created["order_id"]

        # Canonical POST /orders/{order_id}/cancel -> 200
        c1 = client.post(f"/orders/{oid}/cancel")
        assert c1.status_code == 200
        body1 = c1.json()
        assert body1["state"] == "CANCELLED"
        assert body1["cancelled_at"] is not None

        # Backward-compatible POST /scheduling/cancel -> idempotent 200
        c2 = client.post("/scheduling/cancel", json={"order_id": oid})
        assert c2.status_code == 200
        assert c2.json()["schedule_status"] == "CANCELLED"

        # History & filtering
        all_res = client.get("/orders?status_group=all").json()
        assert all_res["counts"]["cancelled"] == 1
        assert all_res["counts"]["active"] == 0
        assert all_res["counts"]["scheduled"] == 0
        canc_res = client.get("/orders?status_group=cancelled").json()
        assert len(canc_res["orders"]) == 1
        assert canc_res["orders"][0]["order_id"] == oid
        assert canc_res["orders"][0]["can_cancel"] is False

        # WebSocket snapshot reflects CANCELLED
        with client.websocket_connect("/ws/simulation") as ws:
            snap = ws.receive_json()
            assert any(o["order_id"] == oid and o["state"] == "CANCELLED" for o in snap["orders"])

        # Stale route_version -> HTTP 409
        imm = client.post(
            "/orders/create",
            json={
                "restaurant_id": "REST_MEHFIL",
                "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
                "location_id": "LOC_HOSTEL_GATE_2",
                "target_time": None,
            },
        ).json()
        imm_order = main_module.engine.orders[imm["order_id"]]
        rider_id = imm_order.rider_id
        assert rider_id is not None
        main_module.engine.riders[rider_id].route_version = 2
        stale_res = client.post(
            "/chaos/traffic",
            json={
                "rider_id": rider_id,
                "route_version": 1,
                "segment_index": 0,
                "traffic_multiplier": 3.0,
            },
        )
        assert stale_res.status_code == 409

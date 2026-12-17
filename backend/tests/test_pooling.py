from __future__ import annotations

import asyncio
from datetime import timedelta

import pytest

from models.responses import OrderState
from sim.state_machine import SimulationEngine
from tests.test_phase1 import assert_snapshot_valid


@pytest.mark.asyncio
async def test_multi_pickup_multi_drop_individual_delivery_completion():
    """
    Restaurant A -> Restaurant B -> Gate 1 -> Gate 2:
    When rider reaches Gate 1, ONLY Order A becomes DELIVERED; Order B continues to Gate 2!
    """
    engine = SimulationEngine(time_scale=60.0, demo_mode=False)

    o1 = await engine.create_order(
        restaurant="Rest A",
        food_item="Chicken Dum Biryani",
        location="Gate 1",
        route_coords=[[17.5165, 78.6272], [17.5205, 78.6312]],
        kpt_mins=1.0,
        freshness_limit_mins=30.0,
    )
    o2 = await engine.create_order(
        restaurant="Rest B",
        food_item="Paneer Biryani",
        location="Gate 2",
        route_coords=[[17.5172, 78.6280], [17.5230, 78.6338]],
        kpt_mins=1.0,
        freshness_limit_mins=30.0,
    )

    assert o2["is_pooled"] is True
    assert o2["rider_id"] == o1["rider_id"]
    rider_id = o1["rider_id"]
    rider = engine.riders[rider_id]
    assert len(rider.stop_schedule) == 4  # 2 pickups + 2 drops

    # Step forward until one order is DELIVERED while the other is still OUT_FOR_DELIVERY
    saw_partial_delivery = False
    for _ in range(25):
        await engine.step(1.0)
        snap = engine.get_snapshot()
        assert_snapshot_valid(snap)

        s1 = engine.orders[o1["order_id"]].state
        s2 = engine.orders[o2["order_id"]].state
        if (s1 == OrderState.DELIVERED and s2 != OrderState.DELIVERED) or (
            s2 == OrderState.DELIVERED and s1 != OrderState.DELIVERED
        ):
            saw_partial_delivery = True
            assert engine.riders[rider_id].state.value == "OUT_FOR_DELIVERY"
        if s1 == OrderState.DELIVERED and s2 == OrderState.DELIVERED:
            break

    assert saw_partial_delivery is True
    assert engine.orders[o1["order_id"]].state == OrderState.DELIVERED
    assert engine.orders[o2["order_id"]].state == OrderState.DELIVERED
    assert engine.riders[rider_id].state.value == "IDLE"


@pytest.mark.asyncio
async def test_mid_route_order_insertion_and_kitchen_delay_reoptimization():
    engine = SimulationEngine(time_scale=60.0, demo_mode=False)

    o1 = await engine.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=[[17.5165, 78.6272], [17.5210, 78.6318], [17.5260, 78.6370]],
        kpt_mins=1.0,
        freshness_limit_mins=35.0,
    )
    rider_id = o1["rider_id"]
    # Advance 2 steps so rider picks up o1 and is OUT_FOR_DELIVERY
    await engine.step(1.0)
    await engine.step(1.0)
    assert engine.orders[o1["order_id"]].state == OrderState.OUT_FOR_DELIVERY
    rv_before = engine.riders[rider_id].route_version

    # Insert compatible order ahead on the rider's forward path while rider is mid-route
    o2 = await engine.create_order(
        restaurant="Nearby Cafe",
        food_item="Pizza",
        location="Girls Hostel Gate",
        route_coords=[[17.5198, 78.6305], [17.5245, 78.6352]],
        kpt_mins=0.5,
        freshness_limit_mins=30.0,
    )
    assert o2["is_pooled"] is True
    assert o2["rider_id"] == rider_id
    assert engine.riders[rider_id].route_version > rv_before

    # Kitchen delay splitting: create two preparing orders on a fresh rider, then delay one past other's freshness
    engine2 = SimulationEngine(time_scale=10.0, demo_mode=False)
    a = await engine2.create_order(
        restaurant="Mehfil",
        food_item="Burger",
        location="Hostel Gate 2",
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        kpt_mins=2.0,
        freshness_limit_mins=20.0,
    )
    b = await engine2.create_order(
        restaurant="Mehfil",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        kpt_mins=2.0,
        freshness_limit_mins=30.0,
    )
    assert b["is_pooled"] is True
    # Heavy 25m delay on b would spoil a (20m limit) -> splits b onto a separate rider!
    delay_res = await engine2.inject_kitchen_delay(order_id=b["order_id"], delay_minutes=25.0)
    assert delay_res["success"] is True
    assert engine2.orders[b["order_id"]].rider_id != engine2.orders[a["order_id"]].rider_id
    assert engine2.orders[a["order_id"]].is_pooled is False


@pytest.mark.asyncio
async def test_scheduled_order_pooling_and_concurrent_order_creation():
    engine = SimulationEngine(time_scale=60.0, demo_mode=False)
    target = engine.sim_clock + timedelta(minutes=25)

    s1 = await engine.create_order(
        restaurant="Mehfil",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        target_time=target,
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        kpt_mins=5.0,
    )
    s2 = await engine.create_order(
        restaurant="Mehfil",
        food_item="Paneer Biryani",
        location="Hostel Gate 2",
        target_time=target + timedelta(minutes=1),
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        kpt_mins=5.0,
    )
    assert s1["state"] == "SCHEDULED_HOLD" and s2["state"] == "SCHEDULED_HOLD"

    # Step forward until KOT triggers fire together and pool onto 1 rider
    for _ in range(20):
        await engine.step(1.0)
        if engine.orders[s1["order_id"]].kot_fired and engine.orders[s2["order_id"]].kot_fired:
            break
    assert engine.orders[s1["order_id"]].rider_id == engine.orders[s2["order_id"]].rider_id
    assert engine.orders[s1["order_id"]].is_pooled is True

    # Concurrent creation of 8 orders must respect lock, capacity <= 3, and schema invariants
    concurrent_engine = SimulationEngine(time_scale=10.0, demo_mode=False)
    created = await asyncio.gather(
        *[
            concurrent_engine.create_order(
                restaurant="Mehfil",
                food_item="Chicken Dum Biryani",
                location="Hostel Gate 2",
                route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
                kpt_mins=5.0,
            )
            for _ in range(8)
        ]
    )
    assert len(created) == 8
    snap = concurrent_engine.get_snapshot()
    assert_snapshot_valid(snap)
    assert snap["active_algorithm"] == "GREEDY_BEST_FIRST"
    for r in snap["riders"]:
        assert len(r["pooled_order_ids"]) <= 3


def test_ice_cream_pooled_only_when_feasible_via_api(client):
    # Two ice creams from same Cream Stone to Hostel Gate 2 with 0.5m KPT:
    # ~5.9m transit <= 8.0m limit -> allowed to pool!
    r1 = client.post(
        "/orders/create",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Belgian Chocolate Ice Cream",
            "location": "Hostel Gate 2",
            "kpt_mins": 0.5,
        },
    )
    r2 = client.post(
        "/chaos/spawn-pool-order",
        json={
            "restaurant": "Cream Stone",
            "food_item": "Vanilla Ice Cream",
            "location": "Hostel Gate 2",
            "kpt_mins": 0.5,
        },
    )
    assert r1.status_code == 201 and r2.status_code == 200
    assert r2.json()["is_pooled"] is True

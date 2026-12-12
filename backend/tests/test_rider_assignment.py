from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.pool_manager import PoolManager
from core.pooling import PoolingEngine, RiderCandidateState
from core.rider_assignment import RiderAssignmentEngine
from core.route_optimizer import MultiStopRouteOptimizer, StopOrderSpec


@pytest.mark.asyncio
async def test_rider_assignment_selects_nearest_idle_pools_and_overflows():
    now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=IST_TZ)
    opt = MultiStopRouteOptimizer()
    pooling = PoolingEngine(opt, max_capacity=2)
    mgr = PoolManager()
    assigner = RiderAssignmentEngine(pooling, mgr)

    order1 = StopOrderSpec(
        order_id="ORD_1",
        restaurant="Mehfil",
        location="Hostel Gate 2",
        restaurant_coords=[17.5165, 78.6272],
        drop_coords=[17.5230, 78.6338],
        food_ready_time=now + timedelta(minutes=2),
        freshness_limit_mins=30.0,
    )

    # R_FAR (~2.5 km away) vs R_NEAR (~0.06 km away) -> picks R_NEAR
    riders = [
        RiderCandidateState("R_FAR", 17.5000, 78.6100, is_idle=True, carrying_capacity=2, existing_orders=[]),
        RiderCandidateState("R_NEAR", 17.5170, 78.6275, is_idle=True, carrying_capacity=2, existing_orders=[]),
    ]
    res1 = await assigner.assign_order(order1, riders, now, active_zone_orders=1, reconstruct_geometry=False)
    assert res1.accepted is True
    assert res1.mode == "IDLE_RIDER"
    assert res1.rider_id == "R_NEAR"

    # Second compatible order pools onto R_NEAR (up to capacity=2)
    riders[1].is_idle = False
    riders[1].existing_orders = [order1]
    order2 = StopOrderSpec(
        order_id="ORD_2",
        restaurant="Mehfil",
        location="Hostel Gate 2",
        restaurant_coords=[17.5165, 78.6272],
        drop_coords=[17.5230, 78.6338],
        food_ready_time=now + timedelta(minutes=3),
        freshness_limit_mins=30.0,
    )
    res2 = await assigner.assign_order(order2, riders, now, active_zone_orders=2, reconstruct_geometry=False)
    assert res2.mode == "POOLED"
    assert res2.rider_id == "R_NEAR"

    # Third compatible order exceeds capacity=2 on R_NEAR -> selects remaining idle R_FAR
    riders[1].existing_orders = [order1, order2]
    order3 = StopOrderSpec(
        order_id="ORD_3",
        restaurant="Mehfil",
        location="Hostel Gate 2",
        restaurant_coords=[17.5165, 78.6272],
        drop_coords=[17.5230, 78.6338],
        food_ready_time=now + timedelta(minutes=3),
        freshness_limit_mins=30.0,
    )
    res3 = await assigner.assign_order(order3, riders, now, active_zone_orders=3, reconstruct_geometry=False)
    assert res3.mode == "IDLE_RIDER"
    assert res3.rider_id == "R_FAR"

    # Fourth order when all riders full -> NEW_RIDER
    riders[0].is_idle = False
    riders[0].existing_orders = [order3]
    res4 = await assigner.assign_order(order3, riders, now, active_zone_orders=4, reconstruct_geometry=False)
    assert res4.mode == "NEW_RIDER"

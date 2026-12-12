from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.route_optimizer import (
    MultiStopRouteOptimizer,
    StopOrderSpec,
    build_haversine_stop_matrix,
    optimize_exhaustive_small_pool,
)


@pytest.mark.asyncio
async def test_multi_stop_astar_matches_exhaustive_and_enforces_precedence():
    now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=IST_TZ)
    orders = [
        StopOrderSpec(
            order_id="O1",
            restaurant="Rest A",
            location="Gate 1",
            restaurant_coords=[17.5165, 78.6272],
            drop_coords=[17.5230, 78.6338],
            food_ready_time=now + timedelta(minutes=2),
            freshness_limit_mins=30.0,
        ),
        StopOrderSpec(
            order_id="O2",
            restaurant="Rest B",
            location="Gate 2",
            restaurant_coords=[17.5175, 78.6282],
            drop_coords=[17.5245, 78.6352],
            food_ready_time=now + timedelta(minutes=2),
            freshness_limit_mins=30.0,
        ),
    ]
    rider_start = [17.5160, 78.6268]
    coords = [
        rider_start,
        orders[0].restaurant_coords,
        orders[1].restaurant_coords,
        orders[0].drop_coords,
        orders[1].drop_coords,
    ]
    matrix = build_haversine_stop_matrix(coords)

    exh = optimize_exhaustive_small_pool(orders, rider_start, now, matrix, [1, 2], [3, 4], rider_capacity=3)
    opt = MultiStopRouteOptimizer(gbfs_order_threshold=4)
    astar_plan = await opt.optimize(
        orders, rider_start, now, rider_capacity=3, active_zone_orders=2, matrix=matrix, reconstruct_geometry=False
    )

    assert exh.feasible is True
    assert astar_plan.feasible is True
    assert astar_plan.executed_algorithm == "A_STAR"
    assert astar_plan.total_duration_mins == pytest.approx(exh.total_duration_mins, abs=1e-2)

    # Verify pickup-before-delivery precedence for every order
    pos = {(s["order_id"], s["action"]): idx for idx, s in enumerate(astar_plan.stop_sequence)}
    assert pos[("O1", "PICKUP")] < pos[("O1", "DROP")]
    assert pos[("O2", "PICKUP")] < pos[("O2", "DROP")]

    # Capacity=1 forces Rest A -> Gate 1 -> Rest B -> Gate 2
    cap1_plan = await opt.optimize(
        orders, rider_start, now, rider_capacity=1, active_zone_orders=2, matrix=matrix, reconstruct_geometry=False
    )
    assert cap1_plan.feasible is True
    actions = [(s["order_id"], s["action"]) for s in cap1_plan.stop_sequence]
    assert actions[1][1] == "DROP"  # Must drop first order before picking up second!


@pytest.mark.asyncio
async def test_multi_stop_gbfs_surge_and_freshness_rejection():
    now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=IST_TZ)
    opt = MultiStopRouteOptimizer(gbfs_order_threshold=4)

    # Surge mode (active_zone_orders >= 4) executes GREEDY_BEST_FIRST
    orders = [
        StopOrderSpec(
            order_id="O1",
            restaurant="Rest A",
            location="Gate 1",
            restaurant_coords=[17.5165, 78.6272],
            drop_coords=[17.5230, 78.6338],
            food_ready_time=now + timedelta(minutes=1),
            freshness_limit_mins=30.0,
        ),
        StopOrderSpec(
            order_id="O2",
            restaurant="Rest B",
            location="Gate 2",
            restaurant_coords=[17.5172, 78.6280],
            drop_coords=[17.5235, 78.6342],
            food_ready_time=now + timedelta(minutes=1),
            freshness_limit_mins=30.0,
        ),
    ]
    plan = await opt.optimize(
        orders, [17.5165, 78.6272], now, rider_capacity=3, active_zone_orders=5, reconstruct_geometry=True
    )
    assert plan.feasible is True
    assert plan.selected_algorithm == "GREEDY_BEST_FIRST"
    assert len(plan.route_coords) >= 2
    assert len(plan.segment_distances_m) == len(plan.route_coords) - 1

    # Impossible freshness deadline (1 min for ~2.5km trip) -> infeasible
    impossible = [
        StopOrderSpec(
            order_id="ICE",
            restaurant="Cream Stone",
            location="Far Gate",
            restaurant_coords=[17.5080, 78.6180],
            drop_coords=[17.5280, 78.6390],
            food_ready_time=now,
            freshness_limit_mins=1.0,
        )
    ]
    bad_plan = await opt.optimize(impossible, [17.5080, 78.6180], now, reconstruct_geometry=False)
    assert bad_plan.feasible is False

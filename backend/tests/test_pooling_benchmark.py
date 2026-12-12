from __future__ import annotations

import pytest

from core.pooling_benchmark import run_pooling_benchmark_suite


@pytest.mark.asyncio
async def test_pooling_benchmark_runs_all_ten_scenarios():
    rows = await run_pooling_benchmark_suite()
    assert len(rows) == 10
    scenarios = {r.scenario for r in rows}
    assert scenarios == {
        "1_two_orders_same_rest_same_gate",
        "2_multi_restaurant_to_campus",
        "3_three_orders_nearby_gates",
        "4_short_freshness_ice_cream",
        "5_five_simultaneous_orders",
        "6_ten_simultaneous_orders",
        "7_twenty_simultaneous_orders",
        "8_traffic_congestion_pooled",
        "9_kitchen_delay_pooled",
        "10_scheduled_lunch_hour_demand",
    }

    same_gate = next(r for r in rows if r.scenario == "1_two_orders_same_rest_same_gate")
    assert same_gate.pooled_riders_used == 1
    assert same_gate.ind_riders_used == 2
    assert same_gate.distance_reduction_pct > 0.0
    assert same_gate.simulated_savings_inr > 0.0

    ice_cream = next(r for r in rows if r.scenario == "4_short_freshness_ice_cream")
    assert ice_cream.freshness_violations == 0
    assert ice_cream.pooling_rejected >= 1

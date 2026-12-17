from __future__ import annotations

from core.cost_model import (
    CostModelConfig,
    compare_pooled_vs_independent,
    evaluate_plan_cost,
)


def test_cost_model_savings_and_rejection_of_worse_pool():
    cfg = CostModelConfig()
    ind1 = evaluate_plan_cost(10.0, 2.5, riders_used=1, order_count=1, config=cfg)
    ind2 = evaluate_plan_cost(10.0, 2.5, riders_used=1, order_count=1, config=cfg)
    pooled_good = evaluate_plan_cost(
        13.0, 3.0, riders_used=1, order_count=2, extra_waiting_mins=1.0, detour_km=0.5, config=cfg
    )

    should_pool, report = compare_pooled_vs_independent(
        ["O1", "O2"], pooled_good, [ind1, ind2], {"O1": 2.5, "O2": 2.5}
    )
    assert should_pool is True
    assert report.rider_trips_avoided == 1
    assert report.distance_reduction_pct == 40.0
    assert report.estimated_savings_inr > 0.0
    assert report.is_simulated_estimate is True
    assert sum(report.per_order_cost_inr.values()) == report.pooled_cost_inr

    # Excessive waiting & detour makes pooled objective worse than independent
    pooled_bad = evaluate_plan_cost(
        30.0, 8.0, riders_used=1, order_count=2, extra_waiting_mins=12.0, detour_km=4.0, config=cfg
    )
    should_not_pool, _ = compare_pooled_vs_independent(
        ["O1", "O2"], pooled_bad, [ind1, ind2], {"O1": 2.5, "O2": 2.5}
    )
    assert should_not_pool is False

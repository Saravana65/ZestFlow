from __future__ import annotations

from core.food_profile import build_rule_based_food_intelligence
from core.prep_time import KitchenContext, PrepTimeEstimator


def test_prep_time_estimator_adjusts_deterministically_for_queue_peak_and_delay():
    estimator = PrepTimeEstimator(
        per_extra_item_mins=2.0,
        per_queued_order_mins=1.5,
        peak_hour_multiplier=1.2,
    )
    base_intel = build_rule_based_food_intelligence(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        campus_location="Hostel Gate 2",
    )

    off_peak = estimator.estimate(
        base_intel,
        context=KitchenContext(quantity=1, active_kitchen_orders=0, sim_hour_ist=16),
    )
    assert off_peak.adjusted_kpt_mins == base_intel.estimated_kpt_mins
    assert off_peak.is_peak_hour is False

    rush_hour = estimator.estimate(
        base_intel,
        context=KitchenContext(
            quantity=3,
            active_kitchen_orders=2,
            sim_hour_ist=13,
            delay_minutes=5.0,
        ),
    )
    assert rush_hour.is_peak_hour is True
    assert rush_hour.quantity_adjustment_mins == 4.0
    assert rush_hour.queue_adjustment_mins == 3.0
    assert rush_hour.delay_adjustment_mins == 5.0
    assert rush_hour.adjusted_kpt_mins > off_peak.adjusted_kpt_mins
    assert rush_hour.is_estimate is True

    recalculated = estimator.recalculate_after_delay(
        current_remaining_kpt_mins=8.5, delay_minutes=6.0
    )
    assert recalculated == 14.5

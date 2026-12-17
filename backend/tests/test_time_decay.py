from __future__ import annotations

from datetime import datetime, timedelta
import math

import pytest

from config import IST_TZ
from core.reviews import LivePulseConfig, calculate_live_pulse, compute_decay_lambda
from models.reviews import StoredReviewRecord


def _rec(rid: str, rating: float, age_hours: float, ref: datetime) -> StoredReviewRecord:
    return StoredReviewRecord(
        review_id=rid,
        restaurant_id="mehfil_biryani",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani@17.516,78.627",
        food_item="Chicken Dum Biryani",
        normalized_food_item="chicken dum biryani",
        order_id=f"ORD_{rid}",
        rating=rating,
        review_text="Sample verified feedback.",
        created_at=(ref - timedelta(hours=age_hours)).isoformat(),
        retrieved_at=ref.isoformat(),
        source_type="VERIFIED_SIM_ORDER",
        verified_order=True,
        verification_status="VERIFIED_SIM_ORDER",
        is_demo=False,
    )


def test_exponential_decay_lambda_and_half_life_weighting():
    lam = compute_decay_lambda(6.0)
    assert math.isclose(lam, math.log(2.0) / 6.0, rel_tol=1e-9)

    now = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    # 0h rating=5.0 (weight 1.0), 6h rating=1.0 (weight 0.5) => (5*1 + 1*0.5)/1.5 = 3.6667
    r_now = _rec("R1", 5.0, 0.0, now)
    r_half = _rec("R2", 1.0, 6.0, now)

    agg = calculate_live_pulse(
        records=[r_now, r_half],
        restaurant_id="mehfil_biryani",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani@17.516,78.627",
        sim_eval_time=now,
        config=LivePulseConfig(window_hours=48.0, half_life_hours=6.0, min_confidence_sample_size=3),
    )
    assert agg.live_pulse_score == 3.67
    assert agg.unweighted_recent_avg == 3.0
    assert agg.lifetime_avg_rating == 3.0
    assert agg.eligible_count == 2
    assert agg.confidence == "LOW"


def test_excludes_older_than_48h_and_rejects_future_and_empty():
    now = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    stale = _rec("OLD", 1.0, 49.0, now)
    future = _rec("FUT", 5.0, -2.0, now)

    agg_none = calculate_live_pulse(
        records=[stale, future],
        restaurant_id="mehfil_biryani",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani@17.516,78.627",
        sim_eval_time=now,
    )
    assert agg_none.live_pulse_score is None
    assert agg_none.review_tags == []
    assert agg_none.eligible_count == 0
    assert agg_none.confidence == "INSUFFICIENT_DATA"
    # Lifetime keeps non-future older records separately from 48h Live-Pulse
    assert agg_none.lifetime_avg_rating == 1.0

    empty_agg = calculate_live_pulse(
        records=[],
        restaurant_id="mehfil_biryani",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id="mehfil_biryani@17.516,78.627",
        sim_eval_time=now,
    )
    assert empty_agg.live_pulse_score is None
    assert empty_agg.lifetime_avg_rating is None
    assert empty_agg.confidence == "INSUFFICIENT_DATA"

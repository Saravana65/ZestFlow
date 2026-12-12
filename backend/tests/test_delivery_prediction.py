from __future__ import annotations

from datetime import datetime, timedelta

from config import IST_TZ
from core.delivery_prediction import OnTimeDeliveryPredictor
from models.responses import OrderState


def test_delivery_prediction_risk_categories_and_calibrated_vs_heuristic():
    pred = OnTimeDeliveryPredictor(max_late_tolerance_mins=5.0, at_risk_buffer_mins=2.0)
    now = datetime(2026, 12, 12, 12, 30, tzinfo=IST_TZ)
    target = now + timedelta(minutes=30)

    on_track = pred.predict(
        order_id="ORD_1",
        state=OrderState.KOT_FIRED_PREPARING,
        sim_clock=now,
        live_eta_mins=22.0,
        target_time=target,
        min_kpt_mins=8.0,
        max_kpt_mins=14.0,
        transit_mins=6.0,
    )
    assert on_track.risk_category == "ON_TRACK"
    assert on_track.scheduling_slack_mins == 8.0
    assert on_track.on_time_probability is None
    assert on_track.probability_model == "HEURISTIC_RISK_ONLY"

    expected_late = pred.predict(
        order_id="ORD_2",
        state=OrderState.OUT_FOR_DELIVERY,
        sim_clock=now,
        live_eta_mins=38.0,
        target_time=target,
        min_kpt_mins=8.0,
        max_kpt_mins=14.0,
        transit_mins=6.0,
        calibrated_kpt_stddev_mins=2.5,
    )
    assert expected_late.risk_category == "EXPECTED_LATE"
    assert expected_late.expected_lateness_mins == 8.0
    assert expected_late.probability_model == "CALIBRATED_GAUSSIAN_UNCERTAINTY"
    assert expected_late.on_time_probability is not None and expected_late.on_time_probability < 0.5

    delivered_late = pred.predict(
        order_id="ORD_3",
        state=OrderState.DELIVERED,
        sim_clock=now,
        live_eta_mins=0.0,
        target_time=target,
        min_kpt_mins=8.0,
        max_kpt_mins=14.0,
        transit_mins=6.0,
        delivered_dt=target + timedelta(minutes=9),
    )
    assert delivered_late.risk_category == "DELIVERED_LATE"
    assert delivered_late.expected_lateness_mins == 9.0

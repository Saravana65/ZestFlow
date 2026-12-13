from __future__ import annotations

from datetime import datetime, timedelta
import math
from typing import Optional

from models.responses import OrderState
from models.scheduling import DeliveryPrediction, DeliveryRiskCategory


def _normal_cdf(z: float) -> float:
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))


class OnTimeDeliveryPredictor:
    """
    Calculates arrival prediction, lateness/earliness, slack, uncertainty,
    and risk category. Emits probability ONLY when calibrated telemetry samples exist
    or an explicit Gaussian uncertainty bound is supplied; otherwise marks HEURISTIC_RISK_ONLY.
    """

    def __init__(
        self,
        max_late_tolerance_mins: float = 5.0,
        at_risk_buffer_mins: float = 2.0,
    ) -> None:
        self.max_late_tolerance_mins = max(0.0, float(max_late_tolerance_mins))
        self.at_risk_buffer_mins = max(0.0, float(at_risk_buffer_mins))

    def predict(
        self,
        order_id: str,
        state: OrderState,
        sim_clock: datetime,
        live_eta_mins: float,
        target_time: Optional[datetime],
        min_kpt_mins: float,
        max_kpt_mins: float,
        transit_mins: float,
        traffic_factor: float = 1.0,
        delivered_dt: Optional[datetime] = None,
        calibrated_kpt_stddev_mins: Optional[float] = None,
    ) -> DeliveryPrediction:
        if state == OrderState.DELIVERED:
            actual_arr = delivered_dt or sim_clock
            if target_time is None:
                return DeliveryPrediction(
                    order_id=order_id,
                    predicted_arrival=actual_arr.isoformat(),
                    requested_arrival=None,
                    expected_lateness_mins=0.0,
                    expected_earliness_mins=0.0,
                    scheduling_slack_mins=0.0,
                    risk_category="DELIVERED_ON_TIME",
                    on_time_probability=1.0,
                    probability_model="EXACT_OBSERVED_OUTCOME",
                )
            diff_mins = (actual_arr - target_time).total_seconds() / 60.0
            late = round(max(0.0, diff_mins), 2)
            early = round(max(0.0, -diff_mins), 2)
            on_time = diff_mins <= self.max_late_tolerance_mins
            return DeliveryPrediction(
                order_id=order_id,
                predicted_arrival=actual_arr.isoformat(),
                requested_arrival=target_time.isoformat(),
                expected_lateness_mins=late,
                expected_earliness_mins=early,
                scheduling_slack_mins=round(-diff_mins, 2),
                risk_category="DELIVERED_ON_TIME" if on_time else "DELIVERED_LATE",
                on_time_probability=1.0 if on_time else 0.0,
                probability_model="EXACT_OBSERVED_OUTCOME",
            )

        predicted_arr = sim_clock + timedelta(minutes=max(0.0, live_eta_mins))
        prep_unc = round(max(0.5, (max(max_kpt_mins, min_kpt_mins) - max(0.0, min_kpt_mins)) / 4.0), 2)
        transit_unc = round(max(0.25, transit_mins * 0.15 * max(1.0, traffic_factor)), 2)

        if target_time is None:
            return DeliveryPrediction(
                order_id=order_id,
                predicted_arrival=predicted_arr.isoformat(),
                requested_arrival=None,
                expected_lateness_mins=0.0,
                expected_earliness_mins=0.0,
                scheduling_slack_mins=0.0,
                prep_uncertainty_mins=prep_unc,
                transit_uncertainty_mins=transit_unc,
                risk_category="ON_TRACK" if traffic_factor < 2.0 else "AT_RISK",
                on_time_probability=None,
                probability_model="HEURISTIC_RISK_ONLY",
            )

        diff_mins = (predicted_arr - target_time).total_seconds() / 60.0
        slack_mins = -diff_mins
        late = round(max(0.0, diff_mins), 2)
        early = round(max(0.0, slack_mins), 2)

        if diff_mins > self.max_late_tolerance_mins:
            risk: DeliveryRiskCategory = "EXPECTED_LATE"
        elif diff_mins > 0.0 or slack_mins < self.at_risk_buffer_mins:
            risk = "AT_RISK"
        else:
            risk = "ON_TRACK"

        prob: Optional[float] = None
        prob_model = "HEURISTIC_RISK_ONLY"
        if calibrated_kpt_stddev_mins is not None and calibrated_kpt_stddev_mins > 0.0:
            sigma_total = math.sqrt((calibrated_kpt_stddev_mins ** 2) + (transit_unc ** 2))
            if sigma_total > 1e-6:
                z = (self.max_late_tolerance_mins - diff_mins) / sigma_total
                prob = round(max(0.0, min(1.0, _normal_cdf(z))), 3)
                prob_model = "CALIBRATED_GAUSSIAN_UNCERTAINTY"

        return DeliveryPrediction(
            order_id=order_id,
            predicted_arrival=predicted_arr.isoformat(),
            requested_arrival=target_time.isoformat(),
            expected_lateness_mins=late,
            expected_earliness_mins=early,
            scheduling_slack_mins=round(slack_mins, 2),
            prep_uncertainty_mins=prep_unc,
            transit_uncertainty_mins=transit_unc,
            risk_category=risk,
            on_time_probability=prob,
            probability_model=prob_model,
        )

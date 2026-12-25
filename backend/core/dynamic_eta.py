from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Optional, Sequence

from core.geography import haversine_km
from models.responses import OrderState, RiderState
from models.scheduling import DynamicETABreakdown


@dataclass(frozen=True)
class DynamicETAConfig:
    handover_buffer_mins: float = 1.5
    stop_service_mins: float = 1.0
    default_approach_mins: float = 1.0
    upper_bound_speed_kmh: float = 60.0


class DynamicETAEngine:
    """
    Centralized state-dependent dynamic ETA engine across all 5 agreed order states:
      1. SCHEDULED_HOLD: hold + max(kpt, approach) + remaining_transit + handover
      2. KOT_FIRED_PREPARING: max(kpt, extra_pickup_wait, approach) + remaining_transit + handover
      3. RIDER_WAITING_AT_RESTAURANT: max(kpt, extra_pickup_wait) + remaining_transit + handover
      4. OUT_FOR_DELIVERY: extra_pickup_wait + traffic_adjusted_transit + remaining_stop_service + handover
      5. DELIVERED: 0.0
    """

    def __init__(self, config: Optional[DynamicETAConfig] = None) -> None:
        self.config = config or DynamicETAConfig()

    def compute_order_eta(
        self,
        order_id: str,
        order_state: OrderState,
        order_route_coords: Sequence[Sequence[float]],
        order_seg_durations_s: Sequence[float],
        kpt_remaining_mins: float,
        kot_trigger_dt: datetime,
        sim_clock: datetime,
        rider_state: Optional[RiderState] = None,
        rider_lat: Optional[float] = None,
        rider_lon: Optional[float] = None,
        rider_route_coords: Optional[Sequence[Sequence[float]]] = None,
        rider_seg_durations_s: Optional[Sequence[float]] = None,
        rider_seg_multipliers: Optional[Sequence[float]] = None,
        rider_current_seg_idx: int = 0,
        rider_segment_progress: float = 0.0,
        rider_pickup_approach_mins: float = 1.0,
        rider_stop_schedule: Optional[Sequence[dict[str, Any]]] = None,
        rider_next_stop_idx: int = 0,
        extra_pickup_wait_mins: float = 0.0,
        weather_uncertainty_mins: float = 0.0,
    ) -> DynamicETABreakdown:
        if order_state == OrderState.DELIVERED:
            return DynamicETABreakdown(
                order_id=order_id,
                state=order_state.value,
                live_eta_mins=0.0,
                predicted_delivery_time=sim_clock.isoformat(),
                g_cost_mins=0.0,
                h_cost_mins=0.0,
            )

        current_lat = order_route_coords[0][0]
        current_lon = order_route_coords[0][1]
        drop_lat = order_route_coords[-1][0]
        drop_lon = order_route_coords[-1][1]

        seg_durs = list(order_seg_durations_s)
        seg_mults = [1.0] * len(seg_durs)
        start_idx = 0
        prog = 0.0
        end_seg_idx = len(seg_durs)
        elapsed_travel_mins = 0.0
        remaining_stop_service_mins = 0.0

        has_active_rider_route = (
            rider_state is not None
            and rider_state != RiderState.IDLE
            and rider_seg_durations_s is not None
            and len(rider_seg_durations_s) > 0
        )

        if has_active_rider_route:
            assert rider_seg_durations_s is not None
            seg_durs = list(rider_seg_durations_s)
            seg_mults = (
                list(rider_seg_multipliers)
                if rider_seg_multipliers is not None and len(rider_seg_multipliers) == len(seg_durs)
                else [1.0] * len(seg_durs)
            )
            end_seg_idx = len(seg_durs)

            if rider_stop_schedule:
                intermediate_stops = 0
                for stop in rider_stop_schedule[rider_next_stop_idx:]:
                    if stop.get("order_id") == order_id and stop.get("action") == "DROP":
                        end_seg_idx = int(stop.get("end_seg_idx", end_seg_idx))
                        break
                    if not stop.get("completed"):
                        intermediate_stops += 1
                remaining_stop_service_mins = intermediate_stops * self.config.stop_service_mins

            if rider_state == RiderState.OUT_FOR_DELIVERY:
                start_idx = min(rider_current_seg_idx, len(seg_durs))
                prog = max(0.0, min(1.0, float(rider_segment_progress)))
                if rider_lat is not None and rider_lon is not None:
                    current_lat, current_lon = rider_lat, rider_lon

                pickup_seg = 0
                if rider_stop_schedule:
                    for stop in rider_stop_schedule:
                        if stop.get("order_id") == order_id and stop.get("action") == "PICKUP":
                            pickup_seg = int(stop.get("end_seg_idx", 0))
                            break
                for idx in range(pickup_seg, min(start_idx, end_seg_idx)):
                    mult = max(1.0, seg_mults[idx]) if idx < len(seg_mults) else 1.0
                    elapsed_travel_mins += (seg_durs[idx] * mult) / 60.0
                if pickup_seg <= start_idx < end_seg_idx and start_idx < len(seg_durs):
                    mult = max(1.0, seg_mults[start_idx]) if start_idx < len(seg_mults) else 1.0
                    elapsed_travel_mins += (seg_durs[start_idx] * mult * prog) / 60.0

        remaining_transit_mins = 0.0
        for idx in range(start_idx, min(end_seg_idx, len(seg_durs))):
            seg_base_mins = seg_durs[idx] / 60.0
            if rider_state == RiderState.OUT_FOR_DELIVERY and idx == start_idx:
                seg_base_mins *= 1.0 - prog
            mult = max(1.0, seg_mults[idx]) if idx < len(seg_mults) else 1.0
            remaining_transit_mins += seg_base_mins * mult
        remaining_transit_mins += max(0.0, float(weather_uncertainty_mins))

        remaining_hold_mins = 0.0
        remaining_prep_mins = max(0.0, float(kpt_remaining_mins))
        remaining_approach_mins = 0.0
        handover = self.config.handover_buffer_mins

        if order_state == OrderState.SCHEDULED_HOLD:
            remaining_hold_mins = max(
                0.0, (kot_trigger_dt - sim_clock).total_seconds() / 60.0
            )
            remaining_approach_mins = self.config.default_approach_mins
            live_eta_mins = (
                remaining_hold_mins
                + max(remaining_prep_mins, remaining_approach_mins)
                + remaining_transit_mins
                + handover
            )
        elif order_state == OrderState.KOT_FIRED_PREPARING:
            remaining_approach_mins = (
                max(0.0, float(rider_pickup_approach_mins))
                if rider_state is not None
                else self.config.default_approach_mins
            )
            live_eta_mins = (
                max(remaining_prep_mins, extra_pickup_wait_mins, remaining_approach_mins)
                + remaining_transit_mins
                + remaining_stop_service_mins
                + handover
            )
        elif order_state == OrderState.RIDER_WAITING_AT_RESTAURANT:
            live_eta_mins = (
                max(remaining_prep_mins, extra_pickup_wait_mins)
                + remaining_transit_mins
                + remaining_stop_service_mins
                + handover
            )
        else:  # OUT_FOR_DELIVERY
            live_eta_mins = (
                extra_pickup_wait_mins
                + remaining_transit_mins
                + remaining_stop_service_mins
                + handover
            )

        direct_rem_km = haversine_km(current_lat, current_lon, drop_lat, drop_lon)
        h_cost_mins = (direct_rem_km / max(1.0, self.config.upper_bound_speed_kmh)) * 60.0
        predicted_dt = sim_clock + timedelta(minutes=live_eta_mins)

        return DynamicETABreakdown(
            order_id=order_id,
            state=order_state.value,
            live_eta_mins=round(max(0.0, live_eta_mins), 2),
            predicted_delivery_time=predicted_dt.isoformat(),
            g_cost_mins=round(max(0.0, elapsed_travel_mins), 2),
            h_cost_mins=round(max(0.0, h_cost_mins), 2),
            remaining_hold_mins=round(remaining_hold_mins, 2),
            remaining_prep_mins=round(remaining_prep_mins, 2),
            remaining_approach_mins=round(remaining_approach_mins, 2),
            remaining_transit_mins=round(remaining_transit_mins, 2),
            handover_mins=round(handover, 2),
        )

    def compute_ml_enhanced_eta(
        self,
        features: dict[str, Any],
        *,
        mode: str = "AUTO",
        service: Any = None,
    ) -> dict[str, Any]:
        """Integrate verified Phase 7 ML ETA prediction with explicit rule-based fallback."""
        from dataclasses import asdict
        from core.ml_inference import ETAPredictionMode, ml_inference_service

        svc = service or ml_inference_service
        res = svc.predict_single(features, mode=ETAPredictionMode(mode))
        return asdict(res)

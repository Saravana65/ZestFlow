from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional, Sequence

from core.geography import haversine_km


@dataclass(frozen=True)
class DispatchPlan:
    rider_id: Optional[str]
    approach_duration_mins: float
    planned_dispatch_time: datetime
    predicted_pickup_arrival: datetime
    rider_wait_mins: float
    food_wait_mins: float
    feasible: bool
    reason: str = ""


@dataclass(frozen=True)
class RiderDispatchSnapshot:
    rider_id: str
    lat: float
    lon: float
    is_idle: bool
    current_free_time: datetime
    active_orders_count: int
    carrying_capacity: int


class RiderDispatchScheduler:
    """
    Calculates optimal rider dispatch timing so riders arrive near estimated
    food_ready_time without teleportation, double-booking, excessive rider waiting,
    or leaving prepared food on the counter.
    """

    def __init__(self, base_approach_speed_kmh: float = 24.0) -> None:
        self.base_approach_speed_kmh = max(5.0, float(base_approach_speed_kmh))

    def estimate_approach_mins(
        self,
        rider_lat: float,
        rider_lon: float,
        restaurant_lat: float,
        restaurant_lon: float,
        traffic_multiplier: float = 1.0,
        road_factor: float = 1.25,
    ) -> float:
        dist_km = haversine_km(rider_lat, rider_lon, restaurant_lat, restaurant_lon) * road_factor
        raw_mins = (dist_km / self.base_approach_speed_kmh) * 60.0 * max(1.0, traffic_multiplier)
        return round(max(0.5, raw_mins), 2)

    def plan_dispatch(
        self,
        riders: Sequence[RiderDispatchSnapshot],
        restaurant_coords: list[float],
        food_ready_time: datetime,
        sim_now: datetime,
        freshness_deadline: datetime,
        transit_mins: float,
        handover_mins: float = 1.5,
        traffic_multiplier: float = 1.0,
        max_rider_wait_mins: float = 5.0,
        max_food_wait_mins: float = 8.0,
    ) -> DispatchPlan:
        """Select the best non-conflicting rider and compute exact departure timestamp."""
        best_plan: Optional[DispatchPlan] = None
        best_score = float("inf")

        for r in riders:
            if not r.is_idle and r.active_orders_count >= r.carrying_capacity:
                continue

            approach_mins = self.estimate_approach_mins(
                r.lat,
                r.lon,
                restaurant_coords[0],
                restaurant_coords[1],
                traffic_multiplier=traffic_multiplier,
            )
            ideal_dispatch = food_ready_time - timedelta(minutes=approach_mins)
            earliest_possible = max(sim_now, r.current_free_time)
            actual_dispatch = max(earliest_possible, ideal_dispatch)
            arrival_at_restaurant = actual_dispatch + timedelta(minutes=approach_mins)

            rider_wait = max(0.0, (food_ready_time - arrival_at_restaurant).total_seconds() / 60.0)
            food_wait = max(0.0, (arrival_at_restaurant - food_ready_time).total_seconds() / 60.0)
            actual_pickup = max(food_ready_time, arrival_at_restaurant)
            predicted_deliv = actual_pickup + timedelta(minutes=transit_mins + handover_mins)

            if predicted_deliv > freshness_deadline + timedelta(seconds=1):
                continue

            idle_bonus = 0.0 if r.is_idle else 3.0
            score = approach_mins + (rider_wait * 1.2) + (food_wait * 1.5) + idle_bonus
            if rider_wait > max_rider_wait_mins:
                score += (rider_wait - max_rider_wait_mins) * 2.0
            if food_wait > max_food_wait_mins:
                score += (food_wait - max_food_wait_mins) * 3.0

            if score < best_score:
                best_score = score
                best_plan = DispatchPlan(
                    rider_id=r.rider_id,
                    approach_duration_mins=approach_mins,
                    planned_dispatch_time=actual_dispatch,
                    predicted_pickup_arrival=arrival_at_restaurant,
                    rider_wait_mins=round(rider_wait, 2),
                    food_wait_mins=round(food_wait, 2),
                    feasible=True,
                    reason=(
                        f"Rider {r.rider_id} dispatched at {actual_dispatch.isoformat()} "
                        f"(approach={approach_mins}m, rider_wait={round(rider_wait, 1)}m, "
                        f"food_wait={round(food_wait, 1)}m)"
                    ),
                )

        if best_plan is not None:
            return best_plan

        # If all riders are busy now, provide a future dispatch estimate for planning
        approach_est = (
            self.estimate_approach_mins(
                riders[0].lat,
                riders[0].lon,
                restaurant_coords[0],
                restaurant_coords[1],
                traffic_multiplier=traffic_multiplier,
            )
            if riders
            else 2.0
        )
        planned = max(sim_now, food_ready_time - timedelta(minutes=approach_est))
        arrival = planned + timedelta(minutes=approach_est)
        if arrival + timedelta(minutes=transit_mins + handover_mins) <= freshness_deadline + timedelta(seconds=1):
            return DispatchPlan(
                rider_id=None,
                approach_duration_mins=approach_est,
                planned_dispatch_time=planned,
                predicted_pickup_arrival=arrival,
                rider_wait_mins=0.0,
                food_wait_mins=round(max(0.0, (arrival - food_ready_time).total_seconds() / 60.0), 2),
                feasible=True,
                reason="Deferred rider assignment (will allocate free or pooled rider near KOT)",
            )

        return DispatchPlan(
            rider_id=None,
            approach_duration_mins=approach_est,
            planned_dispatch_time=planned,
            predicted_pickup_arrival=arrival,
            rider_wait_mins=0.0,
            food_wait_mins=0.0,
            feasible=False,
            reason="No rider can complete pickup and delivery within freshness deadline",
        )

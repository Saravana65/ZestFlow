"""Phase 8 Discrete-Event Logistics Simulation Engine & Scenario Library."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import Enum
import hashlib
import heapq
import json
import math
import random
import statistics
import time
import tracemalloc
from typing import Any, Callable, Optional

from core.allocation import solve_assignment
from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
from core.freshness_engine import MultiObjectiveProfile, assess_order_quality, optimize_batches_quality_aware
from core.geography import haversine_km
from core.ml_dataset import BASE_PREP_BY_CAT, FOOD_CATEGORIES
from core.ml_inference import ETAPredictionMode, ml_inference_service


class DispatchStrategy(str, Enum):
    BASELINE_A_FIRST_AVAILABLE = "BASELINE_A_FIRST_AVAILABLE"
    BASELINE_B_NEAREST = "BASELINE_B_NEAREST"
    STRATEGY_C_HUNGARIAN = "STRATEGY_C_HUNGARIAN"
    STRATEGY_D_BATCHING = "STRATEGY_D_BATCHING"
    STRATEGY_E_QUALITY_KOT = "STRATEGY_E_QUALITY_KOT"
    STRATEGY_F_INTEGRATED_ML = "STRATEGY_F_INTEGRATED_ML"
    STRATEGY_G_ADAPTIVE = "STRATEGY_G_ADAPTIVE"


class SimLifecycleState(str, Enum):
    CREATED = "CREATED"
    RUNNING = "RUNNING"
    PAUSED = "PAUSED"
    STOPPED = "STOPPED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class SimOrderState(str, Enum):
    CREATED = "CREATED"
    ACCEPTED = "ACCEPTED"
    PREPARING = "PREPARING"
    READY = "READY"
    ASSIGNED = "ASSIGNED"
    PICKED_UP = "PICKED_UP"
    IN_TRANSIT = "IN_TRANSIT"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"
    FAILED = "FAILED"


class SimRiderState(str, Enum):
    OFFLINE = "OFFLINE"
    AVAILABLE = "AVAILABLE"
    ASSIGNED = "ASSIGNED"
    TRAVELLING_TO_RESTAURANT = "TRAVELLING_TO_RESTAURANT"
    WAITING_FOR_PREP = "WAITING_FOR_PREP"
    PICKING_UP = "PICKING_UP"
    DELIVERING = "DELIVERING"
    RETURNING = "RETURNING"


VALID_ORDER_TRANSITIONS: dict[SimOrderState, set[SimOrderState]] = {
    SimOrderState.CREATED: {SimOrderState.ACCEPTED, SimOrderState.CANCELLED, SimOrderState.FAILED},
    SimOrderState.ACCEPTED: {SimOrderState.PREPARING, SimOrderState.ASSIGNED, SimOrderState.CANCELLED},
    SimOrderState.PREPARING: {SimOrderState.READY, SimOrderState.ASSIGNED, SimOrderState.CANCELLED},
    SimOrderState.READY: {SimOrderState.ASSIGNED, SimOrderState.PICKED_UP, SimOrderState.CANCELLED, SimOrderState.FAILED},
    SimOrderState.ASSIGNED: {SimOrderState.PREPARING, SimOrderState.READY, SimOrderState.PICKED_UP, SimOrderState.CANCELLED},
    SimOrderState.PICKED_UP: {SimOrderState.IN_TRANSIT, SimOrderState.DELIVERED, SimOrderState.FAILED},
    SimOrderState.IN_TRANSIT: {SimOrderState.DELIVERED, SimOrderState.FAILED},
    SimOrderState.DELIVERED: set(),
    SimOrderState.CANCELLED: set(),
    SimOrderState.FAILED: set(),
}


@dataclass(frozen=True)
class ScenarioConfig:
    scenario_id: str
    name: str
    description: str
    seed: int = 42
    duration_mins: float = 90.0
    n_restaurants: int = 6
    n_riders: int = 12
    arrival_rate_per_min: float = 0.65
    peak_multiplier: float = 1.35
    prep_capacity_per_rest: int = 3
    rider_capacity: int = 3
    traffic_multiplier: float = 1.15
    road_closure_detour_factor: float = 1.0
    kitchen_delay_prob: float = 0.08
    cancellation_prob: float = 0.03
    quality_sensitive_share: float = 0.25
    dispatch_interval_mins: float = 2.0
    deadline_slack_mins: float = 40.0


SCENARIO_LIBRARY: dict[str, ScenarioConfig] = {
    "small_campus": ScenarioConfig("small_campus", "Small Campus Workload", "Compact campus demand with 4 restaurants and 6 riders.", seed=101, duration_mins=60.0, n_restaurants=4, n_riders=6, arrival_rate_per_min=0.4),
    "weekday_lunch": ScenarioConfig("weekday_lunch", "Normal Weekday Lunch", "Moderate lunch rush with NHPP peak.", seed=102, duration_mins=90.0, n_restaurants=6, n_riders=12, arrival_rate_per_min=0.7, peak_multiplier=1.4),
    "weekday_dinner": ScenarioConfig("weekday_dinner", "Normal Weekday Dinner", "Evening dinner demand across 8 restaurants.", seed=103, duration_mins=90.0, n_restaurants=8, n_riders=15, arrival_rate_per_min=0.85, peak_multiplier=1.5),
    "peak_surge": ScenarioConfig("peak_surge", "Peak-Hour Demand Surge", "Sudden surge with high arrival rate and congestion.", seed=104, duration_mins=90.0, n_restaurants=8, n_riders=16, arrival_rate_per_min=1.35, peak_multiplier=1.8, traffic_multiplier=1.45),
    "rider_shortage": ScenarioConfig("rider_shortage", "Rider Shortage", "High order volume with constrained rider supply.", seed=105, duration_mins=90.0, n_restaurants=6, n_riders=7, arrival_rate_per_min=0.9),
    "restaurant_congestion": ScenarioConfig("restaurant_congestion", "Restaurant Congestion", "Tight kitchen capacity (2 slots) and elevated prep delays.", seed=106, duration_mins=90.0, n_restaurants=5, n_riders=12, arrival_rate_per_min=0.75, prep_capacity_per_rest=2, kitchen_delay_prob=0.25),
    "road_closure": ScenarioConfig("road_closure", "Road Closure Disruption", "Detour factor 1.35x and elevated traffic.", seed=107, duration_mins=90.0, n_restaurants=6, n_riders=12, arrival_rate_per_min=0.65, traffic_multiplier=1.4, road_closure_detour_factor=1.35),
    "high_quality_sensitive": ScenarioConfig("high_quality_sensitive", "High Quality-Sensitive Demand", "60% perishable items (ICE_CREAM, FRIES, PIZZA).", seed=108, duration_mins=90.0, n_restaurants=6, n_riders=14, arrival_rate_per_min=0.7, quality_sensitive_share=0.60),
    "mixed_geography": ScenarioConfig("mixed_geography", "Mixed Geography", "Wider urban spread with 10 restaurants and 18 riders.", seed=109, duration_mins=90.0, n_restaurants=10, n_riders=18, arrival_rate_per_min=0.95),
    "large_fleet": ScenarioConfig("large_fleet", "Large-Scale Synthetic Fleet", "High-volume synthetic benchmark scenario.", seed=110, duration_mins=120.0, n_restaurants=15, n_riders=40, arrival_rate_per_min=2.2),
}


@dataclass
class SimEvent:
    timestamp_mins: float
    seq: int
    event_type: str
    order_id: Optional[str] = None
    rider_id: Optional[str] = None
    restaurant_id: Optional[str] = None
    payload: dict[str, Any] = field(default_factory=dict)
    cancelled: bool = False


@dataclass
class SimRestaurant:
    restaurant_id: str
    lat: float
    lon: float
    prep_capacity: int
    active_prep: int = 0
    prep_queue: list[str] = field(default_factory=list)
    busy_mins: float = 0.0
    max_queue_len: int = 0


@dataclass
class SimRider:
    rider_id: str
    lat: float
    lon: float
    capacity: int
    vehicle_type: str = "BIKE"
    state: SimRiderState = SimRiderState.AVAILABLE
    active_order_ids: list[str] = field(default_factory=list)
    completed_orders: int = 0
    travel_distance_km: float = 0.0
    travel_duration_mins: float = 0.0
    busy_until_mins: float = 0.0


@dataclass
class SimOrder:
    order_id: str
    restaurant_id: str
    pickup_lat: float
    pickup_lon: float
    delivery_lat: float
    delivery_lon: float
    food_category: str
    created_at_mins: float
    deadline_mins: float
    true_prep_mins: float
    true_transit_speed_kmh: float
    state: SimOrderState = SimOrderState.CREATED
    assigned_rider_id: Optional[str] = None
    prep_started_at_mins: Optional[float] = None
    prep_ready_at_mins: Optional[float] = None
    picked_up_at_mins: Optional[float] = None
    delivered_at_mins: Optional[float] = None
    ml_predicted_eta_mins: Optional[float] = None
    ml_eta_lower_mins: Optional[float] = None
    ml_eta_upper_mins: Optional[float] = None
    ml_delay_risk_prob: float = 0.0
    ml_fallback_used: bool = False
    delivery_quality: Optional[float] = None
    quality_violated: bool = False


class DiscreteEventSimulator:
    """Reproducible discrete-event logistics simulator isolated from live application state."""

    def __init__(
        self,
        config: ScenarioConfig,
        strategy: DispatchStrategy = DispatchStrategy.STRATEGY_F_INTEGRATED_ML,
        *,
        record_events: bool = True,
        on_progress: Optional[Callable[[dict[str, Any]], None]] = None,
        ml_mode: Optional[ETAPredictionMode] = ETAPredictionMode.AUTO,
        speed_multiplier: float = 1.0,
    ) -> None:
        self.config = config
        self.strategy = strategy
        self.record_events = record_events
        self.on_progress = on_progress
        self.ml_mode = ml_mode
        self.speed_multiplier = max(0.1, float(speed_multiplier))

        self.clock_mins: float = 0.0
        self._seq: int = 0
        self._heap: list[tuple[float, int, SimEvent]] = []
        self._initialized: bool = False
        self.lifecycle_state: SimLifecycleState = SimLifecycleState.CREATED
        self._paused: bool = False
        self._stopped: bool = False
        self._cancelled: bool = False

        self.restaurants: dict[str, SimRestaurant] = {}
        self.riders: dict[str, SimRider] = {}
        self.orders: dict[str, SimOrder] = {}
        self.event_log: list[dict[str, Any]] = []
        self.ml_telemetry: list[dict[str, Any]] = []
        self.replan_count: int = 0
        self.solver_invocations: int = 0
        self.total_solver_ms: float = 0.0
        self.ortools_invocations: int = 0
        self.ortools_ms: float = 0.0
        self.hungarian_invocations: int = 0
        self.hungarian_ms: float = 0.0
        self.ml_inference_ms: float = 0.0
        self.ml_fallback_count: int = 0
        self.adaptive_decisions: dict[str, int] = {"hungarian": 0, "quality_batch": 0, "skipped_unchanged": 0}
        self.adaptive_reasons: list[str] = []
        self._last_dispatch_sig: Optional[tuple[tuple[str, ...], tuple[str, ...], int]] = None
        self.events_processed: int = 0

        # Dedicated paired RNGs so demand is invariant across dispatch strategies
        self._demand_rng = random.Random(config.seed)
        self._ops_rng = random.Random(config.seed + 999)

    def schedule(
        self,
        ts_mins: float,
        event_type: str,
        *,
        order_id: Optional[str] = None,
        rider_id: Optional[str] = None,
        restaurant_id: Optional[str] = None,
        payload: Optional[dict[str, Any]] = None,
    ) -> SimEvent:
        self._seq += 1
        ev = SimEvent(
            timestamp_mins=max(self.clock_mins, float(ts_mins)),
            seq=self._seq,
            event_type=event_type,
            order_id=order_id,
            rider_id=rider_id,
            restaurant_id=restaurant_id,
            payload=payload or {},
        )
        heapq.heappush(self._heap, (ev.timestamp_mins, ev.seq, ev))
        return ev

    @staticmethod
    def cancel_event(ev: SimEvent) -> None:
        ev.cancelled = True

    def pause(self) -> None:
        if self.lifecycle_state in (SimLifecycleState.RUNNING, SimLifecycleState.CREATED):
            self._paused = True
            self.lifecycle_state = SimLifecycleState.PAUSED

    def resume(self) -> None:
        if self.lifecycle_state == SimLifecycleState.PAUSED:
            self._paused = False
            self.lifecycle_state = SimLifecycleState.RUNNING

    def stop(self) -> None:
        self._stopped = True
        self._paused = False
        if self.lifecycle_state not in (SimLifecycleState.COMPLETED, SimLifecycleState.CANCELLED):
            self.lifecycle_state = SimLifecycleState.STOPPED

    def cancel(self) -> None:
        self._cancelled = True
        self._stopped = True
        self._paused = False
        self.lifecycle_state = SimLifecycleState.CANCELLED

    def reset(self) -> None:
        self.clock_mins = 0.0
        self._seq = 0
        self._heap.clear()
        self._initialized = False
        self._paused = False
        self._stopped = False
        self._cancelled = False
        self.lifecycle_state = SimLifecycleState.CREATED
        self.restaurants.clear()
        self.riders.clear()
        self.orders.clear()
        self.event_log.clear()
        self.replan_count = 0
        self.solver_invocations = 0
        self.total_solver_ms = 0.0
        self.ortools_invocations = 0
        self.ortools_ms = 0.0
        self.hungarian_invocations = 0
        self.hungarian_ms = 0.0
        self.ml_inference_ms = 0.0
        self.ml_fallback_count = 0
        self.adaptive_decisions = {"hungarian": 0, "quality_batch": 0, "skipped_unchanged": 0}
        self.adaptive_reasons.clear()
        self._last_dispatch_sig = None
        self.events_processed = 0
        self._demand_rng = random.Random(self.config.seed)
        self._ops_rng = random.Random(self.config.seed + 999)

    def status_snapshot(self) -> dict[str, Any]:
        return {
            "lifecycle_state": self.lifecycle_state.value,
            "clock_mins": round(self.clock_mins, 2),
            "duration_mins": self.config.duration_mins,
            "progress_pct": round(min(100.0, (self.clock_mins / max(1.0, self.config.duration_mins)) * 100.0), 1),
            "events_processed": self.events_processed,
            "orders_generated": len(self.orders),
            "orders_delivered": sum(1 for o in self.orders.values() if o.state == SimOrderState.DELIVERED),
            "speed_multiplier": self.speed_multiplier,
        }

    def stop(self) -> None:
        self._stopped = True

    def _transition_order(self, order: SimOrder, target: SimOrderState) -> None:
        if target not in VALID_ORDER_TRANSITIONS[order.state]:
            raise ValueError(f"Invalid order transition {order.state.value} -> {target.value} for {order.order_id}")
        order.state = target

    def _initialize_world(self) -> None:
        for i in range(self.config.n_restaurants):
            rid = f"SIM_REST_{i + 1}"
            self.restaurants[rid] = SimRestaurant(
                restaurant_id=rid,
                lat=17.515 + self._demand_rng.uniform(-0.012, 0.012),
                lon=78.625 + self._demand_rng.uniform(-0.012, 0.012),
                prep_capacity=self.config.prep_capacity_per_rest,
            )
        for j in range(self.config.n_riders):
            dr_id = f"SIM_RIDER_{j + 1}"
            self.riders[dr_id] = SimRider(
                rider_id=dr_id,
                lat=17.515 + self._demand_rng.uniform(-0.015, 0.015),
                lon=78.625 + self._demand_rng.uniform(-0.015, 0.015),
                capacity=self.config.rider_capacity,
                vehicle_type=self._demand_rng.choice(["BIKE", "SCOOTER", "EV_CYCLE"]),
            )

        # Pre-generate paired Poisson / NHPP order arrival stream
        t = 0.0
        idx = 0
        max_rate = self.config.arrival_rate_per_min * max(1.0, self.config.peak_multiplier)
        rest_ids = list(self.restaurants.keys())
        sensitive_cats = ["ICE_CREAM", "FRIED_SNACKS", "PIZZA"]
        regular_cats = [c for c in FOOD_CATEGORIES if c not in sensitive_cats]

        while t < self.config.duration_mins:
            dt = self._demand_rng.expovariate(max_rate)
            t += dt
            if t >= self.config.duration_mins:
                break
            # NHPP thinning: peak window in middle 40% of simulation
            in_peak = (0.25 * self.config.duration_mins) <= t <= (0.65 * self.config.duration_mins)
            local_rate = self.config.arrival_rate_per_min * (self.config.peak_multiplier if in_peak else 1.0)
            if self._demand_rng.random() > (local_rate / max_rate):
                continue

            idx += 1
            oid = f"SIM_ORD_{idx:05d}"
            rest = self.restaurants[self._demand_rng.choice(rest_ids)]
            d_lat = 17.515 + self._demand_rng.uniform(-0.022, 0.022)
            d_lon = 78.625 + self._demand_rng.uniform(-0.022, 0.022)
            if self._demand_rng.random() < self.config.quality_sensitive_share:
                cat = self._demand_rng.choice(sensitive_cats)
            else:
                cat = self._demand_rng.choice(regular_cats)

            base_prep = BASE_PREP_BY_CAT.get(cat, 8.0)
            delay_extra = self._demand_rng.uniform(4.0, 9.0) if self._demand_rng.random() < self.config.kitchen_delay_prob else 0.0
            true_prep = max(2.5, base_prep + self._demand_rng.gauss(0.0, 1.4) + delay_extra)
            true_speed = max(10.0, 24.0 / (self.config.traffic_multiplier * self.config.road_closure_detour_factor) + self._demand_rng.gauss(0.0, 1.8))
            will_cancel = self._demand_rng.random() < self.config.cancellation_prob

            order = SimOrder(
                order_id=oid,
                restaurant_id=rest.restaurant_id,
                pickup_lat=rest.lat,
                pickup_lon=rest.lon,
                delivery_lat=d_lat,
                delivery_lon=d_lon,
                food_category=cat,
                created_at_mins=round(t, 4),
                deadline_mins=round(t + self.config.deadline_slack_mins, 4),
                true_prep_mins=round(true_prep, 3),
                true_transit_speed_kmh=round(true_speed, 3),
            )
            self.orders[oid] = order
            self.schedule(t, "ORDER_ARRIVAL", order_id=oid, restaurant_id=rest.restaurant_id)
            if will_cancel:
                self.schedule(t + self._demand_rng.uniform(0.5, 2.5), "ORDER_CANCELLED", order_id=oid)

        # Periodic dispatch ticks
        tick = self.config.dispatch_interval_mins
        while tick <= self.config.duration_mins + 30.0:
            self.schedule(tick, "DISPATCH_TICK")
            tick += self.config.dispatch_interval_mins

    def _start_prep_or_queue(self, order: SimOrder, rest: SimRestaurant) -> None:
        if rest.active_prep < rest.prep_capacity:
            rest.active_prep += 1
            order.prep_started_at_mins = self.clock_mins
            order.prep_ready_at_mins = self.clock_mins + order.true_prep_mins
            self._transition_order(order, SimOrderState.PREPARING)
            rest.busy_mins += order.true_prep_mins
            self.schedule(order.prep_ready_at_mins, "PREP_COMPLETED", order_id=order.order_id, restaurant_id=rest.restaurant_id)
        else:
            rest.prep_queue.append(order.order_id)
            rest.max_queue_len = max(rest.max_queue_len, len(rest.prep_queue))

    def _travel_mins(self, lat1: float, lon1: float, lat2: float, lon2: float, speed_kmh: float) -> tuple[float, float]:
        dist_km = haversine_km(lat1, lon1, lat2, lon2) * 1.30 * self.config.road_closure_detour_factor
        mins = (dist_km / max(6.0, speed_kmh)) * 60.0
        return dist_km, mins

    def _assign_batch_to_rider(self, rider: SimRider, order_ids: list[str]) -> None:
        # Never reassign already picked-up orders
        valid_oids = [oid for oid in order_ids if self.orders[oid].state in (SimOrderState.ACCEPTED, SimOrderState.PREPARING, SimOrderState.READY)]
        if not valid_oids or rider.state != SimRiderState.AVAILABLE:
            return

        rider.state = SimRiderState.ASSIGNED
        rider.active_order_ids = list(valid_oids)
        for oid in valid_oids:
            o = self.orders[oid]
            o.assigned_rider_id = rider.rider_id
            if o.state in (SimOrderState.ACCEPTED, SimOrderState.PREPARING, SimOrderState.READY):
                # Keep prep progress if still preparing; track assignment via assigned_rider_id
                if o.state == SimOrderState.READY:
                    self._transition_order(o, SimOrderState.ASSIGNED)

        # Simulate multi-stop pickup then drop sequence in virtual time
        cur_t = self.clock_mins
        cur_lat, cur_lon = rider.lat, rider.lon
        total_dist_km = 0.0

        # Visit pickups
        for oid in valid_oids:
            o = self.orders[oid]
            d_km, t_m = self._travel_mins(cur_lat, cur_lon, o.pickup_lat, o.pickup_lon, o.true_transit_speed_kmh)
            total_dist_km += d_km
            cur_t += t_m
            cur_lat, cur_lon = o.pickup_lat, o.pickup_lon
            ready_t = o.prep_ready_at_mins if o.prep_ready_at_mins is not None else (o.created_at_mins + o.true_prep_mins)
            pickup_t = max(cur_t, ready_t) + 1.0
            cur_t = pickup_t
            self.schedule(pickup_t, "PICKUP_COMPLETED", order_id=oid, rider_id=rider.rider_id)

        # Visit drops
        for oid in valid_oids:
            o = self.orders[oid]
            d_km, t_m = self._travel_mins(cur_lat, cur_lon, o.delivery_lat, o.delivery_lon, o.true_transit_speed_kmh)
            total_dist_km += d_km
            cur_t += t_m + 1.0
            cur_lat, cur_lon = o.delivery_lat, o.delivery_lon
            self.schedule(cur_t, "DELIVERY_COMPLETED", order_id=oid, rider_id=rider.rider_id, payload={"drop_lat": cur_lat, "drop_lon": cur_lon})

        rider.travel_distance_km += total_dist_km
        rider.travel_duration_mins += max(0.0, cur_t - self.clock_mins)
        rider.busy_until_mins = cur_t
        self.schedule(cur_t, "RIDER_AVAILABLE", rider_id=rider.rider_id, payload={"lat": cur_lat, "lon": cur_lon})

    def _execute_optimized_route(self, rider: SimRider, route: Any) -> None:
        """Execute an optimizer-generated stop sequence preserving exact pickup/drop order."""
        valid_oids = [oid for oid in route.order_ids if self.orders[oid].state in (SimOrderState.ACCEPTED, SimOrderState.PREPARING, SimOrderState.READY)]
        if not valid_oids or rider.state != SimRiderState.AVAILABLE:
            return

        rider.state = SimRiderState.ASSIGNED
        rider.active_order_ids = list(valid_oids)
        for oid in valid_oids:
            o = self.orders[oid]
            o.assigned_rider_id = rider.rider_id
            if o.state == SimOrderState.READY:
                self._transition_order(o, SimOrderState.ASSIGNED)

        cur_t = self.clock_mins
        cur_lat, cur_lon = rider.lat, rider.lon
        total_dist_km = 0.0
        picked_up_on_route: set[str] = set()

        for stop in route.stops:
            if stop.order_id not in valid_oids:
                continue
            o = self.orders[stop.order_id]
            d_km, t_m = self._travel_mins(cur_lat, cur_lon, stop.lat, stop.lon, o.true_transit_speed_kmh)
            total_dist_km += d_km
            cur_t += t_m
            cur_lat, cur_lon = stop.lat, stop.lon
            if stop.stop_type == "PICKUP":
                ready_t = o.prep_ready_at_mins if o.prep_ready_at_mins is not None else (o.created_at_mins + o.true_prep_mins)
                cur_t = max(cur_t, ready_t) + 1.0
                picked_up_on_route.add(stop.order_id)
                self.schedule(cur_t, "PICKUP_COMPLETED", order_id=stop.order_id, rider_id=rider.rider_id, payload={"lat": cur_lat, "lon": cur_lon})
            elif stop.stop_type == "DROP" and stop.order_id in picked_up_on_route:
                cur_t += 1.0
                self.schedule(cur_t, "DELIVERY_COMPLETED", order_id=stop.order_id, rider_id=rider.rider_id, payload={"drop_lat": cur_lat, "drop_lon": cur_lon})

        rider.travel_distance_km += total_dist_km
        rider.travel_duration_mins += max(0.0, cur_t - self.clock_mins)
        rider.busy_until_mins = cur_t
        self.schedule(cur_t, "RIDER_AVAILABLE", rider_id=rider.rider_id, payload={"lat": cur_lat, "lon": cur_lon})

    def _run_dispatch(self) -> None:
        avail_riders = [r for r in self.riders.values() if r.state == SimRiderState.AVAILABLE]
        pending_orders = [
            o for o in self.orders.values()
            if o.assigned_rider_id is None and o.state in (SimOrderState.PREPARING, SimOrderState.READY)
        ]
        if not avail_riders or not pending_orders:
            return
        time_bucket = int(self.clock_mins // 4)
        sig = (tuple(r.rider_id for r in avail_riders), tuple(o.order_id for o in pending_orders), time_bucket)
        if sig == self._last_dispatch_sig:
            self.adaptive_decisions["skipped_unchanged"] += 1
            return
        self._last_dispatch_sig = sig
        self.replan_count += 1

        # Optional ML predictions for Strategy F and Strategy G (using features strictly available at dispatch time)
        if self.ml_mode is not None and self.strategy in (DispatchStrategy.STRATEGY_F_INTEGRATED_ML, DispatchStrategy.STRATEGY_G_ADAPTIVE):
            t_ml0 = time.perf_counter()
            feats = []
            for o in pending_orders:
                d_km = haversine_km(o.pickup_lat, o.pickup_lon, o.delivery_lat, o.delivery_lon) * 1.30
                feats.append(
                    {
                        "road_distance_km": round(d_km, 3),
                        "rider_to_rest_km": 1.0,
                        "baseline_routing_eta_mins": round((d_km / 22.0) * 60.0 * self.config.traffic_multiplier, 2),
                        "estimated_prep_mins": BASE_PREP_BY_CAT.get(o.food_category, 8.0),
                        "traffic_multiplier": self.config.traffic_multiplier,
                        "batch_size": 1.0,
                        "food_category": o.food_category,
                    }
                )
            preds = ml_inference_service.predict_batch(feats, mode=self.ml_mode)
            self.ml_inference_ms += (time.perf_counter() - t_ml0) * 1000.0
            for o, p in zip(pending_orders, preds):
                o.ml_predicted_eta_mins = p.predicted_eta_mins
                o.ml_eta_lower_mins = p.eta_lower_mins
                o.ml_eta_upper_mins = p.eta_upper_mins
                o.ml_delay_risk_prob = p.delay_risk_prob
                o.ml_fallback_used = p.fallback_used
                if p.fallback_used:
                    self.ml_fallback_count += 1
            pending_orders.sort(key=lambda o: (-o.ml_delay_risk_prob, o.deadline_mins))

        if self.strategy == DispatchStrategy.BASELINE_A_FIRST_AVAILABLE:
            for r, o in zip(avail_riders, pending_orders):
                self._assign_batch_to_rider(r, [o.order_id])
            return

        if self.strategy == DispatchStrategy.BASELINE_B_NEAREST:
            used_r: set[str] = set()
            for o in pending_orders:
                best_r = min(
                    (r for r in avail_riders if r.rider_id not in used_r),
                    key=lambda r: haversine_km(r.lat, r.lon, o.pickup_lat, o.pickup_lon),
                    default=None,
                )
                if best_r is None:
                    break
                used_r.add(best_r.rider_id)
                self._assign_batch_to_rider(best_r, [o.order_id])
            return

        if self.strategy == DispatchStrategy.STRATEGY_C_HUNGARIAN or (
            self.strategy == DispatchStrategy.STRATEGY_G_ADAPTIVE
            and (len(avail_riders) >= len(pending_orders) or len(pending_orders) < 4)
        ):
            if self.strategy == DispatchStrategy.STRATEGY_G_ADAPTIVE:
                self.adaptive_decisions["hungarian"] += 1
                self.adaptive_reasons.append(f"t={self.clock_mins:.1f}m: hungarian (riders={len(avail_riders)} >= pending={len(pending_orders)} or <4)")
            t_s0 = time.perf_counter()
            mat = [
                [
                    max(
                        0.0,
                        haversine_km(r.lat, r.lon, o.pickup_lat, o.pickup_lon) * 3.0
                        - (self.clock_mins - o.created_at_mins) * 0.12
                        - (o.ml_delay_risk_prob * 1.5 if self.strategy == DispatchStrategy.STRATEGY_G_ADAPTIVE else 0.0),
                    )
                    for o in pending_orders
                ]
                for r in avail_riders
            ]
            pairs, _ = solve_assignment(mat, solver_backend=getattr(self, "hungarian_solver_backend", "auto"))
            dt_ms = (time.perf_counter() - t_s0) * 1000.0
            self.solver_invocations += 1
            self.total_solver_ms += dt_ms
            self.hungarian_invocations += 1
            self.hungarian_ms += dt_ms
            for r_idx, o_idx in pairs:
                self._assign_batch_to_rider(avail_riders[r_idx], [pending_orders[o_idx].order_id])
            return

        # Strategies D, E, F, and G (rider shortage / high-demand batching)
        if self.strategy == DispatchStrategy.STRATEGY_G_ADAPTIVE:
            self.adaptive_decisions["quality_batch"] += 1
            self.adaptive_reasons.append(f"t={self.clock_mins:.1f}m: quality_batch (riders={len(avail_riders)} < pending={len(pending_orders)})")
        b_riders = [BatchRider(r.rider_id, r.lat, r.lon, r.capacity) for r in avail_riders]
        b_orders = [
            BatchOrder(
                o.order_id,
                o.pickup_lat,
                o.pickup_lon,
                o.delivery_lat,
                o.delivery_lon,
                prep_ready_mins=max(0.0, (o.created_at_mins + BASE_PREP_BY_CAT.get(o.food_category, 8.0)) - self.clock_mins),
                deadline_mins=max(1.0, o.deadline_mins - self.clock_mins),
            )
            for o in pending_orders[:40]
        ]
        t_s0 = time.perf_counter()
        self.solver_invocations += 1
        n_batch_orders = len(b_orders)
        solver_budget = 0.05 if n_batch_orders > 25 else (0.10 if n_batch_orders > 12 else 0.20)
        has_urgent = any((o.deadline_mins - self.clock_mins) <= 15.0 for o in pending_orders[:40])
        last_ot_clock = getattr(self, "_last_ortools_clock", -999.0)
        ortools_sig = (tuple(r.rider_id for r in b_riders), tuple(o.order_id for o in b_orders))
        last_ot_sig = getattr(self, "_last_ortools_sig", None)
        max_ot_ms = getattr(self, "max_ortools_cumulative_ms", 15000.0)
        debounce_mins = getattr(self, "ortools_debounce_mins", 4.0)

        use_greedy_fallback = (
            self.strategy == DispatchStrategy.STRATEGY_D_BATCHING
            or self.ortools_ms >= max_ot_ms
            or (
                self.strategy == DispatchStrategy.STRATEGY_G_ADAPTIVE
                and (not has_urgent)
                and (ortools_sig == last_ot_sig or (self.clock_mins - last_ot_clock) < debounce_mins)
            )
        )
        if use_greedy_fallback:
            if self.strategy != DispatchStrategy.STRATEGY_D_BATCHING:
                self.ortools_fallback_count = getattr(self, "ortools_fallback_count", 0) + 1
            res = optimize_batches(b_riders, b_orders, strategy=BatchingStrategy.GREEDY_BATCHING, time_limit_seconds=solver_budget)
            dt_ms = (time.perf_counter() - t_s0) * 1000.0
            self.total_solver_ms += dt_ms
            for rt in res.routes:
                self._execute_optimized_route(self.riders[rt.rider_id], rt)
        else:
            self._last_ortools_clock = self.clock_mins
            self._last_ortools_sig = ortools_sig
            cat_map = {o.order_id: o.food_category for o in pending_orders[:40]}
            res = optimize_batches_quality_aware(b_riders, b_orders, cat_map, profile=MultiObjectiveProfile.QUALITY, time_limit_seconds=solver_budget)
            dt_ms = (time.perf_counter() - t_s0) * 1000.0
            self.total_solver_ms += dt_ms
            self.ortools_invocations += 1
            self.ortools_ms += dt_ms
            for rt in res["routes"]:
                self._execute_optimized_route(self.riders[rt.rider_id], rt)

    def initialize_once(self) -> None:
        if not self._initialized:
            self._initialize_world()
            self._initialized = True
            self.lifecycle_state = SimLifecycleState.RUNNING

    def step_batch(self, max_steps: int = 50, *, max_events: int = 100_000) -> int:
        """Process up to max_steps events without clearing state, supporting pause/resume."""
        self.initialize_once()
        if self._paused or self._stopped or self._cancelled:
            return 0
        self.lifecycle_state = SimLifecycleState.RUNNING
        processed_here = 0
        while self._heap and not self._paused and not self._stopped and not self._cancelled and self.events_processed < max_events and processed_here < max_steps:
            ts, _, ev = heapq.heappop(self._heap)
            if ev.cancelled:
                continue
            self.clock_mins = ts
            self.events_processed += 1
            processed_here += 1

            if self.record_events:
                self.event_log.append(
                    {
                        "seq": ev.seq,
                        "ts_mins": round(ts, 4),
                        "event_type": ev.event_type,
                        "order_id": ev.order_id,
                        "rider_id": ev.rider_id,
                        "restaurant_id": ev.restaurant_id,
                        "lat": ev.payload.get("lat") or ev.payload.get("drop_lat"),
                        "lon": ev.payload.get("lon") or ev.payload.get("drop_lon"),
                    }
                )

            if ev.event_type == "ORDER_ARRIVAL":
                o = self.orders[ev.order_id]  # type: ignore[index]
                self._transition_order(o, SimOrderState.ACCEPTED)
                self._start_prep_or_queue(o, self.restaurants[o.restaurant_id])
            elif ev.event_type == "ORDER_CANCELLED":
                o = self.orders[ev.order_id]  # type: ignore[index]
                if o.state in (SimOrderState.CREATED, SimOrderState.ACCEPTED, SimOrderState.PREPARING, SimOrderState.READY):
                    self._transition_order(o, SimOrderState.CANCELLED)
            elif ev.event_type == "PREP_COMPLETED":
                o = self.orders[ev.order_id]  # type: ignore[index]
                rest = self.restaurants[o.restaurant_id]
                rest.active_prep = max(0, rest.active_prep - 1)
                if o.state == SimOrderState.PREPARING:
                    o.prep_ready_at_mins = self.clock_mins
                    self._transition_order(o, SimOrderState.READY)
                if rest.prep_queue:
                    next_oid = rest.prep_queue.pop(0)
                    next_o = self.orders[next_oid]
                    if next_o.state != SimOrderState.CANCELLED:
                        self._start_prep_or_queue(next_o, rest)
            elif ev.event_type == "DISPATCH_TICK":
                self._run_dispatch()
            elif ev.event_type == "PICKUP_COMPLETED":
                o = self.orders[ev.order_id]  # type: ignore[index]
                if o.state != SimOrderState.CANCELLED:
                    o.picked_up_at_mins = self.clock_mins
                    if o.state in (SimOrderState.ACCEPTED, SimOrderState.PREPARING, SimOrderState.READY, SimOrderState.ASSIGNED):
                        o.state = SimOrderState.PICKED_UP
            elif ev.event_type == "DELIVERY_COMPLETED":
                o = self.orders[ev.order_id]  # type: ignore[index]
                if o.state != SimOrderState.CANCELLED:
                    o.delivered_at_mins = self.clock_mins
                    o.state = SimOrderState.DELIVERED
                    if o.assigned_rider_id and o.assigned_rider_id in self.riders:
                        self.riders[o.assigned_rider_id].completed_orders += 1
                    prep_ready = o.prep_ready_at_mins or (o.created_at_mins + o.true_prep_mins)
                    picked = o.picked_up_at_mins or prep_ready
                    wait_m = max(0.0, picked - prep_ready)
                    transit_m = max(0.0, self.clock_mins - picked)
                    qa = assess_order_quality(o.order_id, o.food_category, post_ready_wait_mins=wait_m, transit_mins=transit_m)
                    o.delivery_quality = qa.quality_at_delivery
                    o.quality_violated = qa.threshold_violated
            elif ev.event_type == "RIDER_AVAILABLE":
                r = self.riders[ev.rider_id]  # type: ignore[index]
                r.lat = float(ev.payload.get("lat", r.lat))
                r.lon = float(ev.payload.get("lon", r.lon))
                r.active_order_ids = []
                r.state = SimRiderState.AVAILABLE

        if not self._heap and not self._stopped and not self._cancelled and not self._paused:
            self.lifecycle_state = SimLifecycleState.COMPLETED
        return processed_here

    def run(self, *, max_events: int = 100_000) -> dict[str, Any]:
        """Execute discrete-event simulation to completion (or pause) and return structured metrics."""
        t_wall0 = time.perf_counter()
        tracemalloc.start()
        while not self._paused and not self._stopped and not self._cancelled and self.lifecycle_state != SimLifecycleState.COMPLETED and self.events_processed < max_events:
            n = self.step_batch(max_steps=500, max_events=max_events)
            if n == 0:
                break
        _, peak_mem_bytes = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        wall_ms = round((time.perf_counter() - t_wall0) * 1000.0, 3)
        return self.compute_metrics(wall_ms=wall_ms, peak_memory_kib=round(peak_mem_bytes / 1024.0, 2))

    def compute_metrics(self, *, wall_ms: float = 0.0, peak_memory_kib: float = 0.0) -> dict[str, Any]:
        delivered = [o for o in self.orders.values() if o.state == SimOrderState.DELIVERED and o.delivered_at_mins is not None]
        cancelled = [o for o in self.orders.values() if o.state == SimOrderState.CANCELLED]
        unassigned = [o for o in self.orders.values() if o.state not in (SimOrderState.DELIVERED, SimOrderState.CANCELLED)]

        deliv_times = [float(o.delivered_at_mins - o.created_at_mins) for o in delivered if o.delivered_at_mins is not None]
        on_time = [o for o in delivered if o.delivered_at_mins is not None and o.delivered_at_mins <= o.deadline_mins]
        q_scores = [o.delivery_quality for o in delivered if o.delivery_quality is not None]
        q_viols = sum(1 for o in delivered if o.quality_violated)

        ml_errs = [
            abs(o.ml_predicted_eta_mins - (o.delivered_at_mins - o.created_at_mins))
            for o in delivered
            if o.ml_predicted_eta_mins is not None and o.delivered_at_mins is not None
        ]
        ml_cov = [
            1 if (o.ml_eta_lower_mins <= (o.delivered_at_mins - o.created_at_mins) <= o.ml_eta_upper_mins) else 0
            for o in delivered
            if o.ml_eta_lower_mins is not None and o.ml_eta_upper_mins is not None and o.delivered_at_mins is not None
        ]

        total_rider_busy = sum(r.travel_duration_mins for r in self.riders.values())
        total_rider_cap_time = max(1.0, len(self.riders) * max(1.0, self.clock_mins))
        total_dist_km = sum(r.travel_distance_km for r in self.riders.values())

        deliv_sorted = sorted(deliv_times)
        p95_deliv = deliv_sorted[min(len(deliv_sorted) - 1, max(0, math.ceil(0.95 * len(deliv_sorted)) - 1))] if deliv_sorted else 0.0

        eligible_orders = max(0, len(self.orders) - len(cancelled))
        ml_signed_errs = [
            (o.ml_predicted_eta_mins - (o.delivered_at_mins - o.created_at_mins))
            for o in delivered
            if o.ml_predicted_eta_mins is not None and o.delivered_at_mins is not None
        ]
        summary = {
            "scenario_id": self.config.scenario_id,
            "strategy": self.strategy.value,
            "seed": self.config.seed,
            "simulated_clock_mins": round(self.clock_mins, 2),
            "orders_generated": len(self.orders),
            "orders_eligible": eligible_orders,
            "orders_delivered": len(delivered),
            "orders_cancelled": len(cancelled),
            "orders_unassigned": len(unassigned),
            "completion_rate": round(len(delivered) / max(1, eligible_orders), 4),
            "completion_rate_eligible": round(len(delivered) / max(1, eligible_orders), 4),
            "completion_rate_generated": round(len(delivered) / max(1, len(self.orders)), 4),
            "mean_delivery_mins": round(statistics.mean(deliv_times), 3) if deliv_times else 0.0,
            "median_delivery_mins": round(statistics.median(deliv_times), 3) if deliv_times else 0.0,
            "p95_delivery_mins": round(p95_deliv, 3),
            "on_time_rate": round(len(on_time) / max(1, len(delivered)), 4),
            "rider_utilization": round(min(1.0, total_rider_busy / total_rider_cap_time), 4),
            "total_distance_km": round(total_dist_km, 3),
            "distance_per_delivered_order_km": round(total_dist_km / max(1, len(delivered)), 3),
            "mean_delivery_quality": round(statistics.mean(q_scores), 4) if q_scores else 0.0,
            "quality_violations": q_viols,
            "ml_mae_mins": round(statistics.mean(ml_errs), 3) if ml_errs else None,
            "ml_mean_signed_error_mins": round(statistics.mean(ml_signed_errs), 3) if ml_signed_errs else None,
            "ml_interval_coverage": round(statistics.mean(ml_cov), 4) if ml_cov else None,
            "replan_count": self.replan_count,
            "solver_invocations": self.solver_invocations,
            "total_solver_ms": round(self.total_solver_ms, 2),
            "ortools_invocations": self.ortools_invocations,
            "ortools_ms": round(self.ortools_ms, 2),
            "hungarian_invocations": self.hungarian_invocations,
            "hungarian_ms": round(self.hungarian_ms, 2),
            "ml_inference_ms": round(self.ml_inference_ms, 2),
            "ml_fallback_count": self.ml_fallback_count,
            "adaptive_decisions": dict(self.adaptive_decisions),
            "lifecycle_state": self.lifecycle_state.value,
            "events_processed": self.events_processed,
            "wall_clock_ms": wall_ms,
            "events_per_sec": round(self.events_processed / max(0.001, wall_ms / 1000.0), 1),
            "peak_memory_kib": peak_memory_kib,
        }
        deterministic_keys = {
            k: v
            for k, v in summary.items()
            if k not in ("wall_clock_ms", "events_per_sec", "peak_memory_kib", "total_solver_ms", "ortools_ms", "hungarian_ms", "ml_inference_ms")
        }
        summary["result_checksum"] = hashlib.sha256(json.dumps(deterministic_keys, sort_keys=True).encode("utf-8")).hexdigest()[:16]
        # Workload fingerprint for paired-seed verification (depends only on generated orders)
        wf = hashlib.sha256(
            json.dumps([(o.order_id, o.restaurant_id, o.food_category, o.created_at_mins) for o in self.orders.values()]).encode("utf-8")
        ).hexdigest()[:12]
        summary["workload_fingerprint"] = wf
        return summary


def run_monte_carlo_comparison(
    scenario_id: str,
    strategies: list[DispatchStrategy],
    *,
    seeds: list[int] | None = None,
    ml_mode: Optional[ETAPredictionMode] = ETAPredictionMode.AUTO,
) -> dict[str, Any]:
    """Run paired-seed Monte Carlo comparison across strategies on identical demand streams."""
    base_cfg = SCENARIO_LIBRARY[scenario_id]
    run_seeds = seeds or [base_cfg.seed + i for i in range(5)]
    out: dict[str, Any] = {"scenario_id": scenario_id, "seeds": run_seeds, "strategies": {}, "raw_runs": []}
    for strat in strategies:
        runs = []
        for s in run_seeds:
            cfg = ScenarioConfig(**{**asdict(base_cfg), "seed": s})
            sim = DiscreteEventSimulator(cfg, strategy=strat, record_events=False, ml_mode=ml_mode)
            r = sim.run()
            runs.append(r)
            out["raw_runs"].append(r)
        out["strategies"][strat.value] = {
            "mean_completion_rate": round(statistics.mean(r["completion_rate_eligible"] for r in runs), 4),
            "mean_completion_rate_generated": round(statistics.mean(r["completion_rate_generated"] for r in runs), 4),
            "mean_delivery_mins": round(statistics.mean(r["mean_delivery_mins"] for r in runs), 3),
            "std_delivery_mins": round(statistics.stdev(r["mean_delivery_mins"] for r in runs), 3) if len(runs) > 1 else 0.0,
            "mean_on_time_rate": round(statistics.mean(r["on_time_rate"] for r in runs), 4),
            "mean_quality": round(statistics.mean(r["mean_delivery_quality"] for r in runs), 4),
            "mean_distance_km": round(statistics.mean(r["total_distance_km"] for r in runs), 3),
            "mean_distance_per_order_km": round(statistics.mean(r["distance_per_delivered_order_km"] for r in runs), 3),
            "mean_ortools_invocations": round(statistics.mean(r["ortools_invocations"] for r in runs), 2),
            "mean_ortools_ms": round(statistics.mean(r["ortools_ms"] for r in runs), 2),
            "mean_hungarian_invocations": round(statistics.mean(r["hungarian_invocations"] for r in runs), 2),
            "mean_ml_inference_ms": round(statistics.mean(r["ml_inference_ms"] for r in runs), 2),
            "mean_wall_ms": round(statistics.mean(r["wall_clock_ms"] for r in runs), 2),
            "adaptive_hungarian_total": sum(r["adaptive_decisions"]["hungarian"] for r in runs),
            "adaptive_quality_batch_total": sum(r["adaptive_decisions"]["quality_batch"] for r in runs),
            "adaptive_skipped_total": sum(r["adaptive_decisions"]["skipped_unchanged"] for r in runs),
        }
    return out

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timedelta, tzinfo
from typing import Any, Optional

from config import IST_TZ
from core.geography import (
    compute_bearing,
    haversine_km,
    match_pickup_and_dropoff,
)
from models.responses import AlgorithmMode, OrderState, RiderState
from sim.fixtures import build_interpolated_route, resolve_demo_fixture_route

DEFAULT_BASE_SPEED_KMH = 24.0
DEFAULT_BUFFER_MINS = 2.0
DEFAULT_APPROACH_MINS = 1.0
MAX_POOL_SIZE = 3
POOL_MIN_FRESHNESS_MINS = 20.0
POOL_MAX_PICKUP_DELTA_KM = 0.35
POOL_MAX_DROP_DELTA_KM = 0.50
GBFS_ACTIVE_ORDER_THRESHOLD = 4


class NotFoundError(Exception):
    """Raised when a requested rider_id or order_id does not exist."""


class ConflictError(Exception):
    """Raised on stale route_version or invalid state transitions."""


class ValidationDomainError(Exception):
    """Raised when domain-level input constraints fail."""


def _compute_segment_metrics(
    route_coords: list[list[float]],
    segment_distances_m: Optional[list[float]] = None,
    segment_durations_s: Optional[list[float]] = None,
) -> tuple[list[float], list[float]]:
    expected = len(route_coords) - 1
    if (
        segment_distances_m is not None
        and segment_durations_s is not None
        and len(segment_distances_m) == expected
        and len(segment_durations_s) == expected
    ):
        return [float(d) for d in segment_distances_m], [float(t) for t in segment_durations_s]

    dists_m = [
        round(
            haversine_km(
                route_coords[i][0],
                route_coords[i][1],
                route_coords[i + 1][0],
                route_coords[i + 1][1],
            )
            * 1000.0,
            2,
        )
        for i in range(expected)
    ]
    durs_s = [round(d / (DEFAULT_BASE_SPEED_KMH / 3.6), 2) for d in dists_m]
    return dists_m, durs_s


@dataclass
class OrderRecord:
    order_id: str
    restaurant: str
    food_item: str
    location: str
    state: OrderState
    route_coords: list[list[float]]
    segment_distances_m: list[float]
    segment_durations_s: list[float]
    created_at: datetime
    kot_trigger_dt: datetime
    target_time: Optional[datetime]
    kot_fired: bool
    kpt_total_mins: float
    kpt_remaining_mins: float
    freshness_limit_mins: float
    freshness_remaining_mins: float
    rider_id: Optional[str] = None
    live_eta_mins: float = 0.0
    g_cost: float = 0.0
    h_cost: float = 0.0
    is_pooled: bool = False

    def to_dict(self) -> dict[str, Any]:
        return {
            "order_id": self.order_id,
            "rider_id": self.rider_id,
            "restaurant": self.restaurant,
            "food_item": self.food_item,
            "location": self.location,
            "restaurant_coords": list(self.route_coords[0]),
            "drop_coords": list(self.route_coords[-1]),
            "state": self.state.value,
            "created_at": self.created_at.isoformat(),
            "target_time": self.target_time.isoformat() if self.target_time else None,
            "kot_trigger_time": self.kot_trigger_dt.isoformat(),
            "kot_fired": self.kot_fired,
            "kpt_remaining_mins": round(self.kpt_remaining_mins, 2),
            "live_eta_mins": round(self.live_eta_mins, 2),
            "freshness_limit_mins": round(self.freshness_limit_mins, 2),
            "freshness_remaining_mins": round(self.freshness_remaining_mins, 2),
            # Phase 2: Gemini / Live-Pulse review scoring remains unimplemented (Phase 3)
            "live_pulse_score": None,
            "review_tags": [],
            "is_pooled": self.is_pooled,
        }


@dataclass
class RiderRecord:
    rider_id: str
    lat: float
    lon: float
    bearing: float = 0.0
    speed_kmh: float = DEFAULT_BASE_SPEED_KMH
    state: RiderState = RiderState.IDLE
    route_version: int = 0
    route_coords: list[list[float]] = field(default_factory=list)
    segment_distances_m: list[float] = field(default_factory=list)
    segment_durations_s: list[float] = field(default_factory=list)
    segment_traffic_multipliers: list[float] = field(default_factory=list)
    current_segment_idx: int = 0
    segment_progress: float = 0.0
    pooled_order_ids: list[str] = field(default_factory=list)
    live_eta_mins: float = 0.0
    g_cost: float = 0.0
    h_cost: float = 0.0
    pickup_approach_mins: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "rider_id": self.rider_id,
            "lat": round(self.lat, 6),
            "lon": round(self.lon, 6),
            "bearing": round(self.bearing, 2),
            "speed_kmh": round(self.speed_kmh, 2),
            "state": self.state.value,
            "route_version": self.route_version,
            "route_coords": [list(pt) for pt in self.route_coords],
            "segment_traffic_multipliers": [
                round(m, 2) for m in self.segment_traffic_multipliers
            ],
            "current_segment_idx": self.current_segment_idx,
            "segment_progress": round(self.segment_progress, 4),
            "pooled_order_ids": list(self.pooled_order_ids),
            "live_eta_mins": round(self.live_eta_mins, 2),
            "g_cost": round(self.g_cost, 3),
            "h_cost": round(self.h_cost, 3),
        }


class SimulationEngine:
    """
    Async-safe discrete-time campus delivery state machine (Phase 2: real-world OSRM segments).

    Note on active_algorithm:
    Genuine A*, GBFS, and road-graph extraction belong to Phase 3. In Phase 2,
    active_algorithm remains the contract mode indicator toggled by active order density.
    """

    def __init__(
        self,
        time_scale: float = 10.0,
        demo_mode: bool = False,
        timezone: tzinfo = IST_TZ,
    ) -> None:
        self.time_scale = time_scale
        self.demo_mode = demo_mode
        self.timezone = timezone
        self.lock = asyncio.Lock()
        self.running: bool = True
        self.sim_clock: datetime = datetime.now(self.timezone)
        self.active_algorithm: AlgorithmMode = AlgorithmMode.A_STAR
        self.orders: dict[str, OrderRecord] = {}
        self.riders: dict[str, RiderRecord] = {}
        self._order_seq = 100
        self._rider_seq = 0
        self._seed_initial_riders()

    def _seed_initial_riders(self) -> None:
        for _ in range(2):
            self._create_rider(17.5205, 78.6312)

    def _create_rider(self, lat: float, lon: float) -> RiderRecord:
        self._rider_seq += 1
        rider_id = f"R{self._rider_seq}"
        rider = RiderRecord(rider_id=rider_id, lat=lat, lon=lon)
        self.riders[rider_id] = rider
        return rider

    def _active_order_count(self) -> int:
        return sum(1 for order in self.orders.values() if order.state != OrderState.DELIVERED)

    def _update_active_algorithm(self) -> None:
        if self._active_order_count() >= GBFS_ACTIVE_ORDER_THRESHOLD:
            self.active_algorithm = AlgorithmMode.GREEDY_BEST_FIRST
        else:
            self.active_algorithm = AlgorithmMode.A_STAR

    def _compute_kot_trigger(
        self,
        target_dt: datetime,
        kpt_mins: float,
        transit_mins: float,
        buffer_mins: float = DEFAULT_BUFFER_MINS,
    ) -> datetime:
        """Reverse-schedule KOT trigger: T_target - (KPT + Transit + Buffer)."""
        lead_mins = max(0.0, kpt_mins + transit_mins + buffer_mins)
        return target_dt - timedelta(minutes=lead_mins)

    def _routes_compatible_for_provisional_pooling(
        self, order: OrderRecord, rider: RiderRecord
    ) -> bool:
        if order.freshness_limit_mins < POOL_MIN_FRESHNESS_MINS:
            return False
        if not rider.route_coords:
            return False
        if not all(
            oid in self.orders
            and self.orders[oid].freshness_limit_mins >= POOL_MIN_FRESHNESS_MINS
            and self.orders[oid].state != OrderState.DELIVERED
            for oid in rider.pooled_order_ids
        ):
            return False

        return match_pickup_and_dropoff(
            order.route_coords[0],
            order.route_coords[-1],
            rider.route_coords[0],
            rider.route_coords[-1],
            max_pickup_km=POOL_MAX_PICKUP_DELTA_KM,
            max_drop_km=POOL_MAX_DROP_DELTA_KM,
        )

    def _assign_or_pool_rider(self, order: OrderRecord) -> RiderRecord:
        self._update_active_algorithm()

        chosen_rider: Optional[RiderRecord] = None
        for rider in self.riders.values():
            if rider.state not in (
                RiderState.EN_ROUTE_TO_PICKUP,
                RiderState.RIDER_WAITING_AT_RESTAURANT,
            ):
                continue
            if not (1 <= len(rider.pooled_order_ids) < MAX_POOL_SIZE):
                continue
            if self._routes_compatible_for_provisional_pooling(order, rider):
                chosen_rider = rider
                break

        if chosen_rider is not None:
            chosen_rider.pooled_order_ids.append(order.order_id)
            order.rider_id = chosen_rider.rider_id
            for oid in chosen_rider.pooled_order_ids:
                self.orders[oid].is_pooled = len(chosen_rider.pooled_order_ids) > 1
            if chosen_rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
            return chosen_rider

        for rider in self.riders.values():
            if rider.state == RiderState.IDLE and not rider.pooled_order_ids:
                chosen_rider = rider
                break

        if chosen_rider is None:
            start_pt = order.route_coords[0]
            chosen_rider = self._create_rider(start_pt[0], start_pt[1])

        chosen_rider.pooled_order_ids = [order.order_id]
        chosen_rider.route_coords = [list(pt) for pt in order.route_coords]
        chosen_rider.segment_distances_m = list(order.segment_distances_m)
        chosen_rider.segment_durations_s = list(order.segment_durations_s)
        chosen_rider.route_version += 1
        chosen_rider.current_segment_idx = 0
        chosen_rider.segment_progress = 0.0
        chosen_rider.segment_traffic_multipliers = [1.0] * (
            len(chosen_rider.route_coords) - 1
        )
        chosen_rider.lat = chosen_rider.route_coords[0][0]
        chosen_rider.lon = chosen_rider.route_coords[0][1]
        chosen_rider.bearing = compute_bearing(
            chosen_rider.route_coords[0][0],
            chosen_rider.route_coords[0][1],
            chosen_rider.route_coords[1][0],
            chosen_rider.route_coords[1][1],
        )
        total_dist_km = sum(chosen_rider.segment_distances_m) / 1000.0
        total_dur_hr = sum(chosen_rider.segment_durations_s) / 3600.0
        chosen_rider.speed_kmh = (
            round(total_dist_km / total_dur_hr, 2) if total_dur_hr > 0 else DEFAULT_BASE_SPEED_KMH
        )
        chosen_rider.state = RiderState.EN_ROUTE_TO_PICKUP
        chosen_rider.pickup_approach_mins = DEFAULT_APPROACH_MINS
        order.rider_id = chosen_rider.rider_id
        order.is_pooled = False
        return chosen_rider

    def _calculate_piecewise_eta(
        self, order: OrderRecord, rider: Optional[RiderRecord]
    ) -> tuple[float, float, float]:
        total_km = sum(order.segment_distances_m) / 1000.0
        if order.state == OrderState.DELIVERED:
            return 0.0, total_km, 0.0

        start_idx = 0
        prog = 0.0
        if order.state == OrderState.OUT_FOR_DELIVERY and rider is not None:
            start_idx = min(rider.current_segment_idx, max(0, len(order.route_coords) - 1))
            prog = max(0.0, min(1.0, rider.segment_progress))

        remaining_km = 0.0
        transit_mins = 0.0
        for idx in range(start_idx, len(order.segment_distances_m)):
            seg_km = order.segment_distances_m[idx] / 1000.0
            seg_base_mins = order.segment_durations_s[idx] / 60.0
            if order.state == OrderState.OUT_FOR_DELIVERY and idx == start_idx:
                seg_km *= 1.0 - prog
                seg_base_mins *= 1.0 - prog

            traffic_mult = 1.0
            if rider is not None and idx < len(rider.segment_traffic_multipliers):
                traffic_mult = max(1.0, rider.segment_traffic_multipliers[idx])

            remaining_km += seg_km
            transit_mins += seg_base_mins * traffic_mult

        g_cost_km = (
            max(0.0, total_km - remaining_km)
            if order.state == OrderState.OUT_FOR_DELIVERY
            else 0.0
        )

        if order.state == OrderState.SCHEDULED_HOLD:
            hold_mins = max(
                0.0, (order.kot_trigger_dt - self.sim_clock).total_seconds() / 60.0
            )
            live_eta_mins = hold_mins + order.kpt_remaining_mins + transit_mins
        elif order.state == OrderState.KOT_FIRED_PREPARING:
            approach_mins = (
                rider.pickup_approach_mins if rider is not None else DEFAULT_APPROACH_MINS
            )
            live_eta_mins = max(order.kpt_remaining_mins, approach_mins) + transit_mins
        elif order.state == OrderState.RIDER_WAITING_AT_RESTAURANT:
            live_eta_mins = order.kpt_remaining_mins + transit_mins
        else:  # OUT_FOR_DELIVERY
            live_eta_mins = transit_mins

        freshness_penalty = max(0.0, live_eta_mins - order.freshness_remaining_mins)
        h_cost = (1.0 * remaining_km) + (5.0 * freshness_penalty)
        return live_eta_mins, g_cost_km, h_cost

    def _refresh_all_metrics(self) -> None:
        for order in self.orders.values():
            rider = self.riders.get(order.rider_id) if order.rider_id else None
            live_eta, g_cost, h_cost = self._calculate_piecewise_eta(order, rider)
            order.live_eta_mins = live_eta
            order.g_cost = g_cost
            order.h_cost = h_cost

        for rider in self.riders.values():
            if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
                rider.live_eta_mins = 0.0
                rider.g_cost = 0.0
                rider.h_cost = 0.0
                continue
            active_batch = [
                self.orders[oid]
                for oid in rider.pooled_order_ids
                if oid in self.orders and self.orders[oid].state != OrderState.DELIVERED
            ]
            if active_batch:
                rider.live_eta_mins = max(o.live_eta_mins for o in active_batch)
                rider.g_cost = max(o.g_cost for o in active_batch)
                rider.h_cost = max(o.h_cost for o in active_batch)
            else:
                rider.live_eta_mins = 0.0
                rider.g_cost = 0.0
                rider.h_cost = 0.0

    def _resolve_order_geometry_and_defaults(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        restaurant_coords: Optional[list[float]],
        drop_coords: Optional[list[float]],
        route_coords: Optional[list[list[float]]],
        kpt_mins: Optional[float],
        freshness_limit_mins: Optional[float],
    ) -> tuple[list[list[float]], float, float]:
        if route_coords is not None:
            resolved_route = [list(pt) for pt in route_coords]
            default_kpt, default_freshness = 8.0, 25.0
        elif restaurant_coords is not None and drop_coords is not None:
            resolved_route = build_interpolated_route(restaurant_coords, drop_coords, steps=4)
            default_kpt, default_freshness = 8.0, 25.0
        elif self.demo_mode:
            resolved_route, default_kpt, default_freshness = resolve_demo_fixture_route(
                restaurant, location, food_item
            )
        else:
            raise ValidationDomainError(
                "Grounded route_coords are required when OFFLINE_DEMO_MODE is disabled"
            )

        resolved_kpt = kpt_mins if kpt_mins is not None else default_kpt
        resolved_freshness = (
            freshness_limit_mins if freshness_limit_mins is not None else default_freshness
        )
        return resolved_route, resolved_kpt, resolved_freshness

    async def create_order(
        self,
        restaurant: str,
        food_item: str,
        location: str,
        target_time: Optional[datetime] = None,
        restaurant_coords: Optional[list[float]] = None,
        drop_coords: Optional[list[float]] = None,
        route_coords: Optional[list[list[float]]] = None,
        segment_distances_m: Optional[list[float]] = None,
        segment_durations_s: Optional[list[float]] = None,
        kpt_mins: Optional[float] = None,
        freshness_limit_mins: Optional[float] = None,
        buffer_mins: float = DEFAULT_BUFFER_MINS,
    ) -> dict[str, Any]:
        async with self.lock:
            resolved_route, resolved_kpt, resolved_freshness = (
                self._resolve_order_geometry_and_defaults(
                    restaurant=restaurant,
                    food_item=food_item,
                    location=location,
                    restaurant_coords=restaurant_coords,
                    drop_coords=drop_coords,
                    route_coords=route_coords,
                    kpt_mins=kpt_mins,
                    freshness_limit_mins=freshness_limit_mins,
                )
            )
            seg_dists_m, seg_durs_s = _compute_segment_metrics(
                resolved_route, segment_distances_m, segment_durations_s
            )

            target_dt: Optional[datetime] = None
            if target_time is not None:
                target_dt = target_time.astimezone(self.timezone)
                if target_dt <= self.sim_clock:
                    raise ValidationDomainError(
                        "target_time must be strictly in the future relative to sim_time"
                    )

            self._order_seq += 1
            order_id = f"ORD_{self._order_seq}"

            transit_mins = sum(seg_durs_s) / 60.0
            if target_dt is not None:
                kot_trigger_dt = self._compute_kot_trigger(
                    target_dt, resolved_kpt, transit_mins, buffer_mins
                )
            else:
                kot_trigger_dt = self.sim_clock

            should_hold = target_dt is not None and kot_trigger_dt > self.sim_clock
            initial_state = (
                OrderState.SCHEDULED_HOLD if should_hold else OrderState.KOT_FIRED_PREPARING
            )

            order = OrderRecord(
                order_id=order_id,
                restaurant=restaurant,
                food_item=food_item,
                location=location,
                state=initial_state,
                route_coords=resolved_route,
                segment_distances_m=seg_dists_m,
                segment_durations_s=seg_durs_s,
                created_at=self.sim_clock,
                kot_trigger_dt=kot_trigger_dt,
                target_time=target_dt,
                kot_fired=not should_hold,
                kpt_total_mins=max(0.0, resolved_kpt),
                kpt_remaining_mins=max(0.0, resolved_kpt),
                freshness_limit_mins=resolved_freshness,
                freshness_remaining_mins=resolved_freshness,
            )
            self.orders[order_id] = order

            if initial_state == OrderState.KOT_FIRED_PREPARING:
                self._assign_or_pool_rider(order)

            self._update_active_algorithm()
            self._refresh_all_metrics()
            return order.to_dict()

    async def step(self, real_dt_seconds: float = 1.0) -> None:
        async with self.lock:
            sim_dt_seconds = real_dt_seconds * self.time_scale
            sim_dt_mins = sim_dt_seconds / 60.0
            self.sim_clock += timedelta(seconds=sim_dt_seconds)

            # 1. Release pre-scheduled orders whose KOT trigger time has arrived
            for order in self.orders.values():
                if (
                    order.state == OrderState.SCHEDULED_HOLD
                    and self.sim_clock >= order.kot_trigger_dt
                ):
                    order.state = OrderState.KOT_FIRED_PREPARING
                    order.kot_fired = True
                    self._assign_or_pool_rider(order)

            # 2. Advance kitchen preparation and rider pickup approach
            for rider in self.riders.values():
                if rider.state == RiderState.IDLE or not rider.pooled_order_ids:
                    continue

                if rider.state in (
                    RiderState.EN_ROUTE_TO_PICKUP,
                    RiderState.RIDER_WAITING_AT_RESTAURANT,
                ):
                    if rider.pickup_approach_mins > 0.0:
                        rider.pickup_approach_mins = max(
                            0.0, rider.pickup_approach_mins - sim_dt_mins
                        )

                    batch_orders = [
                        self.orders[oid]
                        for oid in rider.pooled_order_ids
                        if oid in self.orders and self.orders[oid].state != OrderState.DELIVERED
                    ]
                    for order in batch_orders:
                        if order.kpt_remaining_mins > 0.0:
                            order.kpt_remaining_mins = max(
                                0.0, order.kpt_remaining_mins - sim_dt_mins
                            )
                        if rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                            order.state = OrderState.RIDER_WAITING_AT_RESTAURANT

                    if rider.pickup_approach_mins <= 0.0 and batch_orders:
                        if all(o.kpt_remaining_mins <= 0.0 for o in batch_orders):
                            rider.state = RiderState.OUT_FOR_DELIVERY
                            for o in batch_orders:
                                o.state = OrderState.OUT_FOR_DELIVERY
                        else:
                            rider.state = RiderState.RIDER_WAITING_AT_RESTAURANT

            # 3. Advance OUT_FOR_DELIVERY riders using real segment distances and durations
            for rider in self.riders.values():
                if rider.state != RiderState.OUT_FOR_DELIVERY or len(rider.route_coords) < 2:
                    continue

                for oid in rider.pooled_order_ids:
                    order = self.orders.get(oid)
                    if order and order.state == OrderState.OUT_FOR_DELIVERY:
                        order.freshness_remaining_mins = max(
                            0.0, order.freshness_remaining_mins - sim_dt_mins
                        )

                remaining_dt_s = sim_dt_seconds
                num_segments = len(rider.route_coords) - 1

                while remaining_dt_s > 0.0 and rider.current_segment_idx < num_segments:
                    idx = rider.current_segment_idx
                    base_dur_s = rider.segment_durations_s[idx]
                    traffic_mult = max(1.0, rider.segment_traffic_multipliers[idx])
                    effective_dur_s = base_dur_s * traffic_mult

                    if effective_dur_s <= 1e-6:
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                        continue

                    rem_seg_s = effective_dur_s * (1.0 - rider.segment_progress)
                    if remaining_dt_s >= rem_seg_s:
                        remaining_dt_s -= rem_seg_s
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                    else:
                        rider.segment_progress += remaining_dt_s / effective_dur_s
                        remaining_dt_s = 0.0

                if rider.current_segment_idx >= num_segments:
                    end_pt = rider.route_coords[-1]
                    rider.lat = end_pt[0]
                    rider.lon = end_pt[1]
                    for oid in rider.pooled_order_ids:
                        order = self.orders.get(oid)
                        if order:
                            order.state = OrderState.DELIVERED
                    rider.state = RiderState.IDLE
                    rider.pooled_order_ids = []
                    rider.route_coords = []
                    rider.segment_distances_m = []
                    rider.segment_durations_s = []
                    rider.segment_traffic_multipliers = []
                    rider.current_segment_idx = 0
                    rider.segment_progress = 0.0
                    rider.speed_kmh = DEFAULT_BASE_SPEED_KMH
                else:
                    idx = rider.current_segment_idx
                    p1, p2 = rider.route_coords[idx], rider.route_coords[idx + 1]
                    prog = rider.segment_progress
                    rider.lat = p1[0] + (p2[0] - p1[0]) * prog
                    rider.lon = p1[1] + (p2[1] - p1[1]) * prog
                    rider.bearing = compute_bearing(p1[0], p1[1], p2[0], p2[1])

                    seg_dur_s = rider.segment_durations_s[idx] * max(
                        1.0, rider.segment_traffic_multipliers[idx]
                    )
                    seg_km = rider.segment_distances_m[idx] / 1000.0
                    if seg_dur_s > 1e-6:
                        rider.speed_kmh = round(seg_km / (seg_dur_s / 3600.0), 2)

            self._update_active_algorithm()
            self._refresh_all_metrics()

    async def inject_traffic_jam(
        self,
        rider_id: str,
        route_version: int,
        segment_index: int,
        traffic_multiplier: float,
    ) -> dict[str, Any]:
        async with self.lock:
            rider = self.riders.get(rider_id)
            if rider is None:
                raise NotFoundError(f"Unknown rider_id: {rider_id}")

            if rider.state == RiderState.IDLE or not rider.route_coords:
                raise ConflictError(
                    f"Rider {rider_id} is IDLE and has no active route for traffic injection"
                )

            if rider.route_version != route_version:
                raise ConflictError(
                    f"Stale route_version {route_version} for rider {rider_id} "
                    f"(current is {rider.route_version})"
                )

            if segment_index < 0 or segment_index >= len(rider.segment_traffic_multipliers):
                raise ValidationDomainError(
                    f"segment_index {segment_index} out of bounds for rider {rider_id} "
                    f"(valid range: 0..{len(rider.segment_traffic_multipliers) - 1})"
                )

            rider.segment_traffic_multipliers[segment_index] = float(traffic_multiplier)
            self._refresh_all_metrics()
            return {
                "success": True,
                "message": (
                    f"Applied {traffic_multiplier}x traffic multiplier to "
                    f"{rider_id} segment {segment_index} (route_version {route_version})"
                ),
            }

    async def inject_kitchen_delay(
        self,
        order_id: str,
        delay_minutes: float,
    ) -> dict[str, Any]:
        async with self.lock:
            order = self.orders.get(order_id)
            if order is None:
                raise NotFoundError(f"Unknown order_id: {order_id}")

            if order.state not in (
                OrderState.KOT_FIRED_PREPARING,
                OrderState.RIDER_WAITING_AT_RESTAURANT,
            ):
                raise ConflictError(
                    f"Order {order_id} is in state {order.state.value}; "
                    f"kitchen delays only apply to KOT_FIRED_PREPARING or RIDER_WAITING_AT_RESTAURANT"
                )

            order.kpt_total_mins += delay_minutes
            order.kpt_remaining_mins += delay_minutes

            if order.rider_id and order.rider_id in self.riders:
                rider = self.riders[order.rider_id]
                if rider.pickup_approach_mins <= 0.0:
                    order.state = OrderState.RIDER_WAITING_AT_RESTAURANT
                    rider.state = RiderState.RIDER_WAITING_AT_RESTAURANT

            self._refresh_all_metrics()
            return {
                "success": True,
                "message": (
                    f"Added {delay_minutes}m kitchen delay to {order_id} "
                    f"(kpt_remaining={round(order.kpt_remaining_mins, 2)}m)"
                ),
            }

    async def start(self) -> dict[str, Any]:
        async with self.lock:
            self.running = True
            return {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }

    async def pause(self) -> dict[str, Any]:
        async with self.lock:
            self.running = False
            return {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }

    async def reset(self) -> dict[str, Any]:
        async with self.lock:
            self.sim_clock = datetime.now(self.timezone)
            self.active_algorithm = AlgorithmMode.A_STAR
            self.orders.clear()
            self.riders.clear()
            self._order_seq = 100
            self._rider_seq = 0
            self._seed_initial_riders()
            return {
                "success": True,
                "running": self.running,
                "sim_time": self.sim_clock.isoformat(),
            }

    def get_snapshot(self) -> dict[str, Any]:
        return {
            "sim_time": self.sim_clock.isoformat(),
            "active_algorithm": self.active_algorithm.value,
            "riders": [rider.to_dict() for rider in self.riders.values()],
            "orders": [order.to_dict() for order in self.orders.values()],
        }

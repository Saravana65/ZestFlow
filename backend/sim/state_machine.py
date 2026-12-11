from __future__ import annotations

import asyncio
import math
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

ORDER_STATES = (
    "SCHEDULED_HOLD",
    "KOT_FIRED_PREPARING",
    "RIDER_WAITING_AT_RESTAURANT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
)

DEFAULT_BASE_SPEED_KMH = 24.0
DEFAULT_BUFFER_MINS = 2.0
DEFAULT_APPROACH_MINS = 1.0
MAX_POOL_SIZE = 3
POOL_MIN_FRESHNESS_MINS = 20.0
GBFS_ACTIVE_ORDER_THRESHOLD = 4


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 coordinates."""
    earth_radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return earth_radius_km * c


def compute_bearing(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute initial forward azimuth bearing in degrees [0, 360)."""
    if abs(lat2 - lat1) < 1e-12 and abs(lon2 - lon1) < 1e-12:
        return 0.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_lambda = math.radians(lon2 - lon1)

    y = math.sin(d_lambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(d_lambda)
    bearing_deg = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0
    return round(bearing_deg, 2)


@dataclass
class OrderRecord:
    order_id: str
    restaurant_name: str
    customer_name: str
    items: list[str]
    state: str
    route_coords: list[list[float]]
    created_at: datetime
    kot_trigger_dt: datetime
    target_delivery_dt: Optional[datetime]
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
            "restaurant_name": self.restaurant_name,
            "customer_name": self.customer_name,
            "items": list(self.items),
            "state": self.state,
            "rider_id": self.rider_id,
            "created_at": self.created_at.isoformat(),
            "target_delivery_time": (
                self.target_delivery_dt.isoformat() if self.target_delivery_dt else None
            ),
            "kot_trigger_time": self.kot_trigger_dt.isoformat(),
            "kpt_total_mins": round(self.kpt_total_mins, 2),
            "kpt_remaining_mins": round(self.kpt_remaining_mins, 2),
            "freshness_limit_mins": round(self.freshness_limit_mins, 2),
            "freshness_remaining_mins": round(self.freshness_remaining_mins, 2),
            "live_eta_mins": round(self.live_eta_mins, 2),
            "g_cost": round(self.g_cost, 3),
            "h_cost": round(self.h_cost, 3),
            "is_pooled": self.is_pooled,
            "restaurant_coords": list(self.route_coords[0]),
            "customer_coords": list(self.route_coords[-1]),
            "route_coords": [list(pt) for pt in self.route_coords],
        }


@dataclass
class RiderRecord:
    rider_id: str
    lat: float
    lon: float
    bearing: float = 0.0
    speed_kmh: float = DEFAULT_BASE_SPEED_KMH
    status: str = "IDLE"
    assigned_orders: list[str] = field(default_factory=list)
    route_coords: list[list[float]] = field(default_factory=list)
    current_segment_idx: int = 0
    segment_progress: float = 0.0
    segment_traffic_multipliers: list[float] = field(default_factory=list)
    pickup_approach_mins: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "rider_id": self.rider_id,
            "lat": round(self.lat, 6),
            "lon": round(self.lon, 6),
            "bearing": round(self.bearing, 2),
            "speed_kmh": round(self.speed_kmh, 2),
            "status": self.status,
            "assigned_orders": list(self.assigned_orders),
            "current_segment_idx": self.current_segment_idx,
            "segment_progress": round(self.segment_progress, 4),
            "segment_traffic_multipliers": [
                round(m, 2) for m in self.segment_traffic_multipliers
            ],
            "route_coords": [list(pt) for pt in self.route_coords],
        }


class SimulationEngine:
    """Thread/async-safe discrete-time campus delivery logistics simulator."""

    def __init__(self, time_scale: float = 10.0) -> None:
        self.time_scale = time_scale
        self.lock = asyncio.Lock()
        self.sim_clock: datetime = datetime.now(timezone.utc)
        self.active_algorithm: str = "A_STAR"
        self.orders: dict[str, OrderRecord] = {}
        self.riders: dict[str, RiderRecord] = {}
        self._order_seq = 0
        self._rider_seq = 0
        self._seed_initial_riders()

    def _seed_initial_riders(self) -> None:
        """Initialize idle campus riders near the primary restaurant hub."""
        for _ in range(2):
            self._create_rider(17.5165, 78.6272)

    def _create_rider(self, lat: float, lon: float) -> RiderRecord:
        self._rider_seq += 1
        rider_id = f"RDR-{self._rider_seq}"
        rider = RiderRecord(rider_id=rider_id, lat=lat, lon=lon)
        self.riders[rider_id] = rider
        return rider

    def _route_total_km(self, route_coords: list[list[float]]) -> float:
        total = 0.0
        for idx in range(len(route_coords) - 1):
            p1, p2 = route_coords[idx], route_coords[idx + 1]
            total += haversine_km(p1[0], p1[1], p2[0], p2[1])
        return total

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

    def _active_order_count(self) -> int:
        return sum(1 for order in self.orders.values() if order.state != "DELIVERED")

    def _update_active_algorithm(self) -> None:
        if self._active_order_count() >= GBFS_ACTIVE_ORDER_THRESHOLD:
            self.active_algorithm = "GREEDY_BEST_FIRST"
        else:
            self.active_algorithm = "A_STAR"

    def _assign_or_pool_rider(self, order: OrderRecord) -> RiderRecord:
        """Assign an order to an existing compatible rider batch (up to 3) or an idle rider."""
        self._update_active_algorithm()

        chosen_rider: Optional[RiderRecord] = None
        if order.freshness_limit_mins >= POOL_MIN_FRESHNESS_MINS:
            for rider in self.riders.values():
                if rider.status not in ("ASSIGNED", "WAITING_AT_RESTAURANT"):
                    continue
                if not (1 <= len(rider.assigned_orders) < MAX_POOL_SIZE):
                    continue
                if all(
                    self.orders[oid].freshness_limit_mins >= POOL_MIN_FRESHNESS_MINS
                    and self.orders[oid].state != "DELIVERED"
                    for oid in rider.assigned_orders
                ):
                    chosen_rider = rider
                    break

        if chosen_rider is not None:
            chosen_rider.assigned_orders.append(order.order_id)
            order.rider_id = chosen_rider.rider_id
            for oid in chosen_rider.assigned_orders:
                self.orders[oid].is_pooled = len(chosen_rider.assigned_orders) > 1
            if chosen_rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                order.state = "RIDER_WAITING_AT_RESTAURANT"
            return chosen_rider

        for rider in self.riders.values():
            if rider.status == "IDLE" and not rider.assigned_orders:
                chosen_rider = rider
                break

        if chosen_rider is None:
            start_pt = order.route_coords[0]
            chosen_rider = self._create_rider(start_pt[0], start_pt[1])

        chosen_rider.assigned_orders = [order.order_id]
        chosen_rider.route_coords = [list(pt) for pt in order.route_coords]
        chosen_rider.current_segment_idx = 0
        chosen_rider.segment_progress = 0.0
        chosen_rider.segment_traffic_multipliers = [1.0] * max(
            1, len(chosen_rider.route_coords) - 1
        )
        chosen_rider.lat = chosen_rider.route_coords[0][0]
        chosen_rider.lon = chosen_rider.route_coords[0][1]
        if len(chosen_rider.route_coords) >= 2:
            chosen_rider.bearing = compute_bearing(
                chosen_rider.route_coords[0][0],
                chosen_rider.route_coords[0][1],
                chosen_rider.route_coords[1][0],
                chosen_rider.route_coords[1][1],
            )
        chosen_rider.status = "ASSIGNED"
        chosen_rider.pickup_approach_mins = DEFAULT_APPROACH_MINS
        order.rider_id = chosen_rider.rider_id
        order.is_pooled = False
        return chosen_rider

    def _calculate_piecewise_eta(
        self, order: OrderRecord, rider: Optional[RiderRecord]
    ) -> tuple[float, float, float]:
        """Compute piecewise (live_eta_mins, g_cost, h_cost) for an order's current state."""
        total_km = self._route_total_km(order.route_coords)
        if order.state == "DELIVERED":
            return 0.0, total_km, 0.0

        speed_kmh = rider.speed_kmh if rider is not None else DEFAULT_BASE_SPEED_KMH
        start_idx = 0
        prog = 0.0
        if order.state == "OUT_FOR_DELIVERY" and rider is not None:
            start_idx = min(rider.current_segment_idx, max(0, len(order.route_coords) - 1))
            prog = max(0.0, min(1.0, rider.segment_progress))

        remaining_km = 0.0
        transit_mins = 0.0
        for idx in range(start_idx, max(0, len(order.route_coords) - 1)):
            p1, p2 = order.route_coords[idx], order.route_coords[idx + 1]
            seg_km = haversine_km(p1[0], p1[1], p2[0], p2[1])
            if order.state == "OUT_FOR_DELIVERY" and idx == start_idx:
                seg_km *= 1.0 - prog

            traffic_mult = 1.0
            if rider is not None and idx < len(rider.segment_traffic_multipliers):
                traffic_mult = max(1.0, rider.segment_traffic_multipliers[idx])

            effective_speed_kmh = speed_kmh / traffic_mult
            remaining_km += seg_km
            transit_mins += (seg_km / effective_speed_kmh) * 60.0

        g_cost_km = (
            max(0.0, total_km - remaining_km) if order.state == "OUT_FOR_DELIVERY" else 0.0
        )

        if order.state == "SCHEDULED_HOLD":
            hold_mins = max(
                0.0, (order.kot_trigger_dt - self.sim_clock).total_seconds() / 60.0
            )
            live_eta_mins = hold_mins + order.kpt_remaining_mins + transit_mins
        elif order.state == "KOT_FIRED_PREPARING":
            approach_mins = rider.pickup_approach_mins if rider is not None else DEFAULT_APPROACH_MINS
            live_eta_mins = max(order.kpt_remaining_mins, approach_mins) + transit_mins
        elif order.state == "RIDER_WAITING_AT_RESTAURANT":
            live_eta_mins = order.kpt_remaining_mins + transit_mins
        else:  # OUT_FOR_DELIVERY
            live_eta_mins = transit_mins

        freshness_penalty = max(0.0, live_eta_mins - order.freshness_remaining_mins)
        h_cost = (1.0 * remaining_km) + (5.0 * freshness_penalty)

        return live_eta_mins, g_cost_km, h_cost

    def _refresh_all_etas(self) -> None:
        for order in self.orders.values():
            rider = self.riders.get(order.rider_id) if order.rider_id else None
            live_eta, g_cost, h_cost = self._calculate_piecewise_eta(order, rider)
            order.live_eta_mins = live_eta
            order.g_cost = g_cost
            order.h_cost = h_cost

    async def create_order(
        self,
        restaurant_name: str,
        customer_name: str,
        items: list[str],
        route_coords: list[list[float]],
        kpt_mins: float = 8.0,
        freshness_limit_mins: float = 25.0,
        target_delivery_mins: Optional[float] = None,
        buffer_mins: float = DEFAULT_BUFFER_MINS,
    ) -> dict[str, Any]:
        """Create and schedule or immediately dispatch a new delivery order."""
        async with self.lock:
            self._order_seq += 1
            order_id = f"ORD-{self._order_seq}"

            total_km = self._route_total_km(route_coords)
            transit_mins = (total_km / DEFAULT_BASE_SPEED_KMH) * 60.0

            target_dt: Optional[datetime] = None
            if target_delivery_mins is not None:
                target_dt = self.sim_clock + timedelta(minutes=target_delivery_mins)
                kot_trigger_dt = self._compute_kot_trigger(
                    target_dt, kpt_mins, transit_mins, buffer_mins
                )
            else:
                kot_trigger_dt = self.sim_clock

            initial_state = (
                "SCHEDULED_HOLD"
                if target_dt is not None and kot_trigger_dt > self.sim_clock
                else "KOT_FIRED_PREPARING"
            )

            order = OrderRecord(
                order_id=order_id,
                restaurant_name=restaurant_name,
                customer_name=customer_name,
                items=items,
                state=initial_state,
                route_coords=[list(pt) for pt in route_coords],
                created_at=self.sim_clock,
                kot_trigger_dt=kot_trigger_dt,
                target_delivery_dt=target_dt,
                kpt_total_mins=max(0.0, kpt_mins),
                kpt_remaining_mins=max(0.0, kpt_mins),
                freshness_limit_mins=freshness_limit_mins,
                freshness_remaining_mins=freshness_limit_mins,
            )
            self.orders[order_id] = order

            if initial_state == "KOT_FIRED_PREPARING":
                self._assign_or_pool_rider(order)

            self._update_active_algorithm()
            self._refresh_all_etas()
            return order.to_dict()

    async def step(self, real_dt_seconds: float = 1.0) -> None:
        """Advance simulation clock by real_dt_seconds * time_scale and update all entities."""
        async with self.lock:
            sim_dt_seconds = real_dt_seconds * self.time_scale
            sim_dt_mins = sim_dt_seconds / 60.0
            self.sim_clock += timedelta(seconds=sim_dt_seconds)

            # 1. Release pre-scheduled orders whose KOT trigger time has arrived
            for order in self.orders.values():
                if order.state == "SCHEDULED_HOLD" and self.sim_clock >= order.kot_trigger_dt:
                    order.state = "KOT_FIRED_PREPARING"
                    self._assign_or_pool_rider(order)

            # 2. Advance kitchen prep and rider pickup approach
            for rider in self.riders.values():
                if rider.status == "IDLE" or not rider.assigned_orders:
                    continue

                if rider.status in ("ASSIGNED", "WAITING_AT_RESTAURANT"):
                    if rider.pickup_approach_mins > 0.0:
                        rider.pickup_approach_mins = max(
                            0.0, rider.pickup_approach_mins - sim_dt_mins
                        )

                    batch_orders = [
                        self.orders[oid]
                        for oid in rider.assigned_orders
                        if oid in self.orders and self.orders[oid].state != "DELIVERED"
                    ]
                    for order in batch_orders:
                        if order.kpt_remaining_mins > 0.0:
                            order.kpt_remaining_mins = max(
                                0.0, order.kpt_remaining_mins - sim_dt_mins
                            )
                        if rider.pickup_approach_mins <= 0.0 and order.kpt_remaining_mins > 0.0:
                            order.state = "RIDER_WAITING_AT_RESTAURANT"

                    if rider.pickup_approach_mins <= 0.0 and batch_orders:
                        if all(o.kpt_remaining_mins <= 0.0 for o in batch_orders):
                            rider.status = "DELIVERING"
                            for o in batch_orders:
                                o.state = "OUT_FOR_DELIVERY"
                        else:
                            rider.status = "WAITING_AT_RESTAURANT"

            # 3. Move delivering riders along route_coords and decrement freshness
            for rider in self.riders.values():
                if rider.status != "DELIVERING" or len(rider.route_coords) < 2:
                    continue

                for oid in rider.assigned_orders:
                    order = self.orders.get(oid)
                    if order and order.state == "OUT_FOR_DELIVERY":
                        order.freshness_remaining_mins = max(
                            0.0, order.freshness_remaining_mins - sim_dt_mins
                        )

                remaining_hours = sim_dt_seconds / 3600.0
                num_segments = len(rider.route_coords) - 1

                while remaining_hours > 0.0 and rider.current_segment_idx < num_segments:
                    idx = rider.current_segment_idx
                    p1, p2 = rider.route_coords[idx], rider.route_coords[idx + 1]
                    seg_km = haversine_km(p1[0], p1[1], p2[0], p2[1])
                    if seg_km <= 1e-6:
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                        continue

                    traffic_mult = 1.0
                    if idx < len(rider.segment_traffic_multipliers):
                        traffic_mult = max(1.0, rider.segment_traffic_multipliers[idx])

                    effective_speed_kmh = rider.speed_kmh / traffic_mult
                    rem_seg_km = seg_km * (1.0 - rider.segment_progress)
                    travel_km = effective_speed_kmh * remaining_hours

                    if travel_km >= rem_seg_km:
                        used_hours = rem_seg_km / effective_speed_kmh
                        remaining_hours -= used_hours
                        rider.current_segment_idx += 1
                        rider.segment_progress = 0.0
                    else:
                        rider.segment_progress += travel_km / seg_km
                        remaining_hours = 0.0

                if rider.current_segment_idx >= num_segments:
                    end_pt = rider.route_coords[-1]
                    rider.lat = end_pt[0]
                    rider.lon = end_pt[1]
                    for oid in rider.assigned_orders:
                        order = self.orders.get(oid)
                        if order:
                            order.state = "DELIVERED"
                    rider.status = "IDLE"
                    rider.assigned_orders = []
                    rider.current_segment_idx = 0
                    rider.segment_progress = 0.0
                else:
                    idx = rider.current_segment_idx
                    p1, p2 = rider.route_coords[idx], rider.route_coords[idx + 1]
                    prog = rider.segment_progress
                    rider.lat = p1[0] + (p2[0] - p1[0]) * prog
                    rider.lon = p1[1] + (p2[1] - p1[1]) * prog
                    rider.bearing = compute_bearing(p1[0], p1[1], p2[0], p2[1])

            self._update_active_algorithm()
            self._refresh_all_etas()

    async def inject_traffic_jam(
        self,
        multiplier: float = 3.5,
        segment_idx: Optional[int] = None,
        rider_id: Optional[str] = None,
    ) -> dict[str, Any]:
        """Apply a traffic slowdown multiplier to an active rider's route segment(s)."""
        async with self.lock:
            target_rider: Optional[RiderRecord] = None
            if rider_id and rider_id in self.riders:
                target_rider = self.riders[rider_id]
            else:
                for rider in self.riders.values():
                    if rider.status != "IDLE" and rider.segment_traffic_multipliers:
                        target_rider = rider
                        break

            if target_rider is None:
                return {"applied": False, "reason": "No active rider with route segments"}

            mult = max(1.0, multiplier)
            if segment_idx is not None:
                idx = max(0, min(segment_idx, len(target_rider.segment_traffic_multipliers) - 1))
                target_rider.segment_traffic_multipliers[idx] = mult
                affected = [idx]
            else:
                idx = min(
                    target_rider.current_segment_idx,
                    len(target_rider.segment_traffic_multipliers) - 1,
                )
                target_rider.segment_traffic_multipliers[idx] = mult
                affected = [idx]

            self._refresh_all_etas()
            return {
                "applied": True,
                "rider_id": target_rider.rider_id,
                "affected_segments": affected,
                "multiplier": mult,
            }

    async def inject_kitchen_delay(
        self,
        extra_mins: float = 5.0,
        order_id: Optional[str] = None,
    ) -> dict[str, Any]:
        """Add preparation delay to an active order, pushing rider into waiting if needed."""
        async with self.lock:
            target_order: Optional[OrderRecord] = None
            if order_id and order_id in self.orders:
                target_order = self.orders[order_id]
            else:
                for order in self.orders.values():
                    if order.state in ("KOT_FIRED_PREPARING", "RIDER_WAITING_AT_RESTAURANT"):
                        target_order = order
                        break

            if target_order is None or target_order.state == "DELIVERED":
                return {"applied": False, "reason": "No eligible order in kitchen stage"}

            added = max(0.5, extra_mins)
            target_order.kpt_total_mins += added
            target_order.kpt_remaining_mins += added

            if target_order.rider_id and target_order.rider_id in self.riders:
                rider = self.riders[target_order.rider_id]
                if rider.pickup_approach_mins <= 0.0:
                    target_order.state = "RIDER_WAITING_AT_RESTAURANT"
                    if rider.status == "ASSIGNED":
                        rider.status = "WAITING_AT_RESTAURANT"

            self._refresh_all_etas()
            return {
                "applied": True,
                "order_id": target_order.order_id,
                "state": target_order.state,
                "kpt_remaining_mins": round(target_order.kpt_remaining_mins, 2),
                "live_eta_mins": round(target_order.live_eta_mins, 2),
            }

    async def reset(self) -> None:
        """Reset simulation clock, orders, riders, and active algorithm."""
        async with self.lock:
            self.sim_clock = datetime.now(timezone.utc)
            self.active_algorithm = "A_STAR"
            self.orders.clear()
            self.riders.clear()
            self._order_seq = 0
            self._rider_seq = 0
            self._seed_initial_riders()

    def get_snapshot(self) -> dict[str, Any]:
        """Return a JSON-serializable snapshot of the current simulation state."""
        return {
            "sim_time": self.sim_clock.isoformat(),
            "active_algorithm": self.active_algorithm,
            "riders": [rider.to_dict() for rider in self.riders.values()],
            "orders": [order.to_dict() for order in self.orders.values()],
        }

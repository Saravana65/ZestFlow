from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timedelta, tzinfo
from typing import Any, Optional

from config import IST_TZ
from core.dispatcher import AlgorithmDispatcher, DispatchOutcome
from core.geography import (
    compute_bearing,
    haversine_km,
    match_pickup_and_dropoff,
)
from core.graph import DirectedWeightedGraph
from core.graph_builder import GraphBuilder
from core.heuristics import (
    DEFAULT_UPPER_BOUND_SPEED_KMH,
    classify_simulation_dish_defaults,
    evaluate_order_freshness,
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
    g_cost: float = 0.0  # Elapsed travel time in minutes
    h_cost: float = 0.0  # Admissible remaining travel-time heuristic in minutes
    is_pooled: bool = False
    executed_algorithm: str = "A_STAR"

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
            # Phase 3: Live-Pulse reviews remain unimplemented (Phase 4)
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
    active_graph: Optional[DirectedWeightedGraph] = None
    graph_node_path: list[str] = field(default_factory=list)
    executed_algorithm: str = "A_STAR"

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
    Async-safe discrete-time campus delivery state machine (Phase 3: Graph Search Integration).

    - Uses AlgorithmDispatcher to genuinely execute A* or Greedy Best-First Search
      (with A* fallback when GBFS produces an infeasible freshness path).
    - Keeps g_cost (accumulated travel-time in minutes) and h_cost (admissible remaining
      travel-time heuristic in minutes) in consistent units matching live_eta_mins.
    """

    def __init__(
        self,
        time_scale: float = 10.0,
        demo_mode: bool = False,
        timezone: tzinfo = IST_TZ,
        gbfs_order_threshold: int = 4,
        upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
        road_graph: Optional[DirectedWeightedGraph] = None,
    ) -> None:
        self.time_scale = time_scale
        self.demo_mode = demo_mode
        self.timezone = timezone
        self.upper_bound_speed_kmh = upper_bound_speed_kmh
        self.dispatcher = AlgorithmDispatcher(
            gbfs_order_threshold=gbfs_order_threshold,
            upper_bound_speed_kmh=upper_bound_speed_kmh,
        )
        self.road_graph = road_graph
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

    def _update_active_algorithm(self) -> AlgorithmMode:
        self.active_algorithm = self.dispatcher.select_algorithm(self._active_order_count())
        return self.active_algorithm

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

    def _find_nearest_graph_node(
        self, graph: DirectedWeightedGraph, lat: float, lon: float, max_km: float = 1.0
    ) -> Optional[str]:
        best_id: Optional[str] = None
        best_dist = float("inf")
        for nid, node in graph.nodes.items():
            d = haversine_km(lat, lon, node.lat, node.lon)
            if d < best_dist:
                best_dist = d
                best_id = nid
        if best_id is not None and best_dist <= max_km:
            return best_id
        return None

    def _plan_route_on_graph(
        self,
        route_coords: list[list[float]],
        seg_dists_m: list[float],
        seg_durs_s: list[float],
        freshness_deadline_mins: Optional[float] = None,
    ) -> tuple[
        DirectedWeightedGraph,
        list[str],
        list[list[float]],
        list[float],
        list[float],
        list[float],
        DispatchOutcome,
    ]:
        """
        Execute genuine graph search via AlgorithmDispatcher on either the attached
        road_graph (when pickup & drop map onto it) or a corridor graph of the OSRM route.
        """
        active_count = self._active_order_count()

        if self.road_graph is not None and self.road_graph.nodes:
            s_node = self._find_nearest_graph_node(
                self.road_graph, route_coords[0][0], route_coords[0][1]
            )
            g_node = self._find_nearest_graph_node(
                self.road_graph, route_coords[-1][0], route_coords[-1][1]
            )
            if s_node is not None and g_node is not None and s_node != g_node:
                outcome = self.dispatcher.route_with_dispatch(
                    graph=self.road_graph,
                    start_id=s_node,
                    goal_id=g_node,
                    active_zone_orders=active_count,
                    freshness_deadline_mins=freshness_deadline_mins,
                )
                if outcome.search_result.path_found and outcome.search_result.edges:
                    r_coords, r_dists, r_durs, r_mults = (
                        self.road_graph.stitch_edge_geometry(outcome.search_result.edges)
                    )
                    return (
                        self.road_graph,
                        outcome.search_result.node_path,
                        r_coords,
                        r_dists,
                        r_durs,
                        r_mults,
                        outcome,
                    )

        corridor_graph, node_ids = GraphBuilder.build_route_corridor_graph(
            route_coords=route_coords,
            segment_distances_m=seg_dists_m,
            segment_durations_s=seg_durs_s,
        )
        outcome = self.dispatcher.route_with_dispatch(
            graph=corridor_graph,
            start_id=node_ids[0],
            goal_id=node_ids[-1],
            active_zone_orders=active_count,
            freshness_deadline_mins=freshness_deadline_mins,
        )
        if outcome.search_result.path_found and outcome.search_result.edges:
            r_coords, r_dists, r_durs, r_mults = corridor_graph.stitch_edge_geometry(
                outcome.search_result.edges
            )
            return (
                corridor_graph,
                outcome.search_result.node_path,
                r_coords,
                r_dists,
                r_durs,
                r_mults,
                outcome,
            )

        # If freshness deadline made even the sole corridor infeasible, preserve geometry for ETA reporting
        return (
            corridor_graph,
            node_ids,
            route_coords,
            seg_dists_m,
            seg_durs_s,
            [1.0] * len(seg_dists_m),
            outcome,
        )

    def _can_pool_with_rider(self, order: OrderRecord, rider: RiderRecord) -> bool:
        """
        Verify provisional pooling compatibility:
        1. Restrictive freshness orders (< POOL_MIN_FRESHNESS_MINS, e.g. ice cream) are never pooled.
        2. Rider availability (EN_ROUTE_TO_PICKUP or RIDER_WAITING_AT_RESTAURANT) & batch cap < 3.
        3. Pickup & drop-off route proximity.
        4. Freshness deadline feasibility for BOTH the new order AND every existing order in the batch.
        """
        if order.freshness_limit_mins < POOL_MIN_FRESHNESS_MINS:
            return False
        if rider.state not in (
            RiderState.EN_ROUTE_TO_PICKUP,
            RiderState.RIDER_WAITING_AT_RESTAURANT,
        ):
            return False
        if not (1 <= len(rider.pooled_order_ids) < MAX_POOL_SIZE):
            return False
        if not rider.route_coords:
            return False

        existing_orders = [
            self.orders[oid]
            for oid in rider.pooled_order_ids
            if oid in self.orders and self.orders[oid].state != OrderState.DELIVERED
        ]
        if not existing_orders:
            return False
        if any(o.freshness_limit_mins < POOL_MIN_FRESHNESS_MINS for o in existing_orders):
            return False

        if not match_pickup_and_dropoff(
            order.route_coords[0],
            order.route_coords[-1],
            rider.route_coords[0],
            rider.route_coords[-1],
            max_pickup_km=POOL_MAX_PICKUP_DELTA_KM,
            max_drop_km=POOL_MAX_DROP_DELTA_KM,
        ):
            return False

        # Compute predicted departure time (when ALL orders in batch finish KPT & rider arrives)
        batch_orders = existing_orders + [order]
        max_wait_mins = max(
            [rider.pickup_approach_mins] + [o.kpt_remaining_mins for o in batch_orders]
        )
        predicted_pickup_time = self.sim_clock + timedelta(minutes=max_wait_mins)
        transit_mins = sum(
            rider.segment_durations_s[i] * max(1.0, rider.segment_traffic_multipliers[i])
            for i in range(len(rider.segment_durations_s))
        ) / 60.0

        for candidate in batch_orders:
            food_ready_time = self.sim_clock + timedelta(minutes=candidate.kpt_remaining_mins)
            eval_res = evaluate_order_freshness(
                food_ready_time=food_ready_time,
                predicted_pickup_time=predicted_pickup_time,
                transit_duration_mins=transit_mins,
                freshness_limit_mins=candidate.freshness_limit_mins,
            )
            if not eval_res.is_feasible:
                return False

        return True

    def _assign_or_pool_rider(self, order: OrderRecord) -> RiderRecord:
        self._update_active_algorithm()

        chosen_rider: Optional[RiderRecord] = None
        for rider in self.riders.values():
            if self._can_pool_with_rider(order, rider):
                chosen_rider = rider
                break

        if chosen_rider is not None:
            chosen_rider.pooled_order_ids.append(order.order_id)
            order.rider_id = chosen_rider.rider_id
            order.executed_algorithm = chosen_rider.executed_algorithm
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

        graph, node_path, r_coords, r_dists, r_durs, r_mults, outcome = (
            self._plan_route_on_graph(
                route_coords=order.route_coords,
                seg_dists_m=order.segment_distances_m,
                seg_durs_s=order.segment_durations_s,
                freshness_deadline_mins=order.freshness_limit_mins,
            )
        )

        order.route_coords = r_coords
        order.segment_distances_m = r_dists
        order.segment_durations_s = r_durs
        order.executed_algorithm = outcome.executed_algorithm

        chosen_rider.active_graph = graph
        chosen_rider.graph_node_path = node_path
        chosen_rider.executed_algorithm = outcome.executed_algorithm
        chosen_rider.pooled_order_ids = [order.order_id]
        chosen_rider.route_coords = [list(pt) for pt in r_coords]
        chosen_rider.segment_distances_m = list(r_dists)
        chosen_rider.segment_durations_s = list(r_durs)
        chosen_rider.route_version += 1
        chosen_rider.current_segment_idx = 0
        chosen_rider.segment_progress = 0.0
        chosen_rider.segment_traffic_multipliers = list(r_mults)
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
        """
        Compute (live_eta_mins, g_cost_mins, h_cost_mins) in consistent minute units:
        - g_cost: elapsed delivery travel-time in minutes so far.
        - h_cost: admissible remaining Haversine travel-time heuristic in minutes.
        """
        total_base_mins = sum(order.segment_durations_s) / 60.0
        if order.state == OrderState.DELIVERED:
            if rider is not None and rider.segment_durations_s:
                delivered_mins = sum(
                    rider.segment_durations_s[i] * max(1.0, rider.segment_traffic_multipliers[i])
                    for i in range(len(rider.segment_durations_s))
                ) / 60.0
                return 0.0, delivered_mins, 0.0
            return 0.0, total_base_mins, 0.0

        start_idx = 0
        prog = 0.0
        elapsed_travel_mins = 0.0
        current_lat, current_lon = order.route_coords[0][0], order.route_coords[0][1]

        if order.state == OrderState.OUT_FOR_DELIVERY and rider is not None:
            start_idx = min(rider.current_segment_idx, max(0, len(order.route_coords) - 1))
            prog = max(0.0, min(1.0, rider.segment_progress))
            current_lat, current_lon = rider.lat, rider.lon
            for idx in range(start_idx):
                mult = (
                    max(1.0, rider.segment_traffic_multipliers[idx])
                    if idx < len(rider.segment_traffic_multipliers)
                    else 1.0
                )
                elapsed_travel_mins += (order.segment_durations_s[idx] * mult) / 60.0
            if start_idx < len(order.segment_durations_s):
                mult = (
                    max(1.0, rider.segment_traffic_multipliers[start_idx])
                    if start_idx < len(rider.segment_traffic_multipliers)
                    else 1.0
                )
                elapsed_travel_mins += (
                    order.segment_durations_s[start_idx] * mult * prog
                ) / 60.0

        remaining_transit_mins = 0.0
        for idx in range(start_idx, len(order.segment_durations_s)):
            seg_base_mins = order.segment_durations_s[idx] / 60.0
            if order.state == OrderState.OUT_FOR_DELIVERY and idx == start_idx:
                seg_base_mins *= 1.0 - prog

            mult = 1.0
            if rider is not None and idx < len(rider.segment_traffic_multipliers):
                mult = max(1.0, rider.segment_traffic_multipliers[idx])
            remaining_transit_mins += seg_base_mins * mult

        if order.state == OrderState.SCHEDULED_HOLD:
            hold_mins = max(
                0.0, (order.kot_trigger_dt - self.sim_clock).total_seconds() / 60.0
            )
            live_eta_mins = hold_mins + order.kpt_remaining_mins + remaining_transit_mins
        elif order.state == OrderState.KOT_FIRED_PREPARING:
            approach_mins = (
                rider.pickup_approach_mins if rider is not None else DEFAULT_APPROACH_MINS
            )
            live_eta_mins = max(order.kpt_remaining_mins, approach_mins) + remaining_transit_mins
        elif order.state == OrderState.RIDER_WAITING_AT_RESTAURANT:
            live_eta_mins = order.kpt_remaining_mins + remaining_transit_mins
        else:  # OUT_FOR_DELIVERY
            live_eta_mins = remaining_transit_mins

        drop_lat, drop_lon = order.route_coords[-1][0], order.route_coords[-1][1]
        direct_rem_km = haversine_km(current_lat, current_lon, drop_lat, drop_lon)
        h_cost_mins = (direct_rem_km / self.upper_bound_speed_kmh) * 60.0

        return live_eta_mins, elapsed_travel_mins, h_cost_mins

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
        est_kpt, est_fresh = classify_simulation_dish_defaults(food_item)
        if route_coords is not None:
            resolved_route = [list(pt) for pt in route_coords]
        elif restaurant_coords is not None and drop_coords is not None:
            resolved_route = build_interpolated_route(restaurant_coords, drop_coords, steps=4)
        elif self.demo_mode:
            resolved_route, est_kpt, est_fresh = resolve_demo_fixture_route(
                restaurant, location, food_item
            )
        else:
            raise ValidationDomainError(
                "Grounded route_coords are required when OFFLINE_DEMO_MODE is disabled"
            )

        resolved_kpt = kpt_mins if kpt_mins is not None else est_kpt
        resolved_freshness = (
            freshness_limit_mins if freshness_limit_mins is not None else est_fresh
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
                executed_algorithm=self._update_active_algorithm().value,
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

            # 3. Advance OUT_FOR_DELIVERY riders along real segment distances & durations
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
                    rider.active_graph = None
                    rider.graph_node_path = []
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

    def _attempt_traffic_reroute(self, rider: RiderRecord, congested_segment_idx: int) -> bool:
        """
        Update the active graph edge weight and re-search for an alternative feasible path
        when the rider's graph supports street/stop rerouting.
        Preserves already-travelled segments so the rider never teleports.
        Returns True ONLY if route geometry genuinely changed (and increments route_version).
        """
        graph = rider.active_graph
        node_path = rider.graph_node_path
        if (
            graph is None
            or not graph.street_rerouting_supported
            or len(node_path) != len(rider.route_coords)
        ):
            return False

        # Update affected edge weight in the graph
        if congested_segment_idx < len(node_path) - 1:
            u = node_path[congested_segment_idx]
            v = node_path[congested_segment_idx + 1]
            try:
                graph.update_edge_weight(
                    u,
                    v,
                    traffic_multiplier=rider.segment_traffic_multipliers[congested_segment_idx],
                )
            except KeyError:
                return False

        # Choose reroute anchor without teleporting:
        # - Before delivery begins, reroute from pickup origin (index 0)
        # - During delivery, preserve segment being traversed up to next node (current_segment_idx + 1)
        if rider.state in (RiderState.EN_ROUTE_TO_PICKUP, RiderState.RIDER_WAITING_AT_RESTAURANT):
            anchor_idx = 0
        else:
            anchor_idx = min(rider.current_segment_idx + 1, len(node_path) - 1)

        if anchor_idx >= len(node_path) - 1:
            return False

        anchor_node = node_path[anchor_idx]
        goal_node = node_path[-1]

        # Compute remaining travel time on current path from anchor_idx
        current_rem_mins = sum(
            rider.segment_durations_s[i] * max(1.0, rider.segment_traffic_multipliers[i])
            for i in range(anchor_idx, len(rider.segment_durations_s))
        ) / 60.0

        outcome = self.dispatcher.route_with_dispatch(
            graph=graph,
            start_id=anchor_node,
            goal_id=goal_node,
            active_zone_orders=self._active_order_count(),
        )
        res = outcome.search_result
        if not res.path_found or not res.edges:
            return False

        if res.node_path == node_path[anchor_idx:]:
            return False

        if res.total_cost_mins >= current_rem_mins - 1e-4:
            return False

        new_tail_coords, new_tail_dists, new_tail_durs, new_tail_mults = (
            graph.stitch_edge_geometry(res.edges)
        )
        if len(new_tail_coords) < 2:
            return False

        # Splice preserved travelled prefix + new tail geometry
        prefix_coords = [list(pt) for pt in rider.route_coords[: anchor_idx + 1]]
        prefix_dists = list(rider.segment_distances_m[:anchor_idx])
        prefix_durs = list(rider.segment_durations_s[:anchor_idx])
        prefix_mults = list(rider.segment_traffic_multipliers[:anchor_idx])

        rider.route_coords = prefix_coords + [list(pt) for pt in new_tail_coords[1:]]
        rider.segment_distances_m = prefix_dists + new_tail_dists
        rider.segment_durations_s = prefix_durs + new_tail_durs
        rider.segment_traffic_multipliers = prefix_mults + new_tail_mults
        rider.graph_node_path = list(node_path[:anchor_idx]) + list(res.node_path)
        rider.executed_algorithm = outcome.executed_algorithm
        rider.route_version += 1

        for oid in rider.pooled_order_ids:
            if oid in self.orders:
                self.orders[oid].route_coords = [list(pt) for pt in rider.route_coords]
                self.orders[oid].segment_distances_m = list(rider.segment_distances_m)
                self.orders[oid].segment_durations_s = list(rider.segment_durations_s)
                self.orders[oid].executed_algorithm = outcome.executed_algorithm

        return True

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
            rerouted = self._attempt_traffic_reroute(rider, segment_index)
            self._refresh_all_metrics()

            suffix = (
                f"rerouted via {rider.executed_algorithm} (route_version {rider.route_version})"
                if rerouted
                else f"no alternative path available, retained route_version {rider.route_version}"
            )
            return {
                "success": True,
                "message": (
                    f"Applied {traffic_multiplier}x traffic multiplier to "
                    f"{rider_id} segment {segment_index}; {suffix}"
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

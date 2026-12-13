from __future__ import annotations

import heapq
import time
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any, Optional, Sequence

from agents.routing_provider import OSRMRoutingProvider
from core.geography import haversine_km
from core.heuristics import (
    DEFAULT_UPPER_BOUND_SPEED_KMH,
    MultiStopFreshnessReport,
    evaluate_multi_stop_freshness,
)
from models.responses import AlgorithmMode
from sim.fixtures import build_interpolated_route

DEFAULT_FALLBACK_SPEED_KMH = 24.0


@dataclass(frozen=True)
class StopOrderSpec:
    order_id: str
    restaurant: str
    location: str
    restaurant_coords: list[float]
    drop_coords: list[float]
    food_ready_time: datetime
    freshness_limit_mins: float
    target_time: Optional[datetime] = None
    already_picked_up: bool = False
    actual_pickup_time: Optional[datetime] = None
    already_delivered: bool = False
    pooling_suitability: str = "HIGH"


@dataclass
class StopTravelMatrix:
    coords: list[list[float]]
    durations_mins: list[list[float]]
    distances_km: list[list[float]]

    def duration_mins(self, i: int, j: int) -> float:
        return self.durations_mins[i][j]

    def distance_km(self, i: int, j: int) -> float:
        return self.distances_km[i][j]


@dataclass
class OptimizedStopPlan:
    feasible: bool
    selected_algorithm: str
    executed_algorithm: str
    fallback_used: bool
    stop_sequence: list[dict[str, Any]] = field(default_factory=list)
    total_duration_mins: float = 0.0
    total_distance_km: float = 0.0
    leg_durations_mins: list[float] = field(default_factory=list)
    leg_distances_km: list[float] = field(default_factory=list)
    freshness_report: Optional[MultiStopFreshnessReport] = None
    nodes_explored: int = 0
    execution_time_ms: float = 0.0
    route_coords: list[list[float]] = field(default_factory=list)
    segment_distances_m: list[float] = field(default_factory=list)
    segment_durations_s: list[float] = field(default_factory=list)
    stop_segment_boundaries: list[int] = field(default_factory=list)
    failure_reason: Optional[str] = None


def build_haversine_stop_matrix(
    coords: Sequence[Sequence[float]],
    speed_kmh: float = DEFAULT_FALLBACK_SPEED_KMH,
    traffic_factor: float = 1.0,
) -> StopTravelMatrix:
    n = len(coords)
    durs: list[list[float]] = [[0.0] * n for _ in range(n)]
    dists: list[list[float]] = [[0.0] * n for _ in range(n)]
    eff_speed = max(1.0, speed_kmh / max(1.0, traffic_factor))
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            d_km = haversine_km(coords[i][0], coords[i][1], coords[j][0], coords[j][1])
            dists[i][j] = d_km
            durs[i][j] = (d_km / eff_speed) * 60.0
    return StopTravelMatrix(
        coords=[list(c) for c in coords],
        durations_mins=durs,
        distances_km=dists,
    )


async def build_stop_matrix_from_provider(
    coords: Sequence[Sequence[float]],
    routing_provider: Optional[OSRMRoutingProvider] = None,
    traffic_factor: float = 1.0,
) -> StopTravelMatrix:
    if routing_provider is None:
        return build_haversine_stop_matrix(coords, traffic_factor=traffic_factor)

    matrix_res = await routing_provider.get_table_matrix(coords, coords)
    n = len(coords)
    durs: list[list[float]] = [[float("inf")] * n for _ in range(n)]
    dists: list[list[float]] = [[float("inf")] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i == j:
                durs[i][j] = 0.0
                dists[i][j] = 0.0
                continue
            raw_t = (
                matrix_res.durations_seconds[i][j]
                if i < len(matrix_res.durations_seconds) and j < len(matrix_res.durations_seconds[i])
                else None
            )
            raw_d = (
                matrix_res.distances_meters[i][j]
                if i < len(matrix_res.distances_meters) and j < len(matrix_res.distances_meters[i])
                else None
            )
            if raw_t is not None and raw_d is not None:
                durs[i][j] = (float(raw_t) / 60.0) * max(1.0, traffic_factor)
                dists[i][j] = float(raw_d) / 1000.0
    return StopTravelMatrix(
        coords=[list(c) for c in coords],
        durations_mins=durs,
        distances_km=dists,
    )


def _compute_stop_indices(
    rider_start_coords: list[float],
    orders: Sequence[StopOrderSpec],
) -> tuple[list[list[float]], list[int], list[int]]:
    """Assign coordinate indices: 0=rider_start, 1..N=pickups, N+1..2N=drops."""
    coords: list[list[float]] = [list(rider_start_coords)]
    pickup_idx: list[int] = []
    drop_idx: list[int] = []
    for o in orders:
        pickup_idx.append(len(coords))
        coords.append(list(o.restaurant_coords))
    for o in orders:
        drop_idx.append(len(coords))
        coords.append(list(o.drop_coords))
    return coords, pickup_idx, drop_idx


def _admissible_remaining_mins(
    current_coord: list[float],
    elapsed_mins: float,
    picked_mask: int,
    delivered_mask: int,
    orders: Sequence[StopOrderSpec],
    ready_offsets: Sequence[float],
    upper_bound_speed_kmh: float,
) -> float:
    """
    Safe lower bound on remaining time from current search state:
    max over all undelivered orders of (time to reach pickup/ready + time to drop).
    """
    max_lb = 0.0
    for i, order in enumerate(orders):
        bit = 1 << i
        if delivered_mask & bit:
            continue
        if picked_mask & bit:
            rem_km = haversine_km(
                current_coord[0], current_coord[1], order.drop_coords[0], order.drop_coords[1]
            )
            lb = (rem_km / upper_bound_speed_kmh) * 60.0
        else:
            to_pick_km = haversine_km(
                current_coord[0],
                current_coord[1],
                order.restaurant_coords[0],
                order.restaurant_coords[1],
            )
            to_drop_km = haversine_km(
                order.restaurant_coords[0],
                order.restaurant_coords[1],
                order.drop_coords[0],
                order.drop_coords[1],
            )
            arr_pick = elapsed_mins + (to_pick_km / upper_bound_speed_kmh) * 60.0
            wait_needed = max(0.0, ready_offsets[i] - arr_pick)
            lb = (
                ((to_pick_km + to_drop_km) / upper_bound_speed_kmh) * 60.0
                + wait_needed
            )
        if lb > max_lb:
            max_lb = lb
    return max_lb


def _check_in_bag_freshness(
    current_elapsed_mins: float,
    picked_mask: int,
    delivered_mask: int,
    orders: Sequence[StopOrderSpec],
    ready_offsets: Sequence[float],
    current_coord: list[float],
    upper_bound_speed_kmh: float,
) -> bool:
    """Prune any state where an in-bag order already exceeds or must exceed its freshness limit."""
    for i, order in enumerate(orders):
        bit = 1 << i
        if (picked_mask & bit) and not (delivered_mask & bit):
            rem_km = haversine_km(
                current_coord[0], current_coord[1], order.drop_coords[0], order.drop_coords[1]
            )
            min_deliver_elapsed = current_elapsed_mins + (rem_km / upper_bound_speed_kmh) * 60.0
            since_ready = min_deliver_elapsed - ready_offsets[i]
            if since_ready > order.freshness_limit_mins + 1e-9:
                return False
    return True


def _run_state_space_search(
    orders: Sequence[StopOrderSpec],
    rider_start_coords: list[float],
    rider_start_time: datetime,
    matrix: StopTravelMatrix,
    pickup_idx: Sequence[int],
    drop_idx: Sequence[int],
    rider_capacity: int,
    mode: AlgorithmMode,
    upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    max_expansions: int = 10_000,
) -> OptimizedStopPlan:
    """
    Manual heapq multi-stop state-space search supporting both A* (f=g+h) and GBFS (f=h).
    State tracks (coord_idx, picked_mask, delivered_mask), enforcing pickup-before-drop,
    rider carrying capacity, and hard freshness deadlines during expansion.
    """
    t0 = time.perf_counter()
    n = len(orders)
    if n == 0:
        return OptimizedStopPlan(
            feasible=True,
            selected_algorithm=mode.value,
            executed_algorithm=mode.value,
            fallback_used=False,
        )

    ready_offsets = [
        (o.food_ready_time - rider_start_time).total_seconds() / 60.0 for o in orders
    ]
    init_picked = 0
    init_delivered = 0
    already_picked_times: dict[str, datetime] = {}
    for i, o in enumerate(orders):
        if o.already_delivered:
            init_picked |= 1 << i
            init_delivered |= 1 << i
        elif o.already_picked_up:
            init_picked |= 1 << i
            already_picked_times[o.order_id] = o.actual_pickup_time or rider_start_time

    full_mask = (1 << n) - 1
    if init_delivered == full_mask:
        return OptimizedStopPlan(
            feasible=True,
            selected_algorithm=mode.value,
            executed_algorithm=mode.value,
            fallback_used=False,
        )

    start_h = _admissible_remaining_mins(
        rider_start_coords, 0.0, init_picked, init_delivered, orders, ready_offsets, upper_bound_speed_kmh
    )
    start_f = start_h if mode == AlgorithmMode.GREEDY_BEST_FIRST else start_h

    # Key: (coord_idx, picked_mask, delivered_mask) -> best elapsed_mins seen
    best_elapsed: dict[tuple[int, int, int], float] = {(0, init_picked, init_delivered): 0.0}
    tie = 0
    # Heap item: (priority, h_val, tie, elapsed_mins, coord_idx, picked_mask, delivered_mask, seq)
    heap: list[tuple[float, float, int, float, int, int, int, tuple[dict[str, Any], ...]]] = [
        (start_f, start_h, tie, 0.0, 0, init_picked, init_delivered, ())
    ]
    nodes_explored = 0

    while heap and nodes_explored < max_expansions:
        _, _, _, curr_elapsed, curr_idx, picked, delivered, seq = heapq.heappop(heap)
        state_key = (curr_idx, picked, delivered)
        if curr_elapsed > best_elapsed.get(state_key, float("inf")) + 1e-9:
            continue
        nodes_explored += 1

        if delivered == full_mask:
            leg_durs = []
            leg_dists = []
            prev_c = 0
            for stop in seq:
                nxt_c = stop["coord_idx"]
                leg_durs.append(round(matrix.duration_mins(prev_c, nxt_c), 3))
                leg_dists.append(round(matrix.distance_km(prev_c, nxt_c), 4))
                prev_c = nxt_c

            report = evaluate_multi_stop_freshness(
                stop_sequence=seq,
                rider_start_time=rider_start_time,
                leg_durations_mins=leg_durs,
                order_ready_times={o.order_id: o.food_ready_time for o in orders},
                order_freshness_limits={o.order_id: o.freshness_limit_mins for o in orders},
                order_target_times={o.order_id: o.target_time for o in orders},
                already_picked_up_times=already_picked_times,
            )
            elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 4)
            if report.all_feasible:
                return OptimizedStopPlan(
                    feasible=True,
                    selected_algorithm=mode.value,
                    executed_algorithm=mode.value,
                    fallback_used=False,
                    stop_sequence=list(seq),
                    total_duration_mins=round(curr_elapsed, 3),
                    total_distance_km=round(sum(leg_dists), 3),
                    leg_durations_mins=leg_durs,
                    leg_distances_km=leg_dists,
                    freshness_report=report,
                    nodes_explored=nodes_explored,
                    execution_time_ms=elapsed_ms,
                )
            continue

        current_load = bin(picked ^ delivered).count("1")

        # Generate valid next stop transitions (precedence + capacity + freshness pruned)
        next_candidates: list[tuple[int, int, int, dict[str, Any], float]] = []
        for i, o in enumerate(orders):
            bit = 1 << i
            if not (picked & bit):
                if current_load < rider_capacity:
                    nxt_idx = pickup_idx[i]
                    travel = matrix.duration_mins(curr_idx, nxt_idx)
                    if travel < float("inf"):
                        arr = curr_elapsed + travel
                        dep = max(arr, ready_offsets[i])
                        stop_dict = {
                            "order_id": o.order_id,
                            "action": "PICKUP",
                            "coord_idx": nxt_idx,
                            "coords": list(o.restaurant_coords),
                            "label": o.restaurant,
                        }
                        next_candidates.append((nxt_idx, picked | bit, delivered, stop_dict, dep))
            elif not (delivered & bit):
                nxt_idx = drop_idx[i]
                travel = matrix.duration_mins(curr_idx, nxt_idx)
                if travel < float("inf"):
                    arr = curr_elapsed + travel
                    # Check freshness of this order upon delivery
                    if arr - ready_offsets[i] <= o.freshness_limit_mins + 1e-9:
                        stop_dict = {
                            "order_id": o.order_id,
                            "action": "DROP",
                            "coord_idx": nxt_idx,
                            "coords": list(o.drop_coords),
                            "label": o.location,
                        }
                        next_candidates.append((nxt_idx, picked, delivered | bit, stop_dict, arr))

        for nxt_idx, nxt_picked, nxt_delivered, stop_dict, nxt_elapsed in next_candidates:
            nxt_coord = matrix.coords[nxt_idx]
            if not _check_in_bag_freshness(
                nxt_elapsed,
                nxt_picked,
                nxt_delivered,
                orders,
                ready_offsets,
                nxt_coord,
                upper_bound_speed_kmh,
            ):
                continue

            nxt_key = (nxt_idx, nxt_picked, nxt_delivered)
            if mode == AlgorithmMode.GREEDY_BEST_FIRST and nxt_key in best_elapsed:
                continue
            if nxt_elapsed + 1e-9 < best_elapsed.get(nxt_key, float("inf")):
                best_elapsed[nxt_key] = nxt_elapsed
                h_val = _admissible_remaining_mins(
                    nxt_coord,
                    nxt_elapsed,
                    nxt_picked,
                    nxt_delivered,
                    orders,
                    ready_offsets,
                    upper_bound_speed_kmh,
                )
                priority = h_val if mode == AlgorithmMode.GREEDY_BEST_FIRST else (nxt_elapsed + h_val)
                tie += 1
                heapq.heappush(
                    heap,
                    (
                        priority,
                        h_val,
                        tie,
                        nxt_elapsed,
                        nxt_idx,
                        nxt_picked,
                        nxt_delivered,
                        seq + (stop_dict,),
                    ),
                )

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 4)
    return OptimizedStopPlan(
        feasible=False,
        selected_algorithm=mode.value,
        executed_algorithm=mode.value,
        fallback_used=False,
        nodes_explored=nodes_explored,
        execution_time_ms=elapsed_ms,
        failure_reason="No freshness-feasible multi-stop sequence found within constraints",
    )


def optimize_exhaustive_small_pool(
    orders: Sequence[StopOrderSpec],
    rider_start_coords: list[float],
    rider_start_time: datetime,
    matrix: StopTravelMatrix,
    pickup_idx: Sequence[int],
    drop_idx: Sequence[int],
    rider_capacity: int = 3,
) -> OptimizedStopPlan:
    """Exhaustive optimization baseline for small pools (<= 4 orders)."""
    t0 = time.perf_counter()
    n = len(orders)
    if n > 4:
        raise ValueError("Exhaustive baseline is bounded to <= 4 orders")

    ready_offsets = [
        (o.food_ready_time - rider_start_time).total_seconds() / 60.0 for o in orders
    ]
    init_picked = 0
    init_delivered = 0
    already_picked_times: dict[str, datetime] = {}
    for i, o in enumerate(orders):
        if o.already_delivered:
            init_picked |= 1 << i
            init_delivered |= 1 << i
        elif o.already_picked_up:
            init_picked |= 1 << i
            already_picked_times[o.order_id] = o.actual_pickup_time or rider_start_time

    full_mask = (1 << n) - 1
    best_plan: Optional[OptimizedStopPlan] = None
    explored = 0

    def dfs(
        curr_idx: int,
        picked: int,
        delivered: int,
        elapsed: float,
        seq: list[dict[str, Any]],
    ) -> None:
        nonlocal best_plan, explored
        explored += 1
        if delivered == full_mask:
            leg_durs = []
            leg_dists = []
            prev_c = 0
            for stop in seq:
                nxt_c = stop["coord_idx"]
                leg_durs.append(round(matrix.duration_mins(prev_c, nxt_c), 3))
                leg_dists.append(round(matrix.distance_km(prev_c, nxt_c), 4))
                prev_c = nxt_c
            report = evaluate_multi_stop_freshness(
                stop_sequence=seq,
                rider_start_time=rider_start_time,
                leg_durations_mins=leg_durs,
                order_ready_times={o.order_id: o.food_ready_time for o in orders},
                order_freshness_limits={o.order_id: o.freshness_limit_mins for o in orders},
                order_target_times={o.order_id: o.target_time for o in orders},
                already_picked_up_times=already_picked_times,
            )
            if report.all_feasible:
                if best_plan is None or elapsed < best_plan.total_duration_mins:
                    best_plan = OptimizedStopPlan(
                        feasible=True,
                        selected_algorithm="EXHAUSTIVE",
                        executed_algorithm="EXHAUSTIVE",
                        fallback_used=False,
                        stop_sequence=list(seq),
                        total_duration_mins=round(elapsed, 3),
                        total_distance_km=round(sum(leg_dists), 3),
                        leg_durations_mins=leg_durs,
                        leg_distances_km=leg_dists,
                        freshness_report=report,
                        nodes_explored=explored,
                        execution_time_ms=round((time.perf_counter() - t0) * 1000.0, 4),
                    )
            return

        if best_plan is not None and elapsed >= best_plan.total_duration_mins:
            return

        load = bin(picked ^ delivered).count("1")
        for i, o in enumerate(orders):
            bit = 1 << i
            if not (picked & bit) and load < rider_capacity:
                nxt_idx = pickup_idx[i]
                travel = matrix.duration_mins(curr_idx, nxt_idx)
                if travel < float("inf"):
                    dep = max(elapsed + travel, ready_offsets[i])
                    seq.append(
                        {
                            "order_id": o.order_id,
                            "action": "PICKUP",
                            "coord_idx": nxt_idx,
                            "coords": list(o.restaurant_coords),
                            "label": o.restaurant,
                        }
                    )
                    dfs(nxt_idx, picked | bit, delivered, dep, seq)
                    seq.pop()
            elif (picked & bit) and not (delivered & bit):
                nxt_idx = drop_idx[i]
                travel = matrix.duration_mins(curr_idx, nxt_idx)
                if travel < float("inf"):
                    arr = elapsed + travel
                    if arr - ready_offsets[i] <= o.freshness_limit_mins + 1e-9:
                        seq.append(
                            {
                                "order_id": o.order_id,
                                "action": "DROP",
                                "coord_idx": nxt_idx,
                                "coords": list(o.drop_coords),
                                "label": o.location,
                            }
                        )
                        dfs(nxt_idx, picked, delivered | bit, arr, seq)
                        seq.pop()

    dfs(0, init_picked, init_delivered, 0.0, [])
    if best_plan is not None:
        best_plan.nodes_explored = explored
        best_plan.execution_time_ms = round((time.perf_counter() - t0) * 1000.0, 4)
        return best_plan
    return OptimizedStopPlan(
        feasible=False,
        selected_algorithm="EXHAUSTIVE",
        executed_algorithm="EXHAUSTIVE",
        fallback_used=False,
        nodes_explored=explored,
        execution_time_ms=round((time.perf_counter() - t0) * 1000.0, 4),
        failure_reason="No feasible sequence in exhaustive baseline",
    )


async def reconstruct_multi_stop_geometry(
    rider_start_coords: list[float],
    stop_sequence: Sequence[dict[str, Any]],
    routing_provider: Optional[OSRMRoutingProvider] = None,
    traffic_factor: float = 1.0,
) -> tuple[list[list[float]], list[float], list[float], list[int]]:
    """
    Build contiguous [lat, lon] route_coords, segment_distances_m, segment_durations_s,
    and stop_segment_boundaries (segment count after each stop) for a multi-stop sequence.
    """
    if not stop_sequence:
        return [], [], [], []

    route_coords: list[list[float]] = []
    seg_dists_m: list[float] = []
    seg_durs_s: list[float] = []
    boundaries: list[int] = []
    prev_coord = list(rider_start_coords)

    for stop in stop_sequence:
        nxt_coord = list(stop["coords"])
        same_point = (
            abs(prev_coord[0] - nxt_coord[0]) < 1e-5
            and abs(prev_coord[1] - nxt_coord[1]) < 1e-5
        )
        if same_point:
            if not route_coords:
                route_coords.append(list(prev_coord))
            boundaries.append(max(0, len(route_coords) - 1))
            prev_coord = nxt_coord
            continue

        if routing_provider is not None:
            route_res = await routing_provider.get_route([prev_coord, nxt_coord])
            leg_coords = route_res.route_coords
            leg_dists = route_res.segment_distances_m
            leg_durs = [
                round(d * max(1.0, traffic_factor), 2) for d in route_res.segment_durations_s
            ]
        else:
            leg_coords = build_interpolated_route(prev_coord, nxt_coord, steps=2)
            leg_dists = [
                round(
                    haversine_km(
                        leg_coords[i][0],
                        leg_coords[i][1],
                        leg_coords[i + 1][0],
                        leg_coords[i + 1][1],
                    )
                    * 1000.0,
                    2,
                )
                for i in range(len(leg_coords) - 1)
            ]
            eff_speed = DEFAULT_FALLBACK_SPEED_KMH / max(1.0, traffic_factor)
            leg_durs = [round(d / (eff_speed / 3.6), 2) for d in leg_dists]

        if not route_coords:
            route_coords.extend(list(pt) for pt in leg_coords)
        else:
            last = route_coords[-1]
            first = leg_coords[0]
            if abs(last[0] - first[0]) < 1e-5 and abs(last[1] - first[1]) < 1e-5:
                route_coords.extend(list(pt) for pt in leg_coords[1:])
            else:
                # Bridge road-snapped gap cleanly
                bridge_dist = round(
                    haversine_km(last[0], last[1], first[0], first[1]) * 1000.0, 2
                )
                bridge_dur = round(bridge_dist / (DEFAULT_FALLBACK_SPEED_KMH / 3.6), 2)
                seg_dists_m.append(bridge_dist)
                seg_durs_s.append(bridge_dur)
                route_coords.extend(list(pt) for pt in leg_coords)

        seg_dists_m.extend(leg_dists)
        seg_durs_s.extend(leg_durs)
        boundaries.append(len(route_coords) - 1)
        prev_coord = nxt_coord

    # Ensure active route invariants (>= 2 points)
    if len(route_coords) == 1:
        p = route_coords[0]
        route_coords.append([p[0], p[1]])
        seg_dists_m.append(0.0)
        seg_durs_s.append(0.0)
        boundaries = [1 for _ in stop_sequence]

    return route_coords, seg_dists_m, seg_durs_s, boundaries


class MultiStopRouteOptimizer:
    """
    Plans optimal freshness-constrained multi-pickup / multi-dropoff routes using
    A* (normal load) and GBFS (surge load >= threshold, with A* fallback).
    """

    def __init__(
        self,
        routing_provider: Optional[OSRMRoutingProvider] = None,
        gbfs_order_threshold: int = 4,
        upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    ) -> None:
        self.routing_provider = routing_provider
        self.gbfs_order_threshold = gbfs_order_threshold
        self.upper_bound_speed_kmh = upper_bound_speed_kmh

    async def optimize(
        self,
        orders: Sequence[StopOrderSpec],
        rider_start_coords: list[float],
        rider_start_time: datetime,
        rider_capacity: int = 3,
        active_zone_orders: int = 1,
        matrix: Optional[StopTravelMatrix] = None,
        traffic_factor: float = 1.0,
        reconstruct_geometry: bool = True,
    ) -> OptimizedStopPlan:
        coords, pickup_idx, drop_idx = _compute_stop_indices(rider_start_coords, orders)
        travel_matrix = matrix or await build_stop_matrix_from_provider(
            coords, self.routing_provider, traffic_factor=traffic_factor
        )

        selected_mode = (
            AlgorithmMode.GREEDY_BEST_FIRST
            if active_zone_orders >= self.gbfs_order_threshold
            else AlgorithmMode.A_STAR
        )

        plan = _run_state_space_search(
            orders=orders,
            rider_start_coords=rider_start_coords,
            rider_start_time=rider_start_time,
            matrix=travel_matrix,
            pickup_idx=pickup_idx,
            drop_idx=drop_idx,
            rider_capacity=rider_capacity,
            mode=selected_mode,
            upper_bound_speed_kmh=self.upper_bound_speed_kmh,
        )

        if not plan.feasible and selected_mode == AlgorithmMode.GREEDY_BEST_FIRST:
            fallback_plan = _run_state_space_search(
                orders=orders,
                rider_start_coords=rider_start_coords,
                rider_start_time=rider_start_time,
                matrix=travel_matrix,
                pickup_idx=pickup_idx,
                drop_idx=drop_idx,
                rider_capacity=rider_capacity,
                mode=AlgorithmMode.A_STAR,
                upper_bound_speed_kmh=self.upper_bound_speed_kmh,
            )
            if fallback_plan.feasible:
                fallback_plan.selected_algorithm = selected_mode.value
                fallback_plan.executed_algorithm = AlgorithmMode.A_STAR.value
                fallback_plan.fallback_used = True
                fallback_plan.nodes_explored += plan.nodes_explored
                fallback_plan.execution_time_ms = round(
                    fallback_plan.execution_time_ms + plan.execution_time_ms, 4
                )
                plan = fallback_plan

        if plan.feasible and reconstruct_geometry and plan.stop_sequence:
            r_coords, r_dists, r_durs, boundaries = await reconstruct_multi_stop_geometry(
                rider_start_coords=rider_start_coords,
                stop_sequence=plan.stop_sequence,
                routing_provider=self.routing_provider,
                traffic_factor=traffic_factor,
            )
            plan.route_coords = r_coords
            plan.segment_distances_m = r_dists
            plan.segment_durations_s = r_durs
            plan.stop_segment_boundaries = boundaries

        return plan

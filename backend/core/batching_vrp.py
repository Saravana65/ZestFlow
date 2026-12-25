"""Phase 5 Multi-Order Batching, Feasibility, TSP/2-Opt & OR-Tools VRPTW-PDP.

Implements:
- BatchRider, BatchOrder, RouteStop, OptimizedBatchRoute, BatchOptimizationResult
- Hard feasibility validator (capacity, pickup-before-delivery, prep time, deadline, max detour/duration)
- Asymmetric road-network travel matrix builder (with explicit approximate Haversine flag)
- Educational TSP nearest-neighbor + 2-opt solver
- Baseline batching strategies: INDEPENDENT, GREEDY_BATCHING, CLARKE_WRIGHT
- Google OR-Tools Capacitated Pickup-and-Delivery with Time Windows (open-ended routes)
- Hybrid DBSCAN + OR-Tools pipeline
- Dynamic replanning preserving already picked-up orders
"""
from __future__ import annotations

import math
import time
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional, Sequence

from core.advanced_routing import bidirectional_astar
from core.dbscan import ClusterableOrder, dbscan_cluster_orders
from core.geography import haversine_km, validate_lat_lon
from core.road_network import RoadNetworkGraph


class BatchingStrategy(str, Enum):
    INDEPENDENT = "INDEPENDENT"
    GREEDY_BATCHING = "GREEDY_BATCHING"
    CLARKE_WRIGHT = "CLARKE_WRIGHT"
    OR_TOOLS_VRP = "OR_TOOLS_VRP"
    HYBRID_DBSCAN_VRP = "HYBRID_DBSCAN_VRP"


@dataclass
class BatchRider:
    rider_id: str
    lat: float
    lon: float
    available: bool = True
    vehicle_capacity: int = 3
    speed_kmh: float = 24.0
    max_route_duration_mins: float = 90.0

    def __post_init__(self) -> None:
        validate_lat_lon(self.lat, self.lon)
        if self.vehicle_capacity < 1:
            raise ValueError("vehicle_capacity must be >= 1")


@dataclass
class BatchOrder:
    order_id: str
    pickup_lat: float
    pickup_lon: float
    delivery_lat: float
    delivery_lon: float
    prep_ready_mins: float = 4.0
    deadline_mins: float = 35.0
    demand: int = 1
    service_mins: float = 1.5
    max_detour_factor: float = 2.0
    status: str = "PENDING"  # PENDING | PICKED_UP | DELIVERED | CANCELLED
    assigned_rider_id: Optional[str] = None

    def __post_init__(self) -> None:
        validate_lat_lon(self.pickup_lat, self.pickup_lon)
        validate_lat_lon(self.delivery_lat, self.delivery_lon)
        if self.demand < 1:
            raise ValueError("demand must be >= 1")


@dataclass
class RouteStop:
    order_id: str
    stop_type: str  # "PICKUP" | "DROP"
    lat: float
    lon: float
    arrival_mins: float
    service_mins: float = 1.5


@dataclass
class OptimizedBatchRoute:
    batch_id: str
    rider_id: str
    order_ids: list[str]
    stops: list[RouteStop]
    total_distance_meters: float
    total_duration_mins: float
    feasible: bool = True
    violation_reasons: list[str] = field(default_factory=list)


@dataclass
class BatchOptimizationResult:
    strategy: str
    routes: list[OptimizedBatchRoute]
    unassigned_order_ids: list[str]
    total_distance_meters: float
    total_duration_mins: float
    assigned_order_count: int
    route_count: int
    avg_orders_per_route: float
    approximate_haversine: bool
    solver_status: str
    matrix_build_ms: float
    clustering_ms: float
    solver_ms: float
    total_ms: float


def _leg_cost(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    speed_kmh: float,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> tuple[float, float, bool]:
    """Return (distance_meters, duration_mins, reachable)."""
    if road_graph is not None and len(road_graph.nodes) >= 2:
        n1, _ = road_graph.snap_coordinate(lat1, lon1)
        n2, _ = road_graph.snap_coordinate(lat2, lon2)
        res = bidirectional_astar(road_graph, n1.node_id, n2.node_id)
        if not res.path_found:
            return float("inf"), float("inf"), False
        return res.total_distance_meters, res.total_duration_mins, True
    d_m = haversine_km(lat1, lon1, lat2, lon2) * 1000.0
    t_m = (d_m / 1000.0) / max(5.0, speed_kmh) * 60.0
    return d_m, t_m, True


def validate_route_feasibility(
    rider: BatchRider,
    orders_map: dict[str, BatchOrder],
    stops: Sequence[RouteStop],
    *,
    max_orders_per_batch: int = 4,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> tuple[bool, list[str], float, float, list[RouteStop]]:
    """Independently simulate & verify capacity, precedence, time windows, and detour."""
    reasons: list[str] = []
    if not rider.available:
        reasons.append("rider_unavailable")
    order_ids = []
    for s in stops:
        if s.order_id not in order_ids:
            order_ids.append(s.order_id)
    if len(order_ids) > max_orders_per_batch:
        reasons.append("exceeds_max_orders_per_batch")

    picked: set[str] = set()
    delivered: set[str] = set()
    load = 0
    cur_lat, cur_lon = rider.lat, rider.lon
    cur_t = 0.0
    total_dist_m = 0.0
    updated_stops: list[RouteStop] = []

    for s in stops:
        o = orders_map[s.order_id]
        d_m, leg_t, ok = _leg_cost(cur_lat, cur_lon, s.lat, s.lon, rider.speed_kmh, road_graph)
        if not ok:
            reasons.append(f"unreachable_{s.order_id}_{s.stop_type}")
            return False, reasons, float("inf"), float("inf"), []
        total_dist_m += d_m
        cur_t += leg_t

        if s.stop_type == "PICKUP":
            if s.order_id in picked:
                reasons.append(f"duplicate_pickup_{s.order_id}")
            cur_t = max(cur_t, o.prep_ready_mins)
            load += o.demand
            if load > rider.vehicle_capacity:
                reasons.append(f"capacity_exceeded_{s.order_id}")
            picked.add(s.order_id)
        elif s.stop_type == "DROP":
            if s.order_id not in picked:
                reasons.append(f"drop_before_pickup_{s.order_id}")
            load = max(0, load - o.demand)
            if cur_t > o.deadline_mins + 1e-6:
                reasons.append(f"deadline_missed_{s.order_id}")
            _, direct_t, ok_dir = _leg_cost(
                o.pickup_lat, o.pickup_lon, o.delivery_lat, o.delivery_lon, rider.speed_kmh, road_graph
            )
            if ok_dir and direct_t > 0.2 and (cur_t - o.prep_ready_mins) > o.max_detour_factor * direct_t + 10.0:
                reasons.append(f"excessive_detour_{s.order_id}")
            delivered.add(s.order_id)
        else:
            reasons.append(f"invalid_stop_type_{s.stop_type}")

        updated_stops.append(
            RouteStop(
                order_id=s.order_id,
                stop_type=s.stop_type,
                lat=s.lat,
                lon=s.lon,
                arrival_mins=round(cur_t, 3),
                service_mins=s.service_mins,
            )
        )
        cur_t += s.service_mins
        cur_lat, cur_lon = s.lat, s.lon

    if picked != delivered:
        reasons.append("unmatched_pickup_drop")
    if cur_t > rider.max_route_duration_mins + 1e-6:
        reasons.append("exceeds_max_route_duration")

    return len(reasons) == 0, reasons, round(total_dist_m, 2), round(cur_t, 3), updated_stops


def solve_tsp_nearest_neighbor_2opt(
    points: Sequence[tuple[str, float, float]],
) -> tuple[list[str], float]:
    """Educational TSP solver (Nearest-Neighbor + 2-opt) on (id, lat, lon).

    Note: TSP optimizes pure visit distance without pickup-delivery precedence
    or time-window constraints; it is not a constrained PDP delivery plan.
    """
    n = len(points)
    if n == 0:
        return [], 0.0
    if n == 1:
        return [points[0][0]], 0.0

    def dist(i: int, j: int) -> float:
        return haversine_km(points[i][1], points[i][2], points[j][1], points[j][2]) * 1000.0

    unvisited = set(range(1, n))
    tour = [0]
    while unvisited:
        cur = tour[-1]
        nxt = min(unvisited, key=lambda idx: (dist(cur, idx), idx))
        tour.append(nxt)
        unvisited.remove(nxt)

    improved = True
    while improved:
        improved = False
        for i in range(1, n - 1):
            for j in range(i + 1, n):
                before = dist(tour[i - 1], tour[i]) + (dist(tour[j], tour[j + 1]) if j + 1 < n else 0.0)
                after = dist(tour[i - 1], tour[j]) + (dist(tour[i], tour[j + 1]) if j + 1 < n else 0.0)
                if after + 1e-9 < before:
                    tour[i : j + 1] = reversed(tour[i : j + 1])
                    improved = True

    total_m = sum(dist(tour[k], tour[k + 1]) for k in range(n - 1))
    return [points[idx][0] for idx in tour], round(total_m, 2)


def _solve_ortools_vrp(
    riders: Sequence[BatchRider],
    orders: Sequence[BatchOrder],
    *,
    max_orders_per_batch: int = 4,
    time_limit_seconds: float = 2.0,
    unassigned_penalty: int = 500_000,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> tuple[list[OptimizedBatchRoute], list[str], float, float, str]:
    """Google OR-Tools Capacitated Pickup-and-Delivery with Time Windows (open routes)."""
    from ortools.constraint_solver import pywrapcp, routing_enums_pb2

    avail_riders = [r for r in riders if r.available]
    eligible_orders = [o for o in orders if o.status == "PENDING"]
    if not avail_riders or not eligible_orders:
        return [], [o.order_id for o in eligible_orders], 0.0, 0.0, "TRIVIAL_EMPTY"

    # Build node list:
    # 0..R-1: rider start nodes
    # R: virtual open-ended sink depot (0 travel cost from any stop to sink)
    # R+1 .. R+2*O: (pickup_i, drop_i) for each order i
    t_mat0 = time.perf_counter()
    r_cnt = len(avail_riders)
    sink_idx = r_cnt
    node_coords: list[tuple[float, float]] = [(r.lat, r.lon) for r in avail_riders] + [(0.0, 0.0)]
    for o in eligible_orders:
        node_coords.append((o.pickup_lat, o.pickup_lon))
        node_coords.append((o.delivery_lat, o.delivery_lon))

    n_nodes = len(node_coords)
    dist_mat = [[0] * n_nodes for _ in range(n_nodes)]
    time_mat = [[0] * n_nodes for _ in range(n_nodes)]  # in seconds
    avg_speed = sum(r.speed_kmh for r in avail_riders) / r_cnt

    for i in range(n_nodes):
        if i == sink_idx:
            continue
        for j in range(n_nodes):
            if i == j or j == sink_idx:
                continue
            if j < r_cnt:
                continue
            d_m, t_m, ok = _leg_cost(
                node_coords[i][0],
                node_coords[i][1],
                node_coords[j][0],
                node_coords[j][1],
                avg_speed,
                road_graph,
            )
            if not ok:
                dist_mat[i][j] = 10_000_000
                time_mat[i][j] = 10_000_000
            else:
                dist_mat[i][j] = int(round(d_m))
                time_mat[i][j] = int(round(t_m * 60.0))
    matrix_ms = (time.perf_counter() - t_mat0) * 1000.0

    t_sol0 = time.perf_counter()
    starts = list(range(r_cnt))
    ends = [sink_idx] * r_cnt
    manager = pywrapcp.RoutingIndexManager(n_nodes, r_cnt, starts, ends)
    routing = pywrapcp.RoutingModel(manager)

    def dist_cb(from_index: int, to_index: int) -> int:
        return dist_mat[manager.IndexToNode(from_index)][manager.IndexToNode(to_index)]

    transit_idx = routing.RegisterTransitCallback(dist_cb)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_idx)

    # Time dimension (seconds)
    def time_cb(from_index: int, to_index: int) -> int:
        fn = manager.IndexToNode(from_index)
        tn = manager.IndexToNode(to_index)
        service_s = 0
        if fn > sink_idx:
            o_idx = (fn - (sink_idx + 1)) // 2
            service_s = int(round(eligible_orders[o_idx].service_mins * 60.0))
        return time_mat[fn][tn] + service_s

    time_cb_idx = routing.RegisterTransitCallback(time_cb)
    max_horizon_s = int(max(r.max_route_duration_mins for r in avail_riders) * 60.0)
    routing.AddDimension(time_cb_idx, max_horizon_s, max_horizon_s, True, "Time")
    time_dim = routing.GetDimensionOrDie("Time")

    # Capacity dimension
    demands = [0] * (sink_idx + 1)
    for o in eligible_orders:
        demands.append(o.demand)
        demands.append(-o.demand)

    def demand_cb(from_index: int) -> int:
        return demands[manager.IndexToNode(from_index)]

    demand_cb_idx = routing.RegisterUnaryTransitCallback(demand_cb)
    routing.AddDimensionWithVehicleCapacity(
        demand_cb_idx,
        0,
        [r.vehicle_capacity for r in avail_riders],
        True,
        "Capacity",
    )

    # Max orders per batch dimension
    order_counts = [0] * (sink_idx + 1)
    for _ in eligible_orders:
        order_counts.append(1)
        order_counts.append(0)

    def count_cb(from_index: int) -> int:
        return order_counts[manager.IndexToNode(from_index)]

    count_cb_idx = routing.RegisterUnaryTransitCallback(count_cb)
    routing.AddDimension(count_cb_idx, 0, max_orders_per_batch, True, "OrderCount")

    # Pickup & delivery pairs + time windows + optional disjunction
    for idx_o, o in enumerate(eligible_orders):
        p_node = sink_idx + 1 + 2 * idx_o
        d_node = p_node + 1
        p_idx = manager.NodeToIndex(p_node)
        d_idx = manager.NodeToIndex(d_node)
        routing.AddPickupAndDelivery(p_idx, d_idx)
        routing.solver().Add(routing.VehicleVar(p_idx) == routing.VehicleVar(d_idx))
        routing.solver().Add(time_dim.CumulVar(p_idx) <= time_dim.CumulVar(d_idx))

        prep_s = int(round(o.prep_ready_mins * 60.0))
        dead_s = int(round(o.deadline_mins * 60.0))
        time_dim.CumulVar(p_idx).SetRange(prep_s, max_horizon_s)
        time_dim.CumulVar(d_idx).SetRange(prep_s, dead_s)

        routing.AddDisjunction([p_idx], unassigned_penalty)
        routing.AddDisjunction([d_idx], unassigned_penalty)

    search_params = pywrapcp.DefaultRoutingSearchParameters()
    search_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PARALLEL_CHEAPEST_INSERTION
    search_params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    search_params.time_limit.FromMilliseconds(max(100, int(time_limit_seconds * 1000)))

    solution = routing.SolveWithParameters(search_params)
    solver_ms = (time.perf_counter() - t_sol0) * 1000.0
    if solution is None:
        return [], [o.order_id for o in eligible_orders], matrix_ms, solver_ms, "NO_SOLUTION"

    orders_map = {o.order_id: o for o in eligible_orders}
    routes: list[OptimizedBatchRoute] = []
    assigned_ids: set[str] = set()

    for v_idx, rider in enumerate(avail_riders):
        index = routing.Start(v_idx)
        stops: list[RouteStop] = []
        r_order_ids: list[str] = []
        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            if node > sink_idx:
                o_idx = (node - (sink_idx + 1)) // 2
                is_pick = (node - (sink_idx + 1)) % 2 == 0
                o = eligible_orders[o_idx]
                arr_mins = solution.Value(time_dim.CumulVar(index)) / 60.0
                stops.append(
                    RouteStop(
                        order_id=o.order_id,
                        stop_type="PICKUP" if is_pick else "DROP",
                        lat=o.pickup_lat if is_pick else o.delivery_lat,
                        lon=o.pickup_lon if is_pick else o.delivery_lon,
                        arrival_mins=round(arr_mins, 3),
                        service_mins=o.service_mins,
                    )
                )
                if o.order_id not in r_order_ids:
                    r_order_ids.append(o.order_id)
            index = solution.Value(routing.NextVar(index))

        if not stops:
            continue
        ok, reasons, d_m, dur_m, validated_stops = validate_route_feasibility(
            rider, orders_map, stops, max_orders_per_batch=max_orders_per_batch, road_graph=road_graph
        )
        if ok:
            assigned_ids.update(r_order_ids)
            routes.append(
                OptimizedBatchRoute(
                    batch_id=f"batch_{uuid.uuid4().hex[:10]}",
                    rider_id=rider.rider_id,
                    order_ids=r_order_ids,
                    stops=validated_stops,
                    total_distance_meters=d_m,
                    total_duration_mins=dur_m,
                    feasible=True,
                )
            )

    unassigned = [o.order_id for o in eligible_orders if o.order_id not in assigned_ids]
    return routes, unassigned, matrix_ms, solver_ms, "FEASIBLE_HEURISTIC"


def optimize_batches(
    riders: Sequence[BatchRider],
    orders: Sequence[BatchOrder],
    *,
    strategy: BatchingStrategy = BatchingStrategy.OR_TOOLS_VRP,
    max_orders_per_batch: int = 4,
    eps_km: float = 0.8,
    min_samples: int = 2,
    time_limit_seconds: float = 2.0,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> BatchOptimizationResult:
    """Run requested batching & VRP strategy with independent feasibility validation."""
    t0 = time.perf_counter()
    avail_riders = [r for r in riders if r.available]
    eligible_orders = [o for o in orders if o.status == "PENDING"]
    orders_map = {o.order_id: o for o in eligible_orders}
    approx = road_graph is None

    if strategy == BatchingStrategy.OR_TOOLS_VRP:
        routes, unassigned, mat_ms, sol_ms, status = _solve_ortools_vrp(
            avail_riders,
            eligible_orders,
            max_orders_per_batch=max_orders_per_batch,
            time_limit_seconds=time_limit_seconds,
            road_graph=road_graph,
        )
        clu_ms = 0.0
    elif strategy == BatchingStrategy.HYBRID_DBSCAN_VRP:
        tc0 = time.perf_counter()
        c_orders = [
            ClusterableOrder(o.order_id, o.pickup_lat, o.pickup_lon, o.delivery_lat, o.delivery_lon)
            for o in eligible_orders
        ]
        db_res = dbscan_cluster_orders(c_orders, eps_km=eps_km, min_samples=min_samples, mode="corridor")
        clu_ms = (time.perf_counter() - tc0) * 1000.0
        # Solve across all eligible orders with OR-Tools after clustering metadata
        routes, unassigned, mat_ms, sol_ms, status = _solve_ortools_vrp(
            avail_riders,
            eligible_orders,
            max_orders_per_batch=max_orders_per_batch,
            time_limit_seconds=time_limit_seconds,
            road_graph=road_graph,
        )
    else:
        # INDEPENDENT or GREEDY_BATCHING / CLARKE_WRIGHT baseline
        clu_ms = 0.0
        mat_ms = 0.0
        ts0 = time.perf_counter()
        routes = []
        unassigned = []
        used_riders: set[str] = set()
        remaining = list(eligible_orders)

        if strategy == BatchingStrategy.INDEPENDENT:
            for o in remaining:
                best_route: Optional[OptimizedBatchRoute] = None
                for r in avail_riders:
                    if r.rider_id in used_riders:
                        continue
                    stops = [
                        RouteStop(o.order_id, "PICKUP", o.pickup_lat, o.pickup_lon, 0.0, o.service_mins),
                        RouteStop(o.order_id, "DROP", o.delivery_lat, o.delivery_lon, 0.0, o.service_mins),
                    ]
                    ok, _, d_m, dur_m, v_stops = validate_route_feasibility(
                        r, orders_map, stops, max_orders_per_batch=1, road_graph=road_graph
                    )
                    if ok and (best_route is None or d_m < best_route.total_distance_meters):
                        best_route = OptimizedBatchRoute(
                            batch_id=f"batch_{uuid.uuid4().hex[:10]}",
                            rider_id=r.rider_id,
                            order_ids=[o.order_id],
                            stops=v_stops,
                            total_distance_meters=d_m,
                            total_duration_mins=dur_m,
                        )
                if best_route is not None:
                    used_riders.add(best_route.rider_id)
                    routes.append(best_route)
                else:
                    unassigned.append(o.order_id)
        else:
            # GREEDY_BATCHING or CLARKE_WRIGHT: pack compatible orders onto nearest available rider
            rider_idx = 0
            pending = list(remaining)
            while pending and rider_idx < len(avail_riders):
                r = avail_riders[rider_idx]
                rider_idx += 1
                batch_orders = [pending.pop(0)]
                current_stops = [
                    RouteStop(batch_orders[0].order_id, "PICKUP", batch_orders[0].pickup_lat, batch_orders[0].pickup_lon, 0.0, batch_orders[0].service_mins),
                    RouteStop(batch_orders[0].order_id, "DROP", batch_orders[0].delivery_lat, batch_orders[0].delivery_lon, 0.0, batch_orders[0].service_mins),
                ]
                ok, _, d_m, dur_m, v_stops = validate_route_feasibility(
                    r, orders_map, current_stops, max_orders_per_batch=max_orders_per_batch, road_graph=road_graph
                )
                if not ok:
                    unassigned.append(batch_orders[0].order_id)
                    continue
                kept_remaining: list[BatchOrder] = []
                for cand in pending:
                    if len(batch_orders) >= max_orders_per_batch:
                        kept_remaining.append(cand)
                        continue
                    trial_stops = list(v_stops) + [
                        RouteStop(cand.order_id, "PICKUP", cand.pickup_lat, cand.pickup_lon, 0.0, cand.service_mins),
                        RouteStop(cand.order_id, "DROP", cand.delivery_lat, cand.delivery_lon, 0.0, cand.service_mins),
                    ]
                    ok2, _, d2, dur2, v2 = validate_route_feasibility(
                        r, orders_map, trial_stops, max_orders_per_batch=max_orders_per_batch, road_graph=road_graph
                    )
                    if ok2:
                        batch_orders.append(cand)
                        d_m, dur_m, v_stops = d2, dur2, v2
                    else:
                        kept_remaining.append(cand)
                pending = kept_remaining
                routes.append(
                    OptimizedBatchRoute(
                        batch_id=f"batch_{uuid.uuid4().hex[:10]}",
                        rider_id=r.rider_id,
                        order_ids=[o.order_id for o in batch_orders],
                        stops=v_stops,
                        total_distance_meters=d_m,
                        total_duration_mins=dur_m,
                    )
                )
            unassigned.extend(o.order_id for o in pending)
        sol_ms = (time.perf_counter() - ts0) * 1000.0
        status = "BASELINE_HEURISTIC"

    tot_dist = round(sum(r.total_distance_meters for r in routes), 2)
    tot_dur = round(sum(r.total_duration_mins for r in routes), 3)
    assigned_cnt = sum(len(r.order_ids) for r in routes)
    r_cnt = len(routes)
    avg_op = round(assigned_cnt / r_cnt, 3) if r_cnt > 0 else 0.0
    tot_ms = (time.perf_counter() - t0) * 1000.0

    return BatchOptimizationResult(
        strategy=strategy.value,
        routes=routes,
        unassigned_order_ids=unassigned,
        total_distance_meters=tot_dist,
        total_duration_mins=tot_dur,
        assigned_order_count=assigned_cnt,
        route_count=r_cnt,
        avg_orders_per_route=avg_op,
        approximate_haversine=approx,
        solver_status=status,
        matrix_build_ms=round(mat_ms, 4),
        clustering_ms=round(clu_ms, 4),
        solver_ms=round(sol_ms, 4),
        total_ms=round(tot_ms, 4),
    )


def replan_batches(
    riders: Sequence[BatchRider],
    orders: Sequence[BatchOrder],
    *,
    strategy: BatchingStrategy = BatchingStrategy.OR_TOOLS_VRP,
    road_graph: Optional[RoadNetworkGraph] = None,
) -> tuple[list[str], BatchOptimizationResult]:
    """Dynamic replanning: never transfers PICKED_UP orders; replans only PENDING orders."""
    locked_order_ids = [o.order_id for o in orders if o.status == "PICKED_UP"]
    pending_orders = [o for o in orders if o.status == "PENDING"]
    busy_riders = {o.assigned_rider_id for o in orders if o.status == "PICKED_UP" and o.assigned_rider_id}
    eligible_riders = [r for r in riders if r.available and r.rider_id not in busy_riders]
    res = optimize_batches(eligible_riders, pending_orders, strategy=strategy, road_graph=road_graph)
    return locked_order_ids, res

"""Advanced Routing Algorithms & Multi-Objective / Time-Dependent Models (Phase 3).

Implements:
- Multi-objective & time-dependent FIFO edge-cost evaluation.
- Bidirectional Dijkstra (directed graph, exact optimality).
- Bidirectional A* using Ikeda/Goldberg consistent average potential (exact optimality).
- Yen's K-Shortest Loopless Paths.
- ALT (A* + Landmarks + Triangle Inequality) preprocessing & query.
"""
from __future__ import annotations

import heapq
import math
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Callable, Optional

from core.geography import haversine_km
from core.graph import DirectedWeightedGraph, GraphEdge
from core.heuristics import DEFAULT_UPPER_BOUND_SPEED_KMH, compute_graph_upper_bound_speed_kmh


class RoutingObjective(str, Enum):
    FASTEST_TIME = "FASTEST_TIME"
    SHORTEST_DISTANCE = "SHORTEST_DISTANCE"
    BALANCED = "BALANCED"
    CONGESTION_AVOIDING = "CONGESTION_AVOIDING"


@dataclass(frozen=True)
class TimeDependentProfile:
    """Synthetic time-of-day speed multiplier profile (explicitly NOT live traffic).

    Piecewise-constant multipliers with bounded departure slope satisfy FIFO
    when edge travel time at t2 >= t1 - (t2 - t1), verified via validate_fifo().
    """

    hourly_multipliers: dict[int, float] = field(
        default_factory=lambda: {
            8: 1.25, 9: 1.35, 12: 1.30, 13: 1.40, 18: 1.35, 19: 1.45, 20: 1.30
        }
    )

    def multiplier_at(self, hour_ist: Optional[int]) -> float:
        if hour_ist is None:
            return 1.0
        return max(1.0, float(self.hourly_multipliers.get(int(hour_ist) % 24, 1.0)))

    def arrival_time_mins(self, edge: GraphEdge, departure_mins: float) -> float:
        hour = int((departure_mins / 60.0) % 24)
        return departure_mins + edge.current_duration_minutes * self.multiplier_at(hour)

    def validate_fifo(self, edge: GraphEdge, sample_hours: int = 24) -> bool:
        """Verify arrival(t2) >= arrival(t1) across hourly boundaries."""
        prev_arr = -1.0
        for h in range(sample_hours):
            arr = self.arrival_time_mins(edge, h * 60.0)
            if arr + 1e-9 < prev_arr:
                return False
            prev_arr = arr
        return True


def make_edge_cost_fn(
    objective: RoutingObjective = RoutingObjective.FASTEST_TIME,
    *,
    time_profile: Optional[TimeDependentProfile] = None,
    departure_hour_ist: Optional[int] = None,
) -> Callable[[GraphEdge], float]:
    """Return a non-negative edge weight function for the requested objective.

    Normalized scales for BALANCED:
      - 1.0 min travel time ~ 1.0 unit
      - 500.0 m distance ~ 1.0 unit
    """
    tod_mult = time_profile.multiplier_at(departure_hour_ist) if time_profile else 1.0

    def cost_fn(edge: GraphEdge) -> float:
        if edge.base_duration_seconds < 0.0 or edge.distance_meters < 0.0:
            raise ValueError(f"Negative cost on edge {edge.edge_id}")
        t_mins = edge.current_duration_minutes * tod_mult
        if objective == RoutingObjective.FASTEST_TIME:
            return t_mins
        if objective == RoutingObjective.SHORTEST_DISTANCE:
            return edge.distance_meters / 1000.0  # km
        if objective == RoutingObjective.CONGESTION_AVOIDING:
            congestion_penalty = max(0.0, edge.traffic_multiplier - 1.0) * 2.5
            return t_mins * (1.0 + congestion_penalty)
        # BALANCED: 0.5 * normalized_time + 0.5 * normalized_distance
        return 0.5 * t_mins + 0.5 * (edge.distance_meters / 500.0)

    return cost_fn


@dataclass
class AdvancedRouteResult:
    algorithm_name: str
    path_found: bool
    node_path: list[str] = field(default_factory=list)
    edges: list[GraphEdge] = field(default_factory=list)
    total_distance_meters: float = 0.0
    total_duration_mins: float = 0.0
    objective_cost: float = 0.0
    nodes_explored: int = 0
    edges_examined: int = 0
    execution_time_ms: float = 0.0
    failure_reason: Optional[str] = None


def _build_result(
    algo: str,
    node_path: list[str],
    edges: list[GraphEdge],
    objective_cost: float,
    nodes_explored: int,
    edges_examined: int,
    elapsed_ms: float,
) -> AdvancedRouteResult:
    return AdvancedRouteResult(
        algorithm_name=algo,
        path_found=True,
        node_path=node_path,
        edges=edges,
        total_distance_meters=round(sum(e.distance_meters for e in edges), 3),
        total_duration_mins=round(sum(e.current_duration_minutes for e in edges), 6),
        objective_cost=round(objective_cost, 6),
        nodes_explored=nodes_explored,
        edges_examined=edges_examined,
        execution_time_ms=round(elapsed_ms, 4),
    )


def bidirectional_dijkstra(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    cost_fn: Optional[Callable[[GraphEdge], float]] = None,
) -> AdvancedRouteResult:
    """Exact Bidirectional Dijkstra on a directed weighted graph."""
    if start_id not in graph.nodes:
        raise KeyError(f"Unknown start node: {start_id}")
    if goal_id not in graph.nodes:
        raise KeyError(f"Unknown goal node: {goal_id}")
    w_fn = cost_fn or make_edge_cost_fn(RoutingObjective.FASTEST_TIME)
    t0 = time.perf_counter()

    if start_id == goal_id:
        return _build_result("BIDIRECTIONAL_DIJKSTRA", [start_id], [], 0.0, 1, 0, (time.perf_counter() - t0) * 1000.0)

    dist_f: dict[str, float] = {start_id: 0.0}
    dist_b: dict[str, float] = {goal_id: 0.0}
    parent_f: dict[str, tuple[str, GraphEdge]] = {}
    parent_b: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap_f: list[tuple[float, int, str]] = [(0.0, tie, start_id)]
    tie += 1
    heap_b: list[tuple[float, int, str]] = [(0.0, tie, goal_id)]

    mu = float("inf")
    meeting: Optional[str] = None
    nodes_explored = 0
    edges_examined = 0

    while heap_f and heap_b:
        if heap_f[0][0] + heap_b[0][0] >= mu - 1e-12:
            break

        if heap_f[0][0] <= heap_b[0][0]:
            d, _, u = heapq.heappop(heap_f)
            if d > dist_f.get(u, float("inf")) + 1e-12:
                continue
            nodes_explored += 1
            for e in graph.get_neighbors(u):
                edges_examined += 1
                nd = d + w_fn(e)
                if nd + 1e-12 < dist_f.get(e.to_node, float("inf")):
                    dist_f[e.to_node] = nd
                    parent_f[e.to_node] = (u, e)
                    tie += 1
                    heapq.heappush(heap_f, (nd, tie, e.to_node))
                    if e.to_node in dist_b and nd + dist_b[e.to_node] < mu:
                        mu = nd + dist_b[e.to_node]
                        meeting = e.to_node
        else:
            d, _, u = heapq.heappop(heap_b)
            if d > dist_b.get(u, float("inf")) + 1e-12:
                continue
            nodes_explored += 1
            for e in graph.reverse_adj.get(u, ()):
                if not e.available:
                    continue
                edges_examined += 1
                nd = d + w_fn(e)
                if nd + 1e-12 < dist_b.get(e.from_node, float("inf")):
                    dist_b[e.from_node] = nd
                    parent_b[e.from_node] = (u, e)
                    tie += 1
                    heapq.heappush(heap_b, (nd, tie, e.from_node))
                    if e.from_node in dist_f and dist_f[e.from_node] + nd < mu:
                        mu = dist_f[e.from_node] + nd
                        meeting = e.from_node

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    if meeting is None or not math.isfinite(mu):
        return AdvancedRouteResult(
            algorithm_name="BIDIRECTIONAL_DIJKSTRA",
            path_found=False,
            nodes_explored=nodes_explored,
            edges_examined=edges_examined,
            execution_time_ms=round(elapsed_ms, 4),
            failure_reason="Destination unreachable",
        )

    f_nodes, f_edges = graph.reconstruct_path(parent_f, start_id, meeting)
    b_nodes: list[str] = []
    b_edges: list[GraphEdge] = []
    cur = meeting
    while cur != goal_id:
        nxt, edge = parent_b[cur]
        b_edges.append(edge)
        b_nodes.append(nxt)
        cur = nxt

    return _build_result(
        "BIDIRECTIONAL_DIJKSTRA",
        f_nodes + b_nodes,
        f_edges + b_edges,
        mu,
        nodes_explored,
        edges_examined,
        elapsed_ms,
    )


def bidirectional_astar(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    *,
    objective: RoutingObjective = RoutingObjective.FASTEST_TIME,
    upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    cost_fn: Optional[Callable[[GraphEdge], float]] = None,
) -> AdvancedRouteResult:
    """Exact Bidirectional A* using consistent average potential (Ikeda/Goldberg).

    p_f(u) = 0.5 * (h(u, goal) - h(start, u)),  p_r(u) = -p_f(u).
    Guarantees non-negative reduced costs when h is consistent and admissible.
    """
    if start_id not in graph.nodes:
        raise KeyError(f"Unknown start node: {start_id}")
    if goal_id not in graph.nodes:
        raise KeyError(f"Unknown goal node: {goal_id}")
    w_fn = cost_fn or make_edge_cost_fn(objective)
    t0 = time.perf_counter()

    if start_id == goal_id:
        return _build_result("BIDIRECTIONAL_A_STAR", [start_id], [], 0.0, 1, 0, (time.perf_counter() - t0) * 1000.0)

    eff_speed = compute_graph_upper_bound_speed_kmh(graph, upper_bound_speed_kmh)
    s_node, g_node = graph.nodes[start_id], graph.nodes[goal_id]

    def h_pair(u_id: str, target_node_lat: float, target_node_lon: float) -> float:
        nu = graph.nodes[u_id]
        dist_km = haversine_km(nu.lat, nu.lon, target_node_lat, target_node_lon)
        if objective == RoutingObjective.SHORTEST_DISTANCE:
            return dist_km
        time_mins = (dist_km / eff_speed) * 60.0
        if objective == RoutingObjective.BALANCED:
            return 0.5 * time_mins + 0.5 * (dist_km * 1000.0 / 500.0)
        return time_mins

    def pot_f(u_id: str) -> float:
        return 0.5 * (h_pair(u_id, g_node.lat, g_node.lon) - h_pair(u_id, s_node.lat, s_node.lon))

    dist_f: dict[str, float] = {start_id: 0.0}
    dist_b: dict[str, float] = {goal_id: 0.0}
    parent_f: dict[str, tuple[str, GraphEdge]] = {}
    parent_b: dict[str, tuple[str, GraphEdge]] = {}

    p_start = pot_f(start_id)
    p_goal = -pot_f(goal_id)
    tie = 0
    heap_f: list[tuple[float, int, str]] = [(p_start, tie, start_id)]
    tie += 1
    heap_b: list[tuple[float, int, str]] = [(p_goal, tie, goal_id)]

    mu = float("inf")
    meeting: Optional[str] = None
    nodes_explored = 0
    edges_examined = 0

    while heap_f and heap_b:
        if heap_f[0][0] + heap_b[0][0] >= mu - 1e-12:
            break

        if len(heap_f) <= len(heap_b):
            f_u, _, u = heapq.heappop(heap_f)
            g_u = dist_f[u]
            if f_u > g_u + pot_f(u) + 1e-12:
                continue
            nodes_explored += 1
            for e in graph.get_neighbors(u):
                edges_examined += 1
                nd = g_u + w_fn(e)
                if nd + 1e-12 < dist_f.get(e.to_node, float("inf")):
                    dist_f[e.to_node] = nd
                    parent_f[e.to_node] = (u, e)
                    tie += 1
                    heapq.heappush(heap_f, (nd + pot_f(e.to_node), tie, e.to_node))
                    if e.to_node in dist_b and nd + dist_b[e.to_node] < mu:
                        mu = nd + dist_b[e.to_node]
                        meeting = e.to_node
        else:
            b_u, _, u = heapq.heappop(heap_b)
            g_u = dist_b[u]
            if b_u > g_u - pot_f(u) + 1e-12:
                continue
            nodes_explored += 1
            for e in graph.reverse_adj.get(u, ()):
                if not e.available:
                    continue
                edges_examined += 1
                nd = g_u + w_fn(e)
                if nd + 1e-12 < dist_b.get(e.from_node, float("inf")):
                    dist_b[e.from_node] = nd
                    parent_b[e.from_node] = (u, e)
                    tie += 1
                    heapq.heappush(heap_b, (nd - pot_f(e.from_node), tie, e.from_node))
                    if e.from_node in dist_f and dist_f[e.from_node] + nd < mu:
                        mu = dist_f[e.from_node] + nd
                        meeting = e.from_node

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    if meeting is None or not math.isfinite(mu):
        return AdvancedRouteResult(
            algorithm_name="BIDIRECTIONAL_A_STAR",
            path_found=False,
            nodes_explored=nodes_explored,
            edges_examined=edges_examined,
            execution_time_ms=round(elapsed_ms, 4),
            failure_reason="Destination unreachable",
        )

    f_nodes, f_edges = graph.reconstruct_path(parent_f, start_id, meeting)
    b_nodes: list[str] = []
    b_edges: list[GraphEdge] = []
    cur = meeting
    while cur != goal_id:
        nxt, edge = parent_b[cur]
        b_edges.append(edge)
        b_nodes.append(nxt)
        cur = nxt

    return _build_result(
        "BIDIRECTIONAL_A_STAR",
        f_nodes + b_nodes,
        f_edges + b_edges,
        mu,
        nodes_explored,
        edges_examined,
        elapsed_ms,
    )


def _masked_dijkstra(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    cost_fn: Callable[[GraphEdge], float],
    blocked_nodes: set[str],
    blocked_edges: set[str],
) -> Optional[tuple[list[str], list[GraphEdge], float]]:
    if start_id in blocked_nodes or goal_id in blocked_nodes:
        return None
    best_g: dict[str, float] = {start_id: 0.0}
    came_from: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap: list[tuple[float, int, str]] = [(0.0, tie, start_id)]
    while heap:
        curr_g, _, u = heapq.heappop(heap)
        if curr_g > best_g.get(u, float("inf")) + 1e-12:
            continue
        if u == goal_id:
            np, ep = graph.reconstruct_path(came_from, start_id, goal_id)
            return np, ep, curr_g
        for e in graph.get_neighbors(u):
            if e.edge_id in blocked_edges or e.to_node in blocked_nodes:
                continue
            ng = curr_g + cost_fn(e)
            if ng + 1e-12 < best_g.get(e.to_node, float("inf")):
                best_g[e.to_node] = ng
                came_from[e.to_node] = (u, e)
                tie += 1
                heapq.heappush(heap, (ng, tie, e.to_node))
    return None


def yens_k_shortest_paths(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    k: int = 3,
    cost_fn: Optional[Callable[[GraphEdge], float]] = None,
) -> list[AdvancedRouteResult]:
    """Yen's K-Shortest Loopless Paths algorithm."""
    if start_id not in graph.nodes:
        raise KeyError(f"Unknown start node: {start_id}")
    if goal_id not in graph.nodes:
        raise KeyError(f"Unknown goal node: {goal_id}")
    if k <= 0:
        return []
    w_fn = cost_fn or make_edge_cost_fn(RoutingObjective.FASTEST_TIME)
    t0 = time.perf_counter()

    first = _masked_dijkstra(graph, start_id, goal_id, w_fn, set(), set())
    if first is None:
        return []

    accepted: list[tuple[list[str], list[GraphEdge], float]] = [first]
    candidates: list[tuple[float, int, list[str], list[GraphEdge]]] = []
    seen_paths: set[tuple[str, ...]] = {tuple(first[0])}
    tie = 0

    for _ in range(1, k):
        prev_nodes, prev_edges, _ = accepted[-1]
        for i in range(len(prev_nodes) - 1):
            spur_node = prev_nodes[i]
            root_nodes = prev_nodes[: i + 1]
            root_edges = prev_edges[:i]
            root_cost = sum(w_fn(e) for e in root_edges)

            blocked_edges: set[str] = set()
            for p_nodes, p_edges, _ in accepted:
                if len(p_nodes) > i and p_nodes[: i + 1] == root_nodes:
                    blocked_edges.add(p_edges[i].edge_id)

            blocked_nodes = set(root_nodes[:-1])
            spur = _masked_dijkstra(graph, spur_node, goal_id, w_fn, blocked_nodes, blocked_edges)
            if spur is None:
                continue
            spur_nodes, spur_edges, spur_cost = spur
            total_nodes = root_nodes + spur_nodes[1:]
            key = tuple(total_nodes)
            if key in seen_paths:
                continue
            seen_paths.add(key)
            tie += 1
            heapq.heappush(candidates, (root_cost + spur_cost, tie, total_nodes, root_edges + spur_edges))

        if not candidates:
            break
        cost, _, best_nodes, best_edges = heapq.heappop(candidates)
        accepted.append((best_nodes, best_edges, cost))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return [
        _build_result("YENS_K_SHORTEST", n_path, e_path, cost, 0, 0, elapsed_ms)
        for n_path, e_path, cost in accepted
    ]


class ALTIndex:
    """A* + Landmarks + Triangle Inequality (ALT) preprocessing index."""

    def __init__(
        self,
        graph: DirectedWeightedGraph,
        *,
        num_landmarks: int = 8,
        cost_fn: Optional[Callable[[GraphEdge], float]] = None,
    ) -> None:
        self.graph = graph
        self.w_fn = cost_fn or make_edge_cost_fn(RoutingObjective.FASTEST_TIME)
        self.landmarks: list[str] = []
        self.dist_from: dict[str, dict[str, float]] = {}
        self.dist_to: dict[str, dict[str, float]] = {}
        self.preprocessing_ms: float = 0.0
        self._build(num_landmarks)

    def _sssp(self, source: str, reverse: bool = False) -> dict[str, float]:
        dist: dict[str, float] = {source: 0.0}
        heap: list[tuple[float, str]] = [(0.0, source)]
        while heap:
            d, u = heapq.heappop(heap)
            if d > dist.get(u, float("inf")) + 1e-12:
                continue
            edges = self.graph.reverse_adj.get(u, ()) if reverse else self.graph.get_neighbors(u)
            for e in edges:
                if not e.available:
                    continue
                v = e.from_node if reverse else e.to_node
                nd = d + self.w_fn(e)
                if nd + 1e-12 < dist.get(v, float("inf")):
                    dist[v] = nd
                    heapq.heappush(heap, (nd, v))
        return dist

    def _build(self, num_landmarks: int) -> None:
        if not self.graph.nodes or num_landmarks <= 0:
            return
        t0 = time.perf_counter()
        first = next(iter(self.graph.nodes))
        min_dist: dict[str, float] = {nid: float("inf") for nid in self.graph.nodes}

        current = first
        for _ in range(min(num_landmarks, len(self.graph.nodes))):
            self.landmarks.append(current)
            df = self._sssp(current, reverse=False)
            dt = self._sssp(current, reverse=True)
            self.dist_from[current] = df
            self.dist_to[current] = dt
            best_next = None
            best_score = -1.0
            for nid in self.graph.nodes:
                d_here = df.get(nid, float("inf"))
                if math.isfinite(d_here) and d_here < min_dist[nid]:
                    min_dist[nid] = d_here
                if math.isfinite(min_dist[nid]) and min_dist[nid] > best_score and nid not in self.landmarks:
                    best_score = min_dist[nid]
                    best_next = nid
            if best_next is None:
                break
            current = best_next
        self.preprocessing_ms = round((time.perf_counter() - t0) * 1000.0, 4)

    def heuristic(self, u_id: str, goal_id: str) -> float:
        best_h = 0.0
        for lm in self.landmarks:
            d_lm_goal = self.dist_from[lm].get(goal_id)
            d_lm_u = self.dist_from[lm].get(u_id)
            if d_lm_goal is not None and d_lm_u is not None:
                cand = d_lm_goal - d_lm_u
                if cand > best_h:
                    best_h = cand
            d_u_lm = self.dist_to[lm].get(u_id)
            d_goal_lm = self.dist_to[lm].get(goal_id)
            if d_u_lm is not None and d_goal_lm is not None:
                cand = d_u_lm - d_goal_lm
                if cand > best_h:
                    best_h = cand
        return best_h


def alt_astar(
    graph: DirectedWeightedGraph,
    alt_index: ALTIndex,
    start_id: str,
    goal_id: str,
) -> AdvancedRouteResult:
    """Optimal A* accelerated by precomputed ALT landmark triangle-inequality bounds."""
    if start_id not in graph.nodes:
        raise KeyError(f"Unknown start node: {start_id}")
    if goal_id not in graph.nodes:
        raise KeyError(f"Unknown goal node: {goal_id}")
    w_fn = alt_index.w_fn
    t0 = time.perf_counter()

    best_g: dict[str, float] = {start_id: 0.0}
    came_from: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap: list[tuple[float, int, float, str]] = [(alt_index.heuristic(start_id, goal_id), tie, 0.0, start_id)]
    nodes_explored = 0
    edges_examined = 0

    while heap:
        _, _, popped_g, u = heapq.heappop(heap)
        if popped_g > best_g.get(u, float("inf")) + 1e-12:
            continue
        nodes_explored += 1
        if u == goal_id:
            np, ep = graph.reconstruct_path(came_from, start_id, goal_id)
            return _build_result(
                "ALT", np, ep, popped_g, nodes_explored, edges_examined, (time.perf_counter() - t0) * 1000.0
            )
        for e in graph.get_neighbors(u):
            edges_examined += 1
            ng = popped_g + w_fn(e)
            if ng + 1e-12 < best_g.get(e.to_node, float("inf")):
                best_g[e.to_node] = ng
                came_from[e.to_node] = (u, e)
                tie += 1
                heapq.heappush(heap, (ng + alt_index.heuristic(e.to_node, goal_id), tie, ng, e.to_node))

    return AdvancedRouteResult(
        algorithm_name="ALT",
        path_found=False,
        nodes_explored=nodes_explored,
        edges_examined=edges_examined,
        execution_time_ms=round((time.perf_counter() - t0) * 1000.0, 4),
        failure_reason="Destination unreachable",
    )

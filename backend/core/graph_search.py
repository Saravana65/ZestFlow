from __future__ import annotations

import heapq
import time
from dataclasses import dataclass, field
from typing import Optional

from core.graph import DirectedWeightedGraph, GraphEdge
from core.heuristics import (
    DEFAULT_UPPER_BOUND_SPEED_KMH,
    admissible_time_heuristic_mins,
    compute_graph_upper_bound_speed_kmh,
)


@dataclass
class SearchResult:
    algorithm_name: str
    path_found: bool
    node_path: list[str] = field(default_factory=list)
    edges: list[GraphEdge] = field(default_factory=list)
    total_distance_meters: float = 0.0
    total_cost_mins: float = 0.0
    g_cost_mins: float = 0.0
    h_cost_mins: float = 0.0
    nodes_explored: int = 0
    execution_time_ms: float = 0.0
    freshness_feasible: bool = True
    freshness_violation_mins: float = 0.0
    heuristic_admissible: bool = True
    failure_reason: Optional[str] = None


def _validate_endpoints_and_costs(
    graph: DirectedWeightedGraph, start_id: str, goal_id: str
) -> None:
    if start_id not in graph.nodes:
        raise KeyError(f"Unknown start node: {start_id}")
    if goal_id not in graph.nodes:
        raise KeyError(f"Unknown goal node: {goal_id}")
    for edges in graph.adj.values():
        for edge in edges:
            if edge.base_duration_seconds < 0.0 or edge.distance_meters < 0.0:
                raise ValueError(f"Negative edge cost detected on {edge.edge_id}")


def _evaluate_path_result(
    algorithm_name: str,
    node_path: list[str],
    edges: list[GraphEdge],
    nodes_explored: int,
    elapsed_ms: float,
    freshness_deadline_mins: Optional[float],
    already_elapsed_mins: float,
    h_cost_mins: float = 0.0,
    heuristic_admissible: bool = True,
) -> SearchResult:
    total_dist_m = round(sum(e.distance_meters for e in edges), 3)
    total_cost_mins = round(sum(e.current_duration_minutes for e in edges), 6)

    if freshness_deadline_mins is not None:
        projected_total = already_elapsed_mins + total_cost_mins
        violation = max(0.0, projected_total - freshness_deadline_mins)
        feasible = projected_total <= freshness_deadline_mins + 1e-9
    else:
        violation = 0.0
        feasible = True

    if not feasible:
        return SearchResult(
            algorithm_name=algorithm_name,
            path_found=False,
            node_path=node_path,
            edges=edges,
            total_distance_meters=total_dist_m,
            total_cost_mins=total_cost_mins,
            g_cost_mins=total_cost_mins,
            h_cost_mins=round(h_cost_mins, 6),
            nodes_explored=nodes_explored,
            execution_time_ms=round(elapsed_ms, 4),
            freshness_feasible=False,
            freshness_violation_mins=round(violation, 4),
            heuristic_admissible=heuristic_admissible,
            failure_reason=(
                f"{algorithm_name} path ({projected_total:.2f}m) exceeds "
                f"freshness deadline ({freshness_deadline_mins:.2f}m)"
            ),
        )

    return SearchResult(
        algorithm_name=algorithm_name,
        path_found=True,
        node_path=node_path,
        edges=edges,
        total_distance_meters=total_dist_m,
        total_cost_mins=total_cost_mins,
        g_cost_mins=total_cost_mins,
        h_cost_mins=round(h_cost_mins, 6),
        nodes_explored=nodes_explored,
        execution_time_ms=round(elapsed_ms, 4),
        freshness_feasible=True,
        freshness_violation_mins=0.0,
        heuristic_admissible=heuristic_admissible,
    )


def dijkstra(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    freshness_deadline_mins: Optional[float] = None,
    already_elapsed_mins: float = 0.0,
) -> SearchResult:
    """Manual heapq-backed Dijkstra shortest travel-time path search."""
    _validate_endpoints_and_costs(graph, start_id, goal_id)
    t0 = time.perf_counter()

    best_g: dict[str, float] = {start_id: 0.0}
    came_from: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap: list[tuple[float, int, str]] = [(0.0, tie, start_id)]
    nodes_explored = 0

    while heap:
        curr_g, _, current = heapq.heappop(heap)
        if curr_g > best_g.get(current, float("inf")) + 1e-12:
            continue
        nodes_explored += 1

        if current == goal_id:
            node_path, edges = graph.reconstruct_path(came_from, start_id, goal_id)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return _evaluate_path_result(
                algorithm_name="DIJKSTRA",
                node_path=node_path,
                edges=edges,
                nodes_explored=nodes_explored,
                elapsed_ms=elapsed_ms,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
                h_cost_mins=0.0,
                heuristic_admissible=True,
            )

        for edge in graph.get_neighbors(current):
            edge_cost = edge.current_duration_minutes
            if edge_cost < 0.0:
                raise ValueError(f"Negative edge cost on {edge.edge_id}")
            next_g = curr_g + edge_cost
            if freshness_deadline_mins is not None:
                if already_elapsed_mins + next_g > freshness_deadline_mins + 1e-9:
                    continue
            if next_g + 1e-12 < best_g.get(edge.to_node, float("inf")):
                best_g[edge.to_node] = next_g
                came_from[edge.to_node] = (current, edge)
                tie += 1
                heapq.heappush(heap, (next_g, tie, edge.to_node))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return SearchResult(
        algorithm_name="DIJKSTRA",
        path_found=False,
        nodes_explored=nodes_explored,
        execution_time_ms=round(elapsed_ms, 4),
        freshness_feasible=False,
        failure_reason="Destination unreachable or blocked within freshness constraint",
    )


def a_star(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    use_zero_heuristic: bool = False,
    freshness_deadline_mins: Optional[float] = None,
    already_elapsed_mins: float = 0.0,
    experimental_freshness_penalty_weight: float = 0.0,
) -> SearchResult:
    """
    Genuine A* search: f(n) = g(n) + h(n) in minutes.
    - g(n): accumulated travel-time cost in minutes.
    - h(n): admissible Haversine travel-time lower bound in minutes (or 0.0 if invalid/disabled).
    - Freshness deadlines are enforced as hard constraints.
    """
    _validate_endpoints_and_costs(graph, start_id, goal_id)
    t0 = time.perf_counter()

    if use_zero_heuristic:
        eff_speed: Optional[float] = None
    else:
        eff_speed = compute_graph_upper_bound_speed_kmh(graph, upper_bound_speed_kmh)

    is_admissible = experimental_freshness_penalty_weight == 0.0
    start_h = admissible_time_heuristic_mins(graph, start_id, goal_id, eff_speed)
    best_g: dict[str, float] = {start_id: 0.0}
    came_from: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap: list[tuple[float, float, int, float, str]] = [
        (start_h, start_h, tie, 0.0, start_id)
    ]
    nodes_explored = 0

    while heap:
        _, _, _, popped_g, current = heapq.heappop(heap)
        if popped_g > best_g.get(current, float("inf")) + 1e-12:
            continue
        nodes_explored += 1

        if current == goal_id:
            node_path, edges = graph.reconstruct_path(came_from, start_id, goal_id)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return _evaluate_path_result(
                algorithm_name="A_STAR",
                node_path=node_path,
                edges=edges,
                nodes_explored=nodes_explored,
                elapsed_ms=elapsed_ms,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
                h_cost_mins=0.0,
                heuristic_admissible=is_admissible,
            )

        for edge in graph.get_neighbors(current):
            edge_cost = edge.current_duration_minutes
            if edge_cost < 0.0:
                raise ValueError(f"Negative edge cost on {edge.edge_id}")
            next_g = popped_g + edge_cost
            h_admissible = admissible_time_heuristic_mins(
                graph, edge.to_node, goal_id, eff_speed
            )

            # Safe hard-constraint pruning using admissible lower bound
            if freshness_deadline_mins is not None:
                if already_elapsed_mins + next_g + h_admissible > freshness_deadline_mins + 1e-9:
                    continue

            if next_g + 1e-12 < best_g.get(edge.to_node, float("inf")):
                best_g[edge.to_node] = next_g
                came_from[edge.to_node] = (current, edge)

                h_score = h_admissible
                if experimental_freshness_penalty_weight > 0.0 and freshness_deadline_mins is not None:
                    over = max(
                        0.0,
                        (already_elapsed_mins + next_g + h_admissible) - freshness_deadline_mins,
                    )
                    h_score = h_admissible + (experimental_freshness_penalty_weight * over)

                f_score = next_g + h_score
                tie += 1
                heapq.heappush(heap, (f_score, h_score, tie, next_g, edge.to_node))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return SearchResult(
        algorithm_name="A_STAR",
        path_found=False,
        nodes_explored=nodes_explored,
        execution_time_ms=round(elapsed_ms, 4),
        freshness_feasible=False,
        heuristic_admissible=is_admissible,
        failure_reason="Destination unreachable or freshness deadline violated",
    )


def greedy_best_first_search(
    graph: DirectedWeightedGraph,
    start_id: str,
    goal_id: str,
    upper_bound_speed_kmh: float = DEFAULT_UPPER_BOUND_SPEED_KMH,
    freshness_deadline_mins: Optional[float] = None,
    already_elapsed_mins: float = 0.0,
) -> SearchResult:
    """
    Genuine Greedy Best-First Search: f(n) = h(n) ordered strictly by heuristic.
    Checks reachability and traffic-aware freshness feasibility on the found path.
    """
    _validate_endpoints_and_costs(graph, start_id, goal_id)
    t0 = time.perf_counter()

    eff_speed = compute_graph_upper_bound_speed_kmh(graph, upper_bound_speed_kmh)
    start_h = admissible_time_heuristic_mins(graph, start_id, goal_id, eff_speed)
    visited: set[str] = set()
    came_from: dict[str, tuple[str, GraphEdge]] = {}
    tie = 0
    heap: list[tuple[float, int, str]] = [(start_h, tie, start_id)]
    nodes_explored = 0

    while heap:
        _, _, current = heapq.heappop(heap)
        if current in visited:
            continue
        visited.add(current)
        nodes_explored += 1

        if current == goal_id:
            node_path, edges = graph.reconstruct_path(came_from, start_id, goal_id)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return _evaluate_path_result(
                algorithm_name="GREEDY_BEST_FIRST",
                node_path=node_path,
                edges=edges,
                nodes_explored=nodes_explored,
                elapsed_ms=elapsed_ms,
                freshness_deadline_mins=freshness_deadline_mins,
                already_elapsed_mins=already_elapsed_mins,
                h_cost_mins=0.0,
                heuristic_admissible=False,
            )

        for edge in graph.get_neighbors(current):
            if edge.current_duration_minutes < 0.0:
                raise ValueError(f"Negative edge cost on {edge.edge_id}")
            if edge.to_node in visited:
                continue
            if edge.to_node not in came_from:
                came_from[edge.to_node] = (current, edge)
                h_score = admissible_time_heuristic_mins(
                    graph, edge.to_node, goal_id, eff_speed
                )
                tie += 1
                heapq.heappush(heap, (h_score, tie, edge.to_node))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return SearchResult(
        algorithm_name="GREEDY_BEST_FIRST",
        path_found=False,
        nodes_explored=nodes_explored,
        execution_time_ms=round(elapsed_ms, 4),
        freshness_feasible=False,
        heuristic_admissible=False,
        failure_reason="Destination unreachable from start node",
    )

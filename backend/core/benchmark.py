from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from core.dispatcher import AlgorithmDispatcher
from core.graph import DirectedWeightedGraph
from core.graph_search import SearchResult, a_star, dijkstra, greedy_best_first_search


@dataclass(frozen=True)
class BenchmarkRow:
    scenario: str
    algorithm: str
    path_found: bool
    feasible: bool
    node_path: list[str]
    path_distance_m: float
    travel_time_mins: float
    total_cost_mins: float
    nodes_explored: int
    execution_time_ms: float
    freshness_violation_mins: float
    cost_ratio_vs_dijkstra: Optional[float]


def build_campus_benchmark_graph() -> DirectedWeightedGraph:
    """
    Deterministic multi-path campus road test network for repeatable algorithm benchmarking.
    Coordinates lie in the Hyderabad/Keesara campus area.
    """
    g = DirectedWeightedGraph(
        graph_type="road_network_graph",
        street_rerouting_supported=True,
    )
    # Nodes: S -> {A, B} -> {C, D} -> G (with cross-links & alternative corridors)
    g.add_node("S", 17.5100, 78.6200, kind="restaurant", label="Pickup Hub")
    g.add_node("A", 17.5140, 78.6240, kind="intersection", label="Main Hwy North")
    g.add_node("B", 17.5100, 78.6260, kind="intersection", label="East Bypass")
    g.add_node("C", 17.5180, 78.6280, kind="intersection", label="Campus Junction")
    g.add_node("D", 17.5150, 78.6310, kind="intersection", label="Outer Ring Rd")
    g.add_node("E", 17.5210, 78.6240, kind="intersection", label="West Lane")
    g.add_node("G", 17.5230, 78.6338, kind="gate", label="Hostel Gate 2")
    g.add_node("ISOLATED", 17.5300, 78.6400, kind="gate", label="Unreachable Gate")

    # Direct-looking highway S -> A -> C -> G (shorter distance, ~1900m)
    g.add_edge("S", "A", distance_meters=620.0, base_duration_seconds=90.0)
    g.add_edge("A", "C", distance_meters=630.0, base_duration_seconds=90.0)
    g.add_edge("C", "G", distance_meters=830.0, base_duration_seconds=120.0)

    # Alternative corridor S -> B -> D -> G (slightly longer distance, ~2400m, fast speed)
    g.add_edge("S", "B", distance_meters=640.0, base_duration_seconds=96.0)
    g.add_edge("B", "D", distance_meters=850.0, base_duration_seconds=108.0)
    g.add_edge("D", "G", distance_meters=940.0, base_duration_seconds=120.0)

    # Secondary west detour S -> E -> C
    g.add_edge("S", "E", distance_meters=1290.0, base_duration_seconds=210.0)
    g.add_edge("E", "C", distance_meters=540.0, base_duration_seconds=90.0)
    return g


def _to_row(
    scenario: str,
    res: SearchResult,
    dijkstra_cost: Optional[float],
) -> BenchmarkRow:
    ratio: Optional[float] = None
    if res.path_found and dijkstra_cost is not None and dijkstra_cost > 0.0:
        ratio = round(res.total_cost_mins / dijkstra_cost, 4)

    return BenchmarkRow(
        scenario=scenario,
        algorithm=res.algorithm_name,
        path_found=res.path_found,
        feasible=res.freshness_feasible and res.path_found,
        node_path=list(res.node_path),
        path_distance_m=res.total_distance_meters,
        travel_time_mins=res.total_cost_mins,
        total_cost_mins=res.total_cost_mins,
        nodes_explored=res.nodes_explored,
        execution_time_ms=res.execution_time_ms,
        freshness_violation_mins=res.freshness_violation_mins,
        cost_ratio_vs_dijkstra=ratio,
    )


def run_benchmark_suite() -> list[BenchmarkRow]:
    """Execute actual Dijkstra, A*, and GBFS runs across all 7 required scenarios."""
    rows: list[BenchmarkRow] = []

    def evaluate_scenario(
        name: str,
        graph: DirectedWeightedGraph,
        start_id: str,
        goal_id: str,
        freshness_deadline_mins: Optional[float] = None,
        active_orders: int = 1,
    ) -> None:
        d_res = dijkstra(graph, start_id, goal_id, freshness_deadline_mins=freshness_deadline_mins)
        a_res = a_star(graph, start_id, goal_id, freshness_deadline_mins=freshness_deadline_mins)
        g_res = greedy_best_first_search(
            graph, start_id, goal_id, freshness_deadline_mins=freshness_deadline_mins
        )
        d_cost = d_res.total_cost_mins if d_res.path_found else None
        rows.append(_to_row(name, d_res, d_cost))
        rows.append(_to_row(name, a_res, d_cost))
        rows.append(_to_row(name, g_res, d_cost))

        if active_orders >= 4:
            dispatcher = AlgorithmDispatcher(gbfs_order_threshold=4)
            outcome = dispatcher.route_with_dispatch(
                graph, start_id, goal_id, active_zone_orders=active_orders,
                freshness_deadline_mins=freshness_deadline_mins,
            )
            rows.append(
                _to_row(
                    f"{name} [Dispatcher->{outcome.executed_algorithm}]",
                    outcome.search_result,
                    d_cost,
                )
            )

    # 1. Normal traffic
    evaluate_scenario("1_normal_traffic", build_campus_benchmark_graph(), "S", "G")

    # 2. Heavy congestion on main corridor A->C (4.0x)
    g2 = build_campus_benchmark_graph()
    g2.update_edge_weight("A", "C", traffic_multiplier=4.0)
    evaluate_scenario("2_heavy_congestion", g2, "S", "G")

    # 3. Alternative available routes (S->A congested 5x; S->B->D->G faster)
    g3 = build_campus_benchmark_graph()
    g3.update_edge_weight("S", "A", traffic_multiplier=5.0)
    evaluate_scenario("3_alternative_routes", g3, "S", "G")

    # 4. Blocked road (A->C closed)
    g4 = build_campus_benchmark_graph()
    g4.block_edge("A", "C")
    evaluate_scenario("4_blocked_road", g4, "S", "G")

    # 5. Unreachable destination
    evaluate_scenario("5_unreachable_destination", build_campus_benchmark_graph(), "S", "ISOLATED")

    # 6. Four or more active orders (triggers GBFS via dispatcher)
    evaluate_scenario("6_four_plus_active_orders", build_campus_benchmark_graph(), "S", "G", active_orders=4)

    # 7. Restrictive freshness limit (e.g. ice cream 5.5 mins with congested main highway)
    g7 = build_campus_benchmark_graph()
    g7.update_edge_weight("A", "C", traffic_multiplier=4.0)
    evaluate_scenario("7_restrictive_freshness", g7, "S", "G", freshness_deadline_mins=5.5)

    return rows

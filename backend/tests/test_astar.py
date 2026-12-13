from __future__ import annotations

import pytest

from core.graph import DirectedWeightedGraph
from core.graph_search import a_star, dijkstra


def test_astar_matches_dijkstra_optimality_with_admissible_heuristic():
    g = DirectedWeightedGraph()
    g.add_node("S", 17.5100, 78.6200)
    g.add_node("N1", 17.5150, 78.6240)
    g.add_node("N2", 17.5120, 78.6280)
    g.add_node("N3", 17.5190, 78.6290)
    g.add_node("G", 17.5230, 78.6338)

    # S->N1->N3->G vs S->N2->G (verify admissible A* matches Dijkstra)
    g.add_edge("S", "N1", distance_meters=700.0, base_duration_seconds=120.0)
    g.add_edge("N1", "N3", distance_meters=690.0, base_duration_seconds=120.0)
    g.add_edge("N3", "G", distance_meters=670.0, base_duration_seconds=110.0)  # Total = 5.833m

    g.add_edge("S", "N2", distance_meters=880.0, base_duration_seconds=180.0)
    g.add_edge("N2", "G", distance_meters=1370.0, base_duration_seconds=210.0) # Total = 6.5m

    d_res = dijkstra(g, "S", "G")
    a_res = a_star(g, "S", "G", upper_bound_speed_kmh=60.0)

    assert a_res.path_found is True
    assert a_res.algorithm_name == "A_STAR"
    assert a_res.heuristic_admissible is True
    assert a_res.total_cost_mins == pytest.approx(d_res.total_cost_mins, abs=1e-6)
    assert a_res.node_path == ["S", "N1", "N3", "G"]


def test_astar_zero_heuristic_fallback_and_node_reopening():
    # Graph where an edge has positive distance and 0 duration -> must fall back to zero heuristic
    g_zero = DirectedWeightedGraph()
    g_zero.add_node("S", 17.51, 78.62)
    g_zero.add_node("A", 17.515, 78.625)
    g_zero.add_node("G", 17.52, 78.63)
    g_zero.add_edge("S", "A", distance_meters=500.0, base_duration_seconds=0.0)
    g_zero.add_edge("A", "G", distance_meters=500.0, base_duration_seconds=60.0)

    res_zero = a_star(g_zero, "S", "G")
    assert res_zero.path_found is True
    assert res_zero.total_cost_mins == pytest.approx(1.0, abs=1e-6)

    # Reopening test: S -> B (cost 5) -> X (cost 1) -> G (cost 1) = 7
    # vs S -> A (cost 2) -> B (cost 1) -> X (cost 1) -> G (cost 1) = 5
    g_reopen = DirectedWeightedGraph()
    g_reopen.add_node("S", 17.510, 78.620)
    g_reopen.add_node("A", 17.508, 78.618)  # Slightly further from G geometrically
    g_reopen.add_node("B", 17.515, 78.625)
    g_reopen.add_node("X", 17.518, 78.628)
    g_reopen.add_node("G", 17.520, 78.630)

    g_reopen.add_edge("S", "B", distance_meters=770.0, base_duration_seconds=300.0)  # 5m
    g_reopen.add_edge("S", "A", distance_meters=310.0, base_duration_seconds=120.0)  # 2m
    g_reopen.add_edge("A", "B", distance_meters=1070.0, base_duration_seconds=60.0)  # 1m
    g_reopen.add_edge("B", "X", distance_meters=460.0, base_duration_seconds=60.0)   # 1m
    g_reopen.add_edge("X", "G", distance_meters=310.0, base_duration_seconds=60.0)   # 1m

    res = a_star(g_reopen, "S", "G")
    assert res.node_path == ["S", "A", "B", "X", "G"]
    assert res.total_cost_mins == pytest.approx(5.0, abs=1e-6)
    # Hard freshness deadline enforcement
    assert a_star(g_reopen, "S", "G", freshness_deadline_mins=4.5).path_found is False

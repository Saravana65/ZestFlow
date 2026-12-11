from __future__ import annotations

import pytest

from core.graph import DirectedWeightedGraph
from core.graph_search import greedy_best_first_search


def _build_gbfs_graph() -> DirectedWeightedGraph:
    """
    S -> NEAR_CONGESTED (closer geometrically to G, heavy 6x traffic -> 10m total)
    S -> DETOUR_FAST -> G (further geometrically initially, no traffic -> 4m total)
    GBFS follows heuristic h(n) toward NEAR_CONGESTED; under tight freshness=6m it must fail feasibility!
    """
    g = DirectedWeightedGraph()
    g.add_node("S", 17.5100, 78.6200)
    g.add_node("NEAR_CONGESTED", 17.5190, 78.6290)
    g.add_node("DETOUR_FAST", 17.5100, 78.6300)
    g.add_node("G", 17.5200, 78.6300)
    g.add_node("DEAD", 17.5300, 78.6400)

    g.add_edge("S", "NEAR_CONGESTED", distance_meters=1380.0, base_duration_seconds=120.0, traffic_multiplier=4.0)  # 8m
    g.add_edge("NEAR_CONGESTED", "G", distance_meters=150.0, base_duration_seconds=120.0)  # 2m (total 10m)

    g.add_edge("S", "DETOUR_FAST", distance_meters=1060.0, base_duration_seconds=120.0)   # 2m
    g.add_edge("DETOUR_FAST", "G", distance_meters=1110.0, base_duration_seconds=120.0)   # 2m (total 4m)
    return g


def test_gbfs_valid_path_and_traffic_freshness_check():
    g = _build_gbfs_graph()
    res = greedy_best_first_search(g, "S", "G")
    assert res.algorithm_name == "GREEDY_BEST_FIRST"
    assert res.path_found is True
    assert res.node_path == ["S", "NEAR_CONGESTED", "G"]
    assert res.total_cost_mins == pytest.approx(10.0, abs=1e-6)
    assert res.nodes_explored >= 2

    # Under 6-min freshness deadline, GBFS's greedy choice violates freshness
    infeasible = greedy_best_first_search(g, "S", "G", freshness_deadline_mins=6.0)
    assert infeasible.path_found is False
    assert infeasible.freshness_feasible is False
    assert infeasible.freshness_violation_mins == pytest.approx(4.0, abs=1e-3)

    # Unreachable destination
    assert greedy_best_first_search(g, "S", "DEAD").path_found is False

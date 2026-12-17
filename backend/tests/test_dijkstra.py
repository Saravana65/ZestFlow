from __future__ import annotations

import pytest

from core.graph import DirectedWeightedGraph
from core.graph_search import dijkstra


def _build_deterministic_graph() -> DirectedWeightedGraph:
    """
    Deterministic graph with independently verified shortest travel-time paths:
    S -> A (2m), S -> B (5m), A -> B (1m), A -> C (6m), B -> C (2m), C -> G (1m)
    Optimal S -> G = S -> A -> B -> C -> G = 2 + 1 + 2 + 1 = 6.0 mins.
    """
    g = DirectedWeightedGraph()
    g.add_node("S", 17.510, 78.620)
    g.add_node("A", 17.512, 78.622)
    g.add_node("B", 17.514, 78.624)
    g.add_node("C", 17.517, 78.627)
    g.add_node("G", 17.520, 78.630)
    g.add_node("Z", 17.530, 78.640)  # Disconnected

    g.add_edge("S", "A", distance_meters=500.0, base_duration_seconds=120.0)  # 2m
    g.add_edge("S", "B", distance_meters=900.0, base_duration_seconds=300.0)  # 5m
    g.add_edge("A", "B", distance_meters=300.0, base_duration_seconds=60.0)   # 1m
    g.add_edge("A", "C", distance_meters=1200.0, base_duration_seconds=360.0) # 6m
    g.add_edge("B", "C", distance_meters=400.0, base_duration_seconds=120.0) # 2m
    g.add_edge("C", "G", distance_meters=300.0, base_duration_seconds=60.0)  # 1m
    return g


def test_dijkstra_shortest_path_and_traffic_updates():
    g = _build_deterministic_graph()
    res = dijkstra(g, "S", "G")
    assert res.path_found is True
    assert res.algorithm_name == "DIJKSTRA"
    assert res.node_path == ["S", "A", "B", "C", "G"]
    assert res.total_cost_mins == pytest.approx(6.0, abs=1e-6)
    assert res.total_distance_meters == pytest.approx(1500.0, abs=1e-3)
    assert res.nodes_explored >= 4

    # Heavy traffic on A->B (6.0x -> 6m instead of 1m): S->B->C->G = 5 + 2 + 1 = 8m < S->A->C->G (9m)
    g.update_edge_weight("A", "B", traffic_multiplier=6.0)
    res_congested = dijkstra(g, "S", "G")
    assert res_congested.node_path == ["S", "B", "C", "G"]
    assert res_congested.total_cost_mins == pytest.approx(8.0, abs=1e-6)


def test_dijkstra_disconnected_blocked_and_freshness():
    g = _build_deterministic_graph()
    assert dijkstra(g, "S", "Z").path_found is False

    g.block_edge("C", "G")
    assert dijkstra(g, "S", "G").path_found is False

    g.unblock_edge("C", "G")
    assert dijkstra(g, "S", "G", freshness_deadline_mins=5.5).path_found is False
    assert dijkstra(g, "S", "G", freshness_deadline_mins=6.0).path_found is True

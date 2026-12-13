from __future__ import annotations

import pytest

from core.graph import DirectedWeightedGraph


def test_directed_graph_construction_mutation_and_blocking():
    g = DirectedWeightedGraph()
    g.add_node("A", 17.5100, 78.6200, kind="restaurant")
    g.add_node("B", 17.5150, 78.6250, kind="intersection")
    g.add_node("C", 17.5200, 78.6300, kind="gate")

    # Directed edge A -> B only (one-way)
    e1 = g.add_edge("A", "B", distance_meters=500.0, base_duration_seconds=60.0, road_name="OneWay Rd")
    g.add_edge("B", "C", distance_meters=600.0, base_duration_seconds=72.0)

    assert len(g.get_neighbors("A")) == 1
    assert g.get_neighbors("B")[0].to_node == "C"
    assert g.get_neighbors("C") == []  # Directed: no reverse edges unless added

    # Update edge weight
    g.update_edge_weight("A", "B", traffic_multiplier=2.5)
    assert e1.current_duration_seconds == 150.0

    # Block and unblock edge
    g.block_edge("A", "B")
    assert g.get_neighbors("A") == []
    assert len(g.get_neighbors("A", include_blocked=True)) == 1
    g.unblock_edge("A", "B")
    assert len(g.get_neighbors("A")) == 1

    # Stitch path geometry without duplicating shared node B
    coords, dists, durs, mults = g.stitch_edge_geometry([e1, g.get_neighbors("B")[0]])
    assert len(coords) == 3
    assert dists == [500.0, 600.0]
    assert durs == [60.0, 72.0]
    assert mults == [2.5, 1.0]

    # Remove node removes connected edges cleanly
    g.remove_node("B")
    assert "B" not in g.nodes
    assert g.get_neighbors("A") == []


def test_graph_rejects_negative_weights_and_invalid_multipliers():
    g = DirectedWeightedGraph()
    g.add_node("A", 17.51, 78.62)
    g.add_node("B", 17.52, 78.63)

    with pytest.raises(ValueError):
        g.add_edge("A", "B", distance_meters=-10.0, base_duration_seconds=60.0)
    with pytest.raises(ValueError):
        g.add_edge("A", "B", distance_meters=100.0, base_duration_seconds=-5.0)
    with pytest.raises(ValueError):
        g.add_edge("A", "B", distance_meters=100.0, base_duration_seconds=60.0, traffic_multiplier=0.5)

    g.add_edge("A", "B", distance_meters=100.0, base_duration_seconds=60.0)
    with pytest.raises(ValueError):
        g.update_edge_weight("A", "B", traffic_multiplier=0.8)
    with pytest.raises(ValueError):
        g.update_edge_weight("A", "B", base_duration_seconds=-1.0)

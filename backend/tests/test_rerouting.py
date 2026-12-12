from __future__ import annotations

from core.dispatcher import AlgorithmDispatcher
from core.graph import DirectedWeightedGraph
from core.rerouting import DynamicReroutingEngine, ReroutingConfig
from models.responses import RiderState


def _street_diamond_graph() -> tuple[DirectedWeightedGraph, list[str], list[list[float]], list[float], list[float]]:
    """
    A -> B -> C -> D (primary, 3 segments)
    A -> B -> E -> D (alternative bypass around C -> D or B -> C)
    """
    g = DirectedWeightedGraph(street_rerouting_supported=True)
    coords = {
        "A": (17.5165, 78.6272),
        "B": (17.5180, 78.6288),
        "C": (17.5200, 78.6310),
        "D": (17.5230, 78.6338),
        "E": (17.5195, 78.6325),
    }
    for nid, (lat, lon) in coords.items():
        g.add_node(nid, lat, lon)

    g.add_edge("A", "B", distance_meters=240.0, base_duration_seconds=30.0, geometry_coords=[[17.5165, 78.6272], [17.5180, 78.6288]])
    g.add_edge("B", "C", distance_meters=320.0, base_duration_seconds=40.0, geometry_coords=[[17.5180, 78.6288], [17.5200, 78.6310]])
    g.add_edge("C", "D", distance_meters=420.0, base_duration_seconds=50.0, geometry_coords=[[17.5200, 78.6310], [17.5230, 78.6338]])
    g.add_edge("B", "E", distance_meters=400.0, base_duration_seconds=55.0, geometry_coords=[[17.5180, 78.6288], [17.5195, 78.6325]])
    g.add_edge("E", "D", distance_meters=420.0, base_duration_seconds=55.0, geometry_coords=[[17.5195, 78.6325], [17.5230, 78.6338]])

    node_path = ["A", "B", "C", "D"]
    route_coords = [list(coords[n]) for n in node_path]
    seg_dists = [240.0, 320.0, 420.0]
    seg_durs = [30.0, 40.0, 50.0]
    return g, node_path, route_coords, seg_dists, seg_durs


def test_dynamic_rerouting_switches_path_respects_cooldown_and_preserves_prefix():
    g, node_path, route_coords, seg_dists, seg_durs = _street_diamond_graph()
    dispatcher = AlgorithmDispatcher(gbfs_order_threshold=4)
    rerouter = DynamicReroutingEngine(
        dispatcher=dispatcher,
        config=ReroutingConfig(enabled=True, min_improvement_percent=10.0, cooldown_seconds=60.0),
    )

    # Inject severe congestion on segment 1 (B -> C): 4.5x makes suffix (40*4.5 + 50 = 230s) >> B->E->D (110s)
    g.update_edge_weight("B", "C", traffic_multiplier=4.5)
    decision, new_coords, new_dists, new_durs, new_mults, new_nodes, algo = rerouter.evaluate_and_reroute(
        rider_id="R1",
        rider_state=RiderState.OUT_FOR_DELIVERY,
        route_version=1,
        route_coords=route_coords,
        seg_distances_m=seg_dists,
        seg_durations_s=seg_durs,
        seg_multipliers=[1.0, 4.5, 1.0],
        current_seg_idx=0,  # Rider is currently traversing A -> B, so anchor is node B (idx 1)
        graph=g,
        node_path=node_path,
        active_zone_orders=1,
        now_ts=1000.0,
        preserved_completed_stops=1,
    )

    assert decision.rerouted is True
    assert decision.old_route_version == 1
    assert decision.new_route_version == 2
    assert decision.preserved_completed_stops == 1
    assert algo == "A_STAR"
    # Travelled prefix A -> B must be preserved without teleporting
    assert new_nodes == ["A", "B", "E", "D"]
    assert new_coords[0] == route_coords[0]
    assert new_coords[1] == route_coords[1]
    assert len(new_mults) == len(new_coords) - 1

    # Immediate repeat call inside 60s cooldown should be blocked unless road_blocked=True
    g.update_edge_weight("B", "E", traffic_multiplier=5.0)
    g.update_edge_weight("B", "C", traffic_multiplier=1.0)
    decision_cd, _, _, _, _, nodes_cd, _ = rerouter.evaluate_and_reroute(
        rider_id="R1",
        rider_state=RiderState.OUT_FOR_DELIVERY,
        route_version=2,
        route_coords=new_coords,
        seg_distances_m=new_dists,
        seg_durations_s=new_durs,
        seg_multipliers=[1.0, 5.0, 1.0],
        current_seg_idx=0,
        graph=g,
        node_path=new_nodes,
        active_zone_orders=5,
        now_ts=1010.0,
    )
    assert decision_cd.rerouted is False
    assert decision_cd.cooldown_blocked is True
    assert nodes_cd == new_nodes

    # Road closure emergency overrides cooldown cleanly and triggers GBFS under surge orders >= 4
    g.block_edge("B", "E")
    decision_emg, _, _, _, _, nodes_emg, algo_emg = rerouter.evaluate_and_reroute(
        rider_id="R1",
        rider_state=RiderState.OUT_FOR_DELIVERY,
        route_version=2,
        route_coords=new_coords,
        seg_distances_m=new_dists,
        seg_durations_s=new_durs,
        seg_multipliers=[1.0, 5.0, 1.0],
        current_seg_idx=0,
        graph=g,
        node_path=new_nodes,
        active_zone_orders=5,
        now_ts=1010.0,
        road_blocked=True,
    )
    assert decision_emg.rerouted is True
    assert algo_emg == "GREEDY_BEST_FIRST"
    assert nodes_emg == ["A", "B", "C", "D"]


def test_dynamic_rerouting_handles_corridor_only_graph_honestly():
    g = DirectedWeightedGraph(street_rerouting_supported=False)
    g.add_node("n0", 17.5165, 78.6272)
    g.add_node("n1", 17.5230, 78.6338)
    g.add_edge("n0", "n1", distance_meters=900.0, base_duration_seconds=90.0, geometry_coords=[[17.5165, 78.6272], [17.5230, 78.6338]])

    rerouter = DynamicReroutingEngine(dispatcher=AlgorithmDispatcher())
    decision, coords, *_ = rerouter.evaluate_and_reroute(
        rider_id="R1",
        rider_state=RiderState.OUT_FOR_DELIVERY,
        route_version=1,
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        seg_distances_m=[900.0],
        seg_durations_s=[90.0],
        seg_multipliers=[3.0],
        current_seg_idx=0,
        graph=g,
        node_path=["n0", "n1"],
        active_zone_orders=1,
        now_ts=500.0,
    )
    assert decision.rerouted is False
    assert decision.no_alternative_available is True
    assert decision.old_route_version == decision.new_route_version == 1
    assert coords == [[17.5165, 78.6272], [17.5230, 78.6338]]

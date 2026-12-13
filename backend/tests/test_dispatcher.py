from __future__ import annotations

import pytest

from core.dispatcher import AlgorithmDispatcher
from core.graph_builder import GraphBuilder
from models.responses import AlgorithmMode
from sim.state_machine import SimulationEngine
from tests.test_gbfs import _build_gbfs_graph


def test_dispatcher_selection_execution_and_fallback():
    g = _build_gbfs_graph()
    dispatcher = AlgorithmDispatcher(gbfs_order_threshold=4)

    assert dispatcher.select_algorithm(0) == AlgorithmMode.A_STAR
    assert dispatcher.select_algorithm(3) == AlgorithmMode.A_STAR
    assert dispatcher.select_algorithm(4) == AlgorithmMode.GREEDY_BEST_FIRST

    # < 4 orders executes A_STAR
    out_astar = dispatcher.route_with_dispatch(g, "S", "G", active_zone_orders=2)
    assert out_astar.selected_algorithm == AlgorithmMode.A_STAR
    assert out_astar.executed_algorithm == "A_STAR"
    assert out_astar.search_result.node_path == ["S", "DETOUR_FAST", "G"]

    # >= 4 orders executes GREEDY_BEST_FIRST when feasible
    out_gbfs = dispatcher.route_with_dispatch(g, "S", "G", active_zone_orders=4)
    assert out_gbfs.selected_algorithm == AlgorithmMode.GREEDY_BEST_FIRST
    assert out_gbfs.executed_algorithm == "GREEDY_BEST_FIRST"
    assert out_gbfs.fallback_used is False
    assert out_gbfs.search_result.node_path == ["S", "NEAR_CONGESTED", "G"]

    # >= 4 orders with tight 6m deadline: GBFS fails freshness, dispatcher falls back to A_STAR
    out_fb = dispatcher.route_with_dispatch(
        g, "S", "G", active_zone_orders=4, freshness_deadline_mins=6.0
    )
    assert out_fb.selected_algorithm == AlgorithmMode.GREEDY_BEST_FIRST
    assert out_fb.executed_algorithm == "A_STAR"
    assert out_fb.fallback_used is True
    assert out_fb.search_result.path_found is True
    assert out_fb.search_result.node_path == ["S", "DETOUR_FAST", "G"]


@pytest.mark.asyncio
async def test_engine_traffic_rerouting_and_no_alternative_honesty():
    # 1. Road network graph WITH alternative route: S -> A -> G (2 segs) vs S -> B -> G
    road_osm = {
        "elements": [
            {"type": "node", "id": 1, "lat": 17.5100, "lon": 78.6200},
            {"type": "node", "id": 2, "lat": 17.5160, "lon": 78.6260},
            {"type": "node", "id": 3, "lat": 17.5140, "lon": 78.6310},
            {"type": "node", "id": 4, "lat": 17.5230, "lon": 78.6338},
            {"type": "way", "id": 10, "nodes": [1, 2, 4], "tags": {"highway": "primary"}},
            {"type": "way", "id": 11, "nodes": [1, 3, 4], "tags": {"highway": "secondary"}},
        ]
    }
    road_graph = GraphBuilder.build_road_network_from_osm_json(road_osm)
    engine = SimulationEngine(time_scale=10.0, demo_mode=False, road_graph=road_graph)

    order = await engine.create_order(
        restaurant="Mehfil",
        food_item="Biryani",
        location="Hostel Gate 2",
        route_coords=[[17.5100, 78.6200], [17.5230, 78.6338]],
    )
    rider_id = order["rider_id"]
    rider_before = engine.riders[rider_id]
    assert rider_before.route_version == 1
    initial_coords = list(rider_before.route_coords)

    # Inject heavy 8.0x traffic on segment 0 -> should reroute via alternative way 11 & increment route_version
    res = await engine.inject_traffic_jam(
        rider_id=rider_id,
        route_version=1,
        segment_index=0,
        traffic_multiplier=8.0,
    )
    assert res["success"] is True
    assert engine.riders[rider_id].route_version == 2
    assert engine.riders[rider_id].route_coords != initial_coords

    # 2. Corridor-only graph WITHOUT alternative path -> must NOT increment route_version
    corridor_engine = SimulationEngine(time_scale=10.0, demo_mode=False)
    order2 = await corridor_engine.create_order(
        restaurant="Mehfil",
        food_item="Biryani",
        location="Hostel Gate 2",
        route_coords=[[17.5100, 78.6200], [17.5160, 78.6260], [17.5230, 78.6338]],
    )
    r2_id = order2["rider_id"]
    eta_before = corridor_engine.riders[r2_id].live_eta_mins
    await corridor_engine.inject_traffic_jam(
        rider_id=r2_id,
        route_version=1,
        segment_index=0,
        traffic_multiplier=4.0,
    )
    assert corridor_engine.riders[r2_id].route_version == 1
    assert corridor_engine.riders[r2_id].live_eta_mins > eta_before

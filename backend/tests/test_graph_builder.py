from __future__ import annotations

import httpx
import pytest

from agents.routing_provider import OSRMRoutingProvider
from core.graph_builder import GraphBuilder, StopSpec
from database.cache import SQLiteCacheManager


@pytest.mark.asyncio
async def test_logistics_stop_graph_handles_unreachable_matrix_entries(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "gb.db")
    await cache.initialize()

    def handler(request: httpx.Request) -> httpx.Response:
        # 3x3 matrix where node 2 (index 2) is unreachable from node 0
        return httpx.Response(
            200,
            json={
                "code": "Ok",
                "durations": [
                    [0.0, 120.0, None],
                    [130.0, 0.0, 90.0],
                    [None, 95.0, 0.0],
                ],
                "distances": [
                    [0.0, 800.0, None],
                    [820.0, 0.0, 600.0],
                    [None, 610.0, 0.0],
                ],
                "sources": [
                    {"location": [78.620, 17.510]},
                    {"location": [78.625, 17.515]},
                    {"location": [78.633, 17.523]},
                ],
                "destinations": [
                    {"location": [78.620, 17.510]},
                    {"location": [78.625, 17.515]},
                    {"location": [78.633, 17.523]},
                ],
            },
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    router = OSRMRoutingProvider(cache=cache, http_client=client)
    builder = GraphBuilder(routing_provider=router)

    stops = [
        StopSpec("R_MEHFIL", 17.510, 78.620, kind="restaurant"),
        StopSpec("HUB_MID", 17.515, 78.625, kind="waypoint"),
        StopSpec("GATE_2", 17.523, 78.633, kind="gate"),
    ]
    graph = await builder.build_logistics_stop_graph(stops)

    assert graph.graph_type == "logistics_stop_graph"
    assert [e.to_node for e in graph.get_neighbors("R_MEHFIL")] == ["HUB_MID"]
    assert {e.to_node for e in graph.get_neighbors("HUB_MID")} == {"R_MEHFIL", "GATE_2"}

    await client.aclose()
    await cache.close()


def test_road_network_graph_from_osm_extract_respects_oneway():
    osm_extract = {
        "elements": [
            {"type": "node", "id": 1, "lat": 17.510, "lon": 78.620},
            {"type": "node", "id": 2, "lat": 17.515, "lon": 78.625},
            {"type": "node", "id": 3, "lat": 17.520, "lon": 78.630},
            {
                "type": "way",
                "id": 100,
                "nodes": [1, 2],
                "tags": {"highway": "primary", "oneway": "yes", "name": "OneWay Hwy"},
            },
            {
                "type": "way",
                "id": 101,
                "nodes": [2, 3],
                "tags": {"highway": "residential", "name": "Campus Lane"},
            },
        ]
    }
    road_graph = GraphBuilder.build_road_network_from_osm_json(osm_extract)
    assert road_graph.graph_type == "road_network_graph"
    assert road_graph.street_rerouting_supported is True
    assert [e.to_node for e in road_graph.get_neighbors("osm_1")] == ["osm_2"]
    # Reverse of oneway 1->2 is NOT present; 2->3 is bidirectional
    assert {e.to_node for e in road_graph.get_neighbors("osm_2")} == {"osm_3"}
    assert [e.to_node for e in road_graph.get_neighbors("osm_3")] == ["osm_2"]

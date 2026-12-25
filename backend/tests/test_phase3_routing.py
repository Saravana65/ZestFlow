"""Phase 3 Routing Engine Correctness, PostGIS & API Tests (ZestFlow 3.0)."""
from __future__ import annotations

import math
import os
import pathlib

import pytest
from alembic import command
from alembic.config import Config

from core.advanced_routing import (
    ALTIndex,
    RoutingObjective,
    TimeDependentProfile,
    alt_astar,
    bidirectional_astar,
    bidirectional_dijkstra,
    make_edge_cost_fn,
    yens_k_shortest_paths,
)
from core.graph_search import a_star, dijkstra, greedy_best_first_search
from core.road_network import (
    RoadNetworkGraph,
    build_hyderabad_campus_road_network,
    generate_synthetic_road_graph,
)
from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings
from database.road_network_repository import RoadNetworkRepository

TEST_DB_URL = os.getenv("TEST_DATABASE_URL", "").strip()
BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent


def test_directed_one_way_parallel_edges_and_closures():
    g = RoadNetworkGraph("unit-directed-v1")
    g.add_node("A", 17.500, 78.600)
    g.add_node("B", 17.505, 78.605)
    g.add_node("C", 17.510, 78.610)
    g.add_node("ISOLATED", 17.520, 78.620)

    # One-way A -> B, parallel faster edge A -> B, and B -> C
    g.add_road_edge("A", "B", 1000.0, speed_kmh=20.0, one_way=True, edge_id="ab_slow")
    g.add_road_edge("A", "B", 1200.0, speed_kmh=48.0, one_way=True, edge_id="ab_fast")
    g.add_road_edge("B", "C", 800.0, speed_kmh=30.0, one_way=True, edge_id="bc")

    assert g.connected_components_count() == 2
    assert g.bounding_box() is not None

    d_res = dijkstra(g, "A", "C")
    a_res = a_star(g, "A", "C")
    bd_res = bidirectional_dijkstra(g, "A", "C")
    ba_res = bidirectional_astar(g, "A", "C")

    assert d_res.path_found and a_res.path_found and bd_res.path_found and ba_res.path_found
    assert abs(d_res.total_cost_mins - a_res.total_cost_mins) < 1e-6
    assert abs(d_res.total_cost_mins - bd_res.objective_cost) < 1e-6
    assert abs(d_res.total_cost_mins - ba_res.objective_cost) < 1e-6
    assert d_res.edges[0].edge_id == "ab_fast"

    # Reverse direction blocked by one-way
    assert bidirectional_dijkstra(g, "C", "A").path_found is False
    assert bidirectional_astar(g, "C", "A").path_found is False
    assert dijkstra(g, "A", "ISOLATED").path_found is False

    # Same source and destination
    same = bidirectional_astar(g, "A", "A")
    assert same.path_found and same.node_path == ["A"] and same.objective_cost == 0.0

    # Road closure falls back to ab_slow
    g.set_edge_availability("ab_fast", False)
    after_close = bidirectional_astar(g, "A", "C")
    assert after_close.path_found and after_close.edges[0].edge_id == "ab_slow"


def test_invalid_coordinates_and_weights_rejected():
    g = RoadNetworkGraph("invalid-check")
    with pytest.raises(ValueError):
        g.add_node("BAD", 95.0, 78.6)
    with pytest.raises(ValueError):
        g.add_node("NAN", math.nan, 78.6)
    g.add_node("A", 17.50, 78.60)
    g.add_node("B", 17.51, 78.61)
    with pytest.raises(ValueError):
        g.add_road_edge("A", "B", -10.0)
    with pytest.raises(ValueError):
        g.add_road_edge("A", "B", 100.0, traffic_multiplier=0.5)


def test_alt_bidirectional_and_yens_match_dijkstra_on_synthetic_and_campus():
    campus = build_hyderabad_campus_road_network()
    synth = generate_synthetic_road_graph(120, seed=7)
    s_nodes = list(synth.nodes.keys())
    cases = [
        (campus, "n_mehfil", "n_gate_2"),
        (synth, s_nodes[0], s_nodes[-1]),
    ]
    for g, s, t in cases:
        alt_idx = ALTIndex(g, num_landmarks=6)

        d_res = dijkstra(g, s, t)
        a_res = a_star(g, s, t)
        bd_res = bidirectional_dijkstra(g, s, t)
        ba_res = bidirectional_astar(g, s, t)
        alt_res = alt_astar(g, alt_idx, s, t)
        gbfs_res = greedy_best_first_search(g, s, t)

        assert d_res.path_found and gbfs_res.path_found
        assert abs(a_res.total_cost_mins - d_res.total_cost_mins) < 1e-5
        assert abs(bd_res.objective_cost - d_res.total_cost_mins) < 1e-5
        assert abs(ba_res.objective_cost - d_res.total_cost_mins) < 1e-5
        assert abs(alt_res.objective_cost - d_res.total_cost_mins) < 1e-5

        k_paths = yens_k_shortest_paths(g, s, t, k=3)
        assert len(k_paths) >= 2
        assert abs(k_paths[0].objective_cost - d_res.total_cost_mins) < 1e-5
        # Unique loopless paths in non-decreasing cost order
        seen = set()
        for idx_p, p in enumerate(k_paths):
            assert len(p.node_path) == len(set(p.node_path))
            tup = tuple(p.node_path)
            assert tup not in seen
            seen.add(tup)
            if idx_p > 0:
                assert p.objective_cost >= k_paths[idx_p - 1].objective_cost - 1e-9


def test_time_dependent_fifo_and_multi_objective():
    g = build_hyderabad_campus_road_network()
    profile = TimeDependentProfile()
    for edges in g.adj.values():
        for e in edges:
            assert profile.validate_fifo(e) is True

    peak_fn = make_edge_cost_fn(RoutingObjective.FASTEST_TIME, time_profile=profile, departure_hour_ist=19)
    offpeak_fn = make_edge_cost_fn(RoutingObjective.FASTEST_TIME, time_profile=profile, departure_hour_ist=3)
    res_peak = bidirectional_dijkstra(g, "n_mehfil", "n_gate_2", cost_fn=peak_fn)
    res_off = bidirectional_dijkstra(g, "n_mehfil", "n_gate_2", cost_fn=offpeak_fn)
    assert res_peak.objective_cost > res_off.objective_cost

    dist_fn = make_edge_cost_fn(RoutingObjective.SHORTEST_DISTANCE)
    res_dist = bidirectional_astar(g, "n_paradise", "n_academic", objective=RoutingObjective.SHORTEST_DISTANCE, cost_fn=dist_fn)
    assert res_dist.path_found and res_dist.total_distance_meters > 0.0


def test_routing_api_endpoints(client):
    info = client.get("/routing/graph/info")
    assert info.status_code == 200
    body_info = info.json()
    assert body_info["node_count"] == 13
    assert body_info["is_synthetic_fixture"] is True

    for algo in ("DIJKSTRA", "A_STAR", "BIDIRECTIONAL_DIJKSTRA", "BIDIRECTIONAL_A_STAR", "ALT", "YENS_K_SHORTEST"):
        r = client.post(
            "/routing/compute",
            json={
                "source": {"lat": 17.5165, "lon": 78.6272},
                "destination": {"lat": 17.5230, "lon": 78.6338},
                "algorithm": algo,
                "objective": "FASTEST_TIME",
                "k_alternatives": 3,
            },
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["path_found"] is True
        assert data["route_distance_meters"] > 0.0
        assert len(data["route_geometry"]) >= 2
        if algo == "YENS_K_SHORTEST":
            assert len(data["alternatives"]) >= 2


@pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")
@pytest.mark.asyncio
async def test_postgis_road_network_persistence_and_snapping():
    import asyncio

    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    cfg.set_main_option("sqlalchemy.url", TEST_DB_URL)
    await asyncio.to_thread(command.upgrade, cfg, "head")

    mgr = PostgresEngineManager(
        DatabaseSettings(
            backend="postgresql",
            database_url=TEST_DB_URL,
            test_database_url=TEST_DB_URL,
            pool_size=5,
            max_overflow=5,
            pool_timeout_seconds=10.0,
            pool_recycle_seconds=300,
            connect_timeout_seconds=10.0,
            echo_sql=False,
            postgis_enabled=True,
        )
    )
    repo = RoadNetworkRepository()
    g = build_hyderabad_campus_road_network()
    try:
        async with mgr.session_factory() as s:
            await repo.save_graph(s, g)
            await s.commit()

            loaded = await repo.load_graph(s, g.graph_version)
            assert loaded is not None
            assert len(loaded.nodes) == len(g.nodes)
            assert loaded.edge_count() == g.edge_count()

            snapped = await repo.snap_coordinate_postgis(
                s, graph_version=g.graph_version, lat=17.5166, lon=78.6273
            )
            assert snapped is not None
            assert snapped["node_id"] == "n_mehfil"
            assert snapped["snap_distance_meters"] < 50.0
    finally:
        await mgr.dispose()

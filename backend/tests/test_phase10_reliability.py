"""Phase 10 Property-Based Invariants & Fault-Injection Reliability Tests."""
from __future__ import annotations

import asyncio
from pathlib import Path
import random

from fastapi.testclient import TestClient
import pytest

from core.advanced_routing import RoutingObjective, bidirectional_astar, bidirectional_dijkstra, make_edge_cost_fn
from core.allocation import AllocationOrder, AllocationRider, AllocationStrategy, allocate_riders
from core.batching_vrp import BatchOrder, BatchRider, BatchingStrategy, optimize_batches
from core.des_simulator import SCENARIO_LIBRARY, DiscreteEventSimulator, DispatchStrategy
from core.graph import GraphNode
from core.ml_inference import ETAPredictionMode, MLInferenceService
from core.road_network import RoadNetworkGraph
from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings
import main


def test_property_routing_astar_matches_dijkstra_and_nonnegative() -> None:
    """Property check across 10 random directed graphs: Bidirectional A* distance equals Bidirectional Dijkstra and >= 0."""
    for seed in range(10):
        rng = random.Random(1000 + seed)
        g = RoadNetworkGraph(graph_version=f"prop_{seed}")
        for i in range(15):
            g.add_node(f"N{i}", 17.50 + rng.uniform(0, 0.02), 78.60 + rng.uniform(0, 0.02))
        for i in range(15):
            for j in range(15):
                if i != j and rng.random() < 0.35:
                    d = rng.uniform(80.0, 500.0)
                    g.add_road_edge(f"N{i}", f"N{j}", d, one_way=True)
        dist_fn = make_edge_cost_fn(RoutingObjective.SHORTEST_DISTANCE)
        rd = bidirectional_dijkstra(g, "N0", "N14", cost_fn=dist_fn)
        ra = bidirectional_astar(g, "N0", "N14", objective=RoutingObjective.SHORTEST_DISTANCE, cost_fn=dist_fn)
        assert rd.path_found == ra.path_found
        if rd.path_found:
            assert rd.total_distance_meters >= 0.0
            assert abs(rd.total_distance_meters - ra.total_distance_meters) < 1e-6


def test_property_allocation_and_batching_invariants() -> None:
    """Property check: unique rider/order assignments, pickup-before-drop, and capacity limits."""
    riders = [AllocationRider(f"R{i}", 17.51 + i * 0.001, 78.62) for i in range(4)]
    orders = [AllocationOrder(f"O{j}", 17.515, 78.625, 17.52, 78.63, prep_remaining_mins=2.0, deadline_mins=45.0) for j in range(6)]
    res = allocate_riders(riders, orders, strategy=AllocationStrategy.HUNGARIAN)
    assigned_riders = [p.rider_id for p in res.assignments]
    assigned_orders = [p.order_id for p in res.assignments]
    assert len(assigned_riders) == len(set(assigned_riders))
    assert len(assigned_orders) == len(set(assigned_orders))

    b_riders = [BatchRider(f"BR{i}", 17.51, 78.62, capacity=2) for i in range(3)]
    b_orders = [BatchOrder(f"BO{j}", 17.512, 78.622, 17.52, 78.63, prep_ready_mins=1.0, deadline_mins=45.0) for j in range(5)]
    bres = optimize_batches(b_riders, b_orders, strategy=BatchingStrategy.GREEDY_BATCHING, max_orders_per_batch=2)
    for rt in bres.routes:
        assert len(rt.order_ids) <= 2
        seen_pickup: set[str] = set()
        for stop in rt.stops:
            if stop.stop_type == "PICKUP":
                seen_pickup.add(stop.order_id)
            elif stop.stop_type == "DROP":
                assert stop.order_id in seen_pickup


def test_fault_injection_missing_ml_artifacts_and_invalid_postgres_no_sqlite_fallback(tmp_path: Path) -> None:
    """Fault injection: missing ML artifacts trigger explicit fallback; bad PG URL never falls back to SQLite."""
    svc = MLInferenceService(artifact_dir=tmp_path / "nonexistent")
    pred = svc.predict_single({"road_distance_km": 2.0, "estimated_prep_mins": 8.0}, mode=ETAPredictionMode.AUTO)
    assert pred.fallback_used is True
    assert pred.prediction_source == "RULE_BASED_FALLBACK"

    bad_pg = DatabaseSettings(
        backend="postgresql",
        database_url="postgresql+asyncpg://zestflow:wrong@127.0.0.1:5999/nonexistent",
        test_database_url="postgresql+asyncpg://zestflow:wrong@127.0.0.1:5999/nonexistent",
        pool_size=2,
        max_overflow=0,
        pool_timeout_seconds=1.0,
        pool_recycle_seconds=60,
        connect_timeout_seconds=1.0,
        echo_sql=False,
        postgis_enabled=True,
    )
    mgr = PostgresEngineManager(bad_pg)
    with pytest.raises(Exception):
        asyncio.run(mgr.health_check())


def test_fault_injection_malformed_requests_and_benchmarks_endpoint() -> None:
    with TestClient(main.app) as client:
        r_bad_sc = client.post("/des/run", json={"scenario_id": "does_not_exist"})
        assert r_bad_sc.status_code == 404

        r_bad_strat = client.post("/des/run", json={"scenario_id": "small_campus", "strategy": "BAD_STRAT"})
        assert r_bad_strat.status_code == 422

        r_bench = client.get("/des/benchmarks")
        assert r_bench.status_code == 200

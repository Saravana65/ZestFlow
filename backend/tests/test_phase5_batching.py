"""Phase 5 DBSCAN, Batch Feasibility, OR-Tools VRP & Concurrency Tests."""
from __future__ import annotations

import asyncio
import os
import pathlib
import random

import pytest
from alembic import command
from alembic.config import Config

from core.allocation import hungarian_solve
from core.batching_vrp import (
    BatchOrder,
    BatchRider,
    BatchingStrategy,
    RouteStop,
    optimize_batches,
    replan_batches,
    solve_tsp_nearest_neighbor_2opt,
    validate_route_feasibility,
)
from core.dbscan import ClusterableOrder, dbscan_cluster_orders
from database.batching_repository import BatchingRepository, DuplicateBatchAssignmentError
from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings

TEST_DB_URL = os.getenv("TEST_DATABASE_URL", "").strip()
BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent


def test_hungarian_matches_scipy_linear_sum_assignment():
    from scipy.optimize import linear_sum_assignment

    rng = random.Random(99)
    for r, c in [(4, 4), (6, 3), (3, 7), (10, 10)]:
        mat = [[round(rng.uniform(1.0, 100.0), 4) for _ in range(c)] for _ in range(r)]
        ours = hungarian_solve(mat)
        ri_ref, ci_ref = linear_sum_assignment(mat)
        our_cost = sum(mat[i][j] for i, j in ours)
        ref_cost = sum(mat[int(i)][int(j)] for i, j in zip(ri_ref, ci_ref))
        assert abs(our_cost - ref_cost) < 1e-6


def test_dbscan_clustering_and_noise_handling():
    assert dbscan_cluster_orders([]).clusters == []

    with pytest.raises(ValueError):
        ClusterableOrder("BAD", 95.0, 78.6, 17.5, 78.6)

    orders = [
        ClusterableOrder("O1", 17.5165, 78.6272, 17.5230, 78.6338),
        ClusterableOrder("O2", 17.5167, 78.6274, 17.5232, 78.6340),
        ClusterableOrder("O3", 17.5166, 78.6273, 17.5231, 78.6339),
        ClusterableOrder("O_NOISE", 17.5800, 78.7000, 17.5900, 78.7100),
    ]
    res = dbscan_cluster_orders(orders, eps_km=0.5, min_samples=2, mode="corridor")
    assert len(res.clusters) == 1
    assert set(res.clusters[0].order_ids) == {"O1", "O2", "O3"}
    assert res.clusters[0].is_candidate_only is True
    assert res.noise_order_ids == ["O_NOISE"]


def test_tsp_and_feasibility_constraints():
    pts = [("A", 17.500, 78.600), ("B", 17.510, 78.610), ("C", 17.502, 78.602)]
    tour, dist_m = solve_tsp_nearest_neighbor_2opt(pts)
    assert tour[0] == "A" and set(tour) == {"A", "B", "C"} and dist_m > 0.0

    rider = BatchRider("R1", 17.5165, 78.6272, vehicle_capacity=2)
    o1 = BatchOrder("O1", 17.5165, 78.6272, 17.5205, 78.6302, demand=2)
    # Drop before pickup must fail
    ok, reasons, _, _, _ = validate_route_feasibility(
        rider,
        {"O1": o1},
        [
            RouteStop("O1", "DROP", o1.delivery_lat, o1.delivery_lon, 0.0),
            RouteStop("O1", "PICKUP", o1.pickup_lat, o1.pickup_lon, 0.0),
        ],
    )
    assert ok is False and "drop_before_pickup_O1" in reasons


def test_ortools_vrp_pdp_and_dynamic_replanning():
    riders = [
        BatchRider("R1", 17.5165, 78.6272, vehicle_capacity=3),
        BatchRider("R2", 17.5080, 78.6180, vehicle_capacity=3),
    ]
    orders = [
        BatchOrder("O1", 17.5165, 78.6272, 17.5230, 78.6338, prep_ready_mins=2.0, deadline_mins=35.0),
        BatchOrder("O2", 17.5167, 78.6274, 17.5232, 78.6340, prep_ready_mins=2.0, deadline_mins=35.0),
        BatchOrder("O3", 17.5080, 78.6180, 17.5120, 78.6215, prep_ready_mins=2.0, deadline_mins=35.0),
    ]
    res = optimize_batches(riders, orders, strategy=BatchingStrategy.OR_TOOLS_VRP, time_limit_seconds=1.5)
    assert res.assigned_order_count == 3
    assert res.unassigned_order_ids == []
    for rt in res.routes:
        # Verify pickup appears before drop for every order in the route
        pos = {(s.order_id, s.stop_type): idx for idx, s in enumerate(rt.stops)}
        for oid in rt.order_ids:
            assert pos[(oid, "PICKUP")] < pos[(oid, "DROP")]

    # Dynamic replanning: PICKED_UP order stays locked on R1
    orders[0].status = "PICKED_UP"
    orders[0].assigned_rider_id = "R1"
    locked, replanned = replan_batches(riders, orders, strategy=BatchingStrategy.OR_TOOLS_VRP)
    assert locked == ["O1"]
    assert replanned.assigned_order_count == 2
    assert all(rt.rider_id != "R1" for rt in replanned.routes)


def test_batching_api_endpoints(client):
    clu = client.post(
        "/batching/cluster-preview",
        json={
            "orders": [
                {"order_id": "O1", "pickup_lat": 17.5165, "pickup_lon": 78.6272, "delivery_lat": 17.5230, "delivery_lon": 78.6338},
                {"order_id": "O2", "pickup_lat": 17.5166, "pickup_lon": 78.6273, "delivery_lat": 17.5231, "delivery_lon": 78.6339},
            ],
            "eps_km": 0.5,
            "min_samples": 2,
        },
    )
    assert clu.status_code == 200, clu.text
    assert len(clu.json()["clusters"]) == 1

    prev = client.post(
        "/batching/preview",
        json={
            "riders": [{"rider_id": "R1", "lat": 17.5165, "lon": 78.6272, "vehicle_capacity": 3}],
            "orders": [
                {"order_id": "O1", "pickup_lat": 17.5165, "pickup_lon": 78.6272, "delivery_lat": 17.5230, "delivery_lon": 78.6338},
                {"order_id": "O2", "pickup_lat": 17.5167, "pickup_lon": 78.6274, "delivery_lat": 17.5232, "delivery_lon": 78.6340},
            ],
            "strategy": "OR_TOOLS_VRP",
        },
    )
    assert prev.status_code == 200, prev.text
    assert prev.json()["assigned_order_count"] == 2
    assert prev.json()["persisted"] is False


@pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")
@pytest.mark.asyncio
async def test_postgres_batching_persistence_and_concurrent_protection():
    from sqlalchemy import text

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
    repo = BatchingRepository()
    riders = [BatchRider("R_BATCH_1", 17.5165, 78.6272, vehicle_capacity=3)]
    orders = [
        BatchOrder("O_BATCH_1", 17.5165, 78.6272, 17.5230, 78.6338),
        BatchOrder("O_BATCH_2", 17.5167, 78.6274, 17.5232, 78.6340),
    ]
    res = optimize_batches(riders, orders, strategy=BatchingStrategy.OR_TOOLS_VRP)
    assert res.assigned_order_count == 2
    try:
        async with mgr.session_factory() as s:
            await s.execute(text("DELETE FROM delivery_batches WHERE rider_id = 'R_BATCH_1'"))
            await s.commit()

        async def try_commit():
            async with mgr.session_factory() as s:
                return await repo.commit_routes(s, res.routes, strategy=res.strategy, solver_ms=res.solver_ms)

        outcomes = await asyncio.gather(try_commit(), try_commit(), return_exceptions=True)
        successes = [o for o in outcomes if isinstance(o, list)]
        failures = [o for o in outcomes if isinstance(o, DuplicateBatchAssignmentError)]
        assert len(successes) == 1
        assert len(failures) == 1
    finally:
        await mgr.dispose()

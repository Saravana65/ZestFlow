"""Phase 4 Intelligent Rider Allocation, Hungarian & PostgreSQL Concurrency Tests."""
from __future__ import annotations

import asyncio
import math
import os
import pathlib
import random

import pytest
from alembic import command
from alembic.config import Config

from core.allocation import (
    AllocationOrder,
    AllocationProfileName,
    AllocationRider,
    AllocationStrategy,
    allocate_riders,
    compute_fairness_metrics,
    hungarian_solve,
)
from core.road_network import build_hyderabad_campus_road_network
from database.allocation_repository import AllocationRepository, DuplicateActiveAssignmentError
from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings

TEST_DB_URL = os.getenv("TEST_DATABASE_URL", "").strip()
BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent


def _bruteforce_min_assignment(mat: list[list[float]]) -> float:
    """Exact reference solver for small matrices (R, C <= 6) to verify hungarian_solve."""
    import itertools

    r, c = len(mat), len(mat[0])
    k = min(r, c)
    best = float("inf")
    for rows in itertools.permutations(range(r), k):
        for cols in itertools.combinations(range(c), k):
            cost = sum(mat[ri][ci] for ri, ci in zip(rows, cols))
            if cost < best:
                best = cost
    return best


def test_hungarian_matches_exact_reference_on_random_and_rectangular_matrices():
    rng = random.Random(42)
    for r, c in [(1, 1), (2, 4), (4, 2), (4, 4), (5, 3), (3, 5), (5, 5)]:
        for _ in range(10):
            mat = [[round(rng.uniform(0.5, 50.0), 3) for _ in range(c)] for _ in range(r)]
            pairs = hungarian_solve(mat)
            assert len(pairs) == min(r, c)
            assert len({ri for ri, _ in pairs}) == len(pairs)
            assert len({ci for _, ci in pairs}) == len(pairs)
            got = sum(mat[ri][ci] for ri, ci in pairs)
            ref = _bruteforce_min_assignment(mat)
            assert abs(got - ref) < 1e-6


def test_hungarian_rejects_invalid_and_empty_matrices():
    assert hungarian_solve([]) == []
    assert hungarian_solve([[]]) == []
    with pytest.raises(ValueError):
        hungarian_solve([[-1.0, 2.0]])
    with pytest.raises(ValueError):
        hungarian_solve([[math.nan, 1.0]])
    with pytest.raises(ValueError):
        hungarian_solve([[1.0], [1.0, 2.0]])


def test_hungarian_beats_greedy_on_classic_conflict_scenario():
    # R1 is slightly closer to O1 (1km) than R2 (2km),
    # while R1->O2 is 2km and R2->O2 is 15km.
    # Greedy picks R1->O1 (1) + R2->O2 (15) = 16; Hungarian picks R1->O2 + R2->O1 = 4!
    riders = [
        AllocationRider("R1", 17.500, 78.600, speed_kmh=24.0),
        AllocationRider("R2", 17.500, 78.620, speed_kmh=24.0),
    ]
    orders = [
        AllocationOrder("O1", 17.500, 78.608, 17.510, 78.610),
        AllocationOrder("O2", 17.500, 78.590, 17.510, 78.595),
    ]
    g_res = allocate_riders(riders, orders, strategy=AllocationStrategy.GREEDY_MIN_COST)
    h_res = allocate_riders(riders, orders, strategy=AllocationStrategy.HUNGARIAN)
    assert len(h_res.assignments) == 2
    assert h_res.total_cost < g_res.total_cost


def test_infeasible_capacity_unavailable_and_locked_orders():
    riders = [
        AllocationRider("R_UNAVAIL", 17.51, 78.62, available=False),
        AllocationRider("R_SMALL", 17.51, 78.62, available=True, max_capacity=1),
    ]
    orders = [
        AllocationOrder("O_HEAVY", 17.515, 78.625, 17.52, 78.63, required_capacity=2),
        AllocationOrder("O_LOCKED", 17.515, 78.625, 17.52, 78.63, assignment_status="PICKED_UP"),
    ]
    res = allocate_riders(riders, orders, strategy=AllocationStrategy.HUNGARIAN)
    assert res.assignments == []
    assert set(res.unassigned_order_ids) == {"O_HEAVY", "O_LOCKED"}
    assert set(res.idle_rider_ids) == {"R_UNAVAIL", "R_SMALL"}


def test_road_graph_integration_and_fairness_metrics():
    g = build_hyderabad_campus_road_network()
    riders = [
        AllocationRider("R1", 17.5165, 78.6272, current_workload=0),
        AllocationRider("R2", 17.5080, 78.6180, current_workload=4),
    ]
    orders = [
        AllocationOrder("O1", 17.5205, 78.6302, 17.5230, 78.6338),
    ]
    res = allocate_riders(
        riders,
        orders,
        strategy=AllocationStrategy.HUNGARIAN,
        profile_name=AllocationProfileName.FAIRNESS_WEIGHTED,
        road_graph=g,
    )
    assert len(res.assignments) == 1
    assert res.assignments[0].rider_id == "R1"
    fm = compute_fairness_metrics([2, 2, 2])
    assert fm.jains_fairness_index == 1.0
    assert fm.gini_coefficient == 0.0


def test_allocation_api_endpoints(client):
    payload = {
        "riders": [
            {"rider_id": "R1", "lat": 17.5165, "lon": 78.6272, "available": True},
            {"rider_id": "R2", "lat": 17.5080, "lon": 78.6180, "available": True},
        ],
        "orders": [
            {
                "order_id": "O1",
                "restaurant_lat": 17.5165,
                "restaurant_lon": 78.6272,
                "customer_lat": 17.5230,
                "customer_lon": 78.6338,
            },
            {
                "order_id": "O2",
                "restaurant_lat": 17.5080,
                "restaurant_lon": 78.6180,
                "customer_lat": 17.5205,
                "customer_lon": 78.6302,
            },
        ],
        "strategy": "HUNGARIAN",
        "profile": "balanced",
        "use_road_graph": True,
    }
    prev = client.post("/allocation/preview", json=payload)
    assert prev.status_code == 200, prev.text
    assert prev.json()["persisted"] is False
    assert len(prev.json()["assignments"]) == 2

    comp = client.post("/allocation/compare", json=payload)
    assert comp.status_code == 200, comp.text
    assert set(comp.json()["strategies"].keys()) == {
        "FIRST_AVAILABLE",
        "NEAREST_AVAILABLE",
        "GREEDY_MIN_COST",
        "HUNGARIAN",
    }

    hist = client.get("/allocation/history")
    assert hist.status_code == 200


@pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")
@pytest.mark.asyncio
async def test_postgres_allocation_persistence_and_concurrent_duplicate_protection():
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
    repo = AllocationRepository()
    riders = [AllocationRider("R_PG_1", 17.5165, 78.6272)]
    orders = [AllocationOrder("O_PG_1", 17.5165, 78.6272, 17.5230, 78.6338)]
    res = allocate_riders(riders, orders, strategy=AllocationStrategy.HUNGARIAN)
    try:
        async with mgr.session_factory() as s:
            await s.execute(text("DELETE FROM rider_assignments WHERE order_id = 'O_PG_1' OR rider_id = 'R_PG_1'"))
            await s.commit()

        # Two concurrent commits for the same rider/order: exactly one succeeds, one raises DuplicateActiveAssignmentError
        async def try_commit():
            async with mgr.session_factory() as s:
                return await repo.commit_batch(s, res)

        outcomes = await asyncio.gather(try_commit(), try_commit(), return_exceptions=True)
        successes = [o for o in outcomes if isinstance(o, str)]
        failures = [o for o in outcomes if isinstance(o, DuplicateActiveAssignmentError)]
        assert len(successes) == 1
        assert len(failures) == 1

        async with mgr.session_factory() as s:
            assert await repo.cancel_assignment(s, "O_PG_1", "test_cleanup") is True
    finally:
        await mgr.dispose()

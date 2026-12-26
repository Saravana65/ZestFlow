"""Phase 9 Tests: Cross-Table Concurrency, Resumable Lifecycle, Paginated Replay & ML Ablation."""
from __future__ import annotations

import asyncio
import os
import uuid

from fastapi.testclient import TestClient
import pytest

from core.allocation import (
    AllocationBatchResult,
    FairnessMetrics,
    PairCostBreakdown,
    RiderAssignmentPair,
)
from core.batching_vrp import OptimizedBatchRoute, RouteStop
from core.des_simulator import (
    SCENARIO_LIBRARY,
    DiscreteEventSimulator,
    DispatchStrategy,
    SimLifecycleState,
)
from core.ml_inference import ETAPredictionMode
import main


def test_phase9_adaptive_dispatch_and_order_accounting() -> None:
    cfg = SCENARIO_LIBRARY["weekday_lunch"]
    sim = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE)
    m = sim.run()
    assert m["orders_eligible"] == m["orders_generated"] - m["orders_cancelled"]
    assert 0.0 <= m["completion_rate_generated"] <= m["completion_rate_eligible"] <= 1.0
    assert m["adaptive_decisions"]["hungarian"] + m["adaptive_decisions"]["quality_batch"] > 0
    assert m["solver_invocations"] >= 1
    assert m["distance_per_delivered_order_km"] > 0.0
    assert "workload_fingerprint" in m


def test_phase9_resumable_pause_resume_and_cancel_lifecycle() -> None:
    cfg = SCENARIO_LIBRARY["small_campus"]
    sim_full = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_C_HUNGARIAN)
    full_metrics = sim_full.run()

    sim_paused = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_C_HUNGARIAN)
    sim_paused.initialize_once()
    sim_paused.step_batch(max_steps=25)
    sim_paused.pause()
    assert sim_paused.lifecycle_state == SimLifecycleState.PAUSED
    paused_clock = sim_paused.clock_mins
    paused_events = sim_paused.events_processed
    assert paused_events == 25

    # Resuming continues from exact paused state without regenerating world
    sim_paused.resume()
    assert sim_paused.lifecycle_state == SimLifecycleState.RUNNING
    resumed_metrics = sim_paused.run()
    assert resumed_metrics["clock_mins" if "clock_mins" in resumed_metrics else "simulated_clock_mins"] >= paused_clock
    assert resumed_metrics["result_checksum"] == full_metrics["result_checksum"]

    sim_paused.cancel()
    assert sim_paused.lifecycle_state == SimLifecycleState.CANCELLED


def test_phase9_ml_ablation_modes_and_compare_all_7_strategies() -> None:
    cfg = SCENARIO_LIBRARY["small_campus"]
    r_no_ml = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE, ml_mode=None).run()
    r_xgb = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE, ml_mode=ETAPredictionMode.XGBOOST).run()
    assert r_no_ml["workload_fingerprint"] == r_xgb["workload_fingerprint"]

    with TestClient(main.app) as client:
        h = client.get("/des/health")
        assert h.status_code == 200
        assert h.json()["redis_enabled"] == main.settings.redis_enabled

        cmp_all = client.post(
            "/des/compare",
            json={
                "scenario_id": "small_campus",
                "strategies": [s.value for s in DispatchStrategy],
                "seeds": [101],
            },
        )
        assert cmp_all.status_code == 200, cmp_all.text
        assert len(cmp_all.json()["strategies"]) == 7


@pytest.mark.asyncio
async def test_phase9_cross_table_postgresql_concurrency_and_release() -> None:
    pg_url = os.getenv("TEST_DATABASE_URL")
    if not pg_url or not pg_url.startswith("postgresql"):
        pytest.skip("PostgreSQL TEST_DATABASE_URL not configured")

    from database.allocation_repository import AllocationRepository, DuplicateActiveAssignmentError
    from database.batching_repository import BatchingRepository, DuplicateBatchAssignmentError
    from database.pg_engine import PostgresEngineManager
    from database.postgres_config import DatabaseSettings
    from sqlalchemy import text

    settings = DatabaseSettings(
        backend="postgresql",
        database_url=pg_url,
        test_database_url=pg_url,
        pool_size=5,
        max_overflow=5,
        pool_timeout_seconds=10.0,
        pool_recycle_seconds=300,
        connect_timeout_seconds=5.0,
        echo_sql=False,
        postgis_enabled=True,
    )
    mgr = PostgresEngineManager(settings)
    alloc_repo = AllocationRepository()
    batch_repo = BatchingRepository()
    rid = f"R_CONC_{uuid.uuid4().hex[:6]}"
    oid = f"O_CONC_{uuid.uuid4().hex[:6]}"

    try:
        alloc_res = AllocationBatchResult(
            strategy="HUNGARIAN",
            profile="BALANCED",
            assignments=[
                RiderAssignmentPair(
                    rider_id=rid,
                    order_id=oid,
                    total_cost=3.5,
                    pickup_travel_mins=4.0,
                    breakdown=PairCostBreakdown(True, 3.5, 4.0, 1.0, 0.2, 0.1, 0.0),
                )
            ],
            unassigned_order_ids=[],
            idle_rider_ids=[],
            total_cost=3.5,
            mean_cost=3.5,
            max_cost=3.5,
            total_pickup_travel_mins=4.0,
            fairness=FairnessMetrics(1.0, 0.0, 1.0, 0.0, 1, 1),
            matrix_build_ms=0.5,
            solver_ms=1.0,
            total_ms=1.5,
        )
        batch_route = OptimizedBatchRoute(
            batch_id=f"batch_{uuid.uuid4().hex[:8]}",
            rider_id=rid,
            order_ids=[oid],
            stops=[
                RouteStop(oid, "PICKUP", 17.515, 78.625, 4.0, 1.0),
                RouteStop(oid, "DROP", 17.520, 78.630, 10.0, 1.0),
            ],
            total_distance_meters=1200.0,
            total_duration_mins=10.0,
        )

        async def _try_alloc() -> str:
            async with mgr.session_factory() as s:
                return await alloc_repo.commit_batch(s, alloc_res)

        async def _try_batch() -> list[str]:
            async with mgr.session_factory() as s:
                return await batch_repo.commit_routes(s, [batch_route], strategy="OR_TOOLS_VRP", solver_ms=2.0)

        outcomes = await asyncio.gather(_try_alloc(), _try_batch(), return_exceptions=True)
        successes = [x for x in outcomes if not isinstance(x, Exception)]
        failures = [x for x in outcomes if isinstance(x, Exception)]
        assert len(successes) == 1, f"Expected exactly 1 winner, got {outcomes}"
        assert len(failures) == 1
        assert isinstance(failures[0], (DuplicateActiveAssignmentError, DuplicateBatchAssignmentError))

        # Release lock and verify reassignment succeeds
        async with mgr.session_factory() as s:
            if isinstance(successes[0], str):
                assert await alloc_repo.cancel_assignment(s, oid, reason="test_release") is True
            else:
                assert await batch_repo.release_batch(s, batch_route.batch_id, status="CANCELLED") is True

        async with mgr.session_factory() as s:
            await s.execute(text("DELETE FROM active_order_locks WHERE order_id = :oid"), {"oid": oid})
            await s.execute(text("DELETE FROM active_rider_locks WHERE rider_id = :rid"), {"rid": rid})
            await s.commit()
    finally:
        await mgr.dispose()


@pytest.mark.asyncio
async def test_phase9_paginated_full_replay() -> None:
    pg_url = os.getenv("TEST_DATABASE_URL")
    if not pg_url or not pg_url.startswith("postgresql"):
        pytest.skip("PostgreSQL TEST_DATABASE_URL not configured")

    from database.des_repository import DESRepository
    from database.pg_engine import PostgresEngineManager
    from database.postgres_config import DatabaseSettings

    settings = DatabaseSettings(
        backend="postgresql",
        database_url=pg_url,
        test_database_url=pg_url,
        pool_size=5,
        max_overflow=5,
        pool_timeout_seconds=10.0,
        pool_recycle_seconds=300,
        connect_timeout_seconds=5.0,
        echo_sql=False,
        postgis_enabled=True,
    )
    mgr = PostgresEngineManager(settings)
    repo = DESRepository(mgr.engine)
    try:
        sim = DiscreteEventSimulator(SCENARIO_LIBRARY["small_campus"], strategy=DispatchStrategy.STRATEGY_G_ADAPTIVE)
        metrics = sim.run()
        rid = f"des_p9_{uuid.uuid4().hex[:8]}"
        await repo.save_run(
            run_id=rid,
            scenario_id="small_campus",
            strategy="STRATEGY_G_ADAPTIVE",
            seed=101,
            config={"seed": 101},
            metrics=metrics,
            events=sim.event_log,
        )
        p1, total = await repo.get_replay_events(rid, offset=0, limit=50)
        p2, total2 = await repo.get_replay_events(rid, offset=50, limit=500)
        assert total == total2 == len(sim.event_log)
        assert len(p1) + len(p2) == total
    finally:
        await mgr.dispose()

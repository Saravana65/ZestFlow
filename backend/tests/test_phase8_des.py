"""Phase 8 Automated Tests: DES Clock, State Machine, Queueing, Replay, API & PostgreSQL."""
from __future__ import annotations

import os
import uuid

from fastapi.testclient import TestClient
import pytest

from core.des_simulator import (
    SCENARIO_LIBRARY,
    DiscreteEventSimulator,
    DispatchStrategy,
    ScenarioConfig,
    SimOrderState,
    run_monte_carlo_comparison,
)
import main


def test_des_deterministic_event_ordering_and_cancellation() -> None:
    cfg = SCENARIO_LIBRARY["small_campus"]
    s1 = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_C_HUNGARIAN)
    s2 = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_C_HUNGARIAN)
    r1 = s1.run()
    r2 = s2.run()
    assert r1["result_checksum"] == r2["result_checksum"]
    assert r1["orders_generated"] == r2["orders_generated"]
    assert r1["events_processed"] == r2["events_processed"]
    assert s1.event_log[:10] == s2.event_log[:10]

    # Verify event cancellation removes event from execution
    sim = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.BASELINE_A_FIRST_AVAILABLE)
    ev = sim.schedule(5.0, "CUSTOM_TEST_EVENT")
    sim.cancel_event(ev)
    res = sim.run()
    assert res["events_processed"] > 0
    assert not any(e["event_type"] == "CUSTOM_TEST_EVENT" for e in sim.event_log)


def test_des_invalid_state_transition_rejected() -> None:
    cfg = SCENARIO_LIBRARY["small_campus"]
    sim = DiscreteEventSimulator(cfg)
    sim._initialize_world()
    first_order = next(iter(sim.orders.values()))
    with pytest.raises(ValueError, match="Invalid order transition"):
        sim._transition_order(first_order, SimOrderState.DELIVERED)


def test_des_paired_monte_carlo_and_ml_integration() -> None:
    mc = run_monte_carlo_comparison(
        "small_campus",
        [DispatchStrategy.BASELINE_A_FIRST_AVAILABLE, DispatchStrategy.STRATEGY_F_INTEGRATED_ML],
        seeds=[42, 43],
    )
    assert "BASELINE_A_FIRST_AVAILABLE" in mc["strategies"]
    assert "STRATEGY_F_INTEGRATED_ML" in mc["strategies"]
    assert mc["strategies"]["STRATEGY_F_INTEGRATED_ML"]["mean_completion_rate"] > 0.5


def test_des_api_endpoints_and_isolation() -> None:
    with TestClient(main.app) as client:
        sc = client.get("/des/scenarios")
        assert sc.status_code == 200
        assert len(sc.json()["scenarios"]) >= 10

        run_resp = client.post(
            "/des/run",
            json={"scenario_id": "small_campus", "strategy": "STRATEGY_F_INTEGRATED_ML", "seed": 77, "persist": False},
        )
        assert run_resp.status_code == 200, run_resp.text
        data = run_resp.json()
        assert data["metrics"]["orders_delivered"] > 0
        # Ensure live engine.orders was not mutated by simulation
        assert not any(oid.startswith("SIM_ORD_") for oid in main.engine.orders)

        cmp_resp = client.post(
            "/des/compare",
            json={"scenario_id": "small_campus", "strategies": ["BASELINE_A_FIRST_AVAILABLE", "STRATEGY_E_QUALITY_KOT"], "seeds": [11, 12]},
        )
        assert cmp_resp.status_code == 200


@pytest.mark.asyncio
async def test_postgres_des_persistence_and_replay() -> None:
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
        cfg = SCENARIO_LIBRARY["small_campus"]
        sim = DiscreteEventSimulator(cfg, strategy=DispatchStrategy.STRATEGY_F_INTEGRATED_ML)
        metrics = sim.run()
        rid = f"des_test_{uuid.uuid4().hex[:8]}"
        await repo.save_run(
            run_id=rid,
            scenario_id=cfg.scenario_id,
            strategy=DispatchStrategy.STRATEGY_F_INTEGRATED_ML.value,
            seed=cfg.seed,
            config={"seed": cfg.seed},
            metrics=metrics,
            events=sim.event_log,
        )
        loaded = await repo.get_run(rid)
        assert loaded is not None
        assert loaded["result_checksum"] == metrics["result_checksum"]
        replay, total_ev = await repo.get_replay_events(rid, offset=0, limit=50)
        assert total_ev >= len(replay) > 0
        assert replay[0]["seq"] == sim.event_log[0]["seq"]
    finally:
        await mgr.dispose()

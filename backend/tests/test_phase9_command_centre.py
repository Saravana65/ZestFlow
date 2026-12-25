"""Phase 9 Automated Tests: Adaptive Dispatch, Denominators, Paginated Replay & Observability."""
from __future__ import annotations

import os
import uuid

from fastapi.testclient import TestClient
import pytest

from core.des_simulator import SCENARIO_LIBRARY, DiscreteEventSimulator, DispatchStrategy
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


def test_phase9_system_health_and_adaptive_api() -> None:
    with TestClient(main.app) as client:
        h = client.get("/des/health")
        assert h.status_code == 200
        hd = h.json()
        assert hd["api_status"] == "ok"
        assert hd["redis_enabled"] is False

        r = client.post(
            "/des/run",
            json={"scenario_id": "small_campus", "strategy": "STRATEGY_G_ADAPTIVE", "seed": 99, "persist": False},
        )
        assert r.status_code == 200, r.text
        assert r.json()["metrics"]["strategy"] == "STRATEGY_G_ADAPTIVE"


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

"""Phase 6 Food Freshness, Thermal Modelling & Quality-Aware Optimization Tests."""
from __future__ import annotations

import asyncio
import math
import os
import pathlib

import pytest
from alembic import command
from alembic.config import Config

from core.allocation import AllocationOrder, AllocationRider
from core.batching_vrp import BatchOrder, BatchRider
from core.freshness_engine import (
    QUALITY_PROFILES,
    DecayModelType,
    MultiObjectiveProfile,
    QualityRiskLevel,
    allocate_riders_quality_aware,
    assess_order_quality,
    compute_freshness_score,
    estimate_temperature_c,
    optimize_batches_quality_aware,
    prioritize_orders_for_quality,
    synchronize_preparation,
)
from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings
from database.quality_repository import QualityRepository

TEST_DB_URL = os.getenv("TEST_DATABASE_URL", "").strip()
BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent


def test_freshness_decay_models_boundaries_and_monotonicity():
    for model in DecayModelType:
        assert compute_freshness_score(0.0, 0.03, model=model) == 1.0
        s1 = compute_freshness_score(5.0, 0.03, model=model)
        s2 = compute_freshness_score(15.0, 0.03, model=model)
        s3 = compute_freshness_score(30.0, 0.03, model=model)
        assert 0.0 <= s3 <= s2 <= s1 <= 1.0

    with pytest.raises(ValueError):
        compute_freshness_score(-1.0, 0.02)
    with pytest.raises(ValueError):
        compute_freshness_score(5.0, -0.02)
    with pytest.raises(ValueError):
        compute_freshness_score(math.nan, 0.02)


def test_thermal_model_cooling_warming_and_measured_override():
    # Hot food cools toward ambient 28C
    t_hot, sim_hot = estimate_temperature_c(
        10.0, initial_temp_c=78.0, ambient_temp_c=28.0, thermal_k_per_min=0.03, packaging="standard"
    )
    assert sim_hot is True and 28.0 < t_hot < 78.0

    # Cold food warms toward ambient 28C
    t_cold, sim_cold = estimate_temperature_c(
        10.0, initial_temp_c=-14.0, ambient_temp_c=28.0, thermal_k_per_min=0.05, packaging="cold_pack"
    )
    assert sim_cold is True and -14.0 < t_cold < 28.0

    # Measured sensor temperature sets is_simulated=False
    t_meas, sim_meas = estimate_temperature_c(
        10.0, initial_temp_c=78.0, ambient_temp_c=28.0, thermal_k_per_min=0.03, measured_temp_c=64.2
    )
    assert t_meas == 64.2 and sim_meas is False


def test_quality_assessment_sensitivity_prep_sync_and_starvation():
    qa_ice = assess_order_quality("O_ICE", "ICE_CREAM", post_ready_wait_mins=5.0, transit_mins=15.0)
    assert qa_ice.threshold_violated is True
    assert qa_ice.risk_level == QualityRiskLevel.CRITICAL
    assert qa_ice.sensitivity_low_k_score >= qa_ice.quality_at_delivery >= qa_ice.sensitivity_high_k_score

    sync_delay = synchronize_preparation("O1", estimated_kpt_mins=8.0, rider_eta_mins=15.0)
    assert sync_delay.sync_status == "DELAY_KOT" and sync_delay.recommended_kot_delay_mins == 7.0

    # Starvation prevention: long-waiting BIRYANI overtakes fresh low-wait PIZZA
    ranked = prioritize_orders_for_quality(
        [
            {"order_id": "O_FRESH_PIZZA", "category": "PIZZA", "waiting_mins": 0.0, "est_transit_mins": 8.0},
            {"order_id": "O_STARVED_BIRYANI", "category": "BIRYANI", "waiting_mins": 45.0, "est_transit_mins": 8.0},
        ]
    )
    assert ranked[0]["order_id"] == "O_STARVED_BIRYANI"


def test_quality_aware_allocation_and_batching():
    riders = [
        AllocationRider("R1", 17.5165, 78.6272),
        AllocationRider("R2", 17.5500, 78.6500),
    ]
    orders = [
        AllocationOrder("O_ICE", 17.5165, 78.6272, 17.5205, 78.6302),
        AllocationOrder("O_BIR", 17.5500, 78.6500, 17.5600, 78.6600),
    ]
    alloc = allocate_riders_quality_aware(
        riders, orders, {"O_ICE": "ICE_CREAM", "O_BIR": "BIRYANI"}, use_scipy=True
    )
    assert len(alloc["assignments"]) == 2

    b_riders = [BatchRider("BR1", 17.5165, 78.6272, 3), BatchRider("BR2", 17.5165, 78.6272, 3)]
    b_orders = [
        BatchOrder("O_ICE", 17.5165, 78.6272, 17.5205, 78.6302),
        BatchOrder("O_PIZ", 17.5167, 78.6274, 17.5230, 78.6338),
    ]
    q_batch = optimize_batches_quality_aware(
        b_riders,
        b_orders,
        {"O_ICE": "ICE_CREAM", "O_PIZ": "PIZZA"},
        profile=MultiObjectiveProfile.QUALITY,
    )
    assert q_batch["assigned_count"] == 2
    assert len(q_batch["routes"]) == 2  # ICE_CREAM isolated on dedicated rider


def test_quality_api_endpoints(client):
    profs = client.get("/quality/profiles")
    assert profs.status_code == 200
    assert len(profs.json()["profiles"]) == len(QUALITY_PROFILES)

    prev = client.post(
        "/quality/assess-preview",
        json={"order_id": "O_API_1", "category": "PIZZA", "post_ready_wait_mins": 2.0, "transit_mins": 10.0},
    )
    assert prev.status_code == 200
    assert prev.json()["persisted"] is False
    assert 0.0 < prev.json()["quality_at_delivery"] < 1.0

    sync = client.post("/quality/sync-prep", json={"order_id": "O_API_1", "estimated_kpt_mins": 8.0, "rider_eta_mins": 12.0})
    assert sync.status_code == 200 and sync.json()["sync_status"] == "DELAY_KOT"


@pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")
@pytest.mark.asyncio
async def test_postgres_quality_persistence():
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
    repo = QualityRepository()
    qa = assess_order_quality("O_PG_QA_1", "BIRYANI", post_ready_wait_mins=2.0, transit_mins=12.0)
    try:
        async with mgr.session_factory() as s:
            seeded = await repo.seed_profiles(s)
            assert seeded == len(QUALITY_PROFILES)
            aid = await repo.save_assessment(s, qa)
            assert aid.startswith("qa_")
            rows = await repo.list_assessments(s, limit=5)
            assert any(r["assessment_id"] == aid for r in rows)
    finally:
        await mgr.dispose()

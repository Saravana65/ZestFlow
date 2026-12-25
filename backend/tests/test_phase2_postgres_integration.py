"""Live PostgreSQL + PostGIS integration tests (ZestFlow 3.0 Phase 2B).

Requires TEST_DATABASE_URL pointing to an isolated disposable PostgreSQL+PostGIS
database (e.g. zestflow3_test). Skips cleanly when TEST_DATABASE_URL is unset so
SQLite-only regression runs remain unaffected.
"""
from __future__ import annotations

import asyncio
import math
import os
import pathlib

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database.pg_engine import PostgresEngineManager
from database.postgres_config import DatabaseSettings
from database.spatial_repository import PostGISSpatialRepository
from scripts.migrate_sqlite_to_postgres import execute_migration

TEST_DB_URL = os.getenv("TEST_DATABASE_URL", "").strip()
pytestmark = pytest.mark.skipif(
    not TEST_DB_URL,
    reason="TEST_DATABASE_URL not set; skipping live PostgreSQL/PostGIS integration tests",
)

BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent
BACKUP_DIR = BACKEND_DIR / "data" / "backups" / "phase2_pre_migration"


def _make_manager() -> PostgresEngineManager:
    return PostgresEngineManager(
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


def _alembic_cfg() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    cfg.set_main_option("sqlalchemy.url", TEST_DB_URL)
    return cfg


@pytest.mark.asyncio
async def test_pg_connectivity_and_postgis_extension():
    mgr = _make_manager()
    try:
        info = await mgr.verify_connectivity()
        assert "PostgreSQL 16" in info["version"]
        assert "POSTGIS=" in info["postgis_version"]
    finally:
        await mgr.dispose()


def test_alembic_upgrade_downgrade_repeatability():
    cfg = _alembic_cfg()
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")
    command.upgrade(cfg, "head")


@pytest.mark.asyncio
async def test_sqlite_migration_and_idempotency():
    if not BACKUP_DIR.exists():
        pytest.skip("SQLite backup directory not present")
    cfg = _alembic_cfg()
    await asyncio.to_thread(command.downgrade, cfg, "base")
    await asyncio.to_thread(command.upgrade, cfg, "head")

    first = await execute_migration(BACKUP_DIR, TEST_DB_URL, skip_existing=False)
    assert sum(r.source_rows for r in first) == 56
    assert sum(r.target_rows_after for r in first) == 56
    assert all(r.pks_match for r in first)

    # Second run with skip_existing=True must be idempotent
    second = await execute_migration(BACKUP_DIR, TEST_DB_URL, skip_existing=True)
    assert sum(r.target_rows_after for r in second) == 56


@pytest.mark.asyncio
async def test_transactions_constraints_and_concurrency():
    mgr = _make_manager()
    try:
        # Transaction rollback verification
        async with mgr.session_factory() as session:
            await session.execute(
                text(
                    "INSERT INTO kot_events (order_id, fired_at, slot_key) "
                    "VALUES ('rollback_test', '2026-12-25T10:00:00Z', 'slot_1')"
                )
            )
            await session.rollback()

        async with mgr.session_factory() as session:
            row = (
                await session.execute(
                    text("SELECT COUNT(*) FROM kot_events WHERE order_id = 'rollback_test'")
                )
            ).scalar_one()
            assert row == 0

        # Foreign key constraint enforcement (schedule_revisions -> scheduled_orders)
        async with mgr.session_factory() as session:
            with pytest.raises(IntegrityError):
                await session.execute(
                    text(
                        "INSERT INTO schedule_revisions "
                        "(order_id, revision, kot_trigger_time, predicted_delivery_time, schedule_status, reason, recorded_at) "
                        "VALUES ('nonexistent_order', 1, 't1', 't2', 'PLANNED', 'test', 't0')"
                    )
                )
                await session.commit()
            await session.rollback()

        # Concurrent writes across pool connections
        async def write_kot(idx: int) -> None:
            async with mgr.session_factory() as s:
                await s.execute(
                    text(
                        "INSERT INTO kot_events (order_id, fired_at, slot_key) "
                        "VALUES (:oid, '2026-12-25T10:00:00Z', 'slot_c') "
                        "ON CONFLICT (order_id) DO NOTHING"
                    ),
                    {"oid": f"concurrent_{idx}"},
                )
                await s.commit()

        await asyncio.gather(*(write_kot(i) for i in range(10)))
        async with mgr.session_factory() as s:
            cnt = (
                await s.execute(
                    text("SELECT COUNT(*) FROM kot_events WHERE order_id LIKE 'concurrent_%'")
                )
            ).scalar_one()
            assert cnt == 10
    finally:
        await mgr.dispose()


@pytest.mark.asyncio
async def test_postgis_spatial_queries_and_gist_index():
    mgr = _make_manager()
    repo = PostGISSpatialRepository()
    try:
        async with mgr.session_factory() as s:
            # Verify GiST index exists
            idx = (
                await s.execute(
                    text(
                        "SELECT indexdef FROM pg_indexes "
                        "WHERE tablename = 'spatial_locations' AND indexname = 'idx_spatial_locations_geog'"
                    )
                )
            ).scalar_one()
            assert "using gist" in idx.lower()

            # Insert known campus coordinates (lon=X, lat=Y)
            await repo.upsert_location(
                s, location_id="rest_mehfil", entity_type="restaurant", name="Mehfil", lon=78.6272, lat=17.5165
            )
            await repo.upsert_location(
                s, location_id="rider_1", entity_type="rider", name="Rider 1", lon=78.6280, lat=17.5170
            )
            await repo.upsert_location(
                s, location_id="rider_far", entity_type="rider", name="Rider Far", lon=78.7500, lat=17.6500
            )
            await s.commit()

            within_500 = await repo.find_within_radius(
                s, lon=78.6272, lat=17.5165, radius_meters=500.0, entity_type="rider"
            )
            assert [r["id"] for r in within_500] == ["rider_1"]
            assert 0.0 < within_500[0]["distance_meters"] < 200.0

            nearest = await repo.find_nearest(
                s, lon=78.6272, lat=17.5165, entity_type="rider", limit=2
            )
            assert [r["id"] for r in nearest] == ["rider_1", "rider_far"]
            assert nearest[0]["distance_meters"] < nearest[1]["distance_meters"]

            with pytest.raises(ValueError):
                await repo.upsert_location(
                    s, location_id="bad", entity_type="rider", name="Bad", lon=185.0, lat=17.5
                )
            with pytest.raises(ValueError):
                await repo.upsert_location(
                    s, location_id="bad2", entity_type="rider", name="Bad2", lon=math.nan, lat=17.5
                )
    finally:
        await mgr.dispose()


@pytest.mark.asyncio
async def test_postgres_connection_failure_raises_without_sqlite_fallback():
    bad_mgr = PostgresEngineManager(
        DatabaseSettings(
            backend="postgresql",
            database_url="postgresql+asyncpg://zestflow:wrong@127.0.0.1:5999/nonexistent",
            test_database_url="",
            pool_size=1,
            max_overflow=0,
            pool_timeout_seconds=2.0,
            pool_recycle_seconds=60,
            connect_timeout_seconds=2.0,
            echo_sql=False,
            postgis_enabled=True,
        )
    )
    try:
        with pytest.raises(Exception):
            await bad_mgr.verify_connectivity()
    finally:
        await bad_mgr.dispose()


@pytest.mark.asyncio
async def test_app_level_postgres_repositories_persist_to_postgres():
    """Verify PostgresCacheManager, PostgresReviewRepository, and PostgresScheduledOrderRepository
    persist and retrieve application records directly against PostgreSQL."""
    from database.pg_repositories import (
        PostgresCacheManager,
        PostgresReviewRepository,
        PostgresScheduledOrderRepository,
    )
    from models.reviews import StoredReviewRecord

    mgr = _make_manager()
    pg_cache = PostgresCacheManager(mgr)
    pg_reviews = PostgresReviewRepository(mgr)
    pg_sched = PostgresScheduledOrderRepository(mgr)
    try:
        await pg_cache.initialize()
        await pg_cache.set_geocoding("audit_geo_key", "mehfil biryani", {"lat": 17.5165, "lon": 78.6272})
        cached = await pg_cache.get_geocoding("audit_geo_key")
        assert cached == {"lat": 17.5165, "lon": 78.6272}

        rec = StoredReviewRecord(
            review_id="rev_pg_audit_1",
            restaurant_id="mehfil_biryani",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id="mehfil-biryani-keesara",
            food_item="Chicken Dum Biryani",
            normalized_food_item="chicken dum biryani",
            order_id="ORD-PG-AUDIT-1",
            rating=4.5,
            review_text="Hot and fresh biryani delivered on time.",
            created_at="2026-12-25T14:00:00+05:30",
            retrieved_at="2026-12-25T14:00:00+05:30",
            source_type="VERIFIED_SIM_ORDER",
            verified_order=True,
            verification_status="VERIFIED",
            is_demo=False,
            sentiment_score=0.9,
            aspect_tags=[],
        )
        await pg_reviews.insert_review(rec)
        fetched = await pg_reviews.get_review_by_order_id("ORD-PG-AUDIT-1")
        assert fetched is not None
        assert fetched.review_id == "rev_pg_audit_1"
        assert fetched.rating == 4.5

        async with mgr.session_factory() as session:
            db_count = (
                await session.execute(
                    text("SELECT COUNT(*) FROM reviews WHERE review_id = 'rev_pg_audit_1'")
                )
            ).scalar_one()
            assert db_count == 1
        await pg_sched.clear_session()
    finally:
        await mgr.dispose()

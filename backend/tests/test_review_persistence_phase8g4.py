from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

import aiosqlite
import pytest

from config import IST_TZ, Settings, _resolve_db_path
from core.reviews import (
    LivePulseConfig,
    LivePulseReviewEngine,
    build_restaurant_branch_id,
    build_review_summary_from_records,
)
from core.review_integrity import ReviewIntegrityGuard
from core.sentiment import AspectSentimentAnalyzer
from database.review_repository import DuplicateOrderReviewError, ReviewRepository
from models.responses import OrderState
from sim.state_machine import SimulationEngine


def test_database_path_consistent_across_working_directories(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.chdir(tmp_path)
    resolved = _resolve_db_path("data/zestflow_cache.db")
    assert resolved.is_absolute()
    assert resolved.name == "zestflow_cache.db"
    assert resolved.parent.name == "data"


@pytest.mark.asyncio
async def test_reviews_persist_across_repo_restart_without_in_memory_orders(tmp_path: Path) -> None:
    db_path = tmp_path / "zestflow_reviews_restart.db"
    branch_id = build_restaurant_branch_id("Mehfil Biryani", coords=[17.5165, 78.6272])

    # Session 1: create order -> deliver -> submit RESTAURANT + FOOD_ITEM reviews -> close
    repo1 = ReviewRepository(db_path=db_path)
    await repo1.initialize()
    guard1 = ReviewIntegrityGuard(secret_key="session1-secret")
    rev_engine1 = LivePulseReviewEngine(
        repository=repo1,
        sentiment_analyzer=AspectSentimentAnalyzer(),
        integrity_guard=guard1,
        config=LivePulseConfig(window_hours=48.0, half_life_hours=6.0),
    )
    sim1 = SimulationEngine(time_scale=10.0, demo_mode=False, review_integrity=guard1)
    created1 = await sim1.create_order(
        restaurant="Mehfil Biryani",
        food_item="Chicken Dum Biryani",
        location="Hostel Gate 2",
        route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
        kpt_mins=8.0,
        freshness_limit_mins=30.0,
    )
    oid1 = created1["order_id"]
    rec1 = sim1.orders[oid1]
    rec1.state = OrderState.DELIVERED
    uid1 = rec1.order_uid

    wall_now = datetime.now(IST_TZ)
    r_rest = await rev_engine1.submit_verified_order_review(
        order_id=oid1,
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id=branch_id,
        food_item="Chicken Dum Biryani",
        rating=5.0,
        review_text="Consistent restaurant quality and fast packaging.",
        provided_token=None,
        sim_now=wall_now,
        created_at=wall_now - timedelta(minutes=5),
        restaurant_id="REST_MEHFIL",
        menu_item_id=None,
        review_scope="RESTAURANT",
        quality_tags=["GOOD_PACKAGING", "WELL_PREPARED"],
        order_uid=uid1,
        skip_token_check=True,
    )
    r_food = await rev_engine1.submit_verified_order_review(
        order_id=oid1,
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id=branch_id,
        food_item="Chicken Dum Biryani",
        rating=4.0,
        review_text="Fresh biryani and warm on arrival.",
        provided_token=None,
        sim_now=wall_now,
        created_at=wall_now - timedelta(minutes=2),
        restaurant_id="REST_MEHFIL",
        menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
        review_scope="FOOD_ITEM",
        quality_tags=["FRESH_FOOD", "GOOD_TASTE"],
        order_uid=uid1,
        skip_token_check=True,
    )
    # Duplicate on same order_uid must fail
    with pytest.raises(DuplicateOrderReviewError):
        await rev_engine1.submit_verified_order_review(
            order_id=oid1,
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            food_item="Chicken Dum Biryani",
            rating=5.0,
            review_text="Duplicate attempt",
            provided_token=None,
            sim_now=wall_now,
            restaurant_id="REST_MEHFIL",
            menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
            review_scope="FOOD_ITEM",
            order_uid=uid1,
            skip_token_check=True,
        )
    await repo1.close()

    # Session 2: brand new repository & empty SimulationEngine (no in-memory orders)
    repo2 = ReviewRepository(db_path=db_path)
    await repo2.initialize()
    guard2 = ReviewIntegrityGuard(secret_key="session2-different-secret")
    rev_engine2 = LivePulseReviewEngine(
        repository=repo2,
        sentiment_analyzer=AspectSentimentAnalyzer(),
        integrity_guard=guard2,
        config=LivePulseConfig(window_hours=48.0, half_life_hours=6.0),
    )
    sim2 = SimulationEngine(time_scale=10.0, demo_mode=False, review_integrity=guard2)
    assert len(sim2.orders) == 0

    try:
        rows, total = await repo2.query_customer_reviews(
            restaurant_id="REST_MEHFIL",
            verified_only=True,
            include_demo=False,
        )
        assert total == 2
        assert {r.review_id for r in rows} == {r_rest.review_id, r_food.review_id}

        summary = build_review_summary_from_records(
            rows,
            restaurant_id="REST_MEHFIL",
            eval_time=datetime.now(IST_TZ),
        )
        assert summary.total_review_count == 2
        assert summary.average_rating == 4.5
        assert summary.live_pulse_score is not None

        # New order after restart also gets ORD_101, but has distinct order_uid -> no collision!
        created2 = await sim2.create_order(
            restaurant="Mehfil Biryani",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
            route_coords=[[17.5165, 78.6272], [17.5230, 78.6338]],
            kpt_mins=8.0,
            freshness_limit_mins=30.0,
        )
        oid2 = created2["order_id"]
        assert oid2 == "ORD_101"
        rec2 = sim2.orders[oid2]
        assert rec2.order_uid != uid1
        existing_for_new = await repo2.get_order_reviews_by_scope(oid2, order_uid=rec2.order_uid)
        assert existing_for_new == {}

        rec2.state = OrderState.DELIVERED
        r_food_2 = await rev_engine2.submit_verified_order_review(
            order_id=oid2,
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            food_item="Chicken Dum Biryani",
            rating=5.0,
            review_text="Post-restart ORD_101 review works cleanly!",
            provided_token=None,
            sim_now=datetime.now(IST_TZ),
            restaurant_id="REST_MEHFIL",
            menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
            review_scope="FOOD_ITEM",
            order_uid=rec2.order_uid,
            skip_token_check=True,
        )
        assert r_food_2.order_id == "ORD_101"

        all_after, total_after = await repo2.query_customer_reviews(restaurant_id="REST_MEHFIL")
        assert total_after == 3
    finally:
        await repo2.close()


@pytest.mark.asyncio
async def test_legacy_reviews_table_migrates_without_losing_rows(tmp_path: Path) -> None:
    db_path = tmp_path / "legacy_reviews.db"
    async with aiosqlite.connect(db_path) as conn:
        await conn.execute(
            """
            CREATE TABLE reviews (
                review_id TEXT PRIMARY KEY,
                restaurant_id TEXT NOT NULL,
                restaurant_name TEXT NOT NULL,
                restaurant_branch_id TEXT NOT NULL,
                food_item TEXT NOT NULL,
                normalized_food_item TEXT NOT NULL,
                order_id TEXT,
                content_hash TEXT NOT NULL,
                rating REAL NOT NULL,
                review_text TEXT NOT NULL,
                created_at TEXT NOT NULL,
                created_at_ts REAL NOT NULL,
                retrieved_at TEXT NOT NULL,
                source_type TEXT NOT NULL,
                source_url TEXT,
                verified_order INTEGER NOT NULL,
                verification_status TEXT NOT NULL,
                is_demo INTEGER NOT NULL,
                sentiment_score REAL NOT NULL,
                aspect_tags_json TEXT NOT NULL
            )
            """
        )
        await conn.execute(
            """
            INSERT INTO reviews VALUES (
                'REV_LEGACY_1', 'REST_MEHFIL', 'Mehfil Biryani', 'mehfil_biryani@17.516,78.627',
                'Chicken Dum Biryani', 'chicken dum biryani', 'ORD_LEGACY', 'hash123',
                5.0, 'Legacy review preserved across migration',
                '2026-12-12T10:00:00+05:30', 1797049800.0, '2026-12-12T10:00:00+05:30',
                'VERIFIED_SIM_ORDER', NULL, 1, 'VERIFIED_SIM_ORDER', 0, 0.9, '[]'
            )
            """
        )
        await conn.commit()

    repo = ReviewRepository(db_path=db_path)
    await repo.initialize()
    try:
        rows, total = await repo.query_customer_reviews(restaurant_id="REST_MEHFIL")
        assert total == 1
        assert rows[0].review_id == "REV_LEGACY_1"
    finally:
        await repo.close()

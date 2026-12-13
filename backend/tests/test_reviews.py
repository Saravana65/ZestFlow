from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

from agents.review_grounding import ReviewGroundingAgent
from config import IST_TZ
from core.review_benchmark import run_review_benchmark
from core.review_integrity import ReviewIntegrityGuard
from core.reviews import LivePulseConfig, LivePulseReviewEngine, build_restaurant_branch_id
from core.sentiment import AspectSentimentAnalyzer
from database.cache import SQLiteCacheManager
from database.review_repository import ReviewRepository
from models.intelligence import GroundingSourceRef, ReviewGroundingResult, ReviewRecord


@pytest.mark.asyncio
async def test_review_cache_invalidation_dish_filtering_and_tags(tmp_path):
    db = tmp_path / "rev_cache.db"
    cache = SQLiteCacheManager(db_path=db, review_ttl_seconds=1)
    repo = ReviewRepository(db_path=db)
    await cache.initialize()
    await repo.initialize()

    integrity = ReviewIntegrityGuard(secret_key="test-secret")
    analyzer = AspectSentimentAnalyzer()
    engine = LivePulseReviewEngine(
        repository=repo,
        sentiment_analyzer=analyzer,
        integrity_guard=integrity,
        cache=cache,
        config=LivePulseConfig(window_hours=48.0, half_life_hours=6.0, cache_ttl_seconds=300),
    )
    sim_now = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    branch_id = build_restaurant_branch_id("Mehfil Biryani", "Keesara", [17.5165, 78.6272])

    try:
        # Submit 2 biryani reviews with prep delay 1h ago and generous portion
        for idx, (oid, text, r) in enumerate(
            [
                ("ORD_1", "Generous portions and good taste, but preparation took 40 minutes.", 3.5),
                ("ORD_2", "Good packaging, however preparation took 35 minutes.", 3.0),
            ],
            start=1,
        ):
            tok = integrity.issue_order_review_token(oid)
            await engine.submit_verified_order_review(
                order_id=oid,
                restaurant_name="Mehfil Biryani",
                restaurant_branch_id=branch_id,
                food_item="Chicken Dum Biryani",
                rating=r,
                review_text=text,
                provided_token=tok,
                sim_now=sim_now,
                created_at=sim_now - timedelta(hours=1),
                actor_key=f"actor:{idx}",
            )

        agg1, _ = await engine.get_pulse(
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            sim_eval_time=sim_now,
            food_item="Chicken Dum Biryani",
        )
        assert agg1.cache_status == "MISS"
        assert agg1.eligible_count == 2
        assert agg1.live_pulse_score == 3.25
        assert any("2 of 2 recent reviews noted prep delays (last 2h)" == t for t in agg1.review_tags)

        # Second call hits SQLite cache
        agg2, _ = await engine.get_pulse(
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            sim_eval_time=sim_now,
            food_item="Chicken Dum Biryani",
        )
        assert agg2.cache_status == "HIT"

        # Unrelated dish ("Haleem") must NOT inherit Chicken Dum Biryani ratings
        haleem_agg, _ = await engine.get_pulse(
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            sim_eval_time=sim_now,
            food_item="Mutton Haleem",
        )
        assert haleem_agg.eligible_count == 0
        assert haleem_agg.live_pulse_score is None
        assert haleem_agg.review_tags == []

        # Submitting a new review invalidates the cached pulse for this branch
        tok3 = integrity.issue_order_review_token("ORD_3")
        await engine.submit_verified_order_review(
            order_id="ORD_3",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            food_item="Chicken Dum Biryani",
            rating=5.0,
            review_text="Fresh biryani and quick preparation.",
            provided_token=tok3,
            sim_now=sim_now,
            created_at=sim_now,
            actor_key="actor:3",
        )
        agg3, _ = await engine.get_pulse(
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            sim_eval_time=sim_now,
            food_item="Chicken Dum Biryani",
        )
        assert agg3.cache_status == "MISS"
        assert agg3.eligible_count == 3
        assert agg3.live_pulse_score is not None and agg3.live_pulse_score > 3.25
    finally:
        await repo.close()
        await cache.close()


@pytest.mark.asyncio
async def test_external_review_ingestion_requires_valid_timestamp_and_rating(tmp_path):
    db = tmp_path / "ext.db"
    cache = SQLiteCacheManager(db_path=db)
    repo = ReviewRepository(db_path=db)
    await cache.initialize()
    await repo.initialize()

    wall_now = datetime.now(IST_TZ)

    class _FakeGrounder(ReviewGroundingAgent):
        async def fetch_grounded_reviews(self, restaurant, food_item, restaurant_location=""):
            src = GroundingSourceRef(
                title="Public Listing",
                url="https://example.org/reviews/mehfil",
                retrieved_at=wall_now.isoformat(),
            )
            return ReviewGroundingResult(
                restaurant=restaurant,
                food_item=food_item,
                reviews=[
                    # Missing timestamp -> MUST be skipped, not inferred as recent!
                    ReviewRecord(
                        restaurant=restaurant,
                        dish_association=food_item,
                        rating=4.5,
                        review_timestamp=None,
                        review_text="Good biryani without timestamp.",
                        source=src,
                        retrieved_at=wall_now.isoformat(),
                        verification_status="PUBLIC_EXTERNAL_REVIEW",
                    ),
                    # Valid timestamp & rating -> ingested cleanly
                    ReviewRecord(
                        restaurant=restaurant,
                        dish_association=food_item,
                        rating=4.0,
                        review_timestamp=(wall_now - timedelta(hours=2)).isoformat(),
                        review_text="Tasty biryani and hot serving.",
                        source=src,
                        retrieved_at=wall_now.isoformat(),
                        verification_status="PUBLIC_EXTERNAL_REVIEW",
                    ),
                ],
                live_pulse_score=None,
                review_tags=[],
                data_source="WEB_GROUNDED",
                retrieved_at=wall_now.isoformat(),
            )

    engine = LivePulseReviewEngine(
        repository=repo,
        sentiment_analyzer=AspectSentimentAnalyzer(),
        integrity_guard=ReviewIntegrityGuard(),
        cache=cache,
        review_grounding_agent=_FakeGrounder(),
        config=LivePulseConfig(external_grounding_enabled=True),
    )

    try:
        ingested = await engine.ingest_external_reviews(
            "Mehfil Biryani", "mehfil@keesara", "Chicken Dum Biryani"
        )
        assert ingested == 1
        stored = await repo.query_reviews("mehfil@keesara")
        assert len(stored) == 1
        assert stored[0].source_type == "EXTERNAL_PUBLIC"
        assert stored[0].source_url == "https://example.org/reviews/mehfil"
        assert stored[0].verified_order is False
    finally:
        await repo.close()
        await cache.close()


def test_review_benchmark_runs_all_six_scenarios():
    results = run_review_benchmark()
    assert len(results) == 6
    assert all(r.is_synthetic_fixture is True for r in results)
    # High lifetime with recent negatives should produce live_pulse lower than lifetime_avg
    s1 = results[0]
    assert s1.lifetime_avg is not None and s1.live_pulse_score is not None
    assert s1.live_pulse_score < s1.lifetime_avg
    # Low lifetime with recent positives should produce live_pulse higher than lifetime_avg
    s2 = results[1]
    assert s2.lifetime_avg is not None and s2.live_pulse_score is not None
    assert s2.live_pulse_score > s2.lifetime_avg
    # Stale >48h returns None
    assert results[3].live_pulse_score is None

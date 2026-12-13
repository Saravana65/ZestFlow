from __future__ import annotations

import asyncio
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

import main as main_module
from config import IST_TZ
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


def test_review_eligibility_submission_filtering_pagination_and_summaries(client) -> None:
    client.post("/simulation/reset")
    sess_headers = {"X-Customer-Session": "sess_student_alpha"}

    # 1. Create immediate order with customer session
    r_create = client.post(
    "/orders/create",
    headers=sess_headers,
    json={
        "restaurant_id": "REST_MEHFIL",
        "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
        "location_id": "LOC_HOSTEL_GATE_2",
        "target_time": None,
    },
    )
    assert r_create.status_code == 201
    oid = r_create.json()["order_id"]

    # 2. Unauthorized eligibility & submission checks
    assert client.get(f"/orders/{oid}/review-eligibility").status_code == 401
    assert (
        client.get(
            f"/orders/{oid}/review-eligibility",
            headers={"X-Customer-Session": "wrong_session"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers={"X-Review-Token": "bad-token"},
            json={"review_scope": "FOOD_ITEM", "rating": 5, "review_text": "Great biryani!"},
        ).status_code
        == 403
    )

    # 3. Undelivered order is ineligible (eligibility = false, submission = 409)
    elig_pre = client.get(
        f"/orders/{oid}/review-eligibility", headers=sess_headers
    ).json()
    assert elig_pre["can_review_restaurant"] is False
    assert elig_pre["can_review_food_item"] is False
    assert "DELIVERED" in elig_pre["eligibility_block_reason"]

    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={"review_scope": "FOOD_ITEM", "rating": 5, "review_text": "Not delivered yet"},
        ).status_code
        == 409
    )

    # 4. Cancelled scheduled order cannot be reviewed (409)
    target_iso = (main_module.engine.sim_clock + timedelta(minutes=60)).isoformat()
    sched = client.post(
        "/orders/create",
        headers=sess_headers,
        json={
            "restaurant_id": "REST_MEHFIL",
            "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
            "location_id": "LOC_HOSTEL_GATE_2",
            "target_time": target_iso,
        },
    ).json()
    assert client.post(f"/orders/{sched['order_id']}/cancel", headers=sess_headers).status_code == 200
    assert (
        client.post(
            f"/orders/{sched['order_id']}/reviews",
            headers=sess_headers,
            json={"review_scope": "RESTAURANT", "rating": 2, "review_text": "Cancelled order"},
        ).status_code
        == 409
    )

    # 5. Deliver order cleanly and verify eligibility
    main_module.engine.orders[oid].state = OrderState.DELIVERED
    review_token = main_module.engine.get_order_review_token(oid)
    assert review_token is not None
    elig_post = client.get(
        f"/orders/{oid}/review-eligibility",
        headers={"X-Review-Token": review_token},
    ).json()
    assert elig_post["can_review_restaurant"] is True
    assert elig_post["can_review_food_item"] is True

    # 6. Validation errors: invalid rating & arbitrary quality tag & client-forged verified_order
    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={"review_scope": "FOOD_ITEM", "rating": 6, "review_text": "Too high"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={
                "review_scope": "FOOD_ITEM",
                "rating": 4,
                "review_text": "Invalid tag test",
                "quality_tags": ["HACKED_TAG"],
            },
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={
                "review_scope": "FOOD_ITEM",
                "rating": 4,
                "review_text": "Forged field test",
                "verified_order": False,
            },
        ).status_code
        == 422
    )

    # 7. Submit 1 FOOD_ITEM review (using session) and 1 RESTAURANT review (using token)
    rev_food = client.post(
        f"/orders/{oid}/reviews",
        headers=sess_headers,
        json={
            "review_scope": "FOOD_ITEM",
            "rating": 4,
            "review_text": "The biryani was fresh and tasted good.",
            "quality_tags": ["FRESH_FOOD", "GOOD_TASTE"],
            "structured_ratings": {"taste": 4, "freshness": 5},
        },
    )
    assert rev_food.status_code == 201
    assert rev_food.json()["verified_order"] is True
    assert rev_food.json()["is_demo_review"] is False
    assert rev_food.json()["menu_item_id"] == "ITEM_MEHFIL_CHICKEN_BIRYANI"

    rev_rest = client.post(
        f"/orders/{oid}/reviews",
        headers={"X-Review-Token": review_token},
        json={
            "review_scope": "RESTAURANT",
            "rating": 5,
            "review_text": "Great packaging and well prepared!",
            "quality_tags": ["GOOD_PACKAGING", "WELL_PREPARED"],
        },
    )
    assert rev_rest.status_code == 201
    assert rev_rest.json()["menu_item_id"] is None

    # 8. Duplicate FOOD_ITEM or RESTAURANT submission for same order -> 409
    assert (
        client.post(
            f"/orders/{oid}/reviews",
            headers=sess_headers,
            json={
                "review_scope": "FOOD_ITEM",
                "rating": 5,
                "review_text": "Second food item review",
            },
        ).status_code
        == 409
    )

    # 9. Retrieve restaurant reviews, item reviews, and summaries (no session leakage)
    rest_revs = client.get("/restaurants/REST_MEHFIL/reviews?limit=1&offset=0").json()
    assert rest_revs["total"] == 2
    assert rest_revs["has_more"] is True
    assert rest_revs["historical_average_rating"] == 4.5
    assert "customer_session_id" not in rest_revs["reviews"][0]

    item_revs = client.get(
        "/restaurants/REST_MEHFIL/menu/ITEM_MEHFIL_CHICKEN_BIRYANI/reviews?sentiment=positive"
    ).json()
    assert item_revs["total"] == 1
    assert item_revs["reviews"][0]["review_scope"] == "FOOD_ITEM"
    assert "FRESH_FOOD" in item_revs["positive_tags"]

    # Mismatched restaurant / menu item -> 404
    assert (
        client.get(
            "/restaurants/REST_MEHFIL/menu/ITEM_DOES_NOT_EXIST/reviews"
        ).status_code
        == 404
    )
    assert (
        client.get(
            "/restaurants/REST_CREAM_STONE/menu/ITEM_MEHFIL_CHICKEN_BIRYANI/reviews/summary"
        ).status_code
        == 404
    )

    # Catalogue endpoint includes lightweight review_summary
    cat = client.get("/restaurants").json()
    mehfil = next(r for r in cat["restaurants"] if r["restaurant_id"] == "REST_MEHFIL")
    assert mehfil["review_summary"]["total_review_count"] == 2


@pytest.mark.asyncio
async def test_review_persistence_recency_decay_and_concurrent_duplicate(tmp_path) -> None:
    db_path = tmp_path / "reviews_persist.db"
    repo = ReviewRepository(db_path=db_path)
    await repo.initialize()
    guard = ReviewIntegrityGuard(secret_key="phase8g1-secret")
    engine = LivePulseReviewEngine(
        repository=repo,
        sentiment_analyzer=AspectSentimentAnalyzer(),
        integrity_guard=guard,
        config=LivePulseConfig(window_hours=48.0, half_life_hours=6.0),
    )

    sim_now = datetime(2026, 12, 13, 12, 0, 0, tzinfo=IST_TZ)
    branch_id = build_restaurant_branch_id("Mehfil Biryani", coords=[17.5165, 78.6272])
    tok_old = guard.issue_order_review_token("ORD_OLD")
    tok_recent = guard.issue_order_review_token("ORD_RECENT")

    # Old positive review (72h ago -> outside 48h window, included in historical only)
    await engine.submit_verified_order_review(
        order_id="ORD_OLD",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id=branch_id,
        food_item="Chicken Dum Biryani",
        rating=5.0,
        review_text="Historically great biryani!",
        provided_token=tok_old,
        sim_now=sim_now,
        created_at=sim_now - timedelta(hours=72),
        restaurant_id="REST_MEHFIL",
        menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
        review_scope="FOOD_ITEM",
        quality_tags=["GOOD_TASTE"],
    )

    # Recent critical review (1h ago -> inside 48h window)
    await engine.submit_verified_order_review(
        order_id="ORD_RECENT",
        restaurant_name="Mehfil Biryani",
        restaurant_branch_id=branch_id,
        food_item="Chicken Dum Biryani",
        rating=1.0,
        review_text="Arrived cold today and poor packaging.",
        provided_token=tok_recent,
        sim_now=sim_now,
        created_at=sim_now - timedelta(hours=1),
        restaurant_id="REST_MEHFIL",
        menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
        review_scope="FOOD_ITEM",
        quality_tags=["FOOD_ARRIVED_COLD", "POOR_PACKAGING"],
    )

    # Concurrent duplicate submission for same order & scope -> exactly 1 succeeds, 1 fails
    tok_conc = guard.issue_order_review_token("ORD_CONC")
    r_conc = await asyncio.gather(
        engine.submit_verified_order_review(
            order_id="ORD_CONC",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            food_item="Chicken Dum Biryani",
            rating=4.0,
            review_text="Concurrent review A",
            provided_token=tok_conc,
            sim_now=sim_now,
            restaurant_id="REST_MEHFIL",
            menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
            review_scope="FOOD_ITEM",
        ),
        engine.submit_verified_order_review(
            order_id="ORD_CONC",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id=branch_id,
            food_item="Chicken Dum Biryani",
            rating=4.0,
            review_text="Concurrent review B",
            provided_token=tok_conc,
            sim_now=sim_now,
            restaurant_id="REST_MEHFIL",
            menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
            review_scope="FOOD_ITEM",
        ),
        return_exceptions=True,
    )
    assert sum(1 for x in r_conc if isinstance(x, DuplicateOrderReviewError)) == 1
    await repo.close()

    # Reopen repository to verify persistence across restarts
    repo2 = ReviewRepository(db_path=db_path)
    await repo2.initialize()
    try:
        persisted = await repo2.list_all_reviews_for_summary(restaurant_id="REST_MEHFIL")
        assert len(persisted) == 3
        summary = build_review_summary_from_records(
            persisted,
            restaurant_id="REST_MEHFIL",
            menu_item_id="ITEM_MEHFIL_CHICKEN_BIRYANI",
            eval_time=sim_now,
        )
        assert summary.total_review_count == 3
        assert summary.recent_review_count == 2  # ORD_RECENT + ORD_CONC (excludes 72h old)
        assert summary.average_rating == round((5.0 + 1.0 + 4.0) / 3.0, 2)
        assert summary.live_pulse_score is not None
        assert "FOOD_ARRIVED_COLD" in summary.critical_tags
    finally:
        await repo2.close()

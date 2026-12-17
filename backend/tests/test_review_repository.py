from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from database.review_repository import (
    DuplicateExternalReviewError,
    DuplicateOrderReviewError,
    ReviewRepository,
)
from models.reviews import StoredReviewRecord


@pytest.mark.asyncio
async def test_repository_branch_isolation_duplicates_and_demo_filtering(tmp_path):
    repo = ReviewRepository(db_path=tmp_path / "reviews.db")
    await repo.initialize()
    now = datetime.now(IST_TZ)

    try:
        r1 = StoredReviewRecord(
            review_id="REV_1",
            restaurant_id="mehfil_biryani",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id="mehfil_biryani@keesara",
            food_item="Chicken Dum Biryani",
            normalized_food_item="chicken dum biryani",
            order_id="ORD_101",
            rating=4.5,
            review_text="Tasty biryani with generous portion.",
            created_at=now.isoformat(),
            retrieved_at=now.isoformat(),
            source_type="VERIFIED_SIM_ORDER",
            verified_order=True,
            verification_status="VERIFIED_SIM_ORDER",
            is_demo=False,
        )
        await repo.insert_review(r1)

        # Duplicate order_id review blocked
        with pytest.raises(DuplicateOrderReviewError):
            await repo.insert_review(r1.model_copy(update={"review_id": "REV_2"}))

        # Distinct branch with same restaurant name remains isolated
        other_branch = r1.model_copy(
            update={
                "review_id": "REV_OTHER_BR",
                "restaurant_branch_id": "mehfil_biryani@miyapur",
                "order_id": "ORD_202",
                "rating": 2.0,
            }
        )
        await repo.insert_review(other_branch)

        # Demo fixture must not contaminate non-demo queries
        demo_rec = r1.model_copy(
            update={
                "review_id": "REV_DEMO_1",
                "order_id": None,
                "source_type": "DEMO_FIXTURE",
                "verified_order": False,
                "verification_status": "DEMO_FIXTURE",
                "is_demo": True,
                "rating": 5.0,
            }
        )
        await repo.insert_review(demo_rec)

        keesara_real = await repo.query_reviews("mehfil_biryani@keesara", include_demo=False)
        assert [r.review_id for r in keesara_real] == ["REV_1"]

        keesara_with_demo = await repo.query_reviews("mehfil_biryani@keesara", include_demo=True)
        assert len(keesara_with_demo) == 2

        # Duplicate external review detection
        ext = StoredReviewRecord(
            review_id="EXT_1",
            restaurant_id="mehfil_biryani",
            restaurant_name="Mehfil Biryani",
            restaurant_branch_id="mehfil_biryani@keesara",
            food_item="Chicken Dum Biryani",
            normalized_food_item="chicken dum biryani",
            order_id=None,
            rating=4.0,
            review_text="Fresh biryani and quick service.",
            created_at=(now - timedelta(hours=1)).isoformat(),
            retrieved_at=now.isoformat(),
            source_type="EXTERNAL_PUBLIC",
            source_url="https://example.org/reviews/1",
            verified_order=False,
            verification_status="PUBLIC_EXTERNAL_REVIEW",
            is_demo=False,
        )
        await repo.insert_review(ext)
        with pytest.raises(DuplicateExternalReviewError):
            await repo.insert_review(ext.model_copy(update={"review_id": "EXT_2"}))
    finally:
        await repo.close()

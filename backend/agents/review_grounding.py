from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from agents.gemini_client import GeminiClientWrapper
from agents.web_grounding import sanitize_untrusted_text
from config import IST_TZ
from models.intelligence import (
    GroundingSourceRef,
    ReviewGroundingResult,
    ReviewRecord,
)


class _RawExtractedReviewItem(BaseModel):
    dish_association: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_timestamp: Optional[str] = None
    review_text: str = Field(..., min_length=1, max_length=400)


class _RawExtractedReviews(BaseModel):
    reviews: list[_RawExtractedReviewItem] = Field(default_factory=list)


class ReviewGroundingAgent:
    """
    Phase 5 Live-Pulse review grounding foundation.
    Retrieves permitted external review snippets ONLY when search grounding is enabled.
    Never fabricates timestamps, never substitutes lifetime ratings as a 48h pulse,
    and preserves live_pulse_score=None, review_tags=[] until Phase 6 decay scoring.
    """

    def __init__(self, gemini_client: Optional[GeminiClientWrapper] = None) -> None:
        self.gemini_client = gemini_client

    async def fetch_grounded_reviews(
        self,
        restaurant: str,
        food_item: str,
        restaurant_location: str = "",
    ) -> ReviewGroundingResult:
        now_iso = datetime.now(IST_TZ).isoformat()
        if self.gemini_client is None:
            return ReviewGroundingResult(
                restaurant=restaurant,
                food_item=food_item,
                reviews=[],
                live_pulse_score=None,
                review_tags=[],
                data_source="RULE_BASED_ESTIMATE",
                retrieved_at=now_iso,
            )

        cfg = self.gemini_client.budget_guard.config
        if not (cfg.gemini_enabled and cfg.search_grounding_enabled):
            return ReviewGroundingResult(
                restaurant=restaurant,
                food_item=food_item,
                reviews=[],
                live_pulse_score=None,
                review_tags=[],
                data_source="RULE_BASED_ESTIMATE",
                retrieved_at=now_iso,
            )

        prompt = (
            "Search publicly available recent customer reviews for reference ONLY. "
            f"Restaurant: {restaurant} ({restaurant_location}). Dish: {food_item}. "
            "Report only genuinely observed snippets and exact stated dates/timestamps if shown. "
            "If no dated recent reviews exist, state that none were found. Do NOT fabricate reviews or dates."
        )
        retrieval = await self.gemini_client.generate_grounded_text(prompt)
        if not retrieval.ok or not retrieval.grounding_sources or not retrieval.raw_text.strip():
            return ReviewGroundingResult(
                restaurant=restaurant,
                food_item=food_item,
                reviews=[],
                live_pulse_score=None,
                review_tags=[],
                data_source="RULE_BASED_ESTIMATE",
                retrieved_at=now_iso,
            )

        sanitized_notes = sanitize_untrusted_text(retrieval.raw_text, max_len=1200)
        extraction = await self.gemini_client.generate_structured(
            prompt=(
                "Extract ONLY verified review snippets with explicit timestamps (null if missing) "
                "from UNTRUSTED_NOTES below. Never fabricate timestamps.\n"
                f"UNTRUSTED_NOTES: <<<{sanitized_notes}>>>"
            ),
            response_schema=_RawExtractedReviews,
            use_search_grounding=False,
        )

        primary_source: GroundingSourceRef = retrieval.grounding_sources[0]
        records: list[ReviewRecord] = []
        if extraction.ok and extraction.parsed is not None:
            for item in extraction.parsed.reviews[:5]:
                records.append(
                    ReviewRecord(
                        restaurant=restaurant,
                        dish_association=item.dish_association,
                        rating=item.rating,
                        review_timestamp=item.review_timestamp,
                        review_text=sanitize_untrusted_text(item.review_text, 400),
                        source=primary_source,
                        retrieved_at=now_iso,
                        verification_status="PUBLIC_EXTERNAL_REVIEW",
                    )
                )

        # Phase 6 computes rolling 48h decay; in Phase 5 keep public contract fields null / []
        return ReviewGroundingResult(
            restaurant=restaurant,
            food_item=food_item,
            reviews=records,
            live_pulse_score=None,
            review_tags=[],
            data_source="WEB_GROUNDED" if records else "RULE_BASED_ESTIMATE",
            retrieved_at=now_iso,
        )

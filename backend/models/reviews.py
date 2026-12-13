from __future__ import annotations

from datetime import datetime
import math
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReviewSourceType = Literal[
    "VERIFIED_SIM_ORDER",
    "EXTERNAL_PUBLIC",
    "DEMO_FIXTURE",
]

ReviewConfidence = Literal[
    "INSUFFICIENT_DATA",
    "LOW",
    "MEDIUM",
    "HIGH",
]

ReviewScope = Literal["RESTAURANT", "FOOD_ITEM"]
ReviewSortOption = Literal["latest", "oldest", "highest_rated", "lowest_rated"]
ReviewSentimentFilter = Literal["all", "positive", "neutral", "critical"]

QualityTag = Literal[
    "FRESH_FOOD",
    "GOOD_TASTE",
    "HOT_FOOD",
    "GOOD_PACKAGING",
    "GOOD_PORTION",
    "WELL_PREPARED",
    "FOOD_ARRIVED_COLD",
    "POOR_TASTE",
    "POOR_PACKAGING",
    "SMALL_PORTION",
    "INCORRECT_ITEM",
    "POOR_PREPARATION",
    "CUSTOMER_REPORTED_STALE_FOOD",
]

POSITIVE_QUALITY_TAGS: frozenset[str] = frozenset(
    {
        "FRESH_FOOD",
        "GOOD_TASTE",
        "HOT_FOOD",
        "GOOD_PACKAGING",
        "GOOD_PORTION",
        "WELL_PREPARED",
    }
)

CRITICAL_QUALITY_TAGS: frozenset[str] = frozenset(
    {
        "FOOD_ARRIVED_COLD",
        "POOR_TASTE",
        "POOR_PACKAGING",
        "SMALL_PORTION",
        "INCORRECT_ITEM",
        "POOR_PREPARATION",
        "CUSTOMER_REPORTED_STALE_FOOD",
    }
)


class StructuredRatings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    taste: Optional[int] = Field(default=None, ge=1, le=5)
    freshness: Optional[int] = Field(default=None, ge=1, le=5)
    packaging: Optional[int] = Field(default=None, ge=1, le=5)
    portion_size: Optional[int] = Field(default=None, ge=1, le=5)
    restaurant_service: Optional[int] = Field(default=None, ge=1, le=5)

AspectCategory = Literal[
    "TASTE",
    "PORTION_SIZE",
    "SPICINESS",
    "FOOD_TEMPERATURE",
    "PACKAGING",
    "PREPARATION_SPEED",
    "DELIVERY_EXPERIENCE",
    "FOOD_QUALITY",
    "ORDER_ACCURACY",
    "VALUE_FOR_MONEY",
]

AspectPolarity = Literal["POSITIVE", "NEGATIVE", "NEUTRAL"]


class AspectSentiment(BaseModel):
    aspect: AspectCategory
    polarity: AspectPolarity
    evidence: str = Field(..., min_length=1, max_length=160)


class SentimentAnalysisResult(BaseModel):
    sentiment_score: float = Field(..., ge=-1.0, le=1.0)
    aspects: list[AspectSentiment] = Field(default_factory=list)
    source: Literal["RULE_BASED", "GEMINI_AI", "CACHED_AI"] = "RULE_BASED"
    supporting_review_id: Optional[str] = None
    dish_association: Optional[str] = None


class StoredReviewRecord(BaseModel):
    review_id: str
    restaurant_id: str
    restaurant_name: str
    restaurant_branch_id: str
    menu_item_id: Optional[str] = None
    review_scope: ReviewScope = "FOOD_ITEM"
    food_item: str
    normalized_food_item: str
    order_id: Optional[str] = None
    reviewer_display_name: str = "Verified Campus Diner"
    rating: float = Field(..., ge=1.0, le=5.0)
    review_text: str = Field(..., min_length=1, max_length=2000)
    quality_tags: list[QualityTag] = Field(default_factory=list)
    structured_ratings: Optional[StructuredRatings] = None
    created_at: str
    updated_at: Optional[str] = None
    retrieved_at: str
    source_type: ReviewSourceType
    source_url: Optional[str] = None
    verified_order: bool = False
    verification_status: str
    is_demo: bool = False
    sentiment_score: float = Field(default=0.0, ge=-1.0, le=1.0)
    aspect_tags: list[AspectSentiment] = Field(default_factory=list)


class LivePulseAggregation(BaseModel):
    restaurant_id: str
    restaurant_name: str
    restaurant_branch_id: str
    food_item: Optional[str] = None
    scope: Literal["DISH", "RESTAURANT"] = "DISH"
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    lifetime_avg_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    unweighted_recent_avg: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_tags: list[str] = Field(default_factory=list)
    eligible_count: int = Field(default=0, ge=0)
    total_lifetime_count: int = Field(default=0, ge=0)
    total_weighted_contribution: float = Field(default=0.0, ge=0.0)
    effective_sample_size: float = Field(default=0.0, ge=0.0)
    hours_since_latest_review: Optional[float] = Field(default=None, ge=0.0)
    confidence: ReviewConfidence = "INSUFFICIENT_DATA"
    window_hours: float = 48.0
    half_life_hours: float = 6.0
    lambda_decay: float = 0.0
    source_breakdown: dict[str, int] = Field(default_factory=dict)
    clock_domain: Literal["SIM_CLOCK", "WALL_CLOCK", "NONE"] = "NONE"
    contains_demo_data: bool = False
    evaluated_at: str
    cache_status: Literal["HIT", "MISS", "BYPASS"] = "BYPASS"


class SubmitReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_id: str = Field(..., min_length=1, max_length=64)
    rating: float
    review_text: str = Field(..., min_length=1, max_length=2000)
    review_token: Optional[str] = Field(default=None, max_length=256)
    created_at: Optional[datetime] = None

    @field_validator("order_id", "review_text")
    @classmethod
    def _strip_required(cls, v: str, info) -> str:
        cleaned = (v or "").strip()
        if not cleaned:
            raise ValueError(f"{info.field_name} must not be empty")
        return cleaned

    @field_validator("rating")
    @classmethod
    def _check_rating(cls, v: float) -> float:
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            raise ValueError("rating must be numeric")
        val = float(v)
        if math.isnan(val) or math.isinf(val) or not (1.0 <= val <= 5.0):
            raise ValueError("rating must be between 1 and 5")
        return round(val, 2)

    @field_validator("created_at")
    @classmethod
    def _check_tz_aware(cls, v: Optional[datetime]) -> Optional[datetime]:
        if v is None:
            return None
        if v.tzinfo is None or v.utcoffset() is None:
            raise ValueError("created_at must be timezone-aware ISO 8601")
        return v


class SubmitReviewResponse(BaseModel):
    success: bool = True
    review_id: str
    order_id: str
    restaurant_branch_id: str
    food_item: str
    verified_order: bool = True
    verification_status: str = "VERIFIED_SIM_ORDER"
    sentiment_score: float
    aspect_tags: list[AspectSentiment] = Field(default_factory=list)
    updated_live_pulse_score: Optional[float] = None
    updated_review_tags: list[str] = Field(default_factory=list)


class PulseEndpointResponse(BaseModel):
    dish_pulse: Optional[LivePulseAggregation] = None
    restaurant_pulse: LivePulseAggregation
    live_pulse_score: Optional[float] = None
    review_tags: list[str] = Field(default_factory=list)
    operational_reliability: Optional[dict[str, object]] = None


class RestaurantReviewsResponse(BaseModel):
    restaurant_branch_id: str
    restaurant_name: str
    food_item: Optional[str] = None
    pulse: LivePulseAggregation
    reviews: list[StoredReviewRecord] = Field(default_factory=list)


class OrderTelemetryRecord(BaseModel):
    """Operational telemetry strictly separated from human-generated customer reviews."""

    order_id: str
    restaurant_id: str
    restaurant_name: str
    food_item: str
    estimated_kpt_mins: float
    actual_kpt_mins: float
    kitchen_delay_mins: float = 0.0
    estimated_delivery_mins: float
    actual_delivery_mins: float
    freshness_violated: bool = False
    pooling_delay_mins: float = 0.0
    was_pooled: bool = False
    scheduled_on_time: Optional[bool] = None
    sim_hour_ist: int
    completed_at: str


class CreateOrderReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    review_scope: ReviewScope = "FOOD_ITEM"
    rating: int = Field(..., ge=1, le=5)
    review_text: str = Field(..., min_length=3, max_length=2000)
    quality_tags: list[QualityTag] = Field(default_factory=list, max_length=8)
    structured_ratings: Optional[StructuredRatings] = None
    reviewer_display_name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    review_token: Optional[str] = Field(default=None, max_length=256)
    created_at: Optional[datetime] = None

    @field_validator("review_text")
    @classmethod
    def _strip_review_text(cls, v: str) -> str:
        cleaned = " ".join((v or "").strip().split())
        if len(cleaned) < 3:
            raise ValueError("review_text must contain at least 3 non-space characters")
        return cleaned

    @field_validator("quality_tags")
    @classmethod
    def _dedupe_tags(cls, v: list[QualityTag]) -> list[QualityTag]:
        seen: list[QualityTag] = []
        for tag in v:
            if tag not in seen:
                seen.append(tag)
        return seen

    @field_validator("created_at")
    @classmethod
    def _check_created_at_tz(cls, v: Optional[datetime]) -> Optional[datetime]:
        if v is not None and (v.tzinfo is None or v.utcoffset() is None):
            raise ValueError("created_at must be timezone-aware ISO 8601")
        return v


class CreateOrderReviewResponse(BaseModel):
    success: bool = True
    review_id: str
    order_id: str
    restaurant_id: str
    menu_item_id: Optional[str] = None
    review_scope: ReviewScope
    rating: int = Field(..., ge=1, le=5)
    quality_tags: list[QualityTag] = Field(default_factory=list)
    verified_order: bool = True
    is_demo_review: bool = False
    created_at: str
    updated_live_pulse_score: Optional[float] = None


class OrderReviewEligibilityResponse(BaseModel):
    order_id: str
    order_state: str
    can_review_restaurant: bool
    can_review_food_item: bool
    restaurant_review_submitted: bool
    food_item_review_submitted: bool
    eligibility_block_reason: Optional[str] = None
    restaurant_review_id: Optional[str] = None
    food_item_review_id: Optional[str] = None


class PublicReviewItem(BaseModel):
    review_id: str
    order_id: Optional[str] = None
    restaurant_id: str
    restaurant_name: str
    menu_item_id: Optional[str] = None
    review_scope: ReviewScope
    food_item: str
    reviewer_display_name: str
    rating: float = Field(..., ge=1.0, le=5.0)
    sentiment_category: Literal["POSITIVE", "NEUTRAL", "CRITICAL"]
    review_text: str
    quality_tags: list[str] = Field(default_factory=list)
    structured_ratings: Optional[StructuredRatings] = None
    created_at: str
    updated_at: Optional[str] = None
    verified_order: bool
    is_demo_review: bool


class ReviewSummaryResponse(BaseModel):
    restaurant_id: str
    menu_item_id: Optional[str] = None
    average_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    total_review_count: int = Field(default=0, ge=0)
    recent_average_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    recent_review_count: int = Field(default=0, ge=0)
    recent_window_hours: float = 48.0
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    rating_distribution: dict[str, int] = Field(default_factory=dict)
    positive_tags: list[str] = Field(default_factory=list)
    critical_tags: list[str] = Field(default_factory=list)
    latest_review_at: Optional[str] = None
    confidence: ReviewConfidence = "INSUFFICIENT_DATA"
    data_status: Literal["AVAILABLE", "INSUFFICIENT_DATA"] = "INSUFFICIENT_DATA"


class ReviewListResponse(BaseModel):
    restaurant_id: str
    restaurant_name: str
    menu_item_id: Optional[str] = None
    food_item: Optional[str] = None
    historical_average_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    total_review_count: int = Field(default=0, ge=0)
    recent_48h_average_rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    recent_48h_review_count: int = Field(default=0, ge=0)
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    confidence: ReviewConfidence = "INSUFFICIENT_DATA"
    rating_distribution: dict[str, int] = Field(default_factory=dict)
    positive_tags: list[str] = Field(default_factory=list)
    critical_tags: list[str] = Field(default_factory=list)
    reviews: list[PublicReviewItem] = Field(default_factory=list)
    total: int = Field(default=0, ge=0)
    limit: int = Field(default=20, ge=1)
    offset: int = Field(default=0, ge=0)
    has_more: bool = False
    data_status: Literal["AVAILABLE", "INSUFFICIENT_DATA"] = "INSUFFICIENT_DATA"

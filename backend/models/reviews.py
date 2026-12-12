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
    food_item: str
    normalized_food_item: str
    order_id: Optional[str] = None
    rating: float = Field(..., ge=1.0, le=5.0)
    review_text: str = Field(..., min_length=1, max_length=2000)
    created_at: str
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

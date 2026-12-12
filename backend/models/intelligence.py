from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, model_validator

AI_SCHEMA_VERSION = "1.0.0"
AI_PROMPT_VERSION = "2026-12-v1"

ProvenanceSource = Literal[
    "LIVE_PROVIDER",
    "WEB_GROUNDED",
    "GEMINI_ESTIMATE",
    "CACHED_ESTIMATE",
    "RULE_BASED_ESTIMATE",
    "DEMO_FIXTURE",
]

FoodCategory = Literal[
    "BIRYANI",
    "PIZZA",
    "BURGERS",
    "FRIED_SNACKS",
    "ICE_CREAM",
    "COLD_BEVERAGES",
    "HOT_BEVERAGES",
    "DESSERTS",
    "SOUTH_INDIAN",
    "NORTH_INDIAN",
    "OTHER",
]

SensitivityLevel = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
PoolingSuitability = Literal["LOW", "MEDIUM", "HIGH"]
ConfidenceLevel = Literal["LOW", "MEDIUM", "HIGH"]
ReviewVerificationStatus = Literal[
    "PUBLIC_EXTERNAL_REVIEW",
    "VERIFIED_ZESTFLOW_ORDER",
    "AI_SUMMARY",
    "DEMO_FIXTURE",
]


class GroundingSourceRef(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    url: str = Field(..., min_length=8, max_length=1024)
    retrieved_at: str


class RawGeminiFoodIntelligence(BaseModel):
    """Structured schema requested from Gemini for dish classification & simulation estimates."""

    food_category: FoodCategory
    dish_complexity: Literal["SIMPLE", "MODERATE", "COMPLEX"] = "MODERATE"
    estimated_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    minimum_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    maximum_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    freshness_limit_mins: float = Field(..., gt=0.0, le=120.0)
    temperature_sensitivity: SensitivityLevel
    packaging_sensitivity: SensitivityLevel
    pooling_suitability: PoolingSuitability
    confidence: ConfidenceLevel = "LOW"

    @model_validator(mode="after")
    def _validate_kpt_bounds(self) -> "RawGeminiFoodIntelligence":
        if self.minimum_kpt_mins > self.maximum_kpt_mins:
            raise ValueError("minimum_kpt_mins must be <= maximum_kpt_mins")
        if not (self.minimum_kpt_mins <= self.estimated_kpt_mins <= self.maximum_kpt_mins):
            raise ValueError("estimated_kpt_mins must fall within [minimum_kpt_mins, maximum_kpt_mins]")
        return self


class FoodIntelligenceResult(BaseModel):
    """Validated internal food intelligence attached to an order pipeline."""

    restaurant: str = Field(..., min_length=1, max_length=120)
    resolved_branch: str = Field(..., min_length=1, max_length=200)
    restaurant_location: str = Field(..., min_length=1, max_length=200)
    food_item: str = Field(..., min_length=1, max_length=160)
    campus_location: str = Field(..., min_length=1, max_length=160)
    food_category: FoodCategory
    dish_complexity: Literal["SIMPLE", "MODERATE", "COMPLEX"] = "MODERATE"
    estimated_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    minimum_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    maximum_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    freshness_limit_mins: float = Field(..., gt=0.0, le=120.0)
    temperature_sensitivity: SensitivityLevel
    packaging_sensitivity: SensitivityLevel
    pooling_suitability: PoolingSuitability
    confidence: ConfidenceLevel = "LOW"
    is_estimate: bool = True
    data_source: ProvenanceSource
    sources: list[GroundingSourceRef] = Field(default_factory=list)
    model_id: str = "rule-based-profile"
    prompt_version: str = AI_PROMPT_VERSION
    schema_version: str = AI_SCHEMA_VERSION
    retrieved_at: str
    cache_status: Literal["HIT", "MISS", "BYPASS"] = "BYPASS"
    fallback_reason: Optional[str] = None

    @model_validator(mode="after")
    def _validate_consistency(self) -> "FoodIntelligenceResult":
        if self.minimum_kpt_mins > self.maximum_kpt_mins:
            raise ValueError("minimum_kpt_mins must be <= maximum_kpt_mins")
        if not (self.minimum_kpt_mins <= self.estimated_kpt_mins <= self.maximum_kpt_mins):
            raise ValueError("estimated_kpt_mins must fall within [minimum_kpt_mins, maximum_kpt_mins]")
        if not self.is_estimate:
            raise ValueError("AI and rule-based food intelligence values must remain marked is_estimate=True")
        return self


class WebGroundingResult(BaseModel):
    """Publicly grounded restaurant & menu context with strict provenance & injection hygiene."""

    restaurant: str
    resolved_branch: str
    branch_consistent: bool = True
    menu_context: list[str] = Field(default_factory=list)
    dish_description: Optional[str] = None
    operating_info: Optional[str] = None
    sourced_facts: list[str] = Field(default_factory=list)
    sources: list[GroundingSourceRef] = Field(default_factory=list)
    search_queries: list[str] = Field(default_factory=list)
    retrieved_at: str
    data_source: ProvenanceSource = "WEB_GROUNDED"
    raw_grounded_summary: Optional[str] = None


class PrepTimeEstimate(BaseModel):
    """Deterministic kitchen preparation time breakdown derived from validated food profile."""

    base_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    minimum_kpt_mins: float = Field(..., gt=0.0, le=90.0)
    maximum_kpt_mins: float = Field(..., gt=0.0, le=120.0)
    adjusted_kpt_mins: float = Field(..., gt=0.0, le=180.0)
    quantity_adjustment_mins: float = Field(default=0.0, ge=0.0)
    queue_adjustment_mins: float = Field(default=0.0, ge=0.0)
    peak_hour_adjustment_mins: float = Field(default=0.0, ge=0.0)
    delay_adjustment_mins: float = Field(default=0.0, ge=0.0)
    is_peak_hour: bool = False
    confidence: ConfidenceLevel = "LOW"
    data_source: ProvenanceSource
    is_estimate: bool = True


class ReviewRecord(BaseModel):
    """Permitted review record preserving explicit source & timestamp provenance."""

    restaurant: str
    dish_association: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_timestamp: Optional[str] = None
    review_text: str = Field(..., min_length=1, max_length=600)
    source: GroundingSourceRef
    retrieved_at: str
    verification_status: ReviewVerificationStatus


class ReviewGroundingResult(BaseModel):
    """
    Phase 5 foundation for public review grounding.
    Rolling 48-hour Live-Pulse decay scoring is deferred to Phase 6, so live_pulse_score
    remains null and review_tags remains empty when verified recent reviews are unavailable.
    """

    restaurant: str
    food_item: str
    reviews: list[ReviewRecord] = Field(default_factory=list)
    live_pulse_score: Optional[float] = Field(default=None, ge=1.0, le=5.0)
    review_tags: list[str] = Field(default_factory=list)
    data_source: ProvenanceSource = "RULE_BASED_ESTIMATE"
    retrieved_at: str
    notes: str = "Phase 6 Live-Pulse exponential decay scoring pending; returning null/empty when recent reviews unavailable."

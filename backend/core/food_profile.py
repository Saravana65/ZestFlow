from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

from config import IST_TZ
from core.heuristics import classify_simulation_dish_defaults
from models.intelligence import (
    ConfidenceLevel,
    FoodCategory,
    FoodIntelligenceResult,
    PoolingSuitability,
    SensitivityLevel,
)


@dataclass(frozen=True)
class FoodCategoryProfile:
    """
    Configurable simulation food-quality profile.
    NOTE: Durations below are illustrative simulation quality thresholds,
    NOT scientifically validated food safety or thermal physics limits.
    """

    category: FoodCategory
    keywords: tuple[str, ...]
    estimated_kpt_mins: float
    minimum_kpt_mins: float
    maximum_kpt_mins: float
    freshness_limit_mins: float
    temperature_sensitivity: SensitivityLevel
    packaging_sensitivity: SensitivityLevel
    pooling_suitability: PoolingSuitability
    dish_complexity: str = "MODERATE"
    notes: str = "Simulation quality threshold; not real food telemetry."


FOOD_CATEGORY_PROFILES: dict[FoodCategory, FoodCategoryProfile] = {
    "ICE_CREAM": FoodCategoryProfile(
        category="ICE_CREAM",
        keywords=("ice cream", "gelato", "sundae", "kulfi", "sorbet", "frozen yogurt"),
        estimated_kpt_mins=4.0,
        minimum_kpt_mins=3.0,
        maximum_kpt_mins=8.0,
        freshness_limit_mins=8.0,
        temperature_sensitivity="CRITICAL",
        packaging_sensitivity="HIGH",
        pooling_suitability="LOW",
        dish_complexity="SIMPLE",
        notes="Simulation cold-chain threshold (8 mins); pooling disallowed unless insulated delivery completes within 8m.",
    ),
    "COLD_BEVERAGES": FoodCategoryProfile(
        category="COLD_BEVERAGES",
        keywords=("shake", "milkshake", "cold coffee", "lassi", "mojito", "smoothie", "iced tea", "juice"),
        estimated_kpt_mins=5.0,
        minimum_kpt_mins=3.0,
        maximum_kpt_mins=10.0,
        freshness_limit_mins=12.0,
        temperature_sensitivity="HIGH",
        packaging_sensitivity="HIGH",
        pooling_suitability="LOW",
        dish_complexity="SIMPLE",
    ),
    "HOT_BEVERAGES": FoodCategoryProfile(
        category="HOT_BEVERAGES",
        keywords=("chai", "tea", "filter coffee", "espresso", "latte", "cappuccino", "hot chocolate"),
        estimated_kpt_mins=5.0,
        minimum_kpt_mins=3.0,
        maximum_kpt_mins=9.0,
        freshness_limit_mins=15.0,
        temperature_sensitivity="HIGH",
        packaging_sensitivity="HIGH",
        pooling_suitability="LOW",
        dish_complexity="SIMPLE",
    ),
    "FRIED_SNACKS": FoodCategoryProfile(
        category="FRIED_SNACKS",
        keywords=("fries", "samosa", "pakoda", "pakora", "nuggets", "wings", "manchurian", "momos", "vada"),
        estimated_kpt_mins=10.0,
        minimum_kpt_mins=6.0,
        maximum_kpt_mins=16.0,
        freshness_limit_mins=18.0,
        temperature_sensitivity="HIGH",
        packaging_sensitivity="MEDIUM",
        pooling_suitability="MEDIUM",
        dish_complexity="MODERATE",
    ),
    "BURGERS": FoodCategoryProfile(
        category="BURGERS",
        keywords=("burger", "sandwich", "wrap", "shawarma", "roll", "frankie", "taco"),
        estimated_kpt_mins=8.0,
        minimum_kpt_mins=5.0,
        maximum_kpt_mins=15.0,
        freshness_limit_mins=20.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="MEDIUM",
        pooling_suitability="MEDIUM",
        dish_complexity="MODERATE",
    ),
    "PIZZA": FoodCategoryProfile(
        category="PIZZA",
        keywords=("pizza", "pasta", "calzone", "garlic bread", "lasagna"),
        estimated_kpt_mins=12.0,
        minimum_kpt_mins=8.0,
        maximum_kpt_mins=20.0,
        freshness_limit_mins=25.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="MEDIUM",
        pooling_suitability="HIGH",
        dish_complexity="MODERATE",
    ),
    "DESSERTS": FoodCategoryProfile(
        category="DESSERTS",
        keywords=("cake", "pastry", "brownie", "gulab jamun", "halwa", "waffle", "donut", "dessert"),
        estimated_kpt_mins=7.0,
        minimum_kpt_mins=4.0,
        maximum_kpt_mins=14.0,
        freshness_limit_mins=25.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="HIGH",
        pooling_suitability="MEDIUM",
        dish_complexity="SIMPLE",
    ),
    "SOUTH_INDIAN": FoodCategoryProfile(
        category="SOUTH_INDIAN",
        keywords=("dosa", "idli", "uttapam", "pongal", "upma", "south indian", "meals", "appam"),
        estimated_kpt_mins=9.0,
        minimum_kpt_mins=6.0,
        maximum_kpt_mins=16.0,
        freshness_limit_mins=22.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="MEDIUM",
        pooling_suitability="MEDIUM",
        dish_complexity="MODERATE",
    ),
    "BIRYANI": FoodCategoryProfile(
        category="BIRYANI",
        keywords=("biryani", "haleem", "pulao", "mandi", "khichdi"),
        estimated_kpt_mins=10.0,
        minimum_kpt_mins=8.0,
        maximum_kpt_mins=22.0,
        freshness_limit_mins=30.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="LOW",
        pooling_suitability="HIGH",
        dish_complexity="COMPLEX",
    ),
    "NORTH_INDIAN": FoodCategoryProfile(
        category="NORTH_INDIAN",
        keywords=("paneer", "naan", "roti", "butter chicken", "dal", "thali", "curry", "paratha", "tikka"),
        estimated_kpt_mins=14.0,
        minimum_kpt_mins=10.0,
        maximum_kpt_mins=24.0,
        freshness_limit_mins=30.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="LOW",
        pooling_suitability="HIGH",
        dish_complexity="COMPLEX",
    ),
    "OTHER": FoodCategoryProfile(
        category="OTHER",
        keywords=(),
        estimated_kpt_mins=10.0,
        minimum_kpt_mins=6.0,
        maximum_kpt_mins=20.0,
        freshness_limit_mins=25.0,
        temperature_sensitivity="MEDIUM",
        packaging_sensitivity="MEDIUM",
        pooling_suitability="MEDIUM",
        dish_complexity="MODERATE",
        notes="Conservative fallback simulation profile for unrecognized dishes.",
    ),
}

_MATCH_ORDER: tuple[FoodCategory, ...] = (
    "ICE_CREAM",
    "COLD_BEVERAGES",
    "HOT_BEVERAGES",
    "FRIED_SNACKS",
    "BURGERS",
    "PIZZA",
    "SOUTH_INDIAN",
    "DESSERTS",
    "BIRYANI",
    "NORTH_INDIAN",
)


def classify_food_category(food_item: str) -> FoodCategory:
    normalized = (food_item or "").strip().lower()
    for category in _MATCH_ORDER:
        profile = FOOD_CATEGORY_PROFILES[category]
        if any(kw in normalized for kw in profile.keywords):
            return category
    return "OTHER"


def get_food_profile(food_item: str) -> FoodCategoryProfile:
    return FOOD_CATEGORY_PROFILES[classify_food_category(food_item)]


def normalize_location_label(value: Optional[str], fallback: str, max_length: int = 200) -> str:
    """Normalize long external geocoding display_name strings while preserving key address parts."""
    cleaned = " ".join((value or "").split()).strip()
    if not cleaned:
        cleaned = " ".join((fallback or "").split()).strip() or "Unknown"
    if len(cleaned) <= max_length:
        return cleaned
    parts = [p.strip() for p in cleaned.split(",") if p.strip()]
    if len(parts) > 2:
        selected = f"{parts[0]}, {parts[-2]}, {parts[-1]}"
        if len(selected) <= max_length:
            return selected
    return cleaned[: max(1, max_length - 3)].rstrip(" ,") + "..."


def build_rule_based_food_intelligence(
    restaurant: str,
    food_item: str,
    campus_location: str,
    resolved_branch: Optional[str] = None,
    restaurant_location: Optional[str] = None,
    fallback_reason: Optional[str] = None,
) -> FoodIntelligenceResult:
    """
    Build a validated conservative rule-based FoodIntelligenceResult without calling AI.
    Aligns base KPT & freshness estimates with existing simulation heuristics so
    fallback operation remains deterministic and contract-compatible.
    """
    profile = get_food_profile(food_item)
    heuristic_kpt, heuristic_fresh = classify_simulation_dish_defaults(food_item)

    min_kpt = min(profile.minimum_kpt_mins, heuristic_kpt)
    max_kpt = max(profile.maximum_kpt_mins, heuristic_kpt)
    confidence: ConfidenceLevel = "MEDIUM" if profile.category != "OTHER" else "LOW"
    safe_restaurant = normalize_location_label(restaurant, "Restaurant", 120)

    return FoodIntelligenceResult(
        restaurant=safe_restaurant,
        resolved_branch=normalize_location_label(resolved_branch, safe_restaurant, 200),
        restaurant_location=normalize_location_label(restaurant_location, safe_restaurant, 200),
        food_item=normalize_location_label(food_item, "Food Item", 160),
        campus_location=normalize_location_label(campus_location, "Campus", 160),
        food_category=profile.category,
        dish_complexity=profile.dish_complexity,  # type: ignore[arg-type]
        estimated_kpt_mins=round(float(heuristic_kpt), 2),
        minimum_kpt_mins=round(float(min_kpt), 2),
        maximum_kpt_mins=round(float(max_kpt), 2),
        freshness_limit_mins=round(float(heuristic_fresh), 2),
        temperature_sensitivity=profile.temperature_sensitivity,
        packaging_sensitivity=profile.packaging_sensitivity,
        pooling_suitability=profile.pooling_suitability,
        confidence=confidence,
        is_estimate=True,
        data_source="RULE_BASED_ESTIMATE",
        sources=[],
        model_id="rule-based-profile",
        retrieved_at=datetime.now(IST_TZ).isoformat(),
        cache_status="BYPASS",
        fallback_reason=fallback_reason,
    )

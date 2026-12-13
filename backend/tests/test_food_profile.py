from __future__ import annotations

import pytest
from pydantic import ValidationError

from core.food_profile import (
    FOOD_CATEGORY_PROFILES,
    build_rule_based_food_intelligence,
    classify_food_category,
)
from models.intelligence import RawGeminiFoodIntelligence


def test_all_configured_food_categories_classify_deterministically():
    cases = [
        ("Belgian Chocolate Ice Cream", "ICE_CREAM"),
        ("Mango Milkshake", "COLD_BEVERAGES"),
        ("Irani Chai", "HOT_BEVERAGES"),
        ("Crispy Peri Fries", "FRIED_SNACKS"),
        ("Chicken Zinger Burger", "BURGERS"),
        ("Margherita Pizza", "PIZZA"),
        ("Gulab Jamun", "DESSERTS"),
        ("Masala Dosa", "SOUTH_INDIAN"),
        ("Chicken Dum Biryani", "BIRYANI"),
        ("Paneer Butter Masala & Naan", "NORTH_INDIAN"),
        ("Chef Mystery Bowl", "OTHER"),
    ]
    for dish, expected in cases:
        assert classify_food_category(dish) == expected
        profile = FOOD_CATEGORY_PROFILES[expected]
        assert profile.freshness_limit_mins > 0
        assert profile.minimum_kpt_mins <= profile.estimated_kpt_mins <= profile.maximum_kpt_mins


def test_rule_based_food_intelligence_marks_estimate_and_provenance():
    intel = build_rule_based_food_intelligence(
        restaurant="Cream Stone",
        food_item="Chocolate Ice Cream",
        campus_location="Boys Hostel Gate 2",
        fallback_reason="gemini_disabled",
    )
    assert intel.food_category == "ICE_CREAM"
    assert intel.freshness_limit_mins == 8.0
    assert intel.pooling_suitability == "LOW"
    assert intel.is_estimate is True
    assert intel.data_source == "RULE_BASED_ESTIMATE"
    assert intel.fallback_reason == "gemini_disabled"


def test_raw_gemini_schema_rejects_inconsistent_kpt_bounds():
    with pytest.raises(ValidationError):
        RawGeminiFoodIntelligence(
            food_category="BIRYANI",
            estimated_kpt_mins=30.0,
            minimum_kpt_mins=20.0,
            maximum_kpt_mins=25.0,
            freshness_limit_mins=30.0,
            temperature_sensitivity="MEDIUM",
            packaging_sensitivity="LOW",
            pooling_suitability="HIGH",
        )

    with pytest.raises(ValidationError):
        RawGeminiFoodIntelligence(
            food_category="PIZZA",
            estimated_kpt_mins=15.0,
            minimum_kpt_mins=20.0,
            maximum_kpt_mins=10.0,
            freshness_limit_mins=25.0,
            temperature_sensitivity="MEDIUM",
            packaging_sensitivity="MEDIUM",
            pooling_suitability="HIGH",
        )

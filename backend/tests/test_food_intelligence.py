from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from agents.food_intelligence import FoodIntelligenceAgent
from agents.gemini_client import GeminiClientWrapper
from core.ai_budget import AIBudgetConfig, AIBudgetGuard
from database.cache import SQLiteCacheManager
from models.intelligence import AI_PROMPT_VERSION, AI_SCHEMA_VERSION


@pytest.mark.asyncio
async def test_food_intelligence_caches_coalesces_and_invalidates_schema(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "intel_cache.db")
    await cache.initialize()

    calls = {"n": 0}

    async def _handler(**kwargs):
        calls["n"] += 1
        await asyncio.sleep(0.03)
        return SimpleNamespace(
            text=(
                '{"food_category": "BIRYANI", "dish_complexity": "COMPLEX", '
                '"estimated_kpt_mins": 18, "minimum_kpt_mins": 12, "maximum_kpt_mins": 25, '
                '"freshness_limit_mins": 30, "temperature_sensitivity": "MEDIUM", '
                '"packaging_sensitivity": "LOW", "pooling_suitability": "HIGH", "confidence": "LOW"}'
            ),
            candidates=[],
            usage_metadata=SimpleNamespace(prompt_token_count=40, candidates_token_count=20, total_token_count=60),
        )

    sdk = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=_handler)))
    guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=True, model_id="gemini-2.5-flash"))
    client = GeminiClientWrapper(
        api_key="test-key", model_id="gemini-2.5-flash", budget_guard=guard, sdk_client=sdk
    )
    agent = FoodIntelligenceAgent(gemini_client=client, cache=cache, fallback_enabled=True)

    try:
        # Concurrent calls for the same dish coalesce into 1 Gemini call
        r1, r2 = await asyncio.gather(
            agent.resolve_food_intelligence("Mehfil Biryani", "Chicken Dum Biryani", "Hostel Gate 2"),
            agent.resolve_food_intelligence("Mehfil Biryani", "Chicken Dum Biryani", "Hostel Gate 2"),
        )
        assert calls["n"] == 1
        assert r1.data_source == "GEMINI_ESTIMATE"
        assert r1.is_estimate is True
        assert r2.estimated_kpt_mins == 18.0

        # Subsequent call reads from persistent SQLite cache without invoking Gemini
        r3 = await agent.resolve_food_intelligence("Mehfil Biryani", "Chicken Dum Biryani", "Hostel Gate 2")
        assert calls["n"] == 1
        assert r3.cache_status == "HIT"
        assert r3.data_source == "CACHED_ESTIMATE"

        # Schema version mismatch triggers automatic invalidation
        key = SQLiteCacheManager.build_food_intelligence_key(
            "Mehfil Biryani",
            "Chicken Dum Biryani",
            "Hostel Gate 2",
            "gemini-2.5-flash",
            AI_PROMPT_VERSION,
            AI_SCHEMA_VERSION,
        )
        assert await cache.get_food_intelligence(key, expected_schema_version="999.0.0") is None
    finally:
        await cache.close()


@pytest.mark.asyncio
async def test_food_intelligence_falls_back_when_quota_exhausted(tmp_path):
    cache = SQLiteCacheManager(db_path=tmp_path / "quota_cache.db")
    await cache.initialize()

    async def _ok(**kwargs):
        return SimpleNamespace(text="{}", candidates=[])

    sdk = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=_ok)))
    guard = AIBudgetGuard(
        AIBudgetConfig(
            gemini_enabled=True,
            max_requests_per_day=1,
            max_requests_per_minute=5,
        )
    )
    # Exhaust the single daily slot upfront
    assert (await guard.check_and_reserve())[0] is True

    client = GeminiClientWrapper(api_key="test-key", model_id="gemini-2.5-flash", budget_guard=guard, sdk_client=sdk)
    agent = FoodIntelligenceAgent(gemini_client=client, cache=cache, fallback_enabled=True)

    try:
        res = await agent.resolve_food_intelligence(
            "Cream Stone", "Belgian Ice Cream", "Girls Hostel Gate"
        )
        assert res.data_source == "RULE_BASED_ESTIMATE"
        assert res.fallback_reason == "daily_quota_exhausted"
        assert res.food_category == "ICE_CREAM"
        assert res.freshness_limit_mins == 8.0
    finally:
        await cache.close()

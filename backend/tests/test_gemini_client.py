from __future__ import annotations

import asyncio
from types import SimpleNamespace

import pytest

from agents.gemini_client import GeminiClientWrapper
from core.ai_budget import AIBudgetConfig, AIBudgetGuard
from models.intelligence import RawGeminiFoodIntelligence


class _FakeAsyncModels:
    def __init__(self, handler):
        self._handler = handler

    async def generate_content(self, **kwargs):
        return await self._handler(**kwargs)


def _make_fake_sdk(handler):
    return SimpleNamespace(aio=SimpleNamespace(models=_FakeAsyncModels(handler)))


@pytest.mark.asyncio
async def test_gemini_client_parses_structured_output_and_tracks_tokens():
    async def _ok_handler(**kwargs):
        return SimpleNamespace(
            text=(
                '{"food_category": "BIRYANI", "dish_complexity": "COMPLEX", '
                '"estimated_kpt_mins": 16, "minimum_kpt_mins": 12, "maximum_kpt_mins": 22, '
                '"freshness_limit_mins": 30, "temperature_sensitivity": "MEDIUM", '
                '"packaging_sensitivity": "LOW", "pooling_suitability": "HIGH", "confidence": "LOW"}'
            ),
            usage_metadata=SimpleNamespace(
                prompt_token_count=80,
                candidates_token_count=35,
                total_token_count=115,
            ),
            candidates=[],
        )

    guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=True, model_id="gemini-2.5-flash"))
    client = GeminiClientWrapper(
        api_key="test-key",
        model_id="gemini-2.5-flash",
        budget_guard=guard,
        sdk_client=_make_fake_sdk(_ok_handler),
    )

    res = await client.generate_structured("Estimate biryani", RawGeminiFoodIntelligence)
    assert res.ok is True
    assert res.parsed is not None
    assert res.parsed.food_category == "BIRYANI"
    assert res.parsed.estimated_kpt_mins == 16.0
    assert guard.stats.total_tokens == 115


@pytest.mark.asyncio
async def test_gemini_client_handles_malformed_output_and_retries_timeouts():
    async def _bad_json(**kwargs):
        return SimpleNamespace(text="not-json-output", candidates=[])

    guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=True))
    client = GeminiClientWrapper(
        api_key="test-key",
        model_id="gemini-2.5-flash",
        budget_guard=guard,
        max_retries=1,
        sdk_client=_make_fake_sdk(_bad_json),
    )
    bad = await client.generate_structured("prompt", RawGeminiFoodIntelligence)
    assert bad.ok is False
    assert bad.fallback_reason == "malformed_ai_output"

    attempts = {"n": 0}

    async def _flaky_timeout(**kwargs):
        attempts["n"] += 1
        if attempts["n"] == 1:
            raise asyncio.TimeoutError()
        return SimpleNamespace(
            text=(
                '{"food_category": "PIZZA", "dish_complexity": "MODERATE", '
                '"estimated_kpt_mins": 14, "minimum_kpt_mins": 10, "maximum_kpt_mins": 20, '
                '"freshness_limit_mins": 25, "temperature_sensitivity": "MEDIUM", '
                '"packaging_sensitivity": "MEDIUM", "pooling_suitability": "HIGH", "confidence": "LOW"}'
            ),
            candidates=[],
        )

    flaky_client = GeminiClientWrapper(
        api_key="test-key",
        model_id="gemini-2.5-flash",
        budget_guard=AIBudgetGuard(AIBudgetConfig(gemini_enabled=True)),
        max_retries=1,
        sdk_client=_make_fake_sdk(_flaky_timeout),
    )
    recovered = await flaky_client.generate_structured("prompt", RawGeminiFoodIntelligence)
    assert recovered.ok is True
    assert attempts["n"] == 2
    assert recovered.parsed is not None
    assert recovered.parsed.food_category == "PIZZA"


@pytest.mark.asyncio
async def test_gemini_client_falls_back_cleanly_when_api_key_missing():
    guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=True))
    client = GeminiClientWrapper(api_key="", model_id="gemini-2.5-flash", budget_guard=guard)
    res = await client.generate_structured("prompt", RawGeminiFoodIntelligence)
    assert res.ok is False
    assert res.fallback_reason == "missing_gemini_api_key"

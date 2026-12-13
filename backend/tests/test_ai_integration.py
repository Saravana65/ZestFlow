from __future__ import annotations

from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

import main as main_module
from agents.food_intelligence import FoodIntelligenceAgent
from agents.gemini_client import GeminiClientWrapper
from config import IST_TZ
from core.ai_budget import AIBudgetConfig, AIBudgetGuard
from database.cache import SQLiteCacheManager
from tests.test_phase1 import assert_snapshot_valid


def test_order_creation_and_delay_preserve_contract_without_live_ai(client):
    resp = client.post(
        "/orders/create",
        json={
            "restaurant": "Mehfil Biryani",
            "food_item": "Chicken Dum Biryani",
            "location": "Hostel Gate 2",
            "target_time": None,
        },
    )
    assert resp.status_code == 201
    order_id = resp.json()["order_id"]

    order_rec = main_module.engine.orders[order_id]
    assert order_rec.food_intelligence is not None
    assert order_rec.food_intelligence.is_estimate is True
    assert order_rec.prep_time_estimate is not None

    snap = client.get("/simulation/state").json()
    assert_snapshot_valid(snap)
    order_pub = next(o for o in snap["orders"] if o["order_id"] == order_id)
    assert order_pub["live_pulse_score"] is None
    assert order_pub["review_tags"] == []

    # Injecting kitchen delay must adjust KPT deterministically without triggering Gemini
    calls_before = main_module.ai_budget_guard.stats.requests_allowed
    kpt_before = order_rec.kpt_remaining_mins
    delay_resp = client.post(
        "/chaos/kitchen-delay",
        json={"order_id": order_id, "delay_minutes": 4.0},
    )
    assert delay_resp.status_code == 200
    assert main_module.engine.orders[order_id].kpt_remaining_mins > kpt_before
    assert main_module.ai_budget_guard.stats.requests_allowed == calls_before


def test_scheduled_order_uses_ai_kpt_and_freezes_accepted_profile(client, tmp_path):
    async def _biryani_handler(**kwargs):
        return SimpleNamespace(
            text=(
                '{"food_category": "BIRYANI", "dish_complexity": "COMPLEX", '
                '"estimated_kpt_mins": 18, "minimum_kpt_mins": 14, "maximum_kpt_mins": 24, '
                '"freshness_limit_mins": 32, "temperature_sensitivity": "MEDIUM", '
                '"packaging_sensitivity": "LOW", "pooling_suitability": "HIGH", "confidence": "LOW"}'
            ),
            candidates=[],
            usage_metadata=SimpleNamespace(prompt_token_count=30, candidates_token_count=15, total_token_count=45),
        )

    sdk = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=_biryani_handler)))
    orig_food_agent = main_module.grounding_agent.food_intelligence_agent
    ai_guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=True, model_id="gemini-2.5-flash"))
    ai_client = GeminiClientWrapper(api_key="test-key", model_id="gemini-2.5-flash", budget_guard=ai_guard, sdk_client=sdk)
    test_food_agent = FoodIntelligenceAgent(gemini_client=ai_client, cache=main_module.cache_manager)
    main_module.grounding_agent.food_intelligence_agent = test_food_agent

    try:
        target = (datetime.now(IST_TZ) + timedelta(minutes=60)).isoformat()
        resp = client.post(
            "/orders/create",
            json={
                "restaurant": "Mehfil Biryani",
                "food_item": "Special Handi Biryani",
                "location": "Hostel Gate 2",
                "target_time": target,
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["state"] == "SCHEDULED_HOLD"
        rec = main_module.engine.orders[data["order_id"]]
        assert rec.food_intelligence is not None
        assert rec.food_intelligence.data_source == "GEMINI_ESTIMATE"
        assert rec.freshness_limit_mins == 32.0
        assert ai_guard.stats.requests_allowed == 1
    finally:
        main_module.grounding_agent.food_intelligence_agent = orig_food_agent

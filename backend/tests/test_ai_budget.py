from __future__ import annotations

import asyncio

import pytest

from core.ai_budget import AIBudgetConfig, AIBudgetGuard


@pytest.mark.asyncio
async def test_budget_blocks_when_disabled_and_tracks_paid_guard():
    disabled_guard = AIBudgetGuard(AIBudgetConfig(gemini_enabled=False))
    ok, reason = await disabled_guard.check_and_reserve()
    assert not ok
    assert reason == "gemini_disabled"

    paid_model_guard = AIBudgetGuard(
        AIBudgetConfig(
            gemini_enabled=True,
            allow_paid_usage=False,
            model_id="gemini-2.5-pro",
        )
    )
    ok_paid, reason_paid = await paid_model_guard.check_and_reserve()
    assert not ok_paid
    assert reason_paid is not None
    assert "paid_usage_disabled_for_model" in reason_paid


@pytest.mark.asyncio
async def test_budget_enforces_rpm_rpd_and_search_grounding_flags():
    guard = AIBudgetGuard(
        AIBudgetConfig(
            gemini_enabled=True,
            search_grounding_enabled=False,
            allow_paid_usage=False,
            model_id="gemini-2.5-flash",
            max_requests_per_minute=2,
            max_requests_per_day=3,
        )
    )
    ok_search, reason_search = await guard.check_and_reserve(is_search_grounding=True)
    assert not ok_search
    assert reason_search == "search_grounding_disabled"

    assert (await guard.check_and_reserve())[0] is True
    assert (await guard.check_and_reserve())[0] is True
    ok_rpm, reason_rpm = await guard.check_and_reserve()
    assert not ok_rpm
    assert reason_rpm == "rpm_limit_reached"

    # Simulate rolling past minute window to verify daily cap
    guard._minute_window.clear()
    assert (await guard.check_and_reserve())[0] is True
    ok_rpd, reason_rpd = await guard.check_and_reserve()
    assert not ok_rpd
    assert reason_rpd == "daily_quota_exhausted"


@pytest.mark.asyncio
async def test_circuit_breaker_and_token_accounting():
    guard = AIBudgetGuard(
        AIBudgetConfig(
            gemini_enabled=True,
            circuit_breaker_failures=2,
            circuit_breaker_cooldown_seconds=60.0,
        )
    )
    await guard.record_success(prompt_tokens=100, candidates_tokens=45)
    assert guard.stats.total_tokens == 145

    await guard.record_failure("gemini_timeout")
    assert guard.stats.circuit_open_until == 0.0
    await guard.record_failure("gemini_timeout")
    assert guard.stats.circuit_open_until > 0.0

    ok, reason = await guard.check_and_reserve()
    assert not ok
    assert reason == "circuit_breaker_open"


@pytest.mark.asyncio
async def test_concurrency_semaphore_caps_inflight_calls():
    guard = AIBudgetGuard(
        AIBudgetConfig(
            gemini_enabled=True,
            max_concurrent_requests=2,
        )
    )
    active = 0
    peak = 0

    async def _worker():
        nonlocal active, peak
        async with guard.semaphore:
            active += 1
            peak = max(peak, active)
            await asyncio.sleep(0.02)
            active -= 1

    await asyncio.gather(*[_worker() for _ in range(5)])
    assert peak == 2

from __future__ import annotations

import asyncio
import time
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional

from config import IST_TZ

# Cost-efficient / free-tier eligible Flash models supported by google-genai.
# Never automatically upgrade or switch to a paid-only model.
FREE_TIER_ELIGIBLE_MODEL_PREFIXES = (
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
)


@dataclass(frozen=True)
class AIBudgetConfig:
    gemini_enabled: bool = False
    search_grounding_enabled: bool = False
    allow_paid_usage: bool = False
    model_id: str = "gemini-2.5-flash"
    max_requests_per_minute: int = 5
    max_requests_per_day: int = 50
    max_output_tokens: int = 1024
    max_concurrent_requests: int = 2
    circuit_breaker_failures: int = 3
    circuit_breaker_cooldown_seconds: float = 120.0


@dataclass
class AIUsageStats:
    requests_allowed: int = 0
    requests_blocked: int = 0
    search_grounding_calls: int = 0
    prompt_tokens: int = 0
    candidates_tokens: int = 0
    total_tokens: int = 0
    consecutive_failures: int = 0
    circuit_open_until: float = 0.0
    last_fallback_reason: Optional[str] = None
    fallback_counts: dict[str, int] = field(default_factory=dict)


class AIBudgetExhaustedError(RuntimeError):
    """Raised internally when AI budget, rate limit, or safety policy prevents a live call."""


class AIBudgetGuard:
    """
    Protects against accidental billing, quota exhaustion, unbounded concurrency,
    and repeated Gemini provider outages.
    """

    def __init__(self, config: Optional[AIBudgetConfig] = None) -> None:
        self.config = config or AIBudgetConfig()
        self._lock = asyncio.Lock()
        self._semaphore = asyncio.Semaphore(max(1, self.config.max_concurrent_requests))
        self._minute_window: deque[float] = deque()
        self._day_key: str = datetime.now(IST_TZ).strftime("%Y-%m-%d")
        self._day_count: int = 0
        self.stats = AIUsageStats()

    def is_model_allowed(self, model_id: Optional[str] = None) -> tuple[bool, Optional[str]]:
        target = (model_id or self.config.model_id or "").strip()
        if not target:
            return False, "gemini_model_not_configured"
        if self.config.allow_paid_usage:
            return True, None
        lowered = target.lower()
        if any(lowered.startswith(prefix) for prefix in FREE_TIER_ELIGIBLE_MODEL_PREFIXES):
            return True, None
        return False, f"paid_usage_disabled_for_model:{target}"

    def record_fallback(self, reason: str) -> None:
        self.stats.last_fallback_reason = reason
        self.stats.fallback_counts[reason] = self.stats.fallback_counts.get(reason, 0) + 1

    async def check_and_reserve(self, is_search_grounding: bool = False) -> tuple[bool, Optional[str]]:
        """Verify AI policy, circuit breaker, RPM, and RPD limits atomically."""
        if not self.config.gemini_enabled:
            self.record_fallback("gemini_disabled")
            return False, "gemini_disabled"

        if is_search_grounding and not self.config.search_grounding_enabled:
            self.record_fallback("search_grounding_disabled")
            return False, "search_grounding_disabled"

        model_ok, model_reason = self.is_model_allowed()
        if not model_ok:
            assert model_reason is not None
            self.stats.requests_blocked += 1
            self.record_fallback(model_reason)
            return False, model_reason

        now_mono = time.monotonic()
        today_key = datetime.now(IST_TZ).strftime("%Y-%m-%d")

        async with self._lock:
            if self.stats.circuit_open_until > now_mono:
                self.stats.requests_blocked += 1
                self.record_fallback("circuit_breaker_open")
                return False, "circuit_breaker_open"

            if today_key != self._day_key:
                self._day_key = today_key
                self._day_count = 0

            while self._minute_window and (now_mono - self._minute_window[0]) >= 60.0:
                self._minute_window.popleft()

            if self._day_count >= self.config.max_requests_per_day:
                self.stats.requests_blocked += 1
                self.record_fallback("daily_quota_exhausted")
                return False, "daily_quota_exhausted"

            if len(self._minute_window) >= self.config.max_requests_per_minute:
                self.stats.requests_blocked += 1
                self.record_fallback("rpm_limit_reached")
                return False, "rpm_limit_reached"

            self._minute_window.append(now_mono)
            self._day_count += 1
            self.stats.requests_allowed += 1
            if is_search_grounding:
                self.stats.search_grounding_calls += 1
            return True, None

    @property
    def semaphore(self) -> asyncio.Semaphore:
        return self._semaphore

    async def record_success(
        self,
        prompt_tokens: int = 0,
        candidates_tokens: int = 0,
        total_tokens: int = 0,
    ) -> None:
        async with self._lock:
            self.stats.consecutive_failures = 0
            self.stats.circuit_open_until = 0.0
            self.stats.prompt_tokens += max(0, int(prompt_tokens))
            self.stats.candidates_tokens += max(0, int(candidates_tokens))
            computed_total = total_tokens if total_tokens > 0 else (prompt_tokens + candidates_tokens)
            self.stats.total_tokens += max(0, int(computed_total))

    async def record_failure(self, reason: str) -> None:
        async with self._lock:
            self.stats.consecutive_failures += 1
            self.record_fallback(reason)
            if self.stats.consecutive_failures >= self.config.circuit_breaker_failures:
                self.stats.circuit_open_until = (
                    time.monotonic() + self.config.circuit_breaker_cooldown_seconds
                )

    def snapshot(self) -> dict[str, object]:
        now_mono = time.monotonic()
        return {
            "gemini_enabled": self.config.gemini_enabled,
            "search_grounding_enabled": self.config.search_grounding_enabled,
            "allow_paid_usage": self.config.allow_paid_usage,
            "model_id": self.config.model_id,
            "requests_allowed": self.stats.requests_allowed,
            "requests_blocked": self.stats.requests_blocked,
            "requests_today": self._day_count,
            "max_requests_per_day": self.config.max_requests_per_day,
            "max_requests_per_minute": self.config.max_requests_per_minute,
            "max_output_tokens": self.config.max_output_tokens,
            "search_grounding_calls": self.stats.search_grounding_calls,
            "prompt_tokens": self.stats.prompt_tokens,
            "candidates_tokens": self.stats.candidates_tokens,
            "total_tokens": self.stats.total_tokens,
            "circuit_open": self.stats.circuit_open_until > now_mono,
            "last_fallback_reason": self.stats.last_fallback_reason,
            "fallback_counts": dict(self.stats.fallback_counts),
        }

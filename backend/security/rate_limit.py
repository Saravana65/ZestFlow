"""Configurable rate limiting behind a replaceable Redis-ready interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass
import math
import threading
import time


@dataclass(frozen=True)
class RateLimitPolicy:
    name: str
    max_requests: int
    window_seconds: int


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    limit: int
    remaining: int
    retry_after_seconds: int


DEFAULT_POLICIES: dict[str, RateLimitPolicy] = {
    "auth": RateLimitPolicy("auth", max_requests=20, window_seconds=60),
    "general": RateLimitPolicy("general", max_requests=600, window_seconds=60),
    "routing": RateLimitPolicy("routing", max_requests=120, window_seconds=60),
    "ml": RateLimitPolicy("ml", max_requests=180, window_seconds=60),
    "optimization": RateLimitPolicy("optimization", max_requests=90, window_seconds=60),
    "des": RateLimitPolicy("des", max_requests=60, window_seconds=60),
    "replay": RateLimitPolicy("replay", max_requests=120, window_seconds=60),
}


class RateLimiterBackend(ABC):
    """Replaceable rate-limiter interface (Phase 11A: in-memory, Phase 11B: Redis)."""

    is_distributed: bool = False

    @abstractmethod
    def check(self, key: str, policy: RateLimitPolicy) -> RateLimitDecision:
        raise NotImplementedError

    @abstractmethod
    def reset(self) -> None:
        raise NotImplementedError


class InMemorySlidingWindowRateLimiter(RateLimiterBackend):
    """Single-instance sliding-window rate limiter (explicitly NOT distributed)."""

    is_distributed: bool = False

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = {}

    def check(self, key: str, policy: RateLimitPolicy) -> RateLimitDecision:
        now = time.monotonic()
        cutoff = now - policy.window_seconds
        bucket_key = f"{policy.name}:{key}"
        with self._lock:
            q = self._buckets.setdefault(bucket_key, deque())
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= policy.max_requests:
                retry_after = max(1, math.ceil(q[0] + policy.window_seconds - now))
                return RateLimitDecision(
                    allowed=False,
                    limit=policy.max_requests,
                    remaining=0,
                    retry_after_seconds=retry_after,
                )
            q.append(now)
            remaining = max(0, policy.max_requests - len(q))
            return RateLimitDecision(
                allowed=True,
                limit=policy.max_requests,
                remaining=remaining,
                retry_after_seconds=0,
            )

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


def classify_request_policy(path: str) -> RateLimitPolicy:
    if path.startswith("/auth"):
        return DEFAULT_POLICIES["auth"]
    if path.startswith("/routing"):
        return DEFAULT_POLICIES["routing"]
    if path.startswith("/ml"):
        return DEFAULT_POLICIES["ml"]
    if path.startswith(("/allocation", "/batching", "/quality")):
        return DEFAULT_POLICIES["optimization"]
    if path.startswith("/des") and path.endswith("/replay"):
        return DEFAULT_POLICIES["replay"]
    if path.startswith("/des"):
        return DEFAULT_POLICIES["des"]
    return DEFAULT_POLICIES["general"]

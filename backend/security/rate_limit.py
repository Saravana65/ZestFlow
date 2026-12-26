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


_LUA_SLIDING_WINDOW = """
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local cutoff = now_ms - window_ms
redis.call('ZREMRANGEBYSCORE', key, '-inf', cutoff)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local retry_ms = window_ms
  if oldest[2] ~= nil then
    retry_ms = math.max(1000, tonumber(oldest[2]) + window_ms - now_ms)
  end
  return {0, 0, math.ceil(retry_ms / 1000)}
end
redis.call('ZADD', key, now_ms, member)
redis.call('PEXPIRE', key, window_ms + 1000)
return {1, math.max(0, limit - (count + 1)), 0}
"""


class RedisRateLimiterBackend(RateLimiterBackend):
    """Atomic Redis sliding-window rate limiter with tight in-memory outage fallback."""

    is_distributed: bool = True

    def __init__(self, redis_service: object) -> None:
        self.redis_service = redis_service
        self._fallback = InMemorySlidingWindowRateLimiter()
        self.outage_fallback_count: int = 0
        self._seq: int = 0

    def check(self, key: str, policy: RateLimitPolicy) -> RateLimitDecision:
        return self._fallback.check(key, policy)

    async def check_async(self, key: str, policy: RateLimitPolicy) -> RateLimitDecision:
        client = getattr(self.redis_service, "client", None)
        if not getattr(self.redis_service, "enabled", False) or client is None:
            self.outage_fallback_count += 1
            tight_policy = RateLimitPolicy(policy.name, max(1, policy.max_requests // 2), policy.window_seconds)
            return self._fallback.check(key, tight_policy)
        try:
            self._seq += 1
            now_ms = int(time.time() * 1000)
            rkey = self.redis_service.key("ratelimit", policy.name, key)
            member = f"{now_ms}:{self._seq}"
            res = await client.eval(_LUA_SLIDING_WINDOW, 1, rkey, now_ms, policy.window_seconds * 1000, policy.max_requests, member)
            allowed = bool(int(res[0]) == 1)
            remaining = int(res[1])
            retry_after = int(res[2])
            return RateLimitDecision(allowed=allowed, limit=policy.max_requests, remaining=remaining, retry_after_seconds=retry_after)
        except Exception:
            self.outage_fallback_count += 1
            tight_policy = RateLimitPolicy(policy.name, max(1, policy.max_requests // 2), policy.window_seconds)
            return self._fallback.check(key, tight_policy)

    def reset(self) -> None:
        self._fallback.reset()

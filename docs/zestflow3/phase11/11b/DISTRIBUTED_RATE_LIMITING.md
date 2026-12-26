# Distributed Rate Limiting

- **Implementation:** `RedisRateLimiterBackend(RateLimiterBackend)` in `backend/security/rate_limit.py` using atomic Lua sliding-window (`ZREMRANGEBYSCORE`, `ZCARD`, `ZADD`, `PEXPIRE`).
- **Outage Policy:** On Redis connection/timeout error, `RedisRateLimiterBackend` falls back to a tight in-memory limiter (`max_requests // 2`) rather than failing open (`test_redis_rate_limiter_outage_fallback_keeps_protection`).
- **Status:** `rate_limiter_distributed: true` verified on both `backend-a` and `backend-b`.

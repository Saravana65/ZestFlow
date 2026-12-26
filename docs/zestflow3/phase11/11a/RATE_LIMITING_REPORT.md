# Rate Limiting Report

- **Implementation:** `backend/security/rate_limit.py` (`RateLimiterBackend` interface + `InMemorySlidingWindowRateLimiter`).
- **Scope Note:** Explicitly single-instance (`is_distributed = False`); Phase 11B will plug in a Redis-backed `RateLimiterBackend`.
- **Policy Tiers (req/60s):** `auth=20`, `des=60`, `optimization=90`, `routing=120`, `replay=120`, `ml=180`, `general=600`.
- **Response Contract:** Returns HTTP `429 Too Many Requests` with `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-Correlation-ID`.
- **Verification:** `test_rate_limiter_returns_429_with_retry_after` verified exact `429` enforcement and `Retry-After >= 1`.

# Cache Invalidation Report

- **TTL Expiration:** Every cached payload uses bounded `EX` TTL (`300s` default via `REDIS_CACHE_TTL_SECONDS`).
- **Key Versioning:** Cache keys include explicit schema/model version segments (`v1`, `model_version`) so artifact or schema updates cleanly bypass stale entries without `FLUSHALL`.
- **Safe Degradation:** Corrupted JSON or Redis timeouts increment `cache_errors` and fall through to live computation.

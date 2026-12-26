# Redis Configuration Reference

| Variable | Default / Example | Purpose |
|---|---|---|
| `REDIS_ENABLED` | `false` (`true` in multi-instance) | Enables Redis client, Pub/Sub, cache-aside, and `RedisRateLimiterBackend` |
| `REDIS_URL` | `redis://:password@redis:6379/0` | Authenticated Redis connection URI |
| `REDIS_SOCKET_TIMEOUT_SECONDS` | `2.0` | Socket read & connect timeout |
| `REDIS_CACHE_TTL_SECONDS` | `300` | Default cache-aside TTL |
| `REPLICA_ID` | `backend-a` / `backend-b` | Replica identifier for Pub/Sub deduplication and health reporting |

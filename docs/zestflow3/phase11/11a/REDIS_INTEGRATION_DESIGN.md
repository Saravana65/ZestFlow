# Redis Integration Design (Phase 11B Target)

- **Not Installed Prematurely in Phase 11A:** Interfaces are prepared; Redis deployment begins in Phase 11B.
- **Planned Redis Responsibilities:**
  1. **Distributed Rate Limiting:** Implement `RedisRateLimiterBackend(RateLimiterBackend)` using atomic `INCR`/`ZREMRANGEBYSCORE` Lua scripts.
  2. **WebSocket Pub/Sub:** Publish fleet/DES/order events to Redis channels so multiple backend replicas fan out to local `ConnectionManager` sockets.
  3. **Ephemeral Hot Caches:** Short-TTL route/geocoding/traffic cache in front of PostgreSQL.
- **Explicit Exclusion:** Authoritative order state, rider assignments, shared locks (`0008`), and auth users/refresh tokens (`0009`) remain strictly in PostgreSQL.

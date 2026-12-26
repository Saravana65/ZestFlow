# Redis Keyspace Design

Namespace prefix `zf:{env_short}:` (`dev`, `test`, `stg`, `prod`) in `RedisService`:
- `zf:{env}:cache:{domain}:{version}:{sha256[:24]}` — Versioned cache-aside entries (TTL `300s`).
- `zf:{env}:ratelimit:{policy}:{subject}` — Atomic sliding-window ZSET keys (TTL `window_ms + 1000`).
- `zf:{env}:sim:{run_id}:state` — Shared simulation run hash (TTL `2 * lease_seconds`).
- `zf:{env}:events:ws` — Cross-replica WebSocket Pub/Sub channel.
- `zf:{env}:events:sim_ctrl` — Cross-replica simulation control channel.
- **Safety:** Zero `KEYS *` or `FLUSHALL` calls in application code.

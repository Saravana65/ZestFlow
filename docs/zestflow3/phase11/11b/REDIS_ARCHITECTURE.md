# Redis Architecture

- **Image:** `redis:7.4.2-alpine` (`--requirepass`, `--maxmemory 256mb`, `--maxmemory-policy volatile-lru`, `--save ""`).
- **Client:** `redis[hiredis]` (`redis.asyncio`, connection pool `max_connections=50`, `socket_timeout=2.0s`, `retry_on_timeout=True`) in `backend/services/redis_client.py`.
- **Network:** Private Docker bridge `zestflow_multi_net`; bound only to `127.0.0.1:6379` for local integration tests, never exposed publicly.
- **Health Integration:** `GET /health/ready` pings Redis and reports `status: "degraded"` with `redis_connected: false` if Redis is unreachable while PostgreSQL remains healthy.

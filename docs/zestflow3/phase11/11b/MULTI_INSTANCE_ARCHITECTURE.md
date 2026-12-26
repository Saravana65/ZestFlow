# Multi-Instance Architecture

- **Compose Definition:** `docker-compose.zestflow3.multi.yml` runs `redis:7.4.2-alpine`, `backend-a` (`:8001`), and `backend-b` (`:8002`) connected to shared `zestflow3-postgres` (`postgis/postgis:16-3.4`) over private networks `zestflow_multi_net` and `zestflow_default`.
- **Verified Both Replicas Ready:** `backend-a` and `backend-b` both reported `status: "ready"`, `postgres_connected: true`, `redis_connected: true`, `rate_limiter_distributed: true`, and `ml.model_loaded: true`.

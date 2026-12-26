# Distributed Failure and Recovery Report

1. **Redis Stop & Restart (`docker compose stop redis` -> `start redis`):**
   - During outage: `GET /health/ready` on `backend-a` accurately reported `{"status":"degraded","replica_id":"backend-a","database_backend":"postgresql","redis_enabled":true,"redis_connected":false}`, while `RedisRateLimiterBackend` fell back to tight in-memory limits (`max_requests // 2`).
   - After restart: `GET /health/ready` automatically recovered to `{"status":"ready","redis_connected":true}`.
2. **Refresh Token Reuse Detection:** Reusing an old refresh token on `backend-a` after rotation on `backend-b` returned `401` and revoked the token family.
3. **Idempotent Job Submission:** `Idempotency-Key` in `SimCoordinator.register_job` prevents duplicate `zf_sim_jobs` entries.

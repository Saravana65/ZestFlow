# Kubernetes Readiness Plan (Phase 11C Target)

- **Prepared in Phase 11A (Not Deployed Prematurely):**
  - Non-root containers (`backend/Dockerfile.zestflow3` UID `10001`, `frontend/Dockerfile.zestflow3` UID `101`).
  - Liveness (`GET /health/live`) and Readiness (`GET /health/ready`) probes for Kubernetes `livenessProbe` / `readinessProbe`.
  - Graceful Uvicorn shutdown (`--timeout-graceful-shutdown 15`) matching `terminationGracePeriodSeconds`.
  - Environment-based configuration compatible with Kubernetes `ConfigMap` (`ZESTFLOW_ENV`, `PORT`, `RATE_LIMIT_ENABLED`) and `Secret` (`JWT_SECRET_KEY`, `ADMIN_API_KEY`, `DATABASE_URL`).
- **Replica Note:** Backend remains `replicas: 1` until Phase 11B Redis Pub/Sub & distributed rate-limiting are active.

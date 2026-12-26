# Phase 11C Kubernetes Readiness

Phase 11B establishes all prerequisites for Phase 11C (Kubernetes + Helm) without prematurely installing Kubernetes:
- **Stateless Replicas:** `zestflow3-backend:p11a` / `Dockerfile.zestflow3` (`uid=10001`) and `zestflow3-frontend:p11a` (`uid=101`) share all auth, rate-limit, cache, and WebSocket Pub/Sub state via PostgreSQL + Redis.
- **Probes & Shutdown:** `/health/live`, `/health/ready`, and `--timeout-graceful-shutdown 15` map directly to Kubernetes probes and `terminationGracePeriodSeconds`.
- **Stateful Services:** PostgreSQL/PostGIS (`PersistentVolumeClaim`) and Redis (`Deployment`/`StatefulSet` with password `Secret`).
- **Remaining Scaling Note:** Active mid-flight `DiscreteEventSimulator` runs are owned by `owner_replica` and persist final results to PostgreSQL upon completion.

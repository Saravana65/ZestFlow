# Pod Failure and Recovery Report

1. **Backend Pod Deletion (`pod/zestflow3-backend-954c5fcfc-26hng`):** Replaced and passed `startupProbe`/`readinessProbe` in **`21` seconds** (`BACKEND_POD_RECOVERY_SECS=21`), while the remaining replica kept serving traffic.
2. **PostgreSQL Pod Deletion (`pod/zestflow3-postgres-0`):** StatefulSet recreated the pod and retained `k8s_pvc_check` (`id=1, note='pvc_survived'`).
3. **Redis Pod Deletion (`deployment/zestflow3-redis`):** Replacement pod rolled out cleanly and `/health/ready` recovered `{"status":"ready","redis_connected":true}`.
4. **Limitation:** Mid-flight in-memory DES jobs on a deleted backend pod do not resume mid-heap; expired leases transition to `INTERRUPTED` via `SimCoordinator.expire_stale_jobs()`.

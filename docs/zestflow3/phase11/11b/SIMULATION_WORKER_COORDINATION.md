# Simulation Worker Coordination

- **Implementation:** `SimCoordinator` (`backend/services/sim_coordinator.py`) + PostgreSQL `zf_sim_jobs` (`0010_phase11b_distributed_state`) + Redis hash `zf:{env}:sim:{run_id}:state`.
- **Capabilities:** Unique `run_id`, `Idempotency-Key` deduplication, `owner_replica` tracking, lease expiration (`lease_expires_at`), cross-instance `GET /des/runs/{run_id}/status` lookup (`cross_replica_sim_status_verified: true`), and Pub/Sub lifecycle channel `zf:{env}:events:sim_ctrl`.
- **Recovery Honesty:** Completed runs persist full metrics and events in PostgreSQL; mid-run in-memory `DiscreteEventSimulator` heap state is process-local to `owner_replica` and does not migrate mid-flight on crash.

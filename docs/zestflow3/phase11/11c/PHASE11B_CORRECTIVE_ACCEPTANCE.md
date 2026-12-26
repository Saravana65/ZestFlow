# Phase 11B Corrective Acceptance

All 6 corrective items resolved and verified:
1. **Cross-Pod Simulation Lifecycle:** `_execute_or_forward_sim_command` + `SimCoordinator.send_lifecycle_command` (with owner ACK) verified (`cross_pod_lifecycle_pause_resume_cancel_verified: true`).
2. **Duplicate Simulation Prevention:** `/des/start` registers idempotency keys before spawning `_bg_runner` (`duplicate_sim_idempotency_verified: true`).
3. **Operational Authorization:** Enforced on `/des/runs/{run_id}/status|pause|resume|stop|cancel|replay`, `/allocation/history`, `/batching/history`, `/ml/predictions/history` (`test_history_and_sim_lifecycle_endpoints_enforce_rbac`).
4. **Redis Cache Integrity:** Strips `order_id` before caching and keys by `model_version` (`cross_pod_cache_order_isolation_verified: true`).
5. **WebSocket Replay Ring:** Monotonic `event_seq` + `deque(maxlen=200)` (`test_websocket_manager_replay_ring_tracks_sequence`).
6. **Worker Failure / Lease Expiry:** `SimCoordinator.expire_stale_jobs()` transitions expired `RUNNING`/`PAUSED` jobs to `INTERRUPTED`.

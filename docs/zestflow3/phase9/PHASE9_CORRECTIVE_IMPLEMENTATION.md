# ZestFlow 3.0 — Phase 9 Corrective Implementation & Acceptance Report

## 1. Cross-Table Assignment Concurrency (`0008_phase9_shared_locks`)
- **Migration:** `backend/migrations/versions/0008_phase9_shared_locks.py` (`down_revision = "0007_phase8_des_runs"`) adds `active_rider_locks (rider_id PK)` and `active_order_locks (order_id PK)`.
- **Transactional Enforcement:** `AllocationRepository.commit_batch` and `BatchingRepository.commit_routes` both insert into `active_rider_locks` and `active_order_locks` inside the active database transaction; `cancel_assignment` and `release_batch` release those locks atomically.
- **PostgreSQL Concurrency Verification:** `test_phase9_cross_table_postgresql_concurrency_and_release` executes simultaneous `asyncio.gather` allocation and batching commits for the same `rider_id` and `order_id`, confirming exactly 1 succeeds, 1 rolls back with `DuplicateActiveAssignmentError`/`DuplicateBatchAssignmentError`, and subsequent lock release permits reassignment.

## 2. Resumable Simulation Lifecycle, Full Replay & WebSocket Streaming
- **Lifecycle (`backend/core/des_simulator.py`):** Added `SimLifecycleState` (`CREATED`, `RUNNING`, `PAUSED`, `STOPPED`, `CANCELLED`, `COMPLETED`, `FAILED`), `initialize_once()`, `step_batch()`, `pause()`, `resume()`, `stop()`, `cancel()`, `reset()`, and `status_snapshot()`. Verified via `test_phase9_resumable_pause_resume_and_cancel_lifecycle` that pausing at 25 events and resuming preserves the exact state and produces the identical `result_checksum` as an uninterrupted run.
- **Background API & WebSocket (`backend/main.py`, `CommandCentrePage.tsx`):** Added `POST /des/start`, `GET /des/runs/{run_id}/status`, `POST /des/runs/{run_id}/pause|resume|stop|cancel`, and `DESCompareRequest` (`max_length=7`). `CommandCentrePage.tsx` subscribes to `/ws/simulation` (`WS: Live`), deduplicates `des_*` messages into a bounded 50-item buffer, and pages through all replay chunks via `loadFullReplay` (`offset`/`limit`).

## 3. Route Execution Integrity & Adaptive Dispatch
- **Exact Stop Execution:** Added `_execute_optimized_route(rider, route)` to honor `route.stops` (`PICKUP` / `DROP`) in optimizer order, recording real simulated stop coordinates `(lat, lon)` in event logs.
- **Deadline & Starvation Fixes:** Replaced `max(15.0, ...)` with `max(1.0, o.deadline_mins - self.clock_mins)`, added 4-minute time buckets to `_last_dispatch_sig`, and changed the Hungarian age term from `+0.05 * age` to `-0.12 * age` so older orders receive priority.

## 4. Redis Decision
- **Decision:** **Deferred.** In-process cache benchmarked at `4.54 ms` for `10,000` lookups (`200` keys). For a single-worker FastAPI deployment, Redis would add network serialization overhead without solving a demonstrated bottleneck; PostgreSQL remains authoritative.

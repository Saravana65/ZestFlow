# ZestFlow 3.0 — Phase 9 Audit, Adaptive Dispatch & Redis Decision

## 1. Phase 8 Acceptance Audit Resolutions
- **Explicit Order Accounting & Denominators (`backend/core/des_simulator.py`):** Added `orders_eligible = orders_generated - orders_cancelled`, `completion_rate_generated = delivered / generated`, `completion_rate_eligible = delivered / eligible`, `distance_per_delivered_order_km`, `solver_invocations`, `total_solver_ms`, and `ml_mean_signed_error_mins`.
- **Full Paginated Replay (`backend/database/des_repository.py`, `backend/main.py`):** Removed the 5,000-event storage truncation and added `offset` + `limit` pagination with `total_events` and `has_more` to `GET /des/runs/{run_id}/replay`.
- **PostgreSQL Review Repository Compatibility (`backend/database/pg_repositories.py`):** Fixed `list_all_reviews_for_summary(verified_only=...)` and `query_reviews(restaurant_id=...)` uncovered during live PostgreSQL browser verification.

## 2. Integrated Strategy Underperformance & Adaptive Dispatch (`STRATEGY_G_ADAPTIVE`)
- **Root Cause of Phase 8 Underperformance:** Strategies E and F unconditionally invoked OR-Tools (`0.5s` time limit) on every 2-minute tick even when `len(pending_orders) < 4` or `len(avail_riders) >= len(pending_orders)`, causing unnecessary batching detours and `~15.7–16.8s` wall times. Furthermore, `STRATEGY_F_INTEGRATED_ML` previously did not use ML predictions in dispatch ordering.
- **Fixes Applied:**
  1. Added unchanged-workload signature skipping (`_last_dispatch_sig`).
  2. Updated `STRATEGY_F_INTEGRATED_ML` and `STRATEGY_G_ADAPTIVE` to prioritize `pending_orders` by `(-ml_delay_risk_prob, deadline_mins)`.
  3. Implemented `STRATEGY_G_ADAPTIVE`: uses global Hungarian allocation (`hungarian_solve`) weighted by travel time, wait age, and ML `delay_risk_prob` when `len(avail_riders) >= len(pending_orders)` or `len(pending_orders) < 4`, and switches to quality-aware batching (`time_limit_seconds=0.25`) under rider shortage (`len(pending_orders) > len(avail_riders)` and `>= 4`).

## 3. Redis Feasibility Decision
- **Benchmark:** 10,000 in-process dictionary route-cache lookups (`200` unique keys) completed in **`4.65 ms`** (`~0.46 µs`/lookup).
- **Decision:** **Deferred.** In a single-worker FastAPI architecture, an in-process bounded cache outperforms Redis network round-trips (`~0.5–1.5 ms`/call) without adding container/operational complexity. PostgreSQL remains the authoritative store.

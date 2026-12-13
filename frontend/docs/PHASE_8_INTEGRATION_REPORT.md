# ZestFlow — Phase 8 Joint Integration Report

- **Frontend Branch / Commit:** `feat/frontend` (starting `7cdfedc`)
- **Backend Reference Commit:** `origin/feat/backend` (`5cb6d0e`, with runtime verification conducted against `a04d669` on `127.0.0.1:8000`; worktree update to `5cb6d0e` pending manual server stop)
- **Environment Variables (`frontend/.env`):**
  - `VITE_API_BASE_URL=http://127.0.0.1:8000`
  - `VITE_WS_URL=ws://127.0.0.1:8000/ws/simulation`

## Startup Instructions

1. **Backend (`c:\Users\dheer\Documents\ZestFlow-backend-wt\backend`):**
   ```powershell
   git -C c:\Users\dheer\Documents\ZestFlow-backend-wt checkout 5cb6d0e
   cd c:\Users\dheer\Documents\ZestFlow-backend-wt\backend
   python -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```
2. **Frontend (`c:\Users\dheer\Documents\ZestFlow\frontend`):**
   ```powershell
   npm run dev
   ```

## Integration Verification Matrix

| Feature                              | API / WS Dependency                                                 | Status                        | Notes                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Health & Simulation State            | `GET /health`, `GET /simulation/state`                              | `RUNTIME_VERIFIED`            | Verified HTTP `200` against `a04d669` (`demo_mode=false`, `R1`/`R2` `IDLE`, `A_STAR`)                                                                                                                  |
| WebSocket Snapshot Stream            | `WS /ws/simulation`                                                 | `RUNTIME_VERIFIED`            | Single app-level connection; validated against `SimulationSnapshotSchema`                                                                                                                              |
| Restaurant Catalogue & Search        | `GET /restaurants`, `/menu`, `/categories`, `/search`, `/locations` | `RUNTIME_VERIFIED`            | Verified HTTP `200` and `404` for invalid restaurant ID                                                                                                                                                |
| Immediate Ordering & OSRM Routing    | `POST /orders/create`, `GET /orders/{id}`                           | `RUNTIME_VERIFIED`            | Verified `ORD_101` (`KOT_FIRED_PREPARING` -> `RIDER_WAITING_AT_RESTAURANT`) and 36-waypoint OSRM route                                                                                                 |
| Scheduled Ordering & Reverse KOT     | `POST /scheduling/estimate`, `POST /orders/create`                  | `RUNTIME_VERIFIED`            | Verified `T_KOT = T_target - (KPT + Transit + 5.0 + 1.5)` and `ORD_103` (`SCHEDULED_HOLD` -> `DELIVERED`)                                                                                              |
| Food Pooling & Freshness             | `GET /pooling/eligible`                                             | `RUNTIME_VERIFIED`            | Verified `ORD_105` + `ORD_106` pooled on `R1` (`POOL_104`, capacity `3`, `30.0m` freshness)                                                                                                            |
| Surge Switching (`A_STAR` -> `GBFS`) | `WS /ws/simulation`, `GET /simulation/state`                        | `RUNTIME_VERIFIED`            | Verified automatic switch to `GREEDY_BEST_FIRST` at 4 active orders in `ZONE_NORTH_HOSTELS`                                                                                                            |
| Traffic & Kitchen Delay Chaos        | `POST /chaos/traffic`, `POST /chaos/kitchen-delay`                  | `RUNTIME_VERIFIED`            | Verified `3.5x` multiplier, ETA update, and `5.0m` kitchen delay on `ORD_107`                                                                                                                          |
| Street-Level Rerouting               | `POST /chaos/traffic`                                               | `BACKEND_LIMITATION`          | Single-corridor OSRM routes retain `route_version` when no alternative path exists                                                                                                                     |
| Dijkstra Live Benchmark              | `core/graph_search.py`                                              | `BACKEND_LIMITATION`          | Offline benchmark only; no live HTTP benchmark endpoint exposed                                                                                                                                        |
| Kitchen Live-Pulse                   | `GET /restaurants/{id}/pulse`                                       | `RUNTIME_VERIFIED`            | Verified honest `INSUFFICIENT_DATA` (`live_pulse_score: null`, `eligible_count: 0`)                                                                                                                    |
| Scheduled Order Cancellation         | `POST /orders/{order_id}/cancel`                                    | `AUTOMATED_TEST_VERIFIED`     | Frontend schemas (`can_cancel`, `cancellation_deadline`, `cancelled_at`, `cancellation_block_reason`), UI, and `409` handling verified by tests; live `5cb6d0e` runtime check pending worktree restart |
| End-to-End Browser Flow              | All pages                                                           | `MANUAL_VERIFICATION_PENDING` | Manual checklist provided for Person 2                                                                                                                                                                 |

## Phase 9 Performance Note

- Production build (`vite build`) emits a chunk-size warning (~798 kB JS bundle); deferred to Phase 9 for code-splitting/chunk optimization without increasing the Vite warning threshold.

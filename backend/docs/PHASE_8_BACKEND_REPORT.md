# ZestFlow — Phase 8 Backend Completion Report & Handover

## 1. Architecture Overview & Startup Instructions

- **Branch**: `feat/backend`
- **Entry Point**: `backend/main.py` (`FastAPI` + `SimulationEngine` + `ConnectionManager`)
- **Install**:
  ```bash
  pip install -r backend/requirements.txt
  ```
- **Run**:
  ```bash
  cd backend
  uvicorn main:app --host 127.0.0.1 --port 8000
  ```
- **Environment Variables**:
  - `GEMINI_API_KEY` (optional; falls back to `RULE_BASED_ESTIMATE` when unset or `GEMINI_ENABLED=false`)
  - `TOMTOM_API_KEY` (optional; falls back cleanly when unset or `TOMTOM_ENABLED=false`)
  - `CORS_ORIGINS` (supports `http://localhost:5173`, `http://127.0.0.1:5173`)

---

## 2. Reverse KOT Scheduling & Consistency

- **Formula**: `T_KOT = T_target - (KPT + Transit + OperationalBuffer + HandoverBuffer)`
- **Default Parameters** (`TimelyOrderingConfig`):
  - Operational buffer: `5.0` mins
  - Handover buffer: `1.5` mins
  - Default transit estimate (when OSRM not overridden): `5.0` mins
- **`POST /scheduling/estimate`**: Now accepts both name-based (`restaurant`, `food_item`, `location`) and catalogue-ID-based (`restaurant_id`, `menu_item_id`, `location_id`) requests with consistency validation (`404` on unknown ID, `422` on mismatched name/ID).

---

## 3. Scheduled Order Cancellation Architecture

- **Canonical Endpoint**: `POST /orders/{order_id}/cancel` (`200` `CancelOrderResponse`, `404`, `409`).
- **Backward-Compatible Alias**: `POST /scheduling/cancel` invokes the exact same atomic `SimulationEngine.cancel_order(order_id)` under `asyncio.Lock`.
- **Eligibility Rules**:
  - Allowed only when `target_time is not None`, `state == SCHEDULED_HOLD`, `kot_fired is False`, and `sim_clock < kot_trigger_dt`.
  - Rejected (`HTTP 409`) for immediate orders, at/after `kot_trigger_dt`, and for `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, and `DELIVERED`.
  - Idempotent on repeated cancellation (`HTTP 200`, returning original `cancelled_at`).
- **Engine & Snapshot Semantics**:
  - Transitions order to terminal `OrderState.CANCELLED`, preserves record in `engine.orders` for session history (`GET /orders?status_group=cancelled`), releases kitchen/delivery slots via `timely_ordering.cancel_order()`, and excludes cancelled orders from `_active_order_count()`, surge demand, pooling, and KOT dispatch.

---

## 4. Algorithms, Surge Policy, Pooling & Routing

- **Surge Policy** (`AlgorithmDispatcher`):
  - `active_order_count < 4` -> `A_STAR`
  - `active_order_count >= 4` -> `GREEDY_BEST_FIRST` (excludes `DELIVERED` and `CANCELLED`)
  - Automatically returns to `A_STAR` when active demand drops below `4`.
- **Cost Units**: `g_cost` and `h_cost` in WebSocket snapshots represent elapsed travel cost and heuristic remaining travel cost in **minutes** (`dynamic_eta.py`).
- **Dijkstra Baseline**: Implemented in `core/graph_search.py` and used in offline benchmarks (`core/benchmark.py`); no separate live `/dijkstra` REST endpoint is exposed.
- **Pooling**: Maximum rider capacity `3`, freshness deadline enforced from `food_ready_dt`, advisory eligibility via `GET /pooling/eligible` (`>= 10.0m` headroom + capacity + zone clustering).
- **OSRM Routing & Traffic**: Returns `[lat, lon]` road-following waypoints (`len(segment_traffic_multipliers) == len(route_coords) - 1`). Stale `route_version` on `POST /chaos/traffic` returns `HTTP 409`. Single-corridor campus corridors retain `route_version` when no alternative road path exists (`street_rerouting_supported = False` documented).

---

## 5. Kitchen Live Pulse & Geocoding Normalization

- **Kitchen Pulse**: Returns `confidence: "INSUFFICIENT_DATA"`, `live_pulse_score: null`, `eligible_count: 0` when no eligible 48-hour reviews exist (never fabricates ratings).
- **Geocoding**: `normalize_location_label` safely truncates Nominatim `display_name` values exceeding 200 characters (`FoodIntelligenceResult` constraint) without unhandled `ValidationError`.

---

## 6. Integration Verification Matrix

| Feature | Implementation | Automated Tests | Runtime Verification | Status | Remaining Limitation |
| --- | --- | --- | --- | --- | --- |
| Core Simulation & WS | `main.py`, `state_machine.py` | Passed | Verified (`ORD_101`, WS snapshot) | `RUNTIME_VERIFIED` | In-memory session resets on restart |
| Catalogue & Search | `core/catalogue.py` | Passed | Verified (`REST_MEHFIL`) | `RUNTIME_VERIFIED` | Seeded hackathon demo catalogue |
| Geocoding Normalization | `core/food_profile.py` | Passed | Source & unit tested | `AUTOMATED_TEST_VERIFIED` | Nominatim subject to 1 req/s |
| Immediate Ordering & OSRM | `state_machine.py`, `routing_provider.py` | Passed | Verified (36 waypoints) | `RUNTIME_VERIFIED` | None |
| Scheduled Ordering & Estimate | `timely_ordering.py`, `main.py` | Passed | Verified (`ORD_102` `SCHEDULED_HOLD`) | `RUNTIME_VERIFIED` | 60m live KOT wait bounded in unit tests |
| Scheduled Cancellation | `state_machine.py`, `main.py` | Passed | Verified (`200`, idempotent `200`, `409`) | `RUNTIME_VERIFIED` | None |
| Food Pooling & Freshness | `core/pooling.py` | Passed | Verified (`ORD_103` pooled on `R1`) | `RUNTIME_VERIFIED` | Scheduled-order pooling deferred |
| Surge Switching (`A*` ↔ `GBFS`) | `core/dispatcher.py` | Passed | Verified (`GREEDY_BEST_FIRST` at 4 orders) | `RUNTIME_VERIFIED` | Global active order count |
| Dijkstra Baseline | `core/graph_search.py` | Passed | Unit tested | `AUTOMATED_TEST_VERIFIED` | Not exposed as live HTTP endpoint |
| Traffic Chaos & `409` | `main.py`, `state_machine.py` | Passed | Verified (`3.0x` + `409` unit test) | `RUNTIME_VERIFIED` | Single-corridor road graph retains route |
| Kitchen Delay Chaos | `main.py`, `state_machine.py` | Passed | Verified (`+5.0m` on `ORD_101`) | `RUNTIME_VERIFIED` | Does not auto-reschedule KOT |
| Kitchen Live Pulse | `core/reviews.py` | Passed | Verified (`INSUFFICIENT_DATA`, `null`) | `RUNTIME_VERIFIED` | No external scraping |

---

## 7. Automated Test Results

- `python -m pytest` (after all Phase 8 changes): **131 passed, 3 warnings**
  - Remaining warnings: 1 third-party `anyio 4.13` / `pytest 9.2` `CallSpec2` deprecation warning; 2 `aiosqlite` daemon-thread event-loop teardown warnings during `TestClient`/`pytest-asyncio` loop closure.

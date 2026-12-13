# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 10 — Final Backend & Integration Readiness)

### Implemented & Verified
- **Final Audit, Security Hardening, Performance & Deployment (`backend/Dockerfile`, `docker-compose.yml`, `backend/core/phase10_benchmarks.py`, `core/load_test.py`):**
  - Hardened XSS HTML stripping in reviews, `MAX_REQUEST_BODY_BYTES` payload limit (`HTTP 413`), optional `CHAOS_ENABLED`/`ADMIN_API_KEY` guards (`HTTP 403`), SQLite WAL + composite indexes, and single-flag `OFFLINE_DEMO_MODE=true` offline backup (including offline Live-Pulse demo fixtures).
  - Optimized `PoolingEngine` search space (`ranked_riders[:5]`), benchmarked routing up to `144` nodes, pooling up to `100` orders (`50.22%` distance reduction, `0` freshness violations), and verified `10–100` concurrent user waves (`0.0%` error rate, `25/25` consistent WebSocket fan-out).
- **Full-Stack Compatibility & Contract Verification (`docs/FRONTEND_INTEGRATION.md`, `docs/BACKEND_HANDOVER.md`, `docs/END_TO_END_TESTING.md`, `docs/INTEGRATION_STATUS.md`, `backend/core/demo_scenarios.py`):**
  - Verified live communication between Person 2's React dashboard (`origin/feat/frontend` `99a6acc` on `:5173`) and FastAPI + WebSockets (`feat/backend` on `:8000`) with strict Zod (`z.strictObject`) and `contracts/simulation.schema.json` validation.
  - Enforced WebSocket `Origin` validation (`WS 1008`), strict `0.0 <= bearing < 360.0` invariant, and optional `X-Idempotency-Key` retry protection on `POST /orders/create` and `POST /chaos/spawn-pool-order`.
  - Verified **Nominatim**, **OSRM**, and **Open-Meteo** live HTTP 200 connectivity; **Gemini AI** (`GEMINI_API_KEY` absent) and **TomTom Traffic** (`TOMTOM_API_KEY` absent) run safely in fallback/disabled mode and are verified via mocked HTTP suites.
- **Live Traffic, Weather & Dynamic Environmental Routing (`backend/agents/traffic_provider.py`, `weather_provider.py`, `backend/core/traffic_engine.py`, `traffic_mapping.py`, `weather_engine.py`, `environment_manager.py`, `rerouting.py`):**
  - Opt-in **TomTom Flow Segment v4** (`TOMTOM_ENABLED=false` default, `TrafficAPIBudgetGuard` with daily/monthly caps, concurrency `<=2`, key redaction, circuit breaker, mocked HTTP verified; live TomTom unverified without `TOMTOM_API_KEY`).
  - **Open-Meteo Forecast API** (`https://api.open-meteo.com/v1/forecast`, current model conditions for immediate deliveries and hourly forecasts for future scheduled deliveries; live connectivity verified for Hyderabad `17.52, 78.63`).
  - Direction-aware segment matching (`<= 55 m`, `<= 45°` bearing diff), double-count avoidance (`max(traffic_mult, weather_mult)` when live traffic slows roads), cooldown-guarded dynamic graph rerouting (`DynamicReroutingEngine`), manual `/chaos/traffic` layer preservation, and proposed read-only `/environment/*` endpoints.
- **Timely Ordering, Kitchen Scheduling & Dynamic ETA (`backend/core/timely_ordering.py`, `kot_scheduler.py`, `kitchen_capacity.py`, `delivery_slots.py`, `dispatch_scheduler.py`, `dynamic_eta.py`, `delivery_prediction.py`, `backend/database/scheduled_order_repository.py`):**
  - Reverse-scheduled KOT trigger priority queue ($T_{\text{KOT}} = T_{\text{target}} - (\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + T_{\text{handover}} + T_{\text{buffer}})$) with single-fire event guarantees and prep–approach overlap modeling.
  - Simulated 15-minute restaurant kitchen capacity slots, `asyncio.Lock`-protected delivery slot reservations, impossible-deadline rejection with alternative slots, pre-KOT scheduled pooling, and persistent revision history in `aiosqlite`.
  - Centralized 5-state piecewise Dynamic ETA engine (`SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, `DELIVERED`) ensuring waiting riders and kitchen delays never freeze ETA, plus On-Time Delivery risk prediction (`ON_TRACK`, `AT_RISK`, `EXPECTED_LATE`, `DELIVERED_ON_TIME`, `DELIVERED_LATE`).
  - Proposed `/scheduling/*` endpoints (`GET /scheduling/slots`, `/scheduling/kitchen-capacity`, `/scheduling/orders/{order_id}`, `POST /scheduling/estimate`, `/scheduling/reschedule`, `/scheduling/cancel`) without altering any frozen Phase 1–4 endpoints or `WS /ws/simulation` schema.
- **Live-Pulse Reviews & Dish Sentiment (`backend/core/reviews.py`, `sentiment.py`, `review_integrity.py`, `backend/database/review_repository.py`):** Rolling 48h exponential decay ($H_{1/2}=6\text{h}$), clock-domain isolation, Kish $n_{\text{eff}}$ confidence, 10-aspect negation-aware sentiment, HMAC order-scoped review authorization, and proposed `/reviews/*` endpoints.
- **Real-World Map Grounding & Gemini AI (`backend/agents/`, `backend/database/cache.py`, `backend/core/ai_budget.py`, `food_profile.py`, `prep_time.py`):** OpenStreetMap Nominatim + OSRM Route/Table API + `aiosqlite` TTL cache, plus optional `google-genai` SDK wrapper (`GEMINI_ENABLED=false` default) with rule-based profile fallback.
- **Graph Search Engine & Multi-Order Pooling (`backend/core/`):** Manual `heapq` Dijkstra, admissible A*, Greedy Best-First Search (`< 4` → `A_STAR`; `>= 4` → `GREEDY_BEST_FIRST`), geographic clustering, state-space multi-stop pooling, and multi-pickup/multi-drop `SimulationEngine`.

### Real-World Data vs Simulated Parameters
- **Real-World Map & Weather Data:** Restaurant/address geocoding (Nominatim), driving polylines/matrices (OSRM, `© OpenStreetMap contributors`), and weather model/forecast observations (`Weather data by Open-Meteo.com (CC BY 4.0)`). TomTom live traffic integration is implemented behind `TOMTOM_ENABLED=false` and remains unverified against live servers until a `TOMTOM_API_KEY` is provided.
- **Simulated Operations (`is_simulation_parameter=true` / `is_estimate=true` / `is_simulation_adjustment=true`):** Restaurant kitchen capacities (`12` concurrent orders per 15m slot default), dish KPT/freshness thresholds, campus break profiles, rain/wind slowdown factors (`1.10x`/`1.20x`/`1.40x`), manual traffic multipliers, kitchen delays, and rider dispatch timing are simulated models — ZestFlow does not transmit real KOTs to restaurants or process real payments.
- **Next Steps (Submission Merge):** Merge `feat/backend` + `feat/frontend` (once Person 2 lands Phase 4 React-Leaflet polyline rendering in `MapViewportPanel.tsx`) into `main` and tag `v1.0.0-hackathon`.

---

## Documentation
- [Final Project Report](docs/FINAL_PROJECT_REPORT.md), [Feature Verification Matrix](docs/FEATURE_VERIFICATION_MATRIX.md) & [Known Limitations](docs/KNOWN_LIMITATIONS.md)
- [Security Audit](docs/SECURITY_AUDIT.md), [Performance Report](docs/PERFORMANCE_REPORT.md) & [Final Benchmarks](docs/FINAL_BENCHMARKS.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md), [Hackathon Demo Guide](docs/HACKATHON_DEMO_GUIDE.md), [Judges Q&A](docs/JUDGES_Q_AND_A.md) & [Final Handover](docs/FINAL_HANDOVER.md)
- [Frontend Integration Guide](docs/FRONTEND_INTEGRATION.md), [Backend API Handover](docs/BACKEND_HANDOVER.md) & [Integration Status](docs/INTEGRATION_STATUS.md)
- [End-to-End Testing](docs/END_TO_END_TESTING.md) & [Hackathon Demo Scenarios](docs/DEMO_SCENARIOS.md)
- [API Contract](docs/API_CONTRACT.md) & [WebSocket JSON Schema](contracts/simulation.schema.json)
- [Traffic Integration](docs/TRAFFIC_INTEGRATION.md), [Weather Integration](docs/WEATHER_INTEGRATION.md) & [Dynamic Rerouting](docs/DYNAMIC_REROUTING.md)
- [Proposed Environment API](docs/ENVIRONMENT_API.md) & [Environment Benchmarks](docs/ENVIRONMENT_BENCHMARKS.md)
- [Timely Ordering Overview](docs/TIMELY_ORDERING.md) & [Proposed Scheduling API](docs/TIMELY_ORDERING_API.md)
- [KOT Scheduler & Dispatch](docs/KOT_SCHEDULER.md) & [Dynamic ETA Engine](docs/DYNAMIC_ETA.md)
- [Kitchen Capacity & Delivery Slots](docs/KITCHEN_CAPACITY.md) & [Scheduling Benchmarks](docs/SCHEDULING_BENCHMARKS.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Live-Pulse Review Engine](docs/LIVE_PULSE_ENGINE.md) & [Sentiment Analysis](docs/SENTIMENT_ANALYSIS.md)
- [AI Integration](docs/AI_INTEGRATION.md) & [Food Intelligence](docs/FOOD_INTELLIGENCE.md)
- [Pooling Engine](docs/POOLING_ENGINE.md) & [Routing Optimization](docs/ROUTING_OPTIMIZATION.md)
- [Development Phases](docs/DEVELOPMENT_PHASES.md)

---

## Running & Testing Locally

```bash
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --port 8000
```

Run the complete Phase 1–10 automated backend test suite (`123` tests):
```bash
cd backend
python -m pytest -v
```

Run the 10–100 user load test & `cProfile` profiler:
```bash
cd backend
python -m core.load_test
```

Run the Phase 10 routing & pooling scaling benchmarks (up to 100 orders):
```bash
cd backend
python -m core.phase10_benchmarks
```

Run the 5-scenario Hackathon Demo runner:
```bash
cd backend
python -m core.demo_scenarios
```

Run the 7-scenario Environmental Routing & Rerouting benchmark:
```bash
cd backend
python -m core.environment_benchmark
```

Run the 6-scenario Timely Ordering & Dynamic ETA benchmark:
```bash
cd backend
python -m core.scheduling_benchmark
```

Run the 6-scenario Live-Pulse review benchmark:
```bash
cd backend
python -m core.review_benchmark
```

Run the 10-scenario pooling benchmark:
```bash
cd backend
python -m core.pooling_benchmark
```

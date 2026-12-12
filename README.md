# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 7)

### Implemented & Verified
- **Timely Ordering, Kitchen Scheduling & Dynamic ETA (`backend/core/timely_ordering.py`, `kot_scheduler.py`, `kitchen_capacity.py`, `delivery_slots.py`, `dispatch_scheduler.py`, `dynamic_eta.py`, `delivery_prediction.py`, `backend/database/scheduled_order_repository.py`):**
  - Reverse-scheduled KOT trigger priority queue ($T_{\text{KOT}} = T_{\text{target}} - (\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + T_{\text{handover}} + T_{\text{buffer}})$) with single-fire event guarantees and prep–approach overlap modeling.
  - Simulated 15-minute restaurant kitchen capacity slots, `asyncio.Lock`-protected delivery slot reservations, impossible-deadline rejection with alternative slots, pre-KOT scheduled pooling, and persistent revision history in `aiosqlite`.
  - Centralized 5-state piecewise Dynamic ETA engine (`SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, `DELIVERED`) ensuring waiting riders and kitchen delays never freeze ETA, plus On-Time Delivery risk prediction (`ON_TRACK`, `AT_RISK`, `EXPECTED_LATE`, `DELIVERED_ON_TIME`, `DELIVERED_LATE`).
  - Proposed `/scheduling/*` endpoints (`GET /scheduling/slots`, `/scheduling/kitchen-capacity`, `/scheduling/orders/{order_id}`, `POST /scheduling/estimate`, `/scheduling/reschedule`, `/scheduling/cancel`) without altering any frozen Phase 1–4 endpoints or `WS /ws/simulation` schema.
- **Live-Pulse Reviews & Dish Sentiment (`backend/core/reviews.py`, `sentiment.py`, `review_integrity.py`, `backend/database/review_repository.py`):** Rolling 48h exponential decay ($H_{1/2}=6\text{h}$), clock-domain isolation, Kish $n_{\text{eff}}$ confidence, 10-aspect negation-aware sentiment, HMAC order-scoped review authorization, and proposed `/reviews/*` endpoints.
- **Real-World Map Grounding & Gemini AI (`backend/agents/`, `backend/database/cache.py`, `backend/core/ai_budget.py`, `food_profile.py`, `prep_time.py`):** OpenStreetMap Nominatim + OSRM Route/Table API + `aiosqlite` TTL cache, plus optional `google-genai` SDK wrapper (`GEMINI_ENABLED=false` default) with rule-based profile fallback.
- **Graph Search Engine & Multi-Order Pooling (`backend/core/`):** Manual `heapq` Dijkstra, admissible A*, Greedy Best-First Search (`< 4` → `A_STAR`; `>= 4` → `GREEDY_BEST_FIRST`), geographic clustering, state-space multi-stop pooling, and multi-pickup/multi-drop `SimulationEngine`.

### Real-World Data vs Simulated Parameters
- **Real-World Map Data:** Restaurant/address geocoding (Nominatim) and driving polylines/matrices (OSRM, `© OpenStreetMap contributors`).
- **Simulated Operations (`is_simulation_parameter=true` / `is_estimate=true`):** Restaurant kitchen capacities (`12` concurrent orders per 15m slot default), dish KPT/freshness thresholds, campus break profiles, traffic multipliers, kitchen delays, and rider dispatch timing are simulated models — ZestFlow does not transmit real KOTs to restaurants or process real payments.
- **Unimplemented (Planned for Phase 8+):** TomTom live traffic integration, Open-Meteo weather integration, production deployment, and React-Leaflet UI integration.

---

## Documentation
- [API Contract](docs/API_CONTRACT.md) & [WebSocket JSON Schema](contracts/simulation.schema.json)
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

Run the complete Phase 1–7 automated test suite (`95` mocked tests):
```bash
cd backend
python -m pytest -v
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

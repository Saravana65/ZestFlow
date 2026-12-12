# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 6)

### Implemented & Verified
- **Live-Pulse Reviews & Dish Sentiment (`backend/core/reviews.py`, `sentiment.py`, `review_integrity.py`, `backend/database/review_repository.py`):**
  - Rolling 48-hour exponential time decay ($S_{\text{live}} = \sum r_i e^{-\lambda a_i} / \sum e^{-\lambda a_i}$, $\lambda = \ln(2)/6\text{h}$) with clock-domain isolation (`SIM_CLOCK` vs `WALL_CLOCK`), Kish's effective sample size confidence (`INSUFFICIENT_DATA`, `LOW`, `MEDIUM`, `HIGH`), and branch/dish isolation.
  - 10-aspect deterministic sentiment analyzer with negation handling + optional cached Gemini extraction (`REVIEW_AI_SENTIMENT_ENABLED=false` by default).
  - Persistent `aiosqlite` review & operational telemetry repository with HMAC-SHA256 order-scoped review authorization (`POST /reviews/submit`), anti-spam, duplicate prevention, and proposed `GET /reviews/pulse` & `GET /reviews/restaurant` APIs.
- **Real-World Map Grounding & Caching (`backend/agents/`, `backend/database/cache.py`):** OpenStreetMap Nominatim geocoding (`1 req/s` policy), OSRM Route & Table API, `[lon, lat]` ↔ `[lat, lon]` conversion, and `aiosqlite` persistent TTL caching across geocoding, routes, matrices, food intelligence, and Live-Pulse reviews.
- **Gemini AI & Autonomous Food Intelligence (`backend/agents/gemini_client.py`, `food_intelligence.py`, `web_grounding.py`, `review_grounding.py`, `backend/core/ai_budget.py`, `food_profile.py`, `prep_time.py`):** Official `google-genai` async SDK wrapper (`GEMINI_ENABLED=false` default), budget/circuit-breaker guard, 10 category profiles, and deterministic queue/peak/delay KPT estimator.
- **Graph Search Engine & Multi-Order Pooling (`backend/core/`):** Manual `heapq` Dijkstra, admissible A*, Greedy Best-First Search (`< 4` → `A_STAR`; `>= 4` → `GREEDY_BEST_FIRST`), geographic clustering, state-space multi-stop pooling, cost-model savings, and multi-pickup/multi-drop `SimulationEngine`.

### Real-World Data vs Simulated Estimates
- **Real-World Map Data:** Restaurant/address geocoding (Nominatim) and driving polylines/matrices (OSRM, `© OpenStreetMap contributors`).
- **Live-Pulse Review Sources:** Verified ZestFlow simulation order feedback (`VERIFIED_SIM_ORDER`) is strictly separated from optional external public reviews (`EXTERNAL_PUBLIC` — tested with mocks only; live retrieval unverified without `GEMINI_API_KEY`) and demonstration fixtures (`DEMO_FIXTURE`, `is_demo=true`). Unavailable reviews preserve `live_pulse_score: null` and `review_tags: []`.
- **Simulated Estimates (`is_estimate=true`):** Dish KPT ranges, freshness limits, traffic multipliers, kitchen delays, and operational reliability telemetry are simulation metrics — never real restaurant telemetry or real Swiggy transactions.
- **Unimplemented (Planned for Phase 7+):** Advanced Timely Ordering slot capacity, TomTom live traffic, weather API, and React-Leaflet UI integration.

---

## Documentation
- [API Contract](docs/API_CONTRACT.md) & [WebSocket JSON Schema](contracts/simulation.schema.json)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Live-Pulse Review Engine](docs/LIVE_PULSE_ENGINE.md)
- [Review Data Sources](docs/REVIEW_DATA_SOURCES.md)
- [Sentiment Analysis](docs/SENTIMENT_ANALYSIS.md)
- [AI Integration](docs/AI_INTEGRATION.md)
- [Food Intelligence & Prep Time](docs/FOOD_INTELLIGENCE.md)
- [AI Configuration & Budget](docs/AI_CONFIGURATION.md)
- [Pooling Engine](docs/POOLING_ENGINE.md)
- [Routing Optimization](docs/ROUTING_OPTIMIZATION.md)
- [Benchmark Results](docs/BENCHMARK_RESULTS.md)
- [Development Phases](docs/DEVELOPMENT_PHASES.md)

---

## Running & Testing Locally

```bash
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --port 8000
```

Run the complete Phase 1–6 automated test suite (`86` mocked tests):
```bash
cd backend
python -m pytest -v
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

# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 5)

### Implemented & Verified
- **Real-World Map Grounding & Caching (`backend/agents/`, `backend/database/cache.py`):** OpenStreetMap Nominatim geocoding (`1 req/s` policy), OSRM Route & Table API, `[lon, lat]` ↔ `[lat, lon]` conversion, and `aiosqlite` persistent TTL caching across geocoding, routes, matrices, and food intelligence.
- **Gemini AI & Autonomous Food Intelligence (`backend/agents/gemini_client.py`, `food_intelligence.py`, `web_grounding.py`, `review_grounding.py`, `backend/core/ai_budget.py`, `food_profile.py`, `prep_time.py`):**
  - Official `google-genai` async SDK wrapper (`GEMINI_ENABLED=false` by default; `GEMINI_SEARCH_GROUNDING_ENABLED=false` by default; `AI_ALLOW_PAID_USAGE=false`).
  - API budget guard (RPM, RPD, concurrency semaphore, circuit breaker, token tracking) with automatic deterministic rule-based category fallback across 10 configured dish profiles.
  - Optional two-stage Search Grounding with prompt-injection sanitization and source URL attribution.
  - Persistent schema-versioned `food_intelligence_cache` in SQLite and deterministic KPT adjustments (queue depth, quantity, peak hours, chaos delays) frozen per accepted order.
- **Graph Search Engine (`backend/core/graph.py`, `graph_builder.py`, `graph_search.py`, `dispatcher.py`):** Manual `heapq` Dijkstra, admissible A*, and Greedy Best-First Search with automatic mode switching (`< 4` active orders → `A_STAR`; `>= 4` → `GREEDY_BEST_FIRST` with `A_STAR` fallback).
- **Intelligent Multi-Order Pooling & Optimization (`backend/core/`):** Haversine gate/restaurant clustering, state-space multi-stop optimizer (`route_optimizer.py`), pooling evaluation (`pooling.py`, `rider_assignment.py`, `pool_manager.py`), weighted cost model (`cost_model.py`), and multi-pickup/multi-drop `SimulationEngine`.

### Real-World Data vs Simulated Estimates
- **Real-World Map Data:** Restaurant/address geocoding (Nominatim) and driving polylines/matrices (OSRM, `© OpenStreetMap contributors`).
- **AI / Rule-Based Estimates (`is_estimate=true`):** Dish KPT ranges, temperature/packaging sensitivity, freshness thresholds, traffic multipliers, kitchen delays, and simulated delivery fee savings are simulation estimates — never real restaurant kitchen telemetry or scientific food safety limits.
- **Unimplemented (Planned for Phase 6+):** Rolling 48-Hour Live-Pulse decay review scoring (`live_pulse_score: null`, `review_tags: []`), advanced restaurant capacity slots, TomTom live traffic, weather API, and frontend integration.

---

## Documentation
- [API Contract](docs/API_CONTRACT.md) & [WebSocket JSON Schema](contracts/simulation.schema.json)
- [Architecture Overview](docs/ARCHITECTURE.md)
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

Run the complete Phase 1–5 automated test suite (`75` mocked tests):
```bash
cd backend
python -m pytest -v
```

Run the 10-scenario pooling benchmark:
```bash
cd backend
python -m core.pooling_benchmark
```

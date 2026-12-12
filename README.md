# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 4)

### Implemented & Verified
- **Real-World Map Grounding & Caching (`backend/agents/`, `backend/database/cache.py`):** OpenStreetMap Nominatim geocoding (`1 req/s` policy), OSRM Route & Table API, `[lon, lat]` ↔ `[lat, lon]` conversion, and `aiosqlite` persistent TTL caching.
- **Graph Search Engine (`backend/core/graph.py`, `graph_builder.py`, `graph_search.py`, `dispatcher.py`):** Manual `heapq` Dijkstra, admissible A*, and Greedy Best-First Search with automatic mode switching (`< 4` active orders → `A_STAR`; `>= 4` → `GREEDY_BEST_FIRST` with `A_STAR` fallback).
- **Intelligent Multi-Order Pooling & Optimization (`backend/core/`):**
  - **Campus & Hostel Gate Clustering (`clustering.py`):** Haversine grouping across campus zones, hostel gates, and nearby restaurants.
  - **Multi-Stop Route Optimizer (`route_optimizer.py`):** State-space A\* / GBFS search (`(coord_idx, picked_mask, delivered_mask)`) enforcing pickup-before-delivery precedence, rider capacity, and hard freshness deadlines, cross-checked against an exhaustive small-pool baseline.
  - **Pooling Engine & Rider Assignment (`pooling.py`, `rider_assignment.py`, `pool_manager.py`):** Evaluates dedicated vs pooled candidates, mid-route insertions, scheduled lunch-hour cohorts, and internal pool lifecycles (`FORMING` → `ASSIGNED` → `IN_TRANSIT` → `COMPLETED`).
  - **Weighted Cost Model & Simulated Savings (`cost_model.py`):** Compares duration, distance, dispatch cost, waiting, detour, and lateness; rejects deadhead pseudo-pools and reports illustrative simulated INR savings.
  - **Multi-Pickup / Multi-Drop Simulation (`backend/sim/state_machine.py`):** Tracks individual `food_ready_dt`, `picked_up_dt`, freshness timers, per-order ETAs, individual gate drop completions, and traffic/kitchen-delay reoptimization.

### Real-World Data vs Simulated Estimates
- **Real-World Map Data:** Restaurant/address geocoding (Nominatim) and driving polylines/matrices (OSRM, `© OpenStreetMap contributors`).
- **Simulated Estimates:** Rider movement speed (`SIM_TIME_SCALE`), traffic multipliers, kitchen delays, dish KPT/freshness defaults (`classify_simulation_dish_defaults`), and delivery fee savings (`is_simulated_estimate=True`).
- **Unimplemented (Planned for Phase 5):** Gemini Search Grounding, Rolling 48-Hour Live-Pulse reviews (`live_pulse_score: null`, `review_tags: []`), TomTom live traffic, weather API, and frontend integration.

---

## Documentation
- [API Contract](docs/API_CONTRACT.md) & [WebSocket JSON Schema](contracts/simulation.schema.json)
- [Architecture Overview](docs/ARCHITECTURE.md)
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

Run the complete Phase 1–4 automated test suite (`57` tests):
```bash
cd backend
python -m pytest -v
```

Run the 10-scenario pooling benchmark:
```bash
cd backend
python -m core.pooling_benchmark
```

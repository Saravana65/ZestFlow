# ZestFlow 3.0 — Existing Feature Inventory

Classification legend:
- **Implemented and verified** — present in source and covered by passing tests in the 183-test baseline suite.
- **Implemented, simulation only** — runs against synthetic/simulated data or local fixtures, not live production infrastructure.
- **Partially implemented** — skeleton or rule-based placeholder present; full target capability planned for later phases.
- **Planned** — not yet implemented (scheduled for Phases 2–12).

| Feature | Module(s) | Classification | Notes |
|---|---|---|---|
| A* routing | `backend/core/graph_search.py`, `heuristics.py` | Implemented and verified | Tested in `test_astar.py` |
| Dijkstra routing | `backend/core/graph_search.py` | Implemented and verified | Baseline reference; tested in `test_dijkstra.py` |
| Greedy Best-First Search (GBFS) | `backend/core/graph_search.py` | Implemented and verified | Tested in `test_gbfs.py` |
| Graph & graph builder | `backend/core/graph.py`, `graph_builder.py` | Implemented and verified | Tested in `test_graph.py`, `test_graph_builder.py` |
| Campus Food Pooling | `backend/core/pooling.py`, `pool_manager.py`, `clustering.py` | Implemented and verified | Simulation-based pooling with capacity/freshness checks |
| Multi-stop route optimization | `backend/core/route_optimizer.py` | Implemented and verified | Tested in `test_route_optimizer.py` |
| Rider assignment | `backend/core/rider_assignment.py`, `dispatcher.py` | Implemented and verified | Heuristic/greedy baseline |
| Timely Ordering & Reverse KOT | `backend/core/timely_ordering.py`, `kot_scheduler.py`, `dispatch_scheduler.py` | Implemented and verified | Tested in `test_timely_ordering.py`, `test_kot_scheduler.py` |
| Dynamic ETA | `backend/core/dynamic_eta.py`, `prep_time.py` | Implemented and verified | Rule-based + simulation state |
| Food freshness profiles | `backend/core/food_profile.py` | Implemented and verified | Category-level constraints |
| Live-Pulse reviews & sentiment | `backend/core/reviews.py`, `sentiment.py`, `review_integrity.py` | Implemented and verified | Rolling 48h time-decay scoring; AI sentiment disabled by default |
| Simulation engine & state machine | `backend/sim/state_machine.py`, `fixtures.py` | Implemented, simulation only | Deterministic demo/chaos mode |
| SQLite async cache & repositories | `backend/database/cache.py`, `review_repository.py`, `scheduled_order_repository.py` | Implemented and verified | `aiosqlite` with WAL mode |
| Bounded WebSocket manager | `backend/services/websocket_manager.py` | Implemented and verified | Per-socket lock, bounded send timeout, slow-client eviction |
| Centralized configuration | `backend/config.py`, `backend/.env.example` | Implemented and verified | Frozen dataclass `Settings` |
| OSRM routing provider | `backend/agents/routing_provider.py` | Implemented and verified | Graceful fallback/error handling tested |
| Nominatim geocoding provider | `backend/agents/geocoding.py` | Implemented and verified | Rate-limited, cached |
| TomTom traffic provider | `backend/agents/traffic_provider.py` | Implemented, disabled by default | `TOMTOM_ENABLED=false` |
| Open-Meteo weather provider | `backend/agents/weather_provider.py` | Implemented and verified | Optional live HTTP, mock-tested |
| Gemini food intelligence | `backend/agents/gemini_client.py`, `food_intelligence.py` | Implemented, disabled by default | `GEMINI_ENABLED=false`; rule-based fallback |
| `OnTimeDeliveryPredictor` | `backend/core/delivery_prediction.py` | Partially implemented | Rule-based heuristic, **not** a trained ML model |
| PostgreSQL / PostGIS persistence | — | Planned | Phase 2 |
| DBSCAN / OR-Tools VRP | — | Planned | Phase 5 |
| Trained XGBoost / Random Forest ML | — | Planned | Phase 7 |

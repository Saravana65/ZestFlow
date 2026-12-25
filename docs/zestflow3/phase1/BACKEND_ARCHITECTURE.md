# ZestFlow 3.0 — Backend Architecture

## Layer Overview

| Layer | Directory / File | Responsibility |
|---|---|---|
| Entrypoint & HTTP/WS API | `backend/main.py` | FastAPI app, lifespan, CORS, request size middleware, 38 HTTP routes, 1 WS route |
| Configuration | `backend/config.py`, `backend/.env.example` | Frozen `Settings` dataclass loaded from environment variables |
| Services | `backend/services/websocket_manager.py` | Bounded concurrent WebSocket fan-out with per-socket locks and slow-client eviction |
| Core Algorithms | `backend/core/` | Graph search (A*, Dijkstra, GBFS), pooling, Reverse KOT, Dynamic ETA, freshness, reviews |
| External Agents / Providers | `backend/agents/` | OSRM, Nominatim, TomTom, Open-Meteo, Gemini wrappers with caching & fallbacks |
| Persistence | `backend/database/` | `SQLiteCacheManager`, `ReviewRepository`, `ScheduledOrderRepository` (`aiosqlite`) |
| Schemas / Models | `backend/models/` | Pydantic request/response, catalogue, environment, intelligence, review, scheduling models |
| Simulation | `backend/sim/` | `SimulationEngine` state machine and deterministic campus fixtures |
| Tests | `backend/tests/` | 70+ test modules; 183 passing tests verified |

## Incremental Modularity Plan

`backend/main.py` currently contains 2,239 lines. WebSocket transport has already been extracted into `backend/services/websocket_manager.py`. Future incremental splits (without breaking API paths or contracts) should move route groups into `backend/api/` routers (simulation, catalogue, orders, reviews, scheduling, environment, pooling) while preserving compatibility adapters.

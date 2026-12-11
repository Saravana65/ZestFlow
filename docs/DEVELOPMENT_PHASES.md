# ZestFlow — Development Phases

| Phase | Focus | Status | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Backend Foundation & Contract Standardization | **Completed** | Standardized REST + WS contract, `simulation.schema.json`, strict Pydantic validation, explicit HTTP 404/409/422 errors, single-task loop controls, Phase 1 `pytest` suite. |
| **Phase 2** | Autonomous Map Grounding, Real-World Routing & SQLite Caching | **Completed** | Nominatim geocoding (1 req/s rate limiter, branch/ambiguity handling), OSRM Route & Table API, centralized `[lon,lat]` ↔ `[lat,lon]` conversion, `aiosqlite` 4-table TTL cache, `core/geography.py`. |
| **Phase 3** | Genuine Graph Search & Intelligent Routing Foundation | **Completed** | `DirectedWeightedGraph`, `GraphBuilder` (Logistics Stop Graph + OSM Road-Network Graph), manual `heapq` Dijkstra, admissible A* ($f = g + h$) with reopening & zero-heuristic fallback, GBFS ($f = h$), `AlgorithmDispatcher` (`<4` A* / `>=4` GBFS + fallback), hard freshness enforcement (`core/heuristics.py`), traffic rerouting, 7-scenario `core/benchmark.py`, 46 passing tests. |
| **Phase 4** | AI Grounding, Advanced Pooling & Frontend Integration | **Planned** | Gemini Search Grounding, Live-Pulse 48h exponential decay reviews, multi-order pickup/delivery pooling optimization, TomTom/weather telemetry, React-Leaflet UI integration. |

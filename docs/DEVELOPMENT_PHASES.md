# ZestFlow — Development Phases

| Phase | Focus | Status | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Backend Foundation & Contract Standardization | **Completed** | Standardized REST + WS contract, `simulation.schema.json`, strict Pydantic validation, explicit HTTP 404/409/422 errors, single-task loop controls, full Phase 1 `pytest` suite. |
| **Phase 2** | Autonomous Map Grounding, Real-World Routing & SQLite Caching | **Completed** | Nominatim geocoding (1 req/s rate limiter, branch/ambiguity handling), OSRM Route & Table API (`geometries=geojson`, `annotations=true`), centralized `[lon,lat]` ↔ `[lat,lon]` standardization, `aiosqlite` 4-table persistent TTL cache + request coalescing, `core/geography.py`, segment-based rider movement, mocked + live smoke verification. |
| **Phase 3** | Graph Search Optimization, Gemini Grounding & Live-Pulse | **Planned** | Genuine road-graph extraction, Freshness-Constrained A* and GBFS routing/pooling optimizer, Gemini Search Grounding for KPT/perishability, Rolling 48-Hour Live-Pulse review scoring. |
| **Phase 4** | End-to-End Integration & Demo Polish | **Planned** | Connect Person 2's React-Leaflet frontend to live FastAPI backend, optional TomTom/weather telemetry, demo rehearsal. |

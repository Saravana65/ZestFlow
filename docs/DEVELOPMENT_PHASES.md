# ZestFlow — Development Phases

| Phase | Focus | Status | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Backend Foundation & Contract Standardization | **In Progress / Current** | Standardized REST + WS contract, `simulation.schema.json`, strict Pydantic validation, explicit HTTP 404/409/422 errors, single-task loop controls, temporary route fixtures, full `pytest` suite. |
| **Phase 2** | Real Map & Dish Intelligence Grounding | **Planned** | Nominatim rate-limited geocoding, OSRM street polyline routing, SQLite persistent response caching, Gemini Search Grounding for KPT & dish freshness limits. |
| **Phase 3** | Graph Search Optimization & Live-Pulse | **Planned** | Genuine A* & Greedy Best-First Search road-graph routing, multi-order compatibility pooling optimizer, Rolling 48-Hour Exponential Decay Live-Pulse review scoring. |
| **Phase 4** | End-to-End Integration & Demo Polish | **Planned** | Connect Person 2's React-Leaflet UI to live FastAPI backend, chaos demo scenario verification, presentation polish. |

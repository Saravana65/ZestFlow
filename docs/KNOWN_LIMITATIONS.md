# ZestFlow — Known Limitations & Scope Boundaries (Phase 10)

1. **Frontend Map Rendering (`origin/feat/frontend` `99a6acc`):** `MapViewportPanel.tsx` currently displays `"Leaflet Map Viewport Reserved (Phase 4)"` while receiving live WebSocket riders/routes; interactive Leaflet polyline/marker rendering awaits Person 2's Phase 4 update.
2. **Single-Worker In-Memory Simulation:** `SimulationEngine` holds active orders, riders, and `sim_clock` in process memory (`--workers 1`), so multi-worker scaling requires externalizing state to Redis/PostgreSQL.
3. **Street-Level Rerouting:** OSRM single-corridor polylines do not expose full side-street intersections (`street_rerouting_supported=False`) unless a local OSM road-network graph is loaded; when no alternative edge exists, ZestFlow updates ETAs honestly without fabricating detours.
4. **Live Commercial API Keys:** `GEMINI_API_KEY` and `TOMTOM_API_KEY` are absent in the repository/runtime (`False`), so live Gemini and TomTom calls are unverified and safely fall back to rule-based/cached/disabled modes.
5. **Simulated Parameters:** Kitchen slot capacities (`12` default), dish KPT/freshness thresholds, rain multipliers (`1.10x`–`1.40x`), and INR cost savings (`CostModelConfig`) are configurable simulation models, not Swiggy production telemetry.
6. **Public Map Server Limits:** Public Nominatim (`1 req/s`) and OSRM demo servers forbid bulk/production traffic; high-volume production would require self-hosted Nominatim/OSRM containers.

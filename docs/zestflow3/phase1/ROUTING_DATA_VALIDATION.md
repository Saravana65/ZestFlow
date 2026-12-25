# ZestFlow 3.0 — Routing Data Validation

## Architecture

- **Real-world routing interface:** `backend/agents/routing_provider.py` (`OSRMRoutingProvider`) queries the configured `OSRM_URL` (default `https://router.project-osrm.org`).
- **Error types:** `InvalidRouteCoordinatesError`, `RoutingProviderError`, `UnreachableRouteError` explicitly surface invalid inputs or unavailable providers instead of fabricating road geometry.
- **Deterministic simulation fixtures:** Campus locations and demo scenarios live in `backend/sim/fixtures.py` and `backend/core/demo_scenarios.py`, separate from the OSRM provider.
- **Coordinate validation:** Existing coordinate and route validators are enforced in `backend/models/` and `backend/core/geography.py`.
- **Caching:** Routes and matrices are cached in SQLite (`route_cache`, `matrix_cache`) with configurable TTLs (`ROUTE_CACHE_TTL_SECONDS`, `MATRIX_CACHE_TTL_SECONDS`).

## Unsupported Claims Qualification

Demo/simulation routes are clearly classified as simulated fixtures. Live GPS tracking and real-time production traffic feeds are not active by default (`OFFLINE_DEMO_MODE`, `TOMTOM_ENABLED=false`).

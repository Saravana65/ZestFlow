# ZestFlow — Live Traffic Integration (TomTom)

> **Important Honesty Note:** In the current environment (`TOMTOM_API_KEY` absent / `TOMTOM_ENABLED=false` by default), live TomTom API calls were **not** executed against TomTom servers. All TomTom parsing, budget protection, rate limiting, confidence filtering, circuit breaking, and spatial mapping logic was verified against mocked HTTP transport and benchmark fixtures.

## Overview
Phase 8 integrates the **TomTom Traffic Flow Segment Data API v4** and optional **Traffic Incidents API v5** through `backend/agents/traffic_provider.py`, `backend/core/traffic_engine.py`, and `backend/core/traffic_mapping.py`.

## Endpoints & Configuration
- **Flow Endpoint:** `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json`
- **Incidents Endpoint (optional):** `https://api.tomtom.com/traffic/services/5/incidentDetails`
- **Configuration Flags (`backend/config.py` & `backend/.env.example`):**
  - `TOMTOM_API_KEY` (loaded strictly from environment; never committed or logged; redacted via `_redact_url` in error diagnostics)
  - `TOMTOM_ENABLED=false` (opt-in flag)
  - `TOMTOM_INCIDENTS_ENABLED=false`
  - `TRAFFIC_REFRESH_SECONDS=120`
  - `TRAFFIC_MAX_SAMPLES_PER_ROUTE=5`
  - `TRAFFIC_MAX_REQUESTS_PER_DAY=200` (application-level cap, not guaranteed TomTom account quota)
  - `TRAFFIC_MAX_REQUESTS_PER_MONTH=2500`
  - `TRAFFIC_MAX_CONCURRENT_REQUESTS=2`
  - `TRAFFIC_MIN_CONFIDENCE=0.7`
  - `TRAFFIC_ALLOW_PAID_USAGE=false`

## Congestion Multiplier Model (`TrafficCongestionEngine`)
- Primary ratio: $\text{multiplier} = \frac{\text{free\_flow\_speed}}{\text{current\_speed}}$ (falling back to $\frac{\text{current\_travel\_time}}{\text{free\_flow\_travel\_time}}$ if current speed is missing/zero and travel times are valid, or capped at `max_multiplier = 10.0` if speed is `0`).
- **Confidence Gate:** Observations with `confidence < TRAFFIC_MIN_CONFIDENCE` (`0.7`) are treated as `UNKNOWN` (`is_valid=False`, `multiplier=1.0`) rather than inventing congestion.
- **Categories:** `FREE_FLOW` (`<1.15x`), `MODERATE` (`<1.50x`), `HEAVY` (`<2.25x`), `SEVERE` (`>=2.25x`), `CLOSED` (`road_closure=True`), `UNKNOWN`.

## Segment Mapping (`TrafficRouteMapper`)
- Preserves the invariant `len(segment_traffic_multipliers) == max(0, len(route_coords) - 1)`.
- Matches TomTom polylines to OSRM/route segments only when midpoint distance `<= 55.0 m` and directional bearing difference `<= 45°`, preventing unrelated parallel roads or perpendicular cross-streets from corrupting segment weights.
- Manual chaos injections via `POST /chaos/traffic` always take precedence (`MANUAL_CHAOS`) for `(rider_id, route_version, segment_index)`.

## Caching & Quota Protection
- `TrafficAPIBudgetGuard` enforces concurrency semaphore (`<= 2`), daily/monthly counters, circuit breaker cooldown after repeated failures, and SQLite `environment_cache` (`backend/database/cache.py`) request coalescing.
- On disabled key, quota exhaustion, HTTP 401/403/429, timeout, or circuit-open state, `EnvironmentManager` continues safely with cached/manual/neutral multipliers without crashing simulation ticks.

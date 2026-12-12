# ZestFlow — Environment & Telemetry Endpoints (Proposed Phase 8 Additions)

> **Non-Breaking Contract Guarantee:** All frozen Phase 1–4 endpoints (`GET /health`, `GET /simulation/state`, `POST /orders/create`, `POST /chaos/*`, `POST /simulation/*`) and the `WS /ws/simulation` JSON schema (`contracts/simulation.schema.json`) remain **100% unchanged**. The `/environment/*` endpoints below are non-breaking read-only additions for frontend inspection.

## 1. `GET /environment/status`
Returns traffic/weather enablement flags, TomTom budget/rate-limit counters, circuit breaker state, fallback diagnostics, active tracked coordinates, and SQLite cache statistics.

**Response (`200 OK`, `EnvironmentStatusResponse`):**
```json
{
  "tomtom_enabled": false,
  "tomtom_key_configured": false,
  "weather_enabled": true,
  "rerouting_enabled": true,
  "requests_today": 0,
  "max_requests_per_day": 200,
  "requests_month": 0,
  "max_requests_per_month": 2500,
  "circuit_open": false,
  "last_fallback_reason": "tomtom_disabled",
  "active_observations": 0,
  "cache_stats": {}
}
```

## 2. `GET /environment/traffic`
Queries traffic flow assessment around a coordinate via `TomTomTrafficProvider` + `TrafficCongestionEngine`. Returns cached or unavailable status cleanly when disabled or offline without ever exposing `TOMTOM_API_KEY`.
- **Query Params:** `lat` (`float`, `-90..90`), `lon` (`float`, `-180..180`).
- **Response (`200 OK`, `TrafficEndpointResponse`):** Includes `location`, `provider`, `data_source`, `flow_segment` (or `null`), `traffic_multiplier` (`>= 1.0`), `category` (`FREE_FLOW`..`CLOSED`/`UNKNOWN`), `confidence`, `incidents`, `note`.

## 3. `GET /environment/weather`
Queries Open-Meteo current model conditions (or hourly forecast when `target_time` ISO-8601 is supplied) plus simulated weather delay/sensitivity adjustment.
- **Query Params:** `lat` (`float`, `-90..90`), `lon` (`float`, `-180..180`), `target_time` (optional ISO-8601).
- **Response (`200 OK`, `WeatherEndpointResponse`):** Includes `observation` (`WeatherObservation | null`, with Open-Meteo CC BY 4.0 attribution), `adjustment` (`WeatherAdjustmentResult`, `is_simulation_adjustment=true`), and `note`.
- **Error Handling:** Invalid `target_time` returns `HTTP 422 Unprocessable Entity`.

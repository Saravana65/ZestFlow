# ZestFlow 3.0 — Configuration Reference

All backend configuration is centralized in `backend/config.py` (`Settings` frozen dataclass loaded via `load_settings()`) and documented in `backend/.env.example`.

## Key Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `FRONTEND_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed CORS origins (wildcards stripped) |
| `DEVELOPMENT_ORIGINS` | *(empty)* | Extra dev origins appended to allowlist |
| `PORT` / `BACKEND_PORT` | `8000` | Backend HTTP port (`PORT` takes precedence for PaaS) |
| `DATABASE_PATH` | `data/zestflow_cache.db` | SQLite cache & repository path |
| `OSRM_URL` | `https://router.project-osrm.org` | OSRM routing endpoint |
| `NOMINATIM_URL` | `https://nominatim.openstreetmap.org` | Nominatim geocoding endpoint |
| `HTTP_TIMEOUT_SECONDS` | `15` | External HTTP request timeout |
| `HTTP_MAX_RETRIES` | `2` | External HTTP retry limit |
| `OFFLINE_DEMO_MODE` / `SIM_DEMO_MODE` | `false` | Offline deterministic demo mode |
| `SIMULATION_TICK_SECONDS` / `SIM_TICK_INTERVAL_SECONDS` | `1.0` | Simulation loop tick interval |
| `WEBSOCKET_SEND_TIMEOUT_SECONDS` | `0.5` | Per-client WS send deadline before eviction |
| `MAX_REQUEST_BODY_BYTES` | `262144` | Max HTTP request payload size (256 KiB) |
| `GEMINI_ENABLED` | `false` | Optional Gemini food intelligence (free-tier guardrails) |
| `TOMTOM_ENABLED` | `false` | Optional TomTom traffic integration |
| `WEATHER_ENABLED` | `true` | Optional Open-Meteo weather integration |
| `ADMIN_API_KEY` | *(empty)* | Optional admin key for privileged endpoints |

No actual secrets or credentials are committed.

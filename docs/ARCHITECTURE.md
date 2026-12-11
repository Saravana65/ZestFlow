# ZestFlow — Architecture Overview (Phase 1)

## System Topology

```text
React-Leaflet Frontend (Person 2, :5173)
   │
   ├── REST (CORS: localhost:5173, 127.0.0.1:5173) ──▶ FastAPI Server (:8000)
   │      • POST /orders/create (201)                     │
   │      • POST /chaos/* (200 / 404 / 409 / 422)         ├── Pydantic Models (requests / responses)
   │      • GET  /health, /simulation/state               ├── SimulationEngine (asyncio.Lock)
   │      • POST /simulation/start|pause|reset            │      └── Phase 1 Demo Fixtures (sim/fixtures.py)
   │                                                      │
   └── WS /ws/simulation (1000ms snapshot stream) ────────┘
```

## Backend Module Responsibilities
- `backend/config.py`: Environment-driven configuration (`FRONTEND_ORIGINS`, `BACKEND_PORT`, `SIM_TIME_SCALE`, `SIM_TICK_INTERVAL_SECONDS`, `SIM_DEMO_MODE`, `Asia/Kolkata` timezone).
- `backend/models/requests.py` & `responses.py`: Strict Pydantic v2 schemas validating `[lat, lon]` bounds, timezone-aware ISO 8601 timestamps, state enums, and non-empty strings.
- `backend/sim/state_machine.py`: Async-locked `SimulationEngine` driving the 5-state order lifecycle, 4-state rider lifecycle, piecewise dynamic ETA math, smooth segment interpolation, and chaos handlers.
- `backend/sim/fixtures.py`: Explicit Phase 1 temporary campus coordinate fixtures used only when `SIM_DEMO_MODE=true` and explicit coordinates are omitted.
- `backend/main.py`: FastAPI lifecycle management with a single non-duplicating `simulation_loop()` task, `ConnectionManager`, REST endpoints, and `WS /ws/simulation`.
- `backend/agents/`, `backend/core/`, `backend/database/`: Reserved package placeholders for Phases 2 & 3.

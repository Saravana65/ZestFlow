# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI** and **WebSockets** (with a **React-Leaflet** frontend developed independently against the shared contract).

---

## Implementation Status (Phase 1)

### Implemented (Verified in Phase 1)
- **Standardized REST & WebSocket API:** `GET /health`, `GET /simulation/state`, `POST /simulation/start|pause|reset`, `POST /orders/create` (`HTTP 201`), `POST /chaos/traffic`, `POST /chaos/kitchen-delay`, `POST /chaos/spawn-pool-order`, and `WS /ws/simulation` (1000ms broadcast loop).
- **Authoritative Shared Contract:** Strict JSON Schema ([contracts/simulation.schema.json](contracts/simulation.schema.json)) and API reference ([docs/API_CONTRACT.md](docs/API_CONTRACT.md)).
- **Simulation State Machine:** `asyncio.Lock`-protected discrete-time engine with:
  - Order states: `SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, `DELIVERED`.
  - Rider states: `IDLE`, `EN_ROUTE_TO_PICKUP`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`.
  - Reverse-scheduled KOT trigger (`T_trigger = T_target - (KPT + Transit + Buffer)`).
  - Piecewise dynamic ETA calculation and smooth segment interpolation along `route_coords` divided by `segment_traffic_multipliers`.
  - Strict Pydantic validation and explicit HTTP `404` / `409` / `422` error handling (`route_version` conflict checks, out-of-range `segment_index` rejection, state-transition guards).
  - Configurable CORS (`http://localhost:5173`, `http://127.0.0.1:5173`), `Asia/Kolkata` timestamps, and explicit `SIM_DEMO_MODE` temporary route fixtures (`backend/sim/fixtures.py`).

### Partial / Provisional (Phase 1 Placeholders)
- **`active_algorithm` Enum (`A_STAR` / `GREEDY_BEST_FIRST`):** Preserved in the contract and toggled by active order threshold (`>= 4` orders), acting solely as a state-machine mode indicator in Phase 1. Genuine A* and GBFS graph search implementations are planned for Phase 2/3.
- **Provisional Pooling:** Batches up to 3 orders only when `freshness_limit_mins >= 20` **and** pickup/drop-off coordinates are spatially compatible (preventing unrelated routes from pooling).
- **Temporary Route Geometry:** Hardcoded campus demo fixtures in `backend/sim/fixtures.py` are used only when `SIM_DEMO_MODE=true` and explicit coordinates are omitted.
- **Unavailable Review Signals:** `live_pulse_score` is always `null` and `review_tags` is always `[]` in Phase 1.

### Planned (Phases 2–4)
- OpenStreetMap Nominatim geocoding and OSRM street-level routing (`backend/agents/`).
- Gemini Search Grounding for dish KPT & perishability estimation.
- Genuine Freshness-Constrained A* and GBFS graph search + multi-order pooling optimizer (`backend/core/`).
- Rolling 48-Hour Exponential Decay Live-Pulse review scoring and SQLite persistence (`backend/database/`).
- React-Leaflet frontend integration (`frontend/`).

---

## Repository Structure

```text
ZestFlow/
├── backend/
│   ├── main.py                 # FastAPI app, single simulation loop task, REST & WS endpoints
│   ├── config.py               # Environment configuration (CORS, port, time scale, demo mode)
│   ├── models/
│   │   ├── requests.py         # Strict Pydantic request validators
│   │   └── responses.py        # Contract response models & state enums
│   ├── sim/
│   │   ├── fixtures.py         # Explicit Phase 1 temporary demo route fixtures
│   │   └── state_machine.py    # SimulationEngine, state transitions, piecewise ETA
│   ├── agents/                 # Reserved for Phase 2 map & AI grounding agents
│   ├── core/                   # Reserved for Phase 2/3 graph search & pooling algorithms
│   ├── database/               # Reserved for Phase 2/3 SQLite persistence
│   ├── tests/                  # Automated pytest suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/                   # React-Leaflet UI workspace (Person 2)
├── contracts/
│   └── simulation.schema.json  # Authoritative JSON Schema for WebSocket & state snapshots
├── docs/
│   ├── API_CONTRACT.md
│   ├── ARCHITECTURE.md
│   ├── DEVELOPMENT_PHASES.md
│   ├── PROJECT_PLAN.md
│   └── TEAM_RESPONSIBILITIES.md
├── .gitignore
└── README.md
```

---

## Running the Backend Locally

1. **Install dependencies:**
   ```bash
   pip install -r backend/requirements.txt
   ```

2. **Optional environment configuration:**
   ```bash
   cp backend/.env.example backend/.env
   ```

3. **Start the FastAPI server** (from inside `backend/`):
   ```bash
   cd backend
   uvicorn main:app --reload --port 8000
   ```

4. **Run the automated test suite** (from inside `backend/`):
   ```bash
   cd backend
   pytest -v
   ```

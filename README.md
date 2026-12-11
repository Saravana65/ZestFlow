# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 2)

### Implemented & Verified
- **Nominatim Geocoding (`backend/agents/geocoding.py`):**
  - Resolves restaurant names, branches, addresses, and campus locations with India bias (`countrycodes=in`) and optional campus-area search bias.
  - Enforces OpenStreetMap Nominatim public policy: global `>= 1.0s` rate limit across the app, identifiable `User-Agent` (+ optional `NOMINATIM_CONTACT_EMAIL`), persistent caching, and no autocomplete/bulk abuse.
  - Structured error handling for unknown (`LocationNotFoundError` -> `404`), ambiguous (`AmbiguousLocationError` -> `422`), invalid (`422`), and provider outages (`503`) without fabricating coordinates.
- **OSRM Real-World Road Routing (`backend/agents/routing_provider.py`):**
  - Integrates `/route/v1/driving` (`geometries=geojson`, `overview=full`, `steps=true`, `annotations=true`) and `/table/v1/driving` (travel-time & distance matrices).
  - Extracts real street polylines, total distance (m), base duration (s), per-segment distances/durations, road names, and road-snapped pickup/drop waypoints.
- **Coordinate Standardization & Geography (`backend/core/geography.py`):**
  - Centralizes GeoJSON/OSRM `[lon, lat]` ↔ API contract `[lat, lon]` conversion, coordinate bounds validation, Haversine distance, campus gate registry, and spatial proximity clustering helpers.
- **Asynchronous SQLite Persistent Cache (`backend/database/cache.py`):**
  - Uses `aiosqlite` (WAL mode) with 4 tables (`geocoding_cache`, `route_cache`, `matrix_cache`, `provider_request_metadata`), configurable TTLs (30d geocoding, 24h routes/matrices), hit/miss/expiration stats, and concurrent duplicate-request coalescing.
- **Autonomous Grounding & Real-World Simulation Movement (`backend/agents/grounding.py`, `backend/sim/state_machine.py`):**
  - Grounds `POST /orders/create` and `POST /chaos/spawn-pool-order` into real road geometry; rider interpolation and ETA use actual segment distances and durations scaled by `segment_traffic_multipliers`.
  - Preserves 100% compatibility with `docs/API_CONTRACT.md` and `contracts/simulation.schema.json`.

### Partial / Simulation Estimates
- **`active_algorithm` (`A_STAR` / `GREEDY_BEST_FIRST`):** Mode enum toggled at `>= 4` active orders; genuine A*/GBFS graph search is deferred to Phase 3.
- **Preparation & Freshness Values:** Uses explicit configurable simulation estimates (`is_estimate=True`); Gemini telemetry is deferred to Phase 3.
- **Unavailable Review Signals:** `live_pulse_score` remains `null` and `review_tags` remains `[]`.
- **Offline Demo Mode (`OFFLINE_DEMO_MODE=true`):** Explicitly switches grounding to temporary campus fixtures (`backend/sim/fixtures.py`) for offline demos; disabled by default (`OFFLINE_DEMO_MODE=false`).

### Planned (Phases 3–4)
- Genuine road-graph extraction, Freshness-Constrained A* / GBFS routing, and multi-order pooling optimization.
- Gemini Search Grounding and Rolling 48-Hour Live-Pulse exponential decay review scoring.
- Live TomTom traffic, weather telemetry, and full React-Leaflet frontend integration.

---

## Provider Policies, Attribution & Limitations
- **Map Data Attribution:** Geocoding and road geometry rely on OpenStreetMap data (**`© OpenStreetMap contributors`**) via Nominatim and the public OSRM demo server.
- **Public API Limits:** Public Nominatim enforces a strict **1 request/second** cap and public OSRM is best-effort without SLA; production/heavy load requires self-hosted Nominatim/OSRM instances. When both SQLite cache and live providers are unavailable (`OFFLINE_DEMO_MODE=false`), ZestFlow returns `HTTP 503` instead of fabricating coordinates.
- **Real vs Simulated:** Road geometry, base distances, and base travel durations are real-world OSRM/OSM data; rider movement speed scaling (`SIM_TIME_SCALE`), traffic multipliers, kitchen delays, and KPT/freshness estimates are simulated.

---

## Configuration & Running Locally

1. **Install dependencies:**
   ```bash
   pip install -r backend/requirements.txt
   ```

2. **Configure environment (`backend/.env`):**
   ```bash
   cp backend/.env.example backend/.env
   ```
   Key variables in `backend/.env.example`:
   - `NOMINATIM_USER_AGENT=ZestFlow-Hackathon` (required before live requests)
   - `NOMINATIM_CONTACT_EMAIL=` (recommended for public Nominatim)
   - `NOMINATIM_RATE_LIMIT_SECONDS=1`
   - `DATABASE_PATH=data/zestflow_cache.db`
   - `OFFLINE_DEMO_MODE=false` (`true` enables offline fixture routes without internet)

3. **Start the live backend server:**
   ```bash
   cd backend
   uvicorn main:app --reload --port 8000
   ```

4. **Run the automated test suite (mocked external providers):**
   ```bash
   cd backend
   pytest -v
   ```

5. **Limited live smoke test (with `OFFLINE_DEMO_MODE=false`):**
   Start `uvicorn main:app --port 8000`, then post a real Hyderabad order:
   ```bash
   curl -X POST http://127.0.0.1:8000/orders/create \
     -H "Content-Type: application/json" \
     -d '{"restaurant":"Mehfil Biryani","food_item":"Chicken Dum Biryani","location":"Osmania University, Hyderabad","target_time":null}'
   ```

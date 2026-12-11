# ZestFlow — Architecture Overview (Phase 2)

## End-to-End Data Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create (or /chaos/spawn-pool-order)
   │      │
   │      ▼
   │   AutonomousGroundingAgent (backend/agents/grounding.py)
   │      ├── OFFLINE_DEMO_MODE=true ──▶ Explicit Demo Fixtures (sim/fixtures.py)
   │      └── OFFLINE_DEMO_MODE=false (Default Live Path):
   │             ├── 1. NominatimGeocoder (backend/agents/geocoding.py)
   │             │       ├── Local Campus Gate Registry (core/geography.py)
   │             │       ├── SQLite geocoding_cache (30d TTL, aiosqlite)
   │             │       └── Rate-limited GET /search (<= 1 req/s, User-Agent)
   │             ├── 2. OSRMRoutingProvider (backend/agents/routing_provider.py)
   │             │       ├── SQLite route_cache / matrix_cache (24h TTL)
   │             │       └── GET /route/v1/driving & /table/v1/driving
   │             └── 3. Coordinate Standardization ([lon,lat] -> [lat,lon])
   │                     └─▶ Segment distances (m) & durations (s) + Sim KPT Estimate
   │      │
   │      ▼
   │   SimulationEngine (backend/sim/state_machine.py, asyncio.Lock)
   │      ├── Real OSRM segment interpolation + bearing + piecewise ETA
   │      ├── Traffic multipliers scale affected segment duration
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   └── WS /ws/simulation ◀── Snapshot JSON (contracts/simulation.schema.json)
```

## Real-World Data vs Simulated Components
- **Real-World Map Data (Phase 2):** Restaurant/address geocoding via OpenStreetMap Nominatim (`© OpenStreetMap contributors`), campus gate coordinates, and driving polylines/segment distances/base durations via OSRM.
- **Simulated Components (Explicitly Marked):** Rider movement progression (`SIM_TIME_SCALE`), synthetic traffic multipliers (`POST /chaos/traffic`), synthetic kitchen delays (`POST /chaos/kitchen-delay`), and dish KPT/freshness estimates (`is_estimate=True` until Gemini grounding in Phase 3).

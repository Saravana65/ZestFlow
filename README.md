# ZestFlow - campus food delivery simulator

## Phase 18G release candidate

Use the [release checklist](RELEASE_18G.md) and the [shared local launch guide](UNIFIED_ARCHITECTURE.md) for the synchronized rehearsal. Those instructions supersede hosted URLs and setup notes in historical phase reports. In this rehearsal the Expo customer app and original Vite dashboard reach two loopback listeners in a single simulator process. The public Render deployments still maintain separate engines.


Students order to shared campus gates. The simulator explores how to combine trips without missing freshness deadlines, schedule food preparation backwards from a requested arrival, and show recent verified kitchen feedback.

## Unified development checkout

| Directory | Role |
| --- | --- |
| frontend-mobile/ | Expo Router 58, React Native and TypeScript customer app for Android and web |
| frontend/ | Original React and Vite storefront and engineering dashboard |
| backend/ | FastAPI, SQLite, shared simulation, Phase 17C checkout and private engineering APIs |
| contracts/ | Catalogue and simulation schemas plus phase17c.openapi.json |
| docs/ | Final release report, progress and original engineering material |

Campus Pool uses rider capacity, route cost and freshness constraints. Timely Ordering schedules kitchen work with Reverse KOT. Live-Pulse aggregates verified reviews over 48 hours with a six-hour half-life. The shared engine implements A*, greedy best-first search and Dijkstra. The dashboard exposes simulation controls and telemetry.

## Run the isolated demo

Use a fresh clone on integration/zestflow2. Examples use PowerShell, Python 3.14 and Node 24. Run each block in its own terminal at the repository root. Keep the customer and dashboard ports on loopback.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
$env:OFFLINE_DEMO_MODE='true'
$env:CHECKOUT_DB='data/final-demo.db'
$env:DEVELOPMENT_ORIGINS='http://localhost:8081'
.\.venv\Scripts\python local_checkout.py
```

```powershell
cd frontend
npm ci
$env:VITE_API_BASE_URL='http://localhost:8174'
$env:VITE_WS_URL='ws://localhost:8174/ws/simulation'
npm run dev
```

```powershell
cd frontend-mobile
npm ci
$env:EXPO_PUBLIC_ZESTFLOW_BACKEND_URL='http://localhost:8173'
$env:EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE='demo'
npx expo start --web --localhost --port 8081
```

Open [customer checkout](http://localhost:8081/connected) and [Simulation Lab](http://localhost:5173). Use localhost consistently. Demo Mode provides the full local catalogue, simulated pooling, scheduling, rider movement and reviews. Connected Mode uses only the smaller backend catalogue and a distinct cart. Choose a restaurant, add two dishes, select a gate, review the server quote and choose a simulated payment. Match the order ID with Simulation Lab. No payment is collected.

Connected Mode supports immediate checkout, scoped order history and status polling, and restaurant Live-Pulse reads. The gateway has no customer pool, scheduling, review submission or rider telemetry routes. Use the engineering UI for those engine demonstrations. MapLibre with OpenFreeMap and OpenStreetMap shows tracking stops on web and in Android WebView. Existing OSRM services may be unavailable. Connected tracking never invents a route or a scooter.

## Verification and release

- In frontend-mobile run `npx tsc --noEmit`, `npx jest --maxWorkers=2 --testTimeout=30000`, `npx expo-doctor@latest`, then `npx expo export --platform android` and `npx expo export --platform web` with separate output directories.
- In frontend run `npm test -- --maxWorkers=1` and `npm run build`.
- In a separate disposable backend tree run `python -m pytest -q --tb=short`. The fixture and mocked AI modes are described in [the report](docs/FINAL_RELEASE_REPORT.md).
- For restricted staging serve the Expo web export with SPA fallback and HTTPS on the same site as a protected customer-only reverse proxy to port 8173. Configure explicit DEVELOPMENT_ORIGINS and rebuild with the staging API URL. Keep 8174 and its WebSocket private. The original Procfile serves the combined app and is unsafe for public customer access.
- For Android preview configure a device-reachable HTTPS customer URL before an authorized EAS preview build. Reuse the existing project and signing certificate. Never use localhost on a physical phone. No new APK is included.
- Roll back by stopping the isolated processes and switching to the last verified checkout. Preserve the database separately. Existing production services require no rollback.

## Original project reference

The historical deployment links, measurements and single-item examples below describe the original stack. They do not certify the unified release.

# ZestFlow — Intelligent Campus Food Delivery & Logistics Simulator

**Timely Ordering, Freshness-Constrained Food Pooling & Live Kitchen Quality Intelligence at ₹0 Hosting Cost**

- **Live Application:** [https://zestflow-frontend-lovat.vercel.app](https://zestflow-frontend-lovat.vercel.app)
- **Live Backend API & Swagger:** [https://zestflow-backend-cz6m.onrender.com/docs](https://zestflow-backend-cz6m.onrender.com/docs)
- **Live WebSocket Stream:** `wss://zestflow-backend-cz6m.onrender.com/ws/simulation`
- **Integrated Release:** `251f615` (`integration/production`) | **Automated Tests:** `235 / 235` passing (`88` Frontend + `147` Backend)

---

## 1. Project Overview & Problem Statement

Conventional food delivery platforms are built for immediate ("ASAP") dispatch. On college campuses, concentrated lecture breaks create sudden order spikes that cause:
1. **Unpredictable Delivery Times:** Riders wait idle at kitchens or arrive while students are still in class.
2. **Inefficient Coordination:** Orders going to adjacent hostel gates are dispatched separately instead of batched.
3. **Freshness Degradation:** Temperature-sensitive dishes (ice cream `15m`, dosa `25m`, biryani `35m`) are treated identically.
4. **Static Ratings:** Lifetime star averages mask real-time kitchen bottlenecks happening right now.

**ZestFlow** solves these with a backend-authoritative, event-driven simulation and delivery platform running at `10x` simulation speed (`Asia/Kolkata`, `+05:30`) over a `1000ms` WebSocket loop.

---

## 2. Core Innovations

1. **Timely Ordering & Reverse KOT Scheduling:** Students select *when* they want food delivered (`target_time` synced to `snapshot.sim_time`). `KOTScheduler` fires kitchen tickets backwards:
   $$T_{\text{KOT}} = T_{\text{target}} - \left(\max(\text{KPT}, \text{Approach}) + \text{Transit} + 1.5\text{m Handover} + 2.5\text{m Buffer}\right)$$
   Achieves `-2.50m` to `+0.50m` accuracy inside the `±5.0m` punctuality tolerance in controlled normal/moderate disruption tests without holding cooked food.
2. **Freshness-Constrained Food Pooling:** Batches up to `3` compatible orders per rider by campus gate zone while enforcing per-dish perishability limits.
3. **Dynamic A\* & GBFS Decision Strategies:** `backend/core/graph_search.py` implements `dijkstra`, `astar_search`, and `greedy_best_first_search` over the OSRM-backed **logistics stop graph**. `SimulationEngine` switches `A_STAR` → `GREEDY_BEST_FIRST` at `>= 4` active zone orders and recovers automatically when load drops.
4. **48-Hour Exponentially Time-Decayed Kitchen Pulse:** Verified delivery reviews in SQLite (`zestflow_reviews.db`) are weighted by `exp(-lambda * age_hours)` with a 6-hour half-life (`INSUFFICIENT_DATA` when empty—no fabricated ratings).
5. **Piecewise Dynamic ETA & Real-World Routing:** Combines OpenStreetMap Nominatim geocoding, OSRM road-following polylines, Open-Meteo weather multipliers, and simulated `1.5m` gate handover.

---

## 3. System Architecture

![ZestFlow System Architecture](docs/presentation/diagrams/01_system_architecture.png)

- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS, Zustand, Zod runtime validation, React-Leaflet (`Vercel Hobby`, `$0/month`).
- **Backend (`backend/`):** Python 3, FastAPI, single-worker Uvicorn (`--workers 1`), `asyncio.Lock` `SimulationEngine`, `aiosqlite` (`zestflow_reviews.db`, `zestflow_schedules.db`, `zestflow_cache.db`) (`Render Free`, `$0/month`).
- **External APIs:** OpenStreetMap Nominatim, OSRM Driving Routes, Open-Meteo Weather (optional feature-flagged Gemini & TomTom).

---

## 4. Repository Structure

```text
ZestFlow/
├── backend/                  # FastAPI, SimulationEngine, algorithms, SQLite, pytest (147 tests)
├── frontend/                 # React 19 + TypeScript + React-Leaflet + Vitest (88 tests)
├── contracts/                # Shared JSON schemas (simulation.schema.json)
├── docs/
│   ├── presentation/         # 15-slide PPTX, PDF, speaker notes, 8 SVG/PNG diagrams
│   ├── submission/           # Hackathon abstract, innovation summary, contributions, checklist
│   ├── API_CONTRACT.md       # REST & WebSocket contract
│   ├── FINAL_RELEASE_REPORT.md
│   └── PROJECT_COMPLETION_REPORT.md
└── README.md
```

---

## 5. Local Installation & Running

### Backend
```bash
cd backend
pip install -r requirements.txt
# Copy .env.example to .env and adjust if needed
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
```

### Frontend
```bash
cd frontend
npm ci
# Copy .env.example to .env.local (VITE_API_BASE_URL=http://localhost:8000, VITE_WS_URL=ws://localhost:8000/ws/simulation)
npm run dev
```

### Environment Variables
- **Backend (`backend/.env.example`):** `PORT`, `FRONTEND_ORIGINS`, `ADMIN_API_KEY`, `CHAOS_ENABLED`, `DATABASE_PATH`, `MAX_REQUEST_BODY_BYTES`, `GEMINI_ENABLED`, `TOMTOM_ENABLED`, `OFFLINE_DEMO_MODE`.
- **Frontend (`frontend/.env.example`):** `VITE_API_BASE_URL`, `VITE_WS_URL`. *(Never expose `ADMIN_API_KEY` in `VITE_*` variables.)*

---

## 6. Testing & Verification Results (`235 / 235` Passed)

- **Backend (`cd backend && python -m pytest -q --tb=short`):** **`147 passed, 3 warnings`**
- **Frontend (`cd frontend && npm run lint && npm run typecheck && npm run test && npm run build && npm run format:check`):** **`88 / 88 passed`** (`15` test files), `0` lint/typecheck/format errors.

---

## 7. Security & Known Limitations

- **Security:** `X-Customer-Session` ownership checks (`401`/`403`/`404`) on cancellation & verified reviews, `CHAOS_ENABLED=false` + `ADMIN_API_KEY` on operator controls, explicit `FRONTEND_ORIGINS` CORS & `WS 1008` origin guard, `256 KiB` body limit (`413`).
- **Known Limitations:**
  - Simulation platform rather than live commercial rider fleet.
  - Render Free spins down after 15 minutes idle (~30–35s cold start) and uses ephemeral SQLite storage (resets on spin-down/redeploy).
  - Public chaos controls are disabled in production (`CHAOS_ENABLED=false`); use local mode for surge/chaos demos.

---

## 8. Presentation, Submission & Team Placeholders

- **Presentation:** [ZestFlow_Hackathon_Presentation.pptx](docs/presentation/ZestFlow_Hackathon_Presentation.pptx) | [ZestFlow_Hackathon_Presentation.pdf](docs/presentation/ZestFlow_Hackathon_Presentation.pdf)
- **Live Demo & Contingency:** [LIVE_DEMO_SCRIPT.md](docs/LIVE_DEMO_SCRIPT.md) | [DEMO_CONTINGENCY_PLAN.md](docs/DEMO_CONTINGENCY_PLAN.md)
- **Submission & Handover:** [HACKATHON_SUBMISSION.md](docs/submission/HACKATHON_SUBMISSION.md) | [FINAL_RELEASE_REPORT.md](docs/FINAL_RELEASE_REPORT.md) | [PROJECT_COMPLETION_REPORT.md](docs/PROJECT_COMPLETION_REPORT.md)
- **Team:** `[Team Name Placeholder]` — **Person 1:** Saravana *(Backend, Algorithms, Scheduling, Security)* | **Person 2:** Nallu Venkata Dheeraj *(Frontend, UI/UX, WebSocket, Integration)*

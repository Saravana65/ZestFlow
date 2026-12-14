# ZestFlow — Team Contributions

Based strictly on repository Git history (`35` commits by `Saravana` and `37` commits by `Nallu Venkata Dheeraj` on `integration/production`, plus `feat/backend` and `feat/frontend` records).

### Person 1 — Saravana (`backend/`, Algorithms, Scheduling, Security & Render Deployment)
- **Simulation Engine & API (`backend/main.py`, `backend/sim/state_machine.py`):** Implemented FastAPI lifespan simulation loop, `1000ms` WebSocket broadcaster, catalogue/menu/location/order/review endpoints, and canonical cancellation flow.
- **Algorithms & Routing (`backend/core/`):** Implemented logistics stop-graph `dijkstra`, `astar_search`, `greedy_best_first_search`, freshness-constrained food pooling, campus gate clustering, and `A_STAR` ↔ `GREEDY_BEST_FIRST` surge switching.
- **Scheduling Mathematics (`backend/core/kot_scheduler.py`, `timely_ordering.py`, `dynamic_eta.py`):** Implemented Reverse KOT scheduler, piecewise dynamic ETA, `1.5m` simulated gate handover, and `2.5m` contingency buffer calibration (`±5.0m` tolerance).
- **Reviews & Grounding (`backend/core/reviews.py`, `backend/agents/`, `backend/database/`):** Implemented 48h exponential decay Kitchen Pulse, SQLite persistence (`zestflow_reviews.db`, `zestflow_schedules.db`, `zestflow_cache.db`), OSRM/Nominatim/Open-Meteo integrations, and `147` backend `pytest` tests.
- **Security & Hosting:** Enforced `X-Customer-Session` cancellation auth (`401`/`403`/`404`), `CHAOS_ENABLED=false` + `ADMIN_API_KEY`, CORS/`WS 1008` origin guards, and deployed `zestflow-backend` to Render Free.

### Person 2 — Nallu Venkata Dheeraj (`frontend/`, UI/UX, Integration & Vercel Deployment)
- **Frontend Architecture & UI/UX (`frontend/src/`):** Built the DoorDash-inspired, Swiggy orange-and-white (`#FC8019`) React 19 + TypeScript + Tailwind application, responsive navigation (Desktop/Mobile/Tablet), storefront, menus, and checkout.
- **Real-Time Map & Visualizations:** Built `DeliveryMap.tsx` (React-Leaflet + OSRM polylines + animated riders), `LiveTrackingPage.tsx`, `FoodPoolingPage.tsx`, `KitchenPulsePage.tsx`, `ScheduledOrdersPage.tsx`, and `SimulationLabPage.tsx`.
- **WebSocket & Contract Safety:** Integrated `simulationSocket.ts`, Zustand stores, Zod runtime schemas, `X-Customer-Session` persistence, and `snapshot.sim_time` scheduling sync.
- **Testing & Deployment:** Built `88` Vitest unit/integration tests, configured Vercel Hobby SPA deployment (`vercel.json`), and verified live production integration (`251f615`).

# ZestFlow — Final Project Report (Phase 10)

> **Project Scope & Disclaimer:** ZestFlow is an **independent, AI-assisted campus food delivery and logistics optimization simulator** developed for the Swiggy Hackathon. It is **not** connected to Swiggy's live production ordering APIs, real restaurant POS/KOT terminals, real payment gateways, or live delivery partner fleets.

---

## 1. Problem Statement & Target Users
University campuses experience sharp lunch/dinner demand spikes at shared hostel gates and academic blocks. Naive immediate-order dispatch sends redundant single-order riders, ignores dish-specific thermal/freshness decay (e.g. ice cream vs dum biryani), freezes ETAs during kitchen delays, and relies on static lifetime restaurant ratings that lag sudden kitchen slowdowns.
- **Target Users:** Campus students (scheduled & immediate ordering, dish-level freshness/Live-Pulse transparency), campus kitchen operators (predictable KOT pacing & slot capacity), and logistics/hackathon evaluators (algorithmic pooling, A*/GBFS switching, and chaos resilience).

---

## 2. Three Core Innovations

### Innovation 1: Freshness-Constrained Intelligent Food Pooling (`A*` + `GBFS` + `Dijkstra`)
- **Algorithms:** Manual `heapq` Dijkstra baseline, admissible time-based A* ($f(n) = g(n) + h(n)$ with $h(n) = \text{Haversine}(n, \text{goal}) / V_{\max}$), and Greedy Best-First Search ($f(n) = h(n)$) with automatic A* fallback when GBFS produces an infeasible path (`AlgorithmDispatcher`, `GBFS_ORDER_THRESHOLD=4`).
- **Multi-Stop Pooling:** `ClusteringEngine` + `MultiStopRouteOptimizer` + `PoolingEngine` evaluate pickup/drop precedence, max carrying capacity (`3`), hard freshness deadlines starting from food-ready time, and `CostModelConfig` savings before approving any shared batch.

### Innovation 2: Live-Pulse Reviews & Dish-Level Sentiment
- **Mathematics:** Rolling 48-hour window with exponential time decay ($H_{1/2} = 6\text{h}$, $\lambda = \ln(2)/6$):
  $$S_{\text{live}} = \frac{\sum_i r_i e^{-\lambda \cdot \text{age}_i}}{\sum_i e^{-\lambda \cdot \text{age}_i}}$$
- **Integrity & Honesty:** Kish effective sample size ($n_{\text{eff}}$), 10-aspect negation-aware sentiment extraction, HMAC-SHA256 order-scoped review tokens (`X-Review-Token`), HTML/XSS stripping, and strict `live_pulse_score: null` + `review_tags: []` whenever genuine eligible records do not exist.

### Innovation 3: Intelligent Timely Ordering & Piecewise Dynamic ETA
- **Reverse-Scheduled KOT:**
  $$T_{\text{KOT}} = T_{\text{target}} - \left(\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + T_{\text{handover}} + T_{\text{buffer}}\right)$$
- **Scheduling & Capacity:** `TimelyOrderingEngine` + `KOTScheduler` + `KitchenCapacityManager` (`12` orders/15m slot default) + `DeliverySlotManager` (`15` orders/15m slot default) hold pre-scheduled orders in `SCHEDULED_HOLD` until `sim_clock >= kot_trigger_time`.
- **Piecewise Dynamic ETA:** Recalculates continuously across `SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, and `DELIVERED` so waiting riders and kitchen delays never freeze ETA.

---

## 3. Architecture & Technology Stack
- **Backend (`feat/backend`):** Python 3.14, FastAPI, Uvicorn, Pydantic v2, `aiosqlite` (WAL mode), `httpx`, `google-genai` (optional), OpenStreetMap Nominatim, OSRM Route/Table API, Open-Meteo Forecast API, TomTom Flow/Incidents (opt-in).
- **Frontend (`origin/feat/frontend` `99a6acc`):** React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand, Zod v4 (`z.strictObject`), Vitest, React-Leaflet (viewport reserved for Phase 4 map rendering).

---

## 4. Integration & Future Platform Potential
In a real delivery platform, ZestFlow's pooling cost engine, reverse-KOT pacing, and time-decayed dish sentiment could sit as stateless microservice evaluators backed by PostgreSQL/PostGIS and Redis, consuming live restaurant POS prep telemetry and courier GPS streams.

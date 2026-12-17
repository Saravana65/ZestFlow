# ZestFlow — Coordinated Team Presentation Script

**Presenters:** Person 1 (Backend, Algorithms, Scheduling & Security) & Person 2 (Frontend, UX, Live Demo & Deployment)  
**Target Duration:** 5 Minutes (+ Q&A)

---

### 1. Opening & Problem Statement (0:00 – 0:45) — **Person 2**
- **Person 2:** *"Hi everyone, we're presenting **ZestFlow** — an event-driven campus food delivery and logistics platform. On college campuses, lunch-hour spikes break standard delivery apps: riders wait idle at kitchens, ETAs freeze during prep delays, and students can't time orders to arrive right when a lecture ends. Let's show you how ZestFlow solves this live in production."*
- *(Transition)* **Person 2:** *"While I place an immediate order on our deployed Vercel storefront, Person 1 will explain what happens under the hood."*

### 2. Live Ordering, OSRM Routing & Dynamic ETA (0:45 – 2:00) — **Person 2 drives, Person 1 narrates**
- **Person 2:** *(Opens `Mehfil Biryani` → orders `Chicken Dum Biryani` to `Boys Hostel Gate 2` → opens `/tracking`)*
- **Person 1:** *"The FastAPI backend resolves real Hyderabad/Keesara coordinates via Nominatim and fetches a 36-waypoint road-following route from OSRM, cached in SQLite. Our `SimulationEngine` runs on an `asyncio.Lock`-protected 1-second WebSocket loop at 10x speed, computing piecewise state-dependent ETAs (`KOT_FIRED_PREPARING` → `OUT_FOR_DELIVERY`) and simulating a realistic 1.5-minute campus gate handover before marking `DELIVERED`."*

### 3. Timely Ordering & Reverse KOT Scheduling (2:00 – 3:00) — **Person 1 explains, Person 2 demos**
- **Person 2:** *(Switches to `Schedule Delivery`, points out the `10x` IST simulation clock notice, places a scheduled order, then demonstrates cancellation)*
- **Person 1:** *"Instead of firing the kitchen immediately, our `KOTScheduler` reverse-schedules `T_KOT = T_target - (max(KPT, approach) + Transit + 1.5m Handover + 2.5m Buffer)`. Under normal conditions our local benchmarks hit `-2.50` minutes—well inside the `±5` minute punctuality window. Cancellation is strictly authorized via `X-Customer-Session` (`401`/`403` for unauthorized callers)."*

### 4. Pooling, Kitchen Pulse & Simulation Lab (3:00 – 4:20) — **Person 2 demos, Both highlight**
- **Person 2:** *(Shows `/pooling` with 2 compatible orders batched on a single rider, submits a verified review on `/orders`, refreshes to show persisted lock, and opens `/pulse`)*
- **Person 1:** *"Pooling batches up to 3 compatible orders per rider only if every dish stays within its freshness limit. And `/pulse` aggregates verified SQLite reviews over a rolling 48-hour window with a 6-hour exponential half-life—returning `INSUFFICIENT_DATA` rather than fabricating ratings."*
- **Person 2:** *(Opens `/simulation-lab` and clicks `Pause` to show `HTTP 403`)* *"In production, chaos controls are locked (`CHAOS_ENABLED=false`, `ADMIN_API_KEY` protected), while our React-Leaflet dashboard visualizes live `A*` telemetry (`f(n) = g(n) + h(n)`) and Open-Meteo weather multipliers."*

### 5. Closing & Verification Summary (4:20 – 5:00) — **Both**
- **Person 1:** *"Everything is backed by 147 passing backend tests—including surge switching to Greedy Best-First at `>= 4` active zone orders—and strict CORS/WebSocket origin security."*
- **Person 2:** *"Combined with 88 passing frontend tests, that's 235/235 automated tests running live on Vercel Hobby and Render Free at ₹0 cost. Thank you—we're happy to take your questions!"*

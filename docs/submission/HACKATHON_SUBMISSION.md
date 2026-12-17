# ZestFlow — Hackathon Submission Package

- **Project Name:** ZestFlow
- **Tagline:** Intelligent Campus Food Delivery & Logistics Simulator with Reverse KOT Scheduling, Freshness-Constrained Pooling & 48h Kitchen Live-Pulse
- **GitHub Repository:** `https://github.com/Saravana65/ZestFlow` (branch: `integration/production`, release `251f615`)
- **Live Application URL:** `https://zestflow-frontend-lovat.vercel.app`
- **Live Backend API URL:** `https://zestflow-backend-cz6m.onrender.com`
- **Team Details:** `[Team Name Placeholder]` — Saravana (Person 1: Backend & Algorithms) | Nallu Venkata Dheeraj (Person 2: Frontend & Integration)

---

## Project Descriptions

### 50-Word Description
ZestFlow is a real-time campus food delivery and logistics simulator built with FastAPI, OpenStreetMap OSRM, and React-Leaflet. It introduces Reverse KOT Timely Ordering, freshness-constrained multi-order pooling with A*/Greedy Best-First surge switching, and a 48-hour time-decayed Kitchen Live-Pulse—deployed live at ₹0 cost with 235/235 passing tests.

### 100-Word Description
Conventional delivery apps fail during college campus lunch peaks: riders wait idle at kitchens, frozen ETAs hide prep delays, and students cannot schedule meals to arrive hot between classes. **ZestFlow** solves this using three backend-authoritative innovations. **Reverse KOT Timely Ordering** schedules kitchen preparation backwards from the student's target delivery time (`±5m` tolerance). **Freshness-Constrained Pooling** batches up to three compatible orders per rider while switching from **A\*** to **Greedy Best-First Search** during zone surges (`>= 4` orders). **Kitchen Live-Pulse** aggregates verified SQLite reviews over a 48-hour exponential decay window. Deployed live on Vercel and Render (`235/235` tests, ₹0).

### 250-Word Description
On college campuses, food delivery demand spikes around fixed lecture breaks, causing idle rider queues, cold meals, and stale static ratings. **ZestFlow** is an event-driven, real-time campus delivery and logistics simulator that coordinates kitchens, riders, and drop-off gates through a single-worker FastAPI engine streaming `1000ms` WebSocket snapshots at `10x` simulation speed (`Asia/Kolkata`).

First, **Timely Ordering & Reverse KOT** lets students pick a future delivery time (`snapshot.sim_time`) and computes `T_KOT = T_target - [max(KPT, Approach) + Transit + 1.5m Handover + 2.5m Buffer]`, holding orders in `SCHEDULED_HOLD` until preparation should begin rather than holding cooked food. Second, **Freshness-Constrained Pooling** clusters nearby hostel gates and batches up to 3 compatible orders onto one rider only if every dish stays within its perishability limit (e.g., ice cream `15m`, biryani `35m`). Third, **Dynamic Algorithm Switching** executes `A*` (`f(n)=g(n)+h(n)`) on the OSRM-backed logistics stop graph and shifts to `Greedy Best-First Search` (`f(n)=h(n)`) when active zone orders reach 4. Fourth, **Kitchen Live-Pulse** evaluates verified delivery reviews in SQLite over a rolling 48-hour window with a 6-hour exponential half-life.

The React 19 + TypeScript + React-Leaflet frontend validates all REST/WSS payloads with Zod and enforces `X-Customer-Session` cancellation security, `CHAOS_ENABLED=false`, and strict CORS/WS origin checks—deployed live at ₹0 with `235/235` passing tests.

### 500-Word Description
College campuses experience extreme micro-logistics volatility: hundreds of students order simultaneously for brief breaks between lectures, yet conventional food delivery platforms only optimize immediate ("ASAP") dispatch. That leads to kitchen bottlenecks, riders idling at pickup counters, frozen ETAs, melted or cold food from incompatible batching, and static lifetime restaurant ratings that conceal real-time kitchen delays.

**ZestFlow** is an end-to-end, backend-authoritative campus food delivery and logistics simulator designed to solve these challenges using real-world Hyderabad/Keesara geography, OpenStreetMap routing, and transparent algorithmic decision-making.

**Architecture & Real-Time Simulation:**  
Built with a FastAPI backend (`uvicorn --workers 1`) and a React 19 + TypeScript + React-Leaflet frontend, ZestFlow runs an `asyncio.Lock`-protected `SimulationEngine` at `10x` speed (`Asia/Kolkata`, `+05:30`), broadcasting validated JSON snapshots every `1000ms` over WebSockets (`wss://`). Street-level driving polylines and durations are fetched from OSRM (`/route/v1/driving`) and Nominatim, adjusted with Open-Meteo weather telemetry, and cached in SQLite (`aiosqlite`).

**Core Engineering Innovations:**  
1. **Timely Ordering & Reverse KOT Scheduling:** Students select future delivery slots synchronized to `snapshot.sim_time`. `KOTScheduler` fires kitchen tickets backwards using `T_KOT = T_target - [max(KPT, Approach) + Transit + 1.5m Handover + 2.5m Buffer]`, explicitly separating the `1.5m` simulated campus gate handover from the `2.5m` contingency cushion. In controlled verification across normal, moderate traffic (`2.5x`), kitchen delay (`+3m`), and multi-order scenarios, deliveries landed within `-2.50m` to `+0.50m` of target (inside the `±5.0m` punctuality tolerance).  
2. **Freshness-Constrained Food Pooling:** Orders are grouped by campus delivery zone and gate proximity, batching up to 3 orders per rider only when added detour time preserves every dish's perishability deadline (`15m` ice cream, `25m` dosa/shawarma, `35m` biryani).  
3. **Logistics Stop-Graph A\* & GBFS Surge Switching:** `backend/core/graph_search.py` implements `dijkstra`, `astar_search`, and `greedy_best_first_search` over the OSRM-backed logistics stop graph. Under normal load (`< 4` active zone orders), `SimulationEngine` uses `A_STAR`; during surges (`>= 4`), it switches automatically to `GREEDY_BEST_FIRST` and recovers to `A_STAR` once load clears.  
4. **48-Hour Time-Decayed Kitchen Live-Pulse:** Verified reviews from `DELIVERED` orders (`X-Customer-Session` authenticated, persisted in `zestflow_reviews.db`) are aggregated with a 6-hour exponential half-life (`S_live = sum(r_i * exp(-lambda * age_i)) / sum(exp(-lambda * age_i))`), returning `INSUFFICIENT_DATA` rather than fabricating ratings.

**Security, Verification & Cost:**  
Production deployments enforce `X-Customer-Session` cancellation authorization (`401`/`403`/`404`), `CHAOS_ENABLED=false` with `ADMIN_API_KEY` protection, explicit `FRONTEND_ORIGINS` CORS/WS `1008` checks, and `256 KiB` payload limits (`413`). Verified with `235/235` automated tests (`88` frontend + `147` backend) and live production acceptance on Vercel Hobby + Render Free at **₹0** expenditure.

---

## Use Cases, Scalability & Limitations
- **Practical Use Cases:** University campuses, tech parks, and gated residential communities with predictable lunch breaks and fixed gate drop-offs.
- **Scalability Considerations:** Horizontal scaling requires partitioning `SimulationEngine` by campus zone shard backed by Redis pub/sub for WebSockets and PostgreSQL/PostGIS for persistent state.
- **Current Limitations:** Simulation engine (not commercial rider fleet), Render Free 30–35s cold starts after 15m idle, ephemeral container SQLite storage, and `CHAOS_ENABLED=false` in public production.
- **Future Scope:** Free-tier PostgreSQL (Neon/Supabase) persistence, live rider mobile GPS ingestion, and multi-zone sharding.

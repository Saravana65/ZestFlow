# ZestFlow — Technical Presentation Guide

**Integrated Release:** `251f615` | **Tests:** `235/235` (`88` Frontend + `147` Backend) | **Hosting Cost:** ₹0  
**Live Frontend:** `https://zestflow-frontend-lovat.vercel.app` | **Live Backend:** `https://zestflow-backend-cz6m.onrender.com`

---

## Slide-by-Slide Technical Content & Diagrams

1. **Slide 1 — Title:** ZestFlow — Intelligent Campus Food Delivery & Logistics Simulator (Team & Member Placeholders).
2. **Slide 2 — Problem Statement:** Unpredictable delivery times, idle rider wait at kitchens, food freshness degradation, peak-hour lecture-break surges, and stale static restaurant ratings.
3. **Slide 3 — Proposed Solution:** Reverse KOT Timely Ordering, Freshness-Constrained Pooling + A*/GBFS surge switching, 1s piecewise Dynamic ETA, 48h time-decayed Kitchen Pulse, and ₹0 cloud deployment. *(Diagram: `diagrams/02_immediate_order_lifecycle.svg`)*
4. **Slide 4 — Core Features:** Immediate & scheduled ordering (`snapshot.sim_time` 10x IST), pooling (`/pooling`), Kitchen Pulse (`/pulse`), surge switching, and live tracking (`/tracking`). *(Screenshot: Live Homepage `1440×900`)*
5. **Slide 5 — System Architecture:** React 19 + TS + Tailwind + Zustand + Zod + React-Leaflet on Vercel ↔ HTTPS/WSS ↔ FastAPI single-worker `SimulationEngine` + SQLite (`zestflow_reviews.db`, `zestflow_schedules.db`, `zestflow_cache.db`) on Render ↔ OSRM + Nominatim + Open-Meteo. *(Diagram: `diagrams/01_system_architecture.svg`)*
6. **Slide 6 — Timely Ordering & Reverse KOT:** `T_KOT = T_target - [max(KPT, Approach) + Transit + 1.5m Handover + 2.5m Buffer]`. Worked example: Target `13:00` → `14 + 4 + 1.5 + 2.5 = 22m` → `T_KOT = 12:38`, zero-delay delivery at `12:57:30` (`-2.50m` deviation, inside `±5.0m`). *(Diagram: `diagrams/04_reverse_kot_workflow.svg`)*
7. **Slide 7 — A\* Search:** `astar_search` (`backend/core/graph_search.py`) over the OSRM-backed logistics stop graph (`dijkstra` baseline), using admissible Haversine lower-bound heuristic + optional freshness penalty. Snapshot `g_cost`/`h_cost` reflect piecewise ETA & freshness costs over OSRM routes. *(Diagram: `diagrams/05_astar_gbfs_switching.svg`)*
8. **Slide 8 — Greedy Best-First Search & Surge Switching:** Switches `A_STAR` → `GREEDY_BEST_FIRST` at `GBFS_ORDER_THRESHOLD = 4` active zone orders (`f(n) = h(n)`) and recovers to `A_STAR` when `< 4`. *(Diagram: `diagrams/03_scheduled_order_lifecycle.svg`)*
9. **Slide 9 — Intelligent Food Pooling:** Campus zone clustering, max `3` orders/rider, per-dish perishability limits (`15m`–`35m`), detour check. *(Diagram: `diagrams/06_food_pooling_workflow.svg`)*
10. **Slide 10 — Kitchen Pulse:** Verified-order reviews (`DELIVERED` + `X-Customer-Session`), rolling 48h window, exponential decay `S_live = sum(r_i * exp(-lambda * age_i)) / sum(exp(-lambda * age_i))` (`lambda = ln(2)/6h`), SQLite persistence, `INSUFFICIENT_DATA` guard. *(Diagram: `diagrams/07_kitchen_pulse_calculation.svg`)*
11. **Slide 11 — Real-Time Delivery Tracking:** Actual live production screenshots of `ORD_104` Out for Delivery (`/tracking`) and Kitchen Pulse (`/pulse`) showing `2` verified reviews (`5.00/5`).
12. **Slide 12 — Technology Stack & Security:** Full verified stack + `X-Customer-Session` (`401`/`403`), `CHAOS_ENABLED=false`, `ADMIN_API_KEY`, `FRONTEND_ORIGINS` CORS, `WS 1008`, `256 KiB` payload guard. *(Diagram: `diagrams/08_rest_websocket_flow.svg`)*
13. **Slide 13 — Testing & Verification:** `88/88` frontend + `147/147` backend = `235/235` combined; local timely deviations (`-2.50m` normal, `-2.50m` 2.5x traffic, `+0.33m` 3m KPT, `+7.33m` 10m severe, `+0.50m`/`-1.00m` multi) and local GBFS surge verified; live `251f615` production flows verified.
14. **Slide 14 — Impact, Limitations & Future Scope:** Simulation vs. commercial fleet, Render Free cold starts (~30–35s) & ephemeral SQLite, disabled public chaos, future PostgreSQL + Redis + rider GPS app.
15. **Slide 15 — Live Demonstration & Thank You:** Live Vercel/Render URLs, GitHub repo (`integration/production`), and QR code (`diagrams/live_app_qr.png`).

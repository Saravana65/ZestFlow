# ZestFlow — Slide-by-Slide Speaker Notes & Timing

## Presentation Sequences

### 5-Minute Sequence
- **0:00–0:45 (Person 2):** Slides 1–4 (Title, Problem, Solution, Core Features).
- **0:45–2:30 (Person 1):** Slides 5–10 (Architecture, Reverse KOT math, A* vs. GBFS, Pooling, Kitchen Pulse).
- **2:30–4:00 (Person 2):** Slides 11–12 (Live Production Screenshots, Stack & Live Demo).
- **4:00–5:00 (Both):** Slides 13–15 (235/235 Tests, Honest Limitations, Q&A).

### 10-Minute Sequence
- **0:00–1:30 (Person 2):** Slides 1–4 + Live Storefront Walkthrough.
- **1:30–5:00 (Person 1):** Slides 5–10 (Architecture, Reverse KOT worked example, Stop-Graph A*/GBFS vs. OSRM, Pooling, Exponential Decay).
- **5:00–8:00 (Person 2 + Person 1):** Slide 11 + Live Production Demo (`ORD` immediate → tracking → scheduled → pooling → review → `/pulse` → `/simulation-lab` `403` guard).
- **8:00–10:00 (Both):** Slides 12–15 (Security, 235/235 Test Matrix, Limitations & Future Scope, QR/Q&A).

---

## Detailed Speaker Notes by Slide

- **Slide 1 (Person 2):** Welcome judges. Introduce ZestFlow, team roles (Person 1: backend/algorithms/security; Person 2: frontend/UX/deployment), and note that everything runs live at ₹0 cost on Vercel + Render (`235/235` tests).
- **Slide 2 (Person 2):** Highlight why campus delivery fails during 10-minute lecture breaks: riders wait idle at kitchens, frozen ETAs hide prep delays, ice cream melts while waiting for biryani, and static 4.3-star ratings miss current kitchen bottlenecks.
- **Slide 3 (Person 1 & 2):** Present the 4 core innovations: Reverse KOT Timely Ordering, Freshness-Constrained Pooling + A*/GBFS surge switching, 1s piecewise ETA, and 48h Time-Decayed Kitchen Pulse.
- **Slide 4 (Person 2):** Briefly orient judges to the live DoorDash-inspired Swiggy-themed UI (`/`), campus gate selector, and Simulation Lab.
- **Slide 5 (Person 1):** Explain the architecture diagram: React/TS/Zustand/Zod/Leaflet on Vercel communicating over HTTPS + `1000ms` WSS to a single-worker FastAPI `SimulationEngine` backed by 3 SQLite DBs and OSRM/Nominatim/Open-Meteo.
- **Slide 6 (Person 1):** Walk through `T_KOT = T_target - [max(KPT, Approach) + Transit + 1.5m Handover + 2.5m Buffer]`. Emphasize that `1.5m` gate handover is actually simulated at `DROP`, and `2.5m` contingency buffer centers normal delivery at `-2.50m` inside `±5.0m` without holding cooked food.
- **Slide 7 (Person 1):** Explain `astar_search` in `core/graph_search.py` over the OSRM-backed logistics stop graph (`dijkstra` baseline), using an admissible Haversine lower-bound heuristic, and note that snapshot `g_cost`/`h_cost` track piecewise ETA and freshness costs.
- **Slide 8 (Person 1):** Explain `GREEDY_BEST_FIRST` surge switching at `>= 4` active zone orders (`f(n) = h(n)`) and automatic recovery to `A_STAR` below 4, clearly distinguishing OSRM street geometry from stop-graph search.
- **Slide 9 (Person 2 & 1):** Explain how `core/pooling.py` clusters campus gates, caps batches at 3 orders/rider, and rejects any pool that would violate any dish's perishability limit.
- **Slide 10 (Person 1):** Explain Kitchen Pulse: only `DELIVERED` orders matching `X-Customer-Session` can review (`409` on duplicates), weighted over 48 hours with a 6-hour half-life (`lambda = ln(2)/6`), persisted in SQLite, returning `INSUFFICIENT_DATA` when empty.
- **Slide 11 (Person 2):** Walk through the two real production screenshots from `251f615`: live Leaflet + OSRM 36-waypoint tracking of `ORD_104` and `/pulse` showing `2` verified reviews (`5.00/5`).
- **Slide 12 (Person 1):** Summarize the verified stack and production security: `X-Customer-Session` ownership (`401`/`403`), `CHAOS_ENABLED=false` + `ADMIN_API_KEY`, strict `FRONTEND_ORIGINS` CORS + `WS 1008`, and `256 KiB` body limit.
- **Slide 13 (Both):** Present the `235/235` test count (`88` FE + `147` BE), local controlled timely deviations (`-2.50m` to `+0.50m` within `±5m`, `+7.33m` on severe 10m delay), and live production acceptance results.
- **Slide 14 (Person 1):** Be candid about limitations: simulation rather than commercial fleet, Render Free 30–35s cold starts & ephemeral SQLite disk, disabled public chaos controls, and clear roadmap (PostgreSQL + Redis + rider GPS app).
- **Slide 15 (Both):** Invite judges to scan the QR code (`https://zestflow-frontend-lovat.vercel.app`) and open the floor for Q&A.

# ZestFlow — Hackathon Pitch Deck & Scripts

**Integrated Release:** `251f615` (`2b466d2`) | **Tests:** `235/235` (`88` Frontend + `147` Backend) | **Hosting Cost:** ₹0  
**Live Frontend:** `https://zestflow-frontend-lovat.vercel.app` | **Live Backend:** `https://zestflow-backend-cz6m.onrender.com`

---

## 1. 30-Second Elevator Pitch

> "Campus food delivery breaks during peak lunch breaks: riders arrive while kitchens are still cooking, frozen ETAs hide real delays, and students can't schedule meals to arrive hot right when class ends. **ZestFlow** is an event-driven, real-time campus delivery and logistics platform built with FastAPI, OpenStreetMap OSRM, and React-Leaflet. It combines **Reverse KOT Timely Ordering**—firing kitchen tickets backwards from the student's target time—with **Freshness-Constrained Food Pooling** (A* switching to Greedy Best-First during surges) and a **48-Hour Time-Decayed Kitchen Live-Pulse**, all streaming live at 10x simulation speed for ₹0."

---

## 2. 60-Second Project Introduction

- **Problem:** Conventional delivery apps optimize for "order now, deliver whenever," causing cold food at hostel gates, wasted rider idle time at kitchens, and stale star ratings that ignore today's kitchen bottlenecks.
- **Solution:** ZestFlow re-architects campus logistics around three backend-authoritative innovations:
  1. **Timely Ordering & Reverse KOT:** Students pick *when* they want food (`target_time` in `Asia/Kolkata`), and the backend schedules `T_KOT = T_target - (max(KPT, approach) + Transit + 1.5m Handover + 2.5m Buffer)` so food arrives within `±5` minutes of class break—without holding cooked food on a counter.
  2. **Freshness-Constrained Pooling & Surge Switching:** Compatible orders going to nearby campus gates share a rider (up to 3 orders) only when every dish stays within its freshness limit; during demand surges (`>= 4` active zone orders), routing mode automatically shifts from **A\*** to **Greedy Best-First Search**.
  3. **48-Hour Kitchen Live-Pulse:** Verified delivery reviews are weighted with exponential time decay (`6h` half-life) in SQLite, surfacing real-time kitchen quality or honestly reporting `INSUFFICIENT_DATA`.
- **Proof:** Deployed live on Vercel + Render (`235/235` automated tests passing, ₹0 infrastructure cost).

---

## 3. 3-Minute Demonstration Pitch

1. **0:00–0:35 — Problem & Architecture:** Show `/` on `https://zestflow-frontend-lovat.vercel.app`. Explain campus gate clustering (`Boys Hostel Gate 2`, `Main Academic Block Gate`), real Hyderabad/Keesara coordinates, and `10x` WebSocket simulation loop (`wss://...`).
2. **0:35–1:25 — Immediate Order & OSRM Live Tracking:** Place `Chicken Dum Biryani` from `Mehfil Biryani` → switch to `/tracking`. Show real OpenStreetMap + OSRM 36-waypoint road-following route, live piecewise ETA countdown, freshness headroom bar, and simulated `1.5m` gate handover before `Delivered`.
3. **1:25–2:15 — Timely Ordering & Reverse KOT:** Open `Schedule Delivery`, show the `10x` simulation clock notice, pick a future IST slot, and inspect the backend Reverse KOT estimate (`SCHEDULED_HOLD` → `KOT_FIRED_PREPARING` → `OUT_FOR_DELIVERY`). Show customer-session-protected cancellation (`X-Customer-Session`).
4. **2:15–3:00 — Pooling, Kitchen Pulse & Simulation Lab:** Place a second compatible order to show `/pooling` batching onto a shared rider; submit a verified review and show `/pulse` updating with 48h exponential decay; finish on `/simulation-lab` showing A* `f(n) = g(n) + h(n)` telemetry and `HTTP 403` production guard on chaos endpoints.

---

## 4. 5-Minute Technical Presentation

- **0:00–0:45 (Problem & Impact):** Campus delivery surges create 3x variance in wait times and rapid food cooling (e.g., ice cream `15m` vs biryani `35m` freshness limits).
- **0:45–2:00 (Backend Engine & Algorithms — Person 1):**
  - FastAPI + `asyncio.Lock`-protected `SimulationEngine` broadcasting full JSON snapshots every `1000ms` over WSS.
  - Logistics stop-graph search (`dijkstra`, `astar_search`, `greedy_best_first_search` in `core/graph_search.py`) paired with OSRM driving polylines (`/route/v1/driving`) and Nominatim geocoding (SQLite-cached, 1 req/s rate-limited).
  - Auto-switching from `A_STAR` to `GREEDY_BEST_FIRST` when active zone orders `>= 4`, while enforcing freshness constraints.
- **2:00–3:15 (Timely Ordering, Reviews & Security — Person 1):**
  - Reverse KOT priority queue (`core/kot_scheduler.py`) separating `1.5m` actual gate handover from `2.5m` contingency buffer (achieving `-2.50m` normal / `+0.33m` 3m-delay / `+0.50m` multi-order accuracy within `±5.0m`).
  - Rolling 48h Kitchen Pulse (`core/reviews.py`) persisted in SQLite (`zestflow_reviews.db`).
  - Production hardening: `X-Customer-Session` ownership auth (`401`/`403`/`404`), `ADMIN_API_KEY` + `CHAOS_ENABLED=false`, strict `FRONTEND_ORIGINS` CORS & WS `1008` origin enforcement.
- **3:15–4:30 (Live Storefront & Map UX — Person 2):**
  - React 19 + TypeScript + Tailwind + Zustand + Zod runtime validation + React-Leaflet animated rider interpolation.
  - Live walk-through of Ordering → Live Tracking → `/pooling` → `/pulse` → `/simulation-lab`.
- **4:30–5:00 (Verification & Business Impact):** `235/235` tests (`88` FE + `147` BE), ₹0 hosting on Vercel Hobby + Render Free, fewer rider miles via pooling, hotter meals via Reverse KOT.

---

## 5. 10-Minute Detailed Demonstration

1. **Minute 0–1 (Context & Storefront):** Problem framing, Swiggy orange-and-white DoorDash-inspired sidebar UX, header search (`GET /search?q=`), campus gate selector, demo catalogue disclosure.
2. **Minute 1–3 (Immediate Delivery & Dynamic ETA):** Place `Chicken Dum Biryani` → `/tracking`. Explain piecewise state machine (`KOT_FIRED_PREPARING` → `RIDER_WAITING_AT_RESTAURANT` → `OUT_FOR_DELIVERY` → `DELIVERED`), OSRM road geometry, Open-Meteo weather multiplier (`1.00x CLEAR`), and simulated `1.5m` gate handover.
3. **Minute 3–5 (Timely Ordering & Reverse KOT):** Demonstrate `Schedule Delivery` synced to `snapshot.sim_time` (`Asia/Kolkata`, `10x`), show Reverse KOT math, and demonstrate authorized cancellation (`X-Customer-Session` `200 OK` vs unauthorized `401`/`403`).
4. **Minute 5–6:30 (Freshness-Constrained Food Pooling):** Place 2 compatible orders to `Boys Hostel Gate 2`, open `/pooling`, explain capacity (`3` orders), zone clustering, and freshness headroom (`min_freshness`).
5. **Minute 6:30–8:00 (Verified Reviews & 48h Kitchen Pulse):** Submit verified `FOOD_ITEM` and `RESTAURANT` reviews on `/orders`, reload `/orders` to prove backend-persisted eligibility lock, inspect `/pulse` showing `Eligible reviews: 2` and exponential decay formula.
6. **Minute 8:00–9:30 (Simulation Lab & Controlled Surge Demo):** Show `/simulation-lab` on live production (note `HTTP 403` security lock on chaos controls); optionally switch to local controlled terminal/UI to show `A_STAR` → `GREEDY_BEST_FIRST` surge switch at `>= 4` orders and traffic injection.
7. **Minute 9:30–10:00 (Architecture, Testing & Impact Summary):** `235/235` tests, single-worker `uvicorn`, ₹0 deployment, and real-world campus scalability roadmap.

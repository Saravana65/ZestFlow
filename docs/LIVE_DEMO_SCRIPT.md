# ZestFlow — Live Demonstration Script & Algorithm Guide

**Target Environment:** `https://zestflow-frontend-lovat.vercel.app` (Backend: `https://zestflow-backend-cz6m.onrender.com`, Simulation Speed: **10x** — 1 real second = 10 simulation seconds, `Asia/Kolkata` `+05:30`).

> **Pre-Demo Warm-Up (2 minutes before judging):** Open `https://zestflow-backend-cz6m.onrender.com/health` in a tab to wake Render Free from 15-minute idle sleep (~30–35s cold start).

---

## Part A — 10-Step Live Demonstration Sequence

| Step | Time | Click / Action | What to Display | Presenter Explanation | Expected Behavior | Fallback |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Homepage & Catalogue** | `0:30` | Open `/`, type `Biryani` in header search, click `/restaurants` | Category strip, 5 campus restaurants, dropdown results | Real Hyderabad/Keesara coordinates, demo catalogue disclosure, live search | `200 OK`, 11 categories, 5 restaurants, dropdown shows restaurant + dishes | Use `/restaurants` inline filter |
| **2. Immediate Order** | `0:45` | Open `Mehfil Biryani` → select `Chicken Dum Biryani` → `Boys Hostel Gate 2` → `Place Order` | Order confirmation card (`ORD_...`, rider `R1`/`R2`, KOT time) | Backend grounds OSRM road route + dish freshness (`35m`) + KPT (`14m`) | `POST /orders/create` returns `201`, rider assigned immediately | Retry if Render waking |
| **3. Live Rider Tracking** | `1:15` | Click `Track Order` (`/tracking/ORD_...`) | Leaflet map, OSRM polyline, moving rider, ETA & freshness bars | Piecewise state machine updates ETA every 1s; `1.5m` gate handover simulated at drop | Rider moves along road; transitions `Preparing` → `Out for Delivery` → `Delivered` (~2 real mins) | Show `/orders` if WS reconnects |
| **4. Timely Ordering** | `0:45` | Return to `Mehfil Biryani` → click `Schedule Delivery` | `10x` simulation clock notice, IST presets, `In 2 hours` button | Frontend uses `snapshot.sim_time` (not `Date.now()`) and crosses midnight IST cleanly | Reverse KOT estimate appears (`Schedule feasible`) | Pick `Tomorrow` preset |
| **5. Reverse KOT & Cancel** | `0:45` | Place scheduled order → open `/scheduled` → click `Cancel Order` | `SCHEDULED_HOLD`, KOT trigger countdown, cancellation dialog | `T_KOT = T_target - (max(KPT, approach) + Transit + 1.5m + 2.5m)`; protected by `X-Customer-Session` | `POST /orders/{id}/cancel` returns `200`; order moves to `Cancelled` tab | Explain via `/orders` |
| **6. Food Pooling** | `0:45` | Place 2 compatible immediate orders (`Mehfil Biryani` → `Boys Hostel Gate 2`) → open `/pooling` | Shared rider (`R1`/`R2`), `Open Slots`, `Min Freshness` bar | Max 3 orders/rider; backend checks zone cluster + freshness headroom before pooling | Both orders share 1 rider; freshness bar stays green | Explain constraint if riders busy |
| **7. Verified Reviews** | `0:45` | On `/orders`, submit Food Item & Restaurant reviews for delivered `ORD_...`, then refresh (`F5`) | Review modal, green `"Reviewed"` badge persisting after reload | Verified-order check via `X-Customer-Session`; stored in SQLite; duplicate reviews blocked (`409`) | `201 Created`, buttons stay locked after `F5` | View `/restaurants/REST_MEHFIL` Reviews tab |
| **8. Kitchen Pulse** | `0:30` | Open `/pulse` | `Eligible reviews: 2`, `48h Live-Pulse Score: 5.00/5`, KPT telemetry | Rolling 48h exponential decay (`6h` half-life) surfaces fresh kitchen issues without fake scores | Matches verified reviews; returns `INSUFFICIENT_DATA` when empty | Explain `INSUFFICIENT_DATA` guard |
| **9. Simulation Lab** | `0:45` | Open `/simulation-lab`, click `Pause` | Live sim clock, `A* Search`, `f(n) = g(n) + h(n)`, weather (`1.00x CLEAR`), `403` alert | Production locks chaos controls (`CHAOS_ENABLED=false`) so public users can't disrupt live demo | `POST /simulation/pause` returns `403`; UI reports restriction cleanly | Run local backend for surge demo |
| **10. Architecture** | `0:30` | Point to DevTools / architecture summary | FastAPI + WSS + OSRM + SQLite + React-Leaflet stack | Single-worker `SimulationEngine`, `235/235` tests, ₹0 hosting | Wrap up cleanly for Q&A | — |

---

## Part B — Accurate Technical Explanation of Algorithms & Strategies

1. **A\* Search (`astar_search` in `backend/core/graph_search.py`):**
   - Operates on the **logistics stop graph** built from OSRM distance/duration matrices between restaurant pickups, campus gates, hostel drop-offs, and rider locations (NOT street-level OSM road-network expansion).
   - Uses an admissible Haversine lower-bound heuristic (`distance / upper_bound_speed_kmh`), with optional `experimental_freshness_penalty_weight` when configured.
2. **Greedy Best-First Search (`greedy_best_first_search` in `backend/core/graph_search.py`):**
   - Expands nodes by heuristic `h(n)` (estimated remaining travel time) to prioritize fast dispatch under heavy load.
3. **Dynamic Algorithm Switching (`SimulationEngine`):**
   - Automatically switches `active_algorithm` from `A_STAR` to `GREEDY_BEST_FIRST` when active orders in a zone reach `GBFS_ORDER_THRESHOLD = 4`, and recovers to `A_STAR` once load drops below 4.
   - *Clarification:* `g_cost` and `h_cost` in WebSocket snapshots reflect piecewise ETA- and freshness-derived heuristic costs over active OSRM routes rather than graph node expansion counts.
4. **Food Pooling Compatibility (`backend/core/pooling.py` & `clustering.py`):**
   - Evaluates candidate batches up to `carrying_capacity = 3` orders per rider, checking pickup/drop proximity, campus zone clustering, added detour delay, and each order's remaining freshness margin.
5. **Freshness Constraints:**
   - Per-dish perishability limits (e.g., ice cream `15m`, biryani `35m`) decrement continuously from `KOT` firing until `DELIVERED` (including gate handover). Orders violating freshness are flagged `freshness_violated = true`.
6. **Reverse KOT Scheduling (`backend/core/kot_scheduler.py` & `timely_ordering.py`):**
   - `T_KOT = T_target - (max(T_KPT, T_approach) + T_transit + T_handover + T_buffer)` with `T_handover = 1.5m` (simulated at `DROP`) and `T_buffer = 2.5m` contingency cushion, targeting `±5.0m` punctuality.
7. **Time-Decayed Kitchen Pulse (`backend/core/reviews.py`):**
   - Rolling 48-hour window with exponential decay `S_live = sum(r_i * exp(-lambda * age_i)) / sum(exp(-lambda * age_i))`, where `lambda = ln(2) / 6.0` hours.
8. **State-Dependent ETA (`backend/core/dynamic_eta.py` & `sim/state_machine.py`):**
   - Recomputes remaining prep + approach + remaining route segments × traffic/weather multipliers + `handover_remaining_mins` every 1-second tick so kitchen delays never freeze ETA.
9. **OSRM Routing (`backend/agents/routing_provider.py`):**
   - External Open Source Routing Machine (`/route/v1/driving/...?geometries=geojson&overview=full`) provides road-following waypoints, converted from `[lon, lat]` to Leaflet `[lat, lon]` and cached in SQLite.

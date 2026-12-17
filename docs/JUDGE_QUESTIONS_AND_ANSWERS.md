# ZestFlow — Judge Questions & Answers (32 Q&As)

### Innovation & Comparison
1. **What makes ZestFlow different from Swiggy/Zomato?**  
   Conventional platforms optimize immediate dispatch ("ASAP"). ZestFlow is built for predictable campus schedules using **Reverse KOT Timely Ordering**, **Freshness-Constrained Pooling** (A* / GBFS mode switching), and a **48-Hour Exponentially Decayed Kitchen Live-Pulse**.
2. **Why is Timely Ordering important on a campus?**  
   Students have fixed class breaks. Firing KOT too early leaves food sitting cold; firing too late misses the break. Reverse KOT aligns kitchen readiness, rider approach, and gate handover to hit `±5` minutes of `target_time`.
3. **Why not just hold cooked food until `target_time`?**  
   Holding cooked food degrades temperature and crispness. ZestFlow delays *kitchen firing* (`SCHEDULED_HOLD`), not food pickup.

### Algorithms & Routing
4. **How is A\* Search actually implemented?**  
   `astar_search` in `backend/core/graph_search.py` runs over a **logistics stop graph** (built from OSRM travel-time/distance matrices across pickups, gates, and riders) using an admissible Haversine lower-bound heuristic.
5. **Does ZestFlow do street-level OSM road-network graph expansion?**  
   No—we explicitly distinguish our architecture: street-level road geometry and turn-by-turn durations come from **OSRM**, while `dijkstra`, `astar_search`, and `greedy_best_first_search` operate on the logistics stop graph.
6. **When and why does ZestFlow switch to Greedy Best-First Search (GBFS)?**  
   When active orders in a campus zone reach `GBFS_ORDER_THRESHOLD = 4`, `SimulationEngine` switches `active_algorithm` from `A_STAR` to `GREEDY_BEST_FIRST` to prioritize heuristic `h(n)` (fastest remaining delivery) during demand surges, recovering to `A_STAR` once load drops below 4.
7. **What do `g_cost` and `h_cost` in the WebSocket snapshot represent?**  
   They are piecewise ETA- and freshness-derived heuristic costs over the active route (`backend/core/dynamic_eta.py`), not street-level graph expansion counts.
8. **How is Dijkstra used?**  
   `dijkstra` in `core/graph_search.py` serves as the zero-heuristic shortest-path baseline on the logistics stop graph for algorithm comparison and testing.
9. **What happens if OSRM is unreachable?**  
   `routing_provider.py` caches responses in SQLite (`zestflow_cache.db`) and falls back safely in demo mode rather than crashing; in strict `demo_mode=False`, missing coordinates raise domain validation errors rather than faking road routes.

### Food Freshness & Pooling
10. **How are freshness limits determined?**  
    Each dish has a perishability limit (e.g., `15m` ice cream, `25m` dosa/shawarma, `35m` biryani) via the catalogue / `FoodIntelligence` / Gemini grounding fallback.
11. **How does Food Pooling prevent soggy or melted food?**  
    `core/pooling.py` enforces a max capacity of `3` orders/rider and rejects any candidate batch whose added detour causes any order's `freshness_remaining_mins` to drop below threshold.
12. **How are campus drop-offs clustered?**  
    `core/clustering.py` groups orders by campus zone (`ZONE_HOSTEL_NORTH`, etc.) and Haversine gate proximity so a single rider serves nearby hostel gates efficiently.

### Scheduling & Dynamic ETA
13. **How does Reverse KOT handle kitchen or traffic delays?**  
    `T_KOT = T_target - (max(KPT, approach) + Transit + 1.5m Handover + 2.5m Buffer)`. Once KOT fires, the 1-second piecewise ETA engine continuously recalculates remaining prep + road segment durations × traffic/weather multipliers.
14. **Why did you separate the 1.5m gate handover from the 2.5m contingency buffer?**  
    Because `1.5m` is an actual physical service duration at the hostel gate (now simulated at `DROP` before `DELIVERED`), whereas `2.5m` is a true contingency cushion centered inside the `±5m` punctuality window.
15. **What were your measured punctuality deviations?**  
    In `test_phase10a5a_pulse_timely_surge.py`: `-2.50m` (normal), `-2.50m` (2.5x moderate traffic), `+0.33m` (+3m kitchen delay), `-2.50m` (early arrival), `+0.50m` & `-1.00m` (multi-scheduled)—all within `±5.0m`—while severe `+10m` delay accurately reported `+7.33m` (late).
16. **Why does the simulation run at 10x speed?**  
    So a 20–30 minute delivery lifecycle can be demonstrated live in 2–3 real minutes, with the frontend reading WebSocket `snapshot.sim_time` (`Asia/Kolkata`) as the authoritative clock.

### Kitchen Pulse & Reviews
17. **How is Kitchen Pulse calculated?**  
    `S_live = sum(r_i * exp(-lambda * age_i)) / sum(exp(-lambda * age_i))` over a rolling 48-hour window with a 6-hour half-life (`lambda = ln(2)/6`), weighing recent kitchen performance more heavily than yesterday's.
18. **What happens when a restaurant has no recent reviews?**  
    It returns `INSUFFICIENT_DATA` (`null` score) and the UI displays `"Not enough recent feedback"`—never fabricating ratings.
19. **How do you prevent fake or duplicate reviews?**  
    Only `DELIVERED` orders matching the caller's `X-Customer-Session` (or review token) can submit 1 `FOOD_ITEM` + 1 `RESTAURANT` review (`409` on duplicate), with spam/duplicate-text guards in `review_integrity.py` and persistence in SQLite.

### Security & Production Architecture
20. **How do you prevent users from cancelling other people's orders?**  
    `POST /orders/{id}/cancel` and `POST /scheduling/cancel` enforce constant-time `hmac.compare_digest` matching on `X-Customer-Session` (`401` missing/blank, `403` mismatch/legacy unowned, `404` unknown) before idempotency checks.
21. **Are `customer_session_id` or `ADMIN_API_KEY` ever exposed to the browser?**  
    No. `customer_session_id` is stripped from all public `GET /orders` and WebSocket payloads, and `ADMIN_API_KEY` lives only in Render's server environment.
22. **How are Simulation Lab chaos controls secured in production?**  
    `CHAOS_ENABLED=false` in production causes `/simulation/start|pause|reset`, `/chaos/*`, and WS `"RESET"` to reject with `403`. When enabled for operator demos, `X-Admin-Key` is required.
23. **How are CORS and WebSocket origins enforced?**  
    `FRONTEND_ORIGINS` explicitly lists `https://zestflow-frontend-lovat.vercel.app` and `http://localhost:5173` (no `*` wildcard). Unauthorized WS origins are closed with `1008`.
24. **How do you prevent oversized payload DoS?**  
    Middleware enforces `MAX_REQUEST_BODY_BYTES=262144` (256 KiB → HTTP `413`).

### Deployment, Scalability & Business Feasibility
25. **Why is the backend deployed with `--workers 1`?**  
    `SimulationEngine` holds active orders, riders, and WebSocket broadcast state in process memory; multi-worker processes would split simulation state.
26. **How would you scale ZestFlow beyond a single campus?**  
    Partition `SimulationEngine` by campus/zone shard backed by Redis pub/sub for WebSockets and PostgreSQL/PostGIS for persistent orders and reviews.
27. **Why did you keep SQLite for the hackathon?**  
    Zero cost, zero external DB latency, and `235/235` verified tests; reviews/cache/schedules persist across local restarts in `backend/data/*.db`.
28. **What are the known Render Free limitations?**  
    15-minute idle spin-down (~30–35s cold start) and ephemeral container disk (SQLite resets on spin-down/redeploy).
29. **What is the total hosting cost?**  
    **₹0 / $0** (Vercel Hobby + Render Free + free OpenStreetMap/OSRM/Open-Meteo APIs).
30. **What if Gemini or TomTom APIs hit quota or have no key?**  
    Both are feature-flagged (`GEMINI_ENABLED=false`, `TOMTOM_ENABLED=false` in free production) with domain-aware fallbacks and budget guards so paid usage is never triggered.
31. **How is the frontend protected against stale or broken backend responses?**  
    Every REST response and WebSocket snapshot is validated at runtime with **Zod** schemas (`src/schemas/`), and the WS client auto-reconnects with exponential backoff.
32. **What would you build next after the hackathon?**  
    Persistent PostgreSQL storage (Neon/Supabase free tier), real rider mobile GPS ingestion, and multi-zone Redis-backed WebSocket fan-out.

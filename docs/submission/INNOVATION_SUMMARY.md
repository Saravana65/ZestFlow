# ZestFlow — Innovation & Algorithm Summary

This document details ZestFlow's six primary innovations based strictly on verified repository implementations (`integration/production`, release `251f615`).

---

## 1. Timely Ordering
- **Existing Problem:** Conventional apps only support immediate dispatch or coarse time windows, causing food to arrive while students are in lectures.
- **Proposed Approach:** Customer selects an exact future `target_time` (`Asia/Kolkata`) synced to the authoritative simulation clock (`snapshot.sim_time`).
- **Actual Implementation:** `backend/core/timely_ordering.py` (`TimelyOrderingEngine`) + `frontend/src/utils/scheduling.ts` (`defaultScheduleSelection`).
- **Mathematical Foundation:** Validates `target_dt > sim_clock` and checks feasibility against minimum physical fulfillment time (`max(KPT, approach) + transit + handover`).
- **Verified Results:** Live production `ORD_104` scheduled `+25m` ahead progressed cleanly to `DELIVERED` with `25.7m / 30.0m` freshness.
- **Benefits & Limitations:** Eliminates guesswork; requires frontend/backend agreement on `10x` simulation clock (`snapshot.sim_time`).

## 2. Reverse KOT Scheduling
- **Existing Problem:** Firing Kitchen Order Tickets immediately for advance orders leaves cooked food cooling on counters.
- **Proposed Approach:** Hold orders in `SCHEDULED_HOLD` and fire KOT backwards from `target_time`.
- **Actual Implementation:** `backend/core/kot_scheduler.py` (`KOTScheduler`) + `SimulationEngine` (`1.5m` simulated gate handover at `DROP`).
- **Mathematical Foundation:**
  $$T_{\text{KOT}} = T_{\text{target}} - \left[\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + 1.5\text{m}_{\text{handover}} + 2.5\text{m}_{\text{buffer}}\right]$$
- **Verified Results:** Local controlled scenarios achieved `-2.50m` (normal), `-2.50m` (`2.5x` traffic), `+0.33m` (`+3m` KPT), `-2.50m` (early), `+0.50m` & `-1.00m` (multi-scheduled) within `±5.0m`, while `+10m` severe delay accurately reported `+7.33m` (late).
- **Benefits & Limitations:** Keeps food hot without artificial holding; severe disruptions beyond `2.5m` buffer still cause late arrivals.

## 3. Freshness-Constrained Food Pooling
- **Existing Problem:** Naive multi-order batching degrades temperature-sensitive dishes.
- **Proposed Approach:** Batch up to `3` compatible orders per rider only when every dish retains positive freshness headroom.
- **Actual Implementation:** `backend/core/pooling.py` + `backend/core/clustering.py` + `/pooling/eligible`.
- **Algorithmic Foundation:** Evaluates campus zone proximity, remaining rider capacity (`<= 3`), detour delay, and per-dish perishability limits (`15m` ice cream, `25m` dosa, `35m` biryani).
- **Verified Results:** Live production `ORD_108` + `ORD_109` pooled onto rider `R2` (`1` open slot, `30.0m` min freshness).
- **Benefits & Limitations:** Reduces rider trips without sacrificing food quality; pooling only occurs when compatible active orders overlap.

## 4. Dynamic A\* and GBFS Decision Strategies
- **Existing Problem:** Fixed routing priorities struggle under sudden campus lunch surges.
- **Proposed Approach:** Use balanced `A*` under normal load and switch to `Greedy Best-First Search` during zone surges (`>= 4` active orders).
- **Actual Implementation:** `backend/core/graph_search.py` (`dijkstra`, `astar_search`, `greedy_best_first_search`) + `SimulationEngine._update_active_algorithm`.
- **Important Distinction:** Graph search operates on the **logistics stop graph** (OSRM travel-time/distance matrices across pickups, gates, and riders), whereas street-level road geometry comes from **OSRM** (`/route/v1/driving`). Snapshot `g_cost` and `h_cost` represent piecewise ETA and freshness costs over active routes.
- **Verified Results:** Local `test_gbfs_surge_switch_and_recovery_to_astar` verified `A_STAR` → `GREEDY_BEST_FIRST` at 4 orders and recovery to `A_STAR`.
- **Benefits & Limitations:** Adapts dispatch priority under load; not a street-level OSM road-network router.

## 5. Time-Decayed Kitchen Pulse
- **Existing Problem:** Static lifetime averages hide active kitchen delays.
- **Proposed Approach:** Weight verified delivery reviews over a rolling 48-hour window using exponential decay.
- **Actual Implementation:** `backend/core/reviews.py` + `backend/database/review_repository.py` (`zestflow_reviews.db`).
- **Mathematical Foundation:**
  $$S_{\text{live}} = \frac{\sum r_i \cdot e^{-\lambda \cdot \text{age}_i}}{\sum e^{-\lambda \cdot \text{age}_i}}, \quad \lambda = \frac{\ln(2)}{6.0\text{ hours}}$$
- **Verified Results:** Live production `/pulse` showed `Eligible reviews: 2`, `5.00/5` immediately after verified `FOOD_ITEM` and `RESTAURANT` reviews, and `INSUFFICIENT_DATA` when empty.
- **Benefits & Limitations:** Honest, tamper-resistant (`X-Customer-Session`, `409` duplicate guard); resets on Render Free spin-down due to ephemeral SQLite disk.

## 6. Real-Time Logistics Simulation
- **Existing Problem:** Static ETAs freeze when kitchens or traffic slow down.
- **Proposed Approach:** Event-driven 1s WebSocket loop recomputing piecewise ETA, rider coordinates, and freshness every tick.
- **Actual Implementation:** `backend/sim/state_machine.py` + `backend/core/dynamic_eta.py` + `frontend/src/features/map/DeliveryMap.tsx`.
- **Verified Results:** Live `1000ms` WSS snapshots verified on production (`36`-waypoint OSRM polylines, Open-Meteo `1.00x CLEAR`, `0` console/CORS errors).
- **Benefits & Limitations:** Transparent live observability; single-worker (`--workers 1`) in-memory engine bounds horizontal scaling without Redis sharding.

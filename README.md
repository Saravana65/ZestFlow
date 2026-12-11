# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap Nominatim**, **OSRM**, **aiosqlite**, and **WebSockets** (paired with an independently developed **React-Leaflet** frontend).

---

## Implementation Status (Phase 3)

### Implemented & Verified
- **Weighted Directed Graph (`backend/core/graph.py`):** `DirectedWeightedGraph` with `[lat, lon]` nodes, directed weighted edges (distance in m, base duration in s, traffic multipliers, availability blocking), adjacency lists, node/edge mutation, and polyline stitching.
- **Dual Graph Construction (`backend/core/graph_builder.py`):**
  - *Logistics Stop Graph:* Built from OSRM Table API matrices between pickups, campus gates, and drop-offs (omitting unreachable `null` entries; no straight-line fabrication).
  - *Road-Network Graph:* Built from permitted OpenStreetMap JSON road extracts (`highway`, `oneway`, `junction=roundabout`) preserving street intersections and alternative corridors.
- **Manual `heapq` Graph Search Algorithms (`backend/core/graph_search.py`):**
  - **Dijkstra:** Shortest travel-time baseline rejecting negative edge costs and enforcing hard freshness deadlines.
  - **A\* ($f(n) = g(n) + h(n)$):** Uses travel-time in minutes for `g(n)` and an admissible Haversine / upper-bound-speed travel-time lower bound in minutes for `h(n)`, with deterministic tie-breaking, node reopening, zero-heuristic fallback when upper-bound speed cannot be established, and hard freshness pruning.
  - **Greedy Best-First Search ($f(n) = h(n)$):** Heuristic-ordered search with reachability and traffic-aware freshness feasibility checks.
- **Automatic Algorithm Dispatcher (`backend/core/dispatcher.py`):** Configurable threshold (`GBFS_ORDER_THRESHOLD=4`): runs `A_STAR` for `< 4` active orders and `GREEDY_BEST_FIRST` for `>= 4` active orders, falling back to `A_STAR` if GBFS yields a freshness-infeasible path.
- **Freshness-Aware Routing & Pooling Guard (`backend/core/heuristics.py`, `backend/sim/state_machine.py`):** Enforces freshness deadlines starting at `food_ready_time` (post-ready restaurant wait + transport time). Fixed `POST /chaos/spawn-pool-order` so restrictive dishes (e.g. ice cream at 8 min) retain short freshness limits and are never forced into pooling.
- **Dynamic Traffic Rerouting (`POST /chaos/traffic`):** Validates `rider_id`, `route_version`, and `segment_index`, updates graph edge weights, reroutes from the next reachable waypoint without teleporting when an alternative road path exists (incrementing `route_version`), and honestly retains the current route with updated ETA when no alternative exists.
- **Benchmark Suite (`backend/core/benchmark.py`):** Compares Dijkstra, A*, and GBFS across 7 scenarios (normal traffic, heavy congestion, alternative routes, blocked road, unreachable destination, 4+ active orders, restrictive freshness).

### Measured Benchmark Snapshot (`core/benchmark.py`)

| Scenario | Algorithm | Path Found | Feasible | Cost (mins) | Explored | Ratio vs Dijkstra |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `1_normal_traffic` | `DIJKSTRA` / `A_STAR` | Yes | Yes | 5.00 | 7 / 7 | 1.00 |
| `1_normal_traffic` | `GREEDY_BEST_FIRST` | Yes | Yes | 7.00 | 4 | 1.40 |
| `2_heavy_congestion` | `DIJKSTRA` / `A_STAR` | Yes | Yes | 5.40 | 7 / 6 | 1.00 |
| `3_alternative_routes` | `DIJKSTRA` / `A_STAR` | Yes | Yes | 5.40 | 6 / 5 | 1.00 |
| `4_blocked_road` | `DIJKSTRA` / `A_STAR` | Yes | Yes | 5.40 | 7 / 6 | 1.00 |
| `5_unreachable_destination` | All 3 | No | No | 0.00 | 7 | — |
| `7_restrictive_freshness` (5.5m) | `A_STAR` | Yes | Yes | 5.40 | 6 | 1.00 |
| `7_restrictive_freshness` (5.5m) | `GREEDY_BEST_FIRST` | No | No (viol 1.5m) | 7.00 | 4 | — |

### Current Limitations & Planned (Phase 4)
- **Street-Level Rerouting:** Without a loaded OSM road-network extract (`SimulationEngine(road_graph=...)`), a single OSRM polyline is treated honestly as a corridor (`street_rerouting_supported=False`) rather than fabricating intersections.
- **KPT, Freshness & Reviews:** Dish prep/freshness values remain simulation estimates (`is_estimate=True`), and `live_pulse_score: null` / `review_tags: []` remain unimplemented until Gemini Search Grounding & Live-Pulse reviews in Phase 4.
- **Multi-Order Pooling:** Provisional pooling checks pickup/drop proximity and batch freshness feasibility; full multi-order pickup-and-delivery VRP optimization belongs to Phase 4.

---

## Running & Testing Locally

```bash
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --port 8000
```

Run the full Phase 1–3 automated test suite (`46` tests):
```bash
cd backend
python -m pytest -v
```

Run the 7-scenario algorithm benchmark:
```bash
cd backend
python -c "from core.benchmark import run_benchmark_suite; print('\n'.join(str(r) for r in run_benchmark_suite()))"
```

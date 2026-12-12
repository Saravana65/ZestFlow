# ZestFlow — Performance, Profiling & Load Testing Report (Phase 10)

## 1. Optimization Applied (`PoolingEngine.evaluate_order_pooling`)
- **Bottleneck Identified During Load Testing:** Under 50–100 concurrent order bursts, `PoolingEngine.evaluate_order_pooling` evaluated multi-stop OSRM/Haversine optimization across **every** active rider (`O(R)` matrix & permutation checks per order inside `engine.lock`).
- **Optimization Implemented (`backend/core/pooling.py`):** Pre-filters and ranks active non-full riders by Haversine distance to the new restaurant pickup and bounds full multi-stop `MultiStopRouteOptimizer` evaluation to the **top-5 nearest compatible riders** (`ranked_riders[:5]`), preserving strict freshness & capacity checks.
- **Database Optimization:** Enabled `PRAGMA journal_mode=WAL`, `PRAGMA synchronous=NORMAL`, `PRAGMA busy_timeout=5000`, and composite indexes across `zestflow_cache.db`, `zestflow_reviews.db`, and `zestflow_schedules.db`.

---

## 2. Concurrent Load & Stress Waves (`python -m core.load_test`)
Executed against `main.app` via `httpx.ASGITransport` with mocked Nominatim/OSRM providers (and `default_rider_slot_capacity=200` to measure throughput without triggering the 15-order campus slot cap; default `15` cap separately verified to return clean `HTTP 409`).

| Concurrent Users | Requests | Errors | Throughput (req/s) | Avg Latency | Median (P50) | P95 Latency | P99 Latency | RSS Memory | CPU % |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | 10 | 0 (`0.0%`) | `42.78 req/s` | `135.39 ms` | `150.12 ms` | `229.96 ms` | `229.96 ms` | `93.38 MB` (`+1.97`) | `74.4%` |
| **25** | 25 | 0 (`0.0%`) | `61.11 req/s` | `232.72 ms` | `255.84 ms` | `396.66 ms` | `399.41 ms` | `94.35 MB` (`+0.97`) | `71.5%` |
| **50** | 50 | 0 (`0.0%`) | `55.02 req/s` | `540.67 ms` | `572.69 ms` | `882.09 ms` | `889.01 ms` | `96.18 MB` (`+1.83`) | `85.0%` |
| **100** | 100 | 0 (`0.0%`) | `56.26 req/s` | `1057.62 ms` | `1111.33 ms` | `1714.76 ms` | `1732.21 ms` | `98.88 MB` (`+2.70`) | `93.1%` |

- **25-Client WebSocket Broadcast Consistency (`WS_25_CLIENTS_CONSISTENT`):** `True` (`25/25` subscribers received `10/10` frames cleanly).
- **SQLite Cache Stats During Load Run:** `hits=605`, `misses=403`, `deduplicated=155`, `expirations=0`.

---

## 3. `cProfile` Hotspot Summary (25-User Burst + 10 Simulation Ticks)
- Total traced calls: `255,699` calls in `0.691s`.
- Top internal CPU time: asyncio `_overlapped` I/O (`0.094s`), event loop `_run_once` (`0.030s`), `compute_order_eta` (`0.015s` across 410 calls), `pydantic_core` validation (`0.014s` across 1,216 calls), `haversine_km` (`0.011s` across 1,860 calls).

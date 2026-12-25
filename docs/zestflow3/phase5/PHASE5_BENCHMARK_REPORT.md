# ZestFlow 3.0 — Phase 5 Batching & OR-Tools Benchmark Report

**Environment:** GitHub Codespaces `shiny-halibut-x5qpjw9j57jv296q6` (`Debian 12`, `2` vCPUs, `7.8 GiB` RAM, `Python 3.12.11`, `OR-Tools 9.15.6755`, `trials=3`, seeds `200..202`, `time_limit=1.5s`).

## Measured Results (`backend/scripts/benchmark_batching.py`)

| Workload | Strategy | Assigned | Routes | Avg Ord/Rt | Total Dist (m) | Total Dur (m) | Median / P95 (ms) | Peak Mem (KiB) |
|---|---|---:|---:|---:|---:|---:|---|---:|
| `10 / 3` | `INDEPENDENT` | 3.0/10 | 3.0 | 1.00 | 7,859.6 | 31.9 | 0.9 / 1.1 | 17.4 |
| `10 / 3` | `GREEDY_BATCHING` | 7.7/10 | 3.0 | 2.56 | 20,768.2 | 77.2 | 4.4 / 4.6 | 17.9 |
| `10 / 3` | `OR_TOOLS_VRP` | **8.7/10** | 2.7 | 3.22 | **10,833.2** | **57.6** | 1511.3 / 1636.0 | 3095.2 |
| `10 / 3` | `HYBRID_DBSCAN_VRP` | **8.7/10** | 2.7 | 3.22 | **10,833.2** | **57.6** | 1510.6 / 1510.9 | 53.1 |
| `25 / 5` | `INDEPENDENT` | 5.0/25 | 5.0 | 1.00 | 11,216.7 | 47.9 | 1.9 / 2.0 | 25.0 |
| `25 / 5` | `GREEDY_BATCHING` | 14.7/25 | 5.0 | 2.93 | 43,465.6 | 155.4 | 19.9 / 22.3 | 29.0 |
| `25 / 5` | `OR_TOOLS_VRP` | 10.7/25 | 2.7 | 4.00 | 11,149.7 | 64.6 | 1541.8 / 1542.1 | 194.8 |
| `50 / 10` | `INDEPENDENT` | 10.0/50 | 10.0 | 1.00 | 23,713.3 | 99.6 | 6.8 / 6.9 | 49.2 |
| `50 / 10` | `GREEDY_BATCHING` | 30.7/50 | 10.0 | 3.07 | 82,331.3 | 305.6 | 104.2 / 109.4 | 57.8 |
| `50 / 10` | `OR_TOOLS_VRP` | **30.7/50** | **7.7** | **4.00** | **33,221.8** | **189.0** | 1712.7 / 1714.2 | 685.1 |
| `100 / 20` | `INDEPENDENT` | 20.0/100 | 20.0 | 1.00 | 44,263.2 | 197.0 | 22.7 / 22.9 | 94.5 |
| `100 / 20` | `GREEDY_BATCHING` | 61.3/100 | 20.0 | 3.07 | 178,044.4 | 643.7 | 355.4 / 376.9 | 114.9 |
| `100 / 20` | `OR_TOOLS_VRP` | 60.0/100 | 15.3 | 3.91 | **62,824.4** | **360.2** | 2334.3 / 2340.0 | 2550.6 |
| `100 / 20` | `HYBRID_DBSCAN_VRP` | **65.3/100** | 16.3 | **4.00** | 72,822.4 | 402.5 | 2536.9 / 2537.6 | 2561.2 |

*Key Observation:* At identical service level on `50 / 10` (`30.7/50` orders assigned), `OR_TOOLS_VRP` reduces total travel distance from `82,331.3m` to `33,221.8m` and total duration from `305.6m` to `189.0m` using `7.7` routes instead of `10.0`. Solver returns heuristic feasible solutions bounded by `time_limit_seconds` (`GUIDED_LOCAL_SEARCH`), not proven global optima.

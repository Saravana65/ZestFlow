# ZestFlow — Final Benchmark Results (Phase 10)

All values below are directly measured from `python -m core.phase10_benchmarks`, `python -m core.scheduling_benchmark`, `python -m core.review_benchmark`, and `python -m core.environment_benchmark`.

---

## 1. Routing Algorithms (`core.benchmark` & `core.phase10_benchmarks`)

### A. Campus Multi-Path Road Test Network (`build_campus_benchmark_graph`, synthetic test graph)
| Scenario | Algorithm | Path Found | Feasible | Nodes Explored | Cost (mins) | Ratio vs Dijkstra | Exec Time |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1_normal_traffic** | `DIJKSTRA` / `A_STAR` / `GBFS` | Yes / Yes / Yes | Yes / Yes / Yes | `7` / `7` / `4` | `5.0` / `5.0` / `7.0` | `1.0` / `1.0` / `1.4` | `0.051` / `0.093` / `0.040 ms` |
| **2_heavy_congestion** | `DIJKSTRA` / `A_STAR` / `GBFS` | Yes / Yes / Yes | Yes / Yes / Yes | `7` / `6` / `4` | `5.4` / `5.4` / `7.0` | `1.0` / `1.0` / `1.296` | `0.025` / `0.048` / `0.031 ms` |
| **4_blocked_road** | `DIJKSTRA` / `A_STAR` / `GBFS` | Yes / Yes / Yes | Yes / Yes / Yes | `7` / `6` / `4` | `5.4` / `5.4` / `7.0` | `1.0` / `1.0` / `1.296` | `0.023` / `0.042` / `0.030 ms` |
| **5_unreachable_destination** | `DIJKSTRA` / `A_STAR` / `GBFS` | No / No / No | No | `7` / `7` / `7` | `0.0` | `—` | `0.025` / `0.051` / `0.039 ms` |
| **7_restrictive_freshness** | `DIJKSTRA` / `A_STAR` / `GBFS` | Yes / Yes / **No** | Yes / Yes / **No** | `7` / `6` / `4` | `5.4` / `5.4` / `7.0` | `1.0` / `1.0` / `—` | `0.023` / `0.046` / `0.029 ms` |

### B. Synthetic Grid Scaling (`16` / `64` / `144` nodes, `tracemalloc` peak memory)
| Grid Size | Algorithm | Explored | Cost (mins) | Ratio vs Dijkstra | Exec Time | Peak Memory |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| `16` nodes | `DIJKSTRA` / `A_STAR` / `GBFS` | `16` / `16` / `7` | `4.05` / `4.05` / `4.88` | `1.0` / `1.0` / `1.206` | `0.30` / `0.57` / `0.12 ms` | `2.87` / `2.79` / `2.20 KB` |
| `64` nodes | `DIJKSTRA` / `A_STAR` / `GBFS` | `64` / `64` / `15` | `9.45` / `9.45` / `11.51` | `1.0` / `1.0` / `1.219` | `0.49` / `2.51` / `0.45 ms` | `5.66` / `4.77` / `2.82 KB` |
| `144` nodes | `DIJKSTRA` / `A_STAR` / `GBFS` | `144` / `144` / `23` | `15.00` / `15.00` / `17.91` | `1.0` / `1.0` / `1.194` | `1.66` / `4.60` / `0.55 ms` | `14.21` / `9.94` / `5.38 KB` |

*(Note: `A_STAR` expands all nodes here because its admissible lower-bound heuristic uses `60 km/h` vs `25–28 km/h` grid edge speeds, guaranteeing `1.0` optimality; `GBFS` explores up to `6.3x` fewer nodes at a `19–22%` cost overhead.)*

---

## 2. Intelligent Pooling Scaling (`2` to `100` Orders, Simulated Cost Model)
Simulated cost model (`CostModelConfig`): fixed base dispatch INR `25` + INR `8/km` + INR `0.5/min` + detour/waiting penalties (illustrative simulation model, not Swiggy pricing).

| Orders | Riders (Ind -> Pooled) | Distance (Ind -> Pooled) | Reduction | Avg ETA | Max Delay | Freshness Violations | Util (Ord/Rider) | Sim Cost (INR) | Sim Savings | Wall Time |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **2** | `2 -> 1` | `1.269 -> 0.838 km` | `33.96%` | `7.67m` | `0.17m` | `0` | `2.00` | `67.73 -> 40.66` | `INR 27.07` | `1.62 ms` |
| **5** | `5 -> 2` | `3.544 -> 2.159 km` | `39.08%` | `10.16m` | `2.29m` | `0` | `2.50` | `174.77 -> 92.82` | `INR 81.95` | `6.17 ms` |
| **10** | `10 -> 4` | `7.525 -> 4.065 km` | `45.98%` | `9.92m` | `2.40m` | `0` | `2.50` | `353.59 -> 182.36` | `INR 171.23` | `7.53 ms` |
| **20** | `20 -> 7` | `14.919 -> 7.767 km` | `47.94%` | `10.16m` | `2.40m` | `0` | `2.86` | `707.97 -> 339.31` | `INR 368.66` | `16.73 ms` |
| **50** | `50 -> 17` | `37.669 -> 18.985 km` | `49.60%` | `10.06m` | `2.40m` | `0` | `2.94` | `1772.37 -> 831.07` | `INR 941.30` | `47.73 ms` |
| **100** | `100 -> 34` | `75.775 -> 37.718 km` | `50.22%` | `10.12m` | `2.40m` | `0` | `2.94` | `3550.79 -> 1661.66` | `INR 1889.13` | `91.76 ms` |

---

## 3. Timely Ordering & Live-Pulse Benchmarks
- **Timely Ordering (`core.scheduling_benchmark`):** `100%` on-time on normal/pooled/traffic-shifted/freshness-mix schedules (`9/10` pooled across 4 riders in Scenario B); Kitchen Capacity Overload (`cap=4, req=6`) cleanly rejected `2` requests with alternative slots; Kitchen Delay (`12m` post-KOT) dropped Scenario E on-time to `0.0%` (`ETA 12.02 -> 24.02m`) honestly.
- **Live-Pulse (`core.review_benchmark`, synthetic review fixtures):** Rapidly reflected recent negatives (`lifetime=3.70` vs `live_pulse=1.74`), recent positives (`lifetime=3.325` vs `live_pulse=4.91`), and returned `live_pulse=None`, `tags=[]` when all reviews were stale (`>48h`).

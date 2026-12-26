# Fleet Scalability Report

## 1. Measured Fleet Scaling Results
Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`fleet_scaling`).

| Workload | Strategy | Orders Generated | Orders Delivered | Eligible Completion | Events Processed | Events/sec | Wall Clock (ms) | Peak Memory (KiB) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `small_100` | `STRATEGY_G_ADAPTIVE` | 113 | 77 | 0.7064 | 464 | 44.9 | 10,325.092 | 11,836.40 |
| `medium_500` | `STRATEGY_G_ADAPTIVE` | 522 | 408 | 0.8111 | 2,145 | 59.0 | 36,381.698 | 1,713.29 |
| `large_1000` | `STRATEGY_C_HUNGARIAN` | 1,008 | 942 | 0.9652 | 4,915 | 55.3 | 88,902.358 | 1,220.82 |
| `very_large_5000` | `STRATEGY_C_HUNGARIAN` | 5,006 | 3,004 | 0.6209 | 19,046 | 2.2 | 8,819,886.662 | 6,424.95 |
| `stress_10000` | `BASELINE_B_NEAREST` | 10,076 | 6,140 | 0.6285 | 38,622 | 6,163.4 | 6,266.362 | 8,729.62 |

## 2. Scaling Observations & Bounded Capacity
- **10,000-order stress workload:** `BASELINE_B_NEAREST` processed `38,622` events in `6.27s` (`6,163.4` events/s) using `8,729.62 KiB` peak Python memory.
- **Hungarian bottleneck at 5,000 orders:** `STRATEGY_C_HUNGARIAN` required `8,819.89s` (~2.45 hours, `2.2` events/s) because pure-Python `hungarian_solve` scales as $O(N^3)$ across repeated dispatch ticks.
- **Adaptive VRP cost at 100–500 orders:** `STRATEGY_G_ADAPTIVE` spends ~75% of wall time in `_solve_ortools_vrp` (verified via `cProfile` on `medium_500`).
- **25,000 / 50,000 orders:** Deferred to protect the 2-vCPU free-tier Codespace quota once the 5,000-order Hungarian wall-time limit was observed.

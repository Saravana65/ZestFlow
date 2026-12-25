# ZestFlow 3.0 — Phase 4 Allocation Benchmark Report

**Environment:** GitHub Codespaces `shiny-halibut-x5qpjw9j57jv296q6` (`Debian 12`, `2` vCPUs, `7.8 GiB` RAM, `Python 3.12.11`, `trials=5`, seeds `100..104`).

## Measured Results (`backend/scripts/benchmark_allocation.py`)

| Scenario | Strategy | Mean Cost | Mean Pickup (m) | Jain's Fairness | Matrix Med (ms) | Solver Med / P95 (ms) | Peak Mem (KiB) |
|---|---|---:|---:|---:|---:|---|---:|
| `5 x 5` | `FIRST_AVAILABLE` | 2.01 | 52.0 | 0.8419 | 2.75 | 0.04 / 0.04 | 23.8 |
| `5 x 5` | `NEAREST_AVAILABLE` | 1.29 | 33.0 | 0.8419 | 2.74 | 0.06 / 0.07 | 18.0 |
| `5 x 5` | `GREEDY_MIN_COST` | 1.20 | 29.9 | 0.8419 | 2.84 | 0.18 / 0.24 | 22.2 |
| `5 x 5` | `HUNGARIAN` | **1.20** | **29.9** | 0.8419 | 2.76 | 0.50 / 1.20 | 17.6 |
| `10 x 10` | `GREEDY_MIN_COST` | 2.97 | 70.5 | 0.8372 | 7.51 | 0.29 / 0.39 | 59.2 |
| `10 x 10` | `HUNGARIAN` | **2.49** | **62.4** | 0.8372 | 6.65 | 1.31 / 1.56 | 48.7 |
| `25 x 25` | `GREEDY_MIN_COST` | 6.37 | 130.4 | 0.8189 | 42.23 | 1.15 / 1.74 | 298.7 |
| `25 x 25` | `HUNGARIAN` | **5.35** | **108.7** | 0.8189 | 43.27 | 10.39 / 27.74 | 226.6 |
| `50 x 50` | `GREEDY_MIN_COST` | 11.51 | 226.8 | 0.8166 | 170.76 | 6.81 / 7.51 | 1157.4 |
| `50 x 50` | `HUNGARIAN` | **9.57** | **182.4** | 0.8166 | 181.12 | 69.14 / 79.75 | 826.0 |
| `100 x 100` | `NEAREST_AVAILABLE` | 18.12 | 254.6 | 0.8126 | 691.38 | 2.01 / 2.17 | 3077.6 |
| `100 x 100` | `GREEDY_MIN_COST` | 18.76 | 286.2 | 0.8126 | 753.61 | 36.59 / 43.88 | 4523.4 |
| `100 x 100` | `HUNGARIAN` | **16.16** | **193.3** | 0.8126 | 710.32 | 370.16 / 378.20 | 3142.8 |
| `250 x 250` | `NEAREST_AVAILABLE` | 43.19 | 503.5 | 0.8151 | 4797.31 | 11.61 / 15.64 | 18528.8 |
| `250 x 250` | `HUNGARIAN` | **38.49** | **358.7** | 0.8151 | 4718.51 | 4792.94 / 5180.35 | 19021.0 |
| `50 x 30` | `NEAREST_AVAILABLE` | 5.36 | 79.8 | 0.7467 | 106.53 | 0.35 / 0.42 | 495.9 |
| `50 x 30` | `HUNGARIAN` | **4.61** | **79.8** | **0.8182** | 101.04 | 120.21 / 122.95 | 514.8 |
| `30 x 50` | `GREEDY_MIN_COST` | 4.54 | 86.1 | 0.8055 | 101.99 | 3.25 / 3.39 | 696.4 |
| `30 x 50` | `HUNGARIAN` | **4.20** | **76.9** | 0.8055 | 100.84 | 49.56 / 59.35 | 513.5 |

*Limitation:* Pure-Python $O(n^3)$ Hungarian solver scales to ~`250x250` in ~4.8s; larger batch sizes (`500+`) or multi-order batching belong to C-backed solvers / Phase 5 OR-Tools.

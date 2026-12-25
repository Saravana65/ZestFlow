# ZestFlow 3.0 — Phase 8 Benchmark & Statistical Comparison Report

## 1. Environment
- **Codespace:** `shiny-halibut-x5qpjw9j57jv296q6` (Debian 12, 2 vCPUs, 7.8 GiB RAM, Python 3.12.11, PostgreSQL 16.4, PostGIS 3.4.3, OR-Tools 9.15.6755, SciPy 1.18.1, XGBoost 3.5.0).

## 2. Vectorized ML Batch Inference Optimization (`scripts/benchmark_ml.py --trials 5`)

| Batch Size | Before (Median / P95) | After Vectorization (Median / P95) | Peak Memory | Speedup (Median) |
|---:|---:|---:|---:|---:|
| 1 | 39.68 ms / 111.58 ms | **27.95 ms** / 29.56 ms | 166.8 KiB | 1.42x |
| 10 | 324.61 ms / 373.40 ms | **29.76 ms** / 39.15 ms | 175.8 KiB | 10.91x |
| 100 | 3,020.88 ms / 3,081.52 ms | **43.62 ms** / 44.28 ms | 233.4 KiB | 69.25x |
| 1,000 | 30,647.66 ms / 30,759.63 ms | **175.02 ms** / 211.01 ms | 1,297.9 KiB | **175.11x** |

## 3. Monte Carlo Paired Comparison (`weekday_lunch`, seeds `[201, 202, 203]`)

| Strategy | Completion | Mean Delivery (m) | On-Time | Mean Quality | Total Distance (km) | Mean Wall Time |
|---|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 1.000 | 25.63 ± 2.87 | 0.967 | 0.7622 | 308.15 | 17.4 ms |
| `BASELINE_B_NEAREST` | 1.000 | 24.70 ± 2.08 | 0.995 | 0.7729 | 292.13 | 19.2 ms |
| `STRATEGY_C_HUNGARIAN` | 1.000 | **23.82 ± 2.02** | 0.951 | **0.7961** | 259.54 | 46.9 ms |
| `STRATEGY_D_BATCHING` | 1.000 | 31.86 ± 1.03 | 0.812 | 0.6981 | 301.40 | 46.1 ms |
| `STRATEGY_E_QUALITY_KOT` | 1.000 | 28.50 ± 3.18 | 0.858 | 0.7419 | **251.02** | 15,712.4 ms |
| `STRATEGY_F_INTEGRATED_ML` | 1.000 | 28.50 ± 3.18 | 0.858 | 0.7419 | **251.02** | 16,800.1 ms |

- **Key Finding:** On well-provisioned `weekday_lunch` (`12` riders, `0.7` orders/min), 1-to-1 Hungarian allocation (`STRATEGY_C_HUNGARIAN`) achieved the fastest mean delivery (`23.82m`) and highest quality (`0.7961`), while `STRATEGY_E_QUALITY_KOT` and `STRATEGY_F_INTEGRATED_ML` minimized total fleet distance (`251.02 km`, `-18.5%` vs Baseline A's `308.15 km`).

## 4. DES Workload Scaling (`STRATEGY_F_INTEGRATED_ML`, `seed=500`)

| Workload | Generated | Delivered | Completion | Events | Events/sec | Wall Time | Peak Memory |
|---|---:|---:|---:|---:|---:|---:|---:|
| `50_orders_10_riders` | 66 | 64 | 1.000 | 337 | 23.8/s | 14,137.49 ms | 382.3 KiB |
| `100_orders_20_riders` | 119 | 117 | 1.000 | 595 | 27.5/s | 21,605.17 ms | 458.8 KiB |
| `250_orders_50_riders` | 243 | 240 | 1.000 | 1,178 | 36.9/s | 31,932.40 ms | 585.0 KiB |
| `500_orders_100_riders` | 549 | 529 | 1.000 | 2,533 | 70.8/s | 35,765.26 ms | 1,031.1 KiB |

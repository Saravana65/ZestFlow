# ZestFlow 3.0 — Phase 9 10-Seed Paired Simulation Benchmark Report

## 1. Methodology
- **Environment:** Codespace `shiny-halibut-x5qpjw9j57jv296q6` (Debian 12, 2 vCPUs, 7.8 GiB RAM, Python 3.12.11, PostgreSQL 16.4, PostGIS 3.4.3).
- **Command:** `.venv/bin/python -m scripts.benchmark_phase9 --seeds 10` (paired seeds `[300..309]` across identical arrival streams).

## 2. `weekday_lunch` (10 Paired Seeds)
| Strategy | Eligible Comp | Mean Delivery (m) | On-Time | Mean Quality | Total Dist (km) | Mean Wall |
|---|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 0.972 | 30.94 ± 4.25 | 0.777 | 0.7131 | 374.47 | 22.3 ms |
| `BASELINE_B_NEAREST` | 0.977 | 29.77 ± 4.23 | 0.811 | 0.7250 | 357.77 | 24.1 ms |
| `STRATEGY_C_HUNGARIAN` | 0.985 | **29.06 ± 3.69** | **0.842** | **0.7554** | 325.69 | 196.0 ms |
| `STRATEGY_D_BATCHING` | 0.971 | 35.16 ± 3.98 | 0.660 | 0.6724 | 351.40 | 87.2 ms |
| `STRATEGY_E_QUALITY_KOT` | 0.997 | 32.09 ± 2.64 | 0.767 | 0.7099 | **299.65** | 7,763.8 ms |
| `STRATEGY_F_INTEGRATED_ML` | 0.999 | 31.97 ± 2.47 | 0.767 | 0.7108 | 301.48 | 8,705.6 ms |
| **`STRATEGY_G_ADAPTIVE`** | **1.000** | **29.07 ± 3.25** | 0.813 | 0.7411 | 308.26 | 4,602.5 ms |

## 3. `rider_shortage` (10 Paired Seeds)
| Strategy | Eligible Comp | Mean Delivery (m) | On-Time | Mean Quality | Total Dist (km) | Mean Wall |
|---|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 0.510 | 51.89 ± 4.27 | 0.360 | 0.5577 | 245.82 | 24.6 ms |
| `BASELINE_B_NEAREST` | 0.513 | 51.57 ± 4.23 | 0.370 | 0.5597 | 242.47 | 24.0 ms |
| `STRATEGY_C_HUNGARIAN` | 0.523 | 28.29 ± 1.82 | 0.840 | 0.7576 | 212.67 | 3,411.1 ms |
| `STRATEGY_D_BATCHING` | 0.501 | 50.16 ± 4.09 | 0.322 | 0.5662 | 222.20 | 209.7 ms |
| `STRATEGY_E_QUALITY_KOT` | 0.710 | 40.67 ± 2.98 | 0.592 | 0.6342 | 215.91 | 8,873.6 ms |
| `STRATEGY_F_INTEGRATED_ML` | 0.699 | 40.40 ± 3.15 | 0.599 | 0.6401 | **214.76** | 9,947.3 ms |
| **`STRATEGY_G_ADAPTIVE`** | **0.720** | 39.65 ± 2.38 | 0.622 | 0.6441 | 218.60 | 8,274.4 ms |

## 4. `high_quality_sensitive` (10 Paired Seeds)
| Strategy | Eligible Comp | Mean Delivery (m) | On-Time | Mean Quality | Total Dist (km) | Mean Wall |
|---|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 1.000 | 25.09 ± 3.96 | 0.955 | 0.7472 | 341.79 | 20.7 ms |
| `BASELINE_B_NEAREST` | 1.000 | 24.11 ± 3.56 | **0.973** | 0.7604 | 319.73 | 23.7 ms |
| `STRATEGY_C_HUNGARIAN` | 1.000 | **23.84 ± 3.44** | 0.937 | **0.7764** | 297.21 | 76.0 ms |
| `STRATEGY_D_BATCHING` | 1.000 | 30.20 ± 2.62 | 0.828 | 0.6896 | 325.26 | 58.8 ms |
| `STRATEGY_E_QUALITY_KOT` | 1.000 | 27.57 ± 2.34 | 0.849 | 0.7287 | **273.93** | 8,035.3 ms |
| `STRATEGY_F_INTEGRATED_ML` | 1.000 | 27.73 ± 2.60 | 0.847 | 0.7275 | 277.12 | 8,827.9 ms |
| **`STRATEGY_G_ADAPTIVE`** | **1.000** | 25.00 ± 3.71 | 0.899 | 0.7597 | 286.59 | 3,211.7 ms |

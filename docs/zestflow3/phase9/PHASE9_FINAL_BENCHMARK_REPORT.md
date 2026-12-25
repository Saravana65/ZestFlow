# ZestFlow 3.0 — Phase 9 Final Benchmark & ML Ablation Report

## 1. Environment & Exported Artifacts
- **Environment:** Codespace `shiny-halibut-x5qpjw9j57jv296q6` (Debian 12, 2 vCPUs, 7.8 GiB RAM, Python 3.12.11, PostgreSQL 16.4, PostGIS 3.4.3).
- **Command:** `.venv/bin/python -m scripts.benchmark_phase9 --seeds 10 --export-dir ../docs/zestflow3/phase9`
- **Machine-Readable Exports:** `phase9_raw_runs.csv` and `phase9_raw_runs.json` (`210` individual paired runs + `ML_DISABLED`/`RULE_BASED`/`RANDOM_FOREST`/`XGBOOST` ablation).

## 2. `weekday_lunch` (10 Paired Seeds `[300..309]`)
| Strategy | Comp (Elig / Gen) | Mean Delivery (m) | On-Time | Quality | Dist (km) | OR-Tools (calls / ms) | Adaptive (H/B/S) | Wall (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 0.972 / 0.937 | 30.94 ± 4.25 | 0.777 | 0.7131 | 374.47 | 0.0 / 0.0 | 0/0/0 | 24.3 |
| `BASELINE_B_NEAREST` | 0.977 / 0.942 | 29.77 ± 4.23 | 0.811 | 0.7250 | 357.77 | 0.0 / 0.0 | 0/0/0 | 28.9 |
| `STRATEGY_C_HUNGARIAN` | 0.995 / 0.959 | 26.93 ± 3.42 | 0.882 | 0.7557 | 329.00 | 0.0 / 0.0 | 0/0/0 | 157.5 |
| `STRATEGY_D_BATCHING` | 0.923 / 0.890 | 32.26 ± 1.79 | 0.688 | 0.7034 | 344.71 | 0.0 / 0.0 | 0/0/11 | 98.1 |
| `STRATEGY_E_QUALITY_KOT` | 0.996 / 0.960 | 28.04 ± 1.77 | 0.864 | 0.7474 | 271.94 | 36.1 / 8556.0 | 0/0/5 | 8595.2 |
| `STRATEGY_F_INTEGRATED_ML` | 0.993 / 0.958 | 28.00 ± 1.87 | 0.858 | 0.7483 | **271.09** | 37.0 / 8872.2 | 0/0/7 | 10102.3 |
| **`STRATEGY_G_ADAPTIVE`** | **1.000 / 0.964** | **25.96 ± 2.29** | **0.896** | **0.7709** | 289.38 | 14.3 / 3166.9 | 199/143/0 | 4299.9 |

## 3. `rider_shortage` (10 Paired Seeds `[300..309]`)
| Strategy | Comp (Elig / Gen) | Mean Delivery (m) | On-Time | Quality | Dist (km) | OR-Tools (calls / ms) | Adaptive (H/B/S) | Wall (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 0.510 / 0.497 | 51.89 ± 4.27 | 0.360 | 0.5577 | 245.82 | 0.0 / 0.0 | 0/0/0 | 22.2 |
| `BASELINE_B_NEAREST` | 0.513 / 0.500 | 51.57 ± 4.23 | 0.370 | 0.5597 | 242.47 | 0.0 / 0.0 | 0/0/0 | 23.5 |
| `STRATEGY_C_HUNGARIAN` | 0.567 / 0.553 | 49.27 ± 4.19 | 0.398 | 0.5782 | 237.06 | 0.0 / 0.0 | 0/0/0 | 3296.4 |
| `STRATEGY_D_BATCHING` | 0.279 / 0.271 | 33.82 ± 1.79 | 0.609 | 0.6915 | 129.76 | 0.0 / 0.0 | 0/0/68 | 126.2 |
| `STRATEGY_E_QUALITY_KOT` | 0.676 / 0.659 | 31.07 ± 1.39 | 0.784 | 0.7046 | 200.83 | 34.0 / 9378.8 | 0/0/21 | 9449.8 |
| `STRATEGY_F_INTEGRATED_ML` | 0.674 / 0.657 | 30.80 ± 0.83 | 0.782 | 0.7110 | **200.64** | 33.7 / 9396.8 | 0/0/19 | 10724.0 |
| **`STRATEGY_G_ADAPTIVE`** | **0.679 / 0.662** | **30.60 ± 1.07** | **0.795** | **0.7118** | 201.41 | 28.4 / 8351.1 | 43/284/0 | 9637.9 |

## 4. `high_quality_sensitive` (10 Paired Seeds `[300..309]`)
| Strategy | Comp (Elig / Gen) | Mean Delivery (m) | On-Time | Quality | Dist (km) | OR-Tools (calls / ms) | Adaptive (H/B/S) | Wall (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `BASELINE_A_FIRST_AVAILABLE` | 1.000 / 0.964 | 25.09 ± 3.96 | 0.954 | 0.7472 | 341.79 | 0.0 / 0.0 | 0/0/0 | 20.4 |
| `BASELINE_B_NEAREST` | 1.000 / 0.964 | 24.11 ± 3.56 | 0.973 | 0.7604 | 319.73 | 0.0 / 0.0 | 0/0/0 | 24.9 |
| `STRATEGY_C_HUNGARIAN` | 1.000 / 0.964 | **22.82 ± 2.54** | **0.991** | **0.7775** | 295.50 | 0.0 / 0.0 | 0/0/0 | 74.0 |
| `STRATEGY_D_BATCHING` | 1.000 / 0.964 | 28.53 ± 2.72 | 0.817 | 0.7123 | 339.22 | 0.0 / 0.0 | 0/0/0 | 61.4 |
| `STRATEGY_E_QUALITY_KOT` | 1.000 / 0.964 | 25.25 ± 1.62 | 0.933 | 0.7525 | 262.41 | 34.7 / 7973.3 | 0/0/1 | 8006.9 |
| `STRATEGY_F_INTEGRATED_ML` | 0.999 / 0.963 | 25.04 ± 1.66 | 0.935 | 0.7550 | **261.90** | 36.1 / 8203.2 | 0/0/5 | 9342.1 |
| **`STRATEGY_G_ADAPTIVE`** | **1.000 / 0.964** | 23.54 ± 2.51 | 0.958 | 0.7730 | 278.82 | 9.1 / 1936.5 | 256/91/1 | 3099.3 |

## 5. Controlled ML Ablation (`weekday_lunch`, `STRATEGY_G_ADAPTIVE`, 10 Paired Seeds)
| ML Variant | Eligible Comp | Mean Delivery (m) | On-Time | Quality | ML Inference (ms) |
|---|---:|---:|---:|---:|---:|
| `ML_DISABLED` | 1.000 | 25.99 | 0.892 | 0.7716 | 0.00 |
| `RULE_BASED` | 1.000 | **25.90** | **0.896** | **0.7723** | 8.40 |
| `RANDOM_FOREST` | 1.000 | 25.96 | 0.894 | 0.7708 | 2,620.14 |
| `XGBOOST` | 1.000 | 25.94 | 0.895 | 0.7712 | 1,059.86 |

- **Honest Conclusion:** In `weekday_lunch`, `STRATEGY_G_ADAPTIVE` achieves `100%` eligible completion across all 4 ML modes; `XGBOOST` (`25.94m`, `0.895` on-time) and `RANDOM_FOREST` (`25.96m`, `0.894` on-time) show negligible operational difference over `RULE_BASED` (`25.90m`, `0.896` on-time) while adding `1.06s–2.62s` of CPU inference overhead.

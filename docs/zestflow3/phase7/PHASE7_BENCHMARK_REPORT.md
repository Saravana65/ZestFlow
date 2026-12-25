# ZestFlow 3.0 — Phase 7 Benchmark & Evaluation Report

## 1. Environment & Methodology
- **Environment:** GitHub Codespace `shiny-halibut-x5qpjw9j57jv296q6` (Debian 12, 2 vCPUs, 7.8 GiB RAM, Python 3.12.11, `scikit-learn 1.10.0`, `xgboost 3.5.0`, `joblib 1.6.0`).
- **Dataset:** `10,000` synthetic records (`7,000` train / `1,500` val / `1,500` held-out test) + `2,000` OOD shifted records.
- **Commands:** `.venv/bin/python -m scripts.train_ml_models --records 10000 --seed 42` and `.venv/bin/python -m scripts.benchmark_ml --records 10000 --trials 5`.

## 2. ETA Regression Comparison (Held-Out Test, n=1,500)

| Model | MAE (m) | RMSE (m) | R² | P95 Abs Err (m) | <= 2m | <= 5m | Train Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| Historical Median | 9.412 | 12.759 | -0.0199 | 24.223 | 13.9% | 33.8% | 0.001 s |
| Rule-Based ETA | 6.414 | 8.515 | 0.5457 | 18.020 | 21.1% | 50.5% | 0.000 s |
| Linear Regression | 3.494 | 4.568 | 0.8693 | 8.940 | 36.0% | 76.3% | 0.007 s |
| Ridge Regression | 3.494 | 4.568 | 0.8693 | 8.948 | 35.9% | 76.3% | 0.004 s |
| Decision Tree (depth=8) | 4.062 | 5.330 | 0.8220 | 10.421 | 32.3% | 69.3% | 0.053 s |
| Random Forest | 3.542 | 4.728 | 0.8599 | 9.146 | 36.5% | 77.4% | 1.898 s |
| **XGBoost (Selected)** | **3.016** | **4.328** | **0.8826** | **8.777** | **45.7%** | **82.9%** | **0.391 s** |

- **Note:** Linear/Ridge Regression (`MAE=3.494m`) outperformed Random Forest (`MAE=3.542m`) on this dataset, whereas XGBoost (`MAE=3.016m`, `R²=0.8826`) achieved the lowest error and fastest tree training (`0.391s`).

## 3. Out-of-Distribution (OOD) Generalization & Conformal 90% Uncertainty
- **XGBoost OOD (`n=2,000`, shifted traffic/weather/unseen IDs):** `MAE=3.8195m`, `RMSE=5.3179m`, `R²=0.8585`, `P95=10.8919m`, `<=5m=74.0%`.
- **Random Forest OOD:** `MAE=3.8446m`, `RMSE=5.3090m`, `R²=0.8590`, `P95=11.3392m`, `<=5m=73.45%`.
- **Split-Conformal 90% Prediction Intervals (calibrated on validation residuals):**
  - XGBoost: `half_width=6.0708m` (`avg_width=12.1417m`), `empirical_coverage=0.8907` (89.07%).
  - Random Forest: `half_width=6.9011m` (`avg_width=13.8023m`), `empirical_coverage=0.8807` (88.07%).

## 4. Prep Duration Regression & Delay Risk Classification (Held-Out Test)
- **Prep Duration (`actual_prep_mins`):**
  - Random Forest: `MAE=1.2574m`, `RMSE=1.5802m`, `R²=0.8772`, `<=2m=80.33%`, `<=5m=99.80%`
  - XGBoost: `MAE=1.1372m`, `RMSE=1.4307m`, `R²=0.8993`, `<=2m=83.60%`, `<=5m=99.87%`
- **Delay Risk Classification (`is_delayed`):**
  - Majority Class: `F1=0.0000`, `ROC-AUC=0.5000`, `PR-AUC=0.5543`, `Brier=0.1087`
  - Logistic Regression: `F1=0.4214`, `ROC-AUC=0.8476`, `PR-AUC=0.5275`, `Brier=0.1655`
  - Random Forest: `F1=0.5069`, `ROC-AUC=0.8246`, `PR-AUC=0.4887`, `Brier=0.1078`
  - XGBoost: `F1=0.5033`, `ROC-AUC=0.8404`, `PR-AUC=0.5530`, `Brier=0.1006`

## 5. Inference Latency & Memory (`trials=5`)

| Batch Size | Median Latency | P95 Latency | Peak Memory (`tracemalloc`) |
|---:|---:|---:|---:|
| 1 | 39.68 ms | 111.58 ms | 164.9 KiB |
| 10 | 324.61 ms | 373.40 ms | 414.0 KiB |
| 100 | 3,020.88 ms | 3,081.52 ms | 898.5 KiB |
| 1,000 | 30,647.66 ms | 30,759.63 ms | 1,939.2 KiB |

*(Note: `predict_batch` currently invokes `predict_single` per item including 1-row DataFrame validation; vectorizing batch preprocessing is a straightforward optimization if >100-item batches become frequent.)*

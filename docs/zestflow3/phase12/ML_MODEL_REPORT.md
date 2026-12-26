# ML Model Report — ZestFlow 3.0

## 1. Methodology & Synthetic Dataset
- **Primary Training/Eval Dataset:** `10,000` synthetic delivery records generated deterministically (`core/ml_dataset.py`).
- **Out-of-Distribution (OOD) Stress Split:** `2,000` shifted synthetic records.
- **Note:** All ML accuracy metrics are measured on synthetic held-out splits and must not be represented as real-world production predictive accuracy.

## 2. Held-Out Model Comparison (Synthetic Test Split)
As observed in `/ml/models/comparison` and Command Centre (`p11d_command_centre_1920.png`):
- `historical_median`: MAE `9.412m`, $R^2$ `-0.0199`
- `rule_based_eta`: MAE `6.414m`, $R^2$ `0.5457`
- `linear_regression`: MAE `3.494m`, $R^2$ `0.8693`
- `ridge_regression`: MAE `3.494m`, $R^2$ `0.8693`
- `decision_tree`: MAE `4.062m`, $R^2$ `0.8220`
- `random_forest`: MAE `3.542m`, $R^2$ `0.8599`
- `xgboost` (`zestflow_ml_v1_s42`): MAE `3.016m`, $R^2$ `0.8826`

## 3. Inference Engineering
- Single-flight model loading (`core/ml_inference.py`) with SHA-256 checksum verification.
- Vectorized batch inference: `1,000` predictions in `175.02 ms` (down from `30,647.66 ms` row-by-row).
- Explicit deterministic rule-based fallback when artifacts are missing or checksum verification fails.

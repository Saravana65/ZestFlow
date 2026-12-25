# ZestFlow 3.0 — Phase 7 Dataset & Model Cards

## 1. Dataset Card (`synthetic_zestflow_v1`)
- **Provenance:** Synthetic operational simulation (`backend/core/ml_dataset.py`). No freely redistributable real-world Hyderabad food delivery dataset with prep, approach, and batch detour telemetry is bundled.
- **License:** MIT (synthetic ZestFlow 3.0).
- **Record Counts:**
  - Primary split (`seed=42`): `10,000` records (`7,000` train / `1,500` validation / `1,500` held-out test).
  - Out-of-distribution shifted split (`seed=142`, `scenario_shift=True`): `2,000` records with unseen restaurant/rider IDs, elevated traffic multipliers, and higher rain probability.
- **Targets:**
  - `actual_eta_mins` (continuous, minutes from order placement to drop).
  - `actual_prep_mins` (continuous, minutes from KOT to food ready).
  - `is_delayed` (binary: `1` if `actual_eta_mins > quoted_sla_mins + 5.0`, else `0`).
- **Limitations:** Synthetic distributions cannot capture unmodeled real-world courier behavior, restaurant POS outages, or live GPS signal loss.

## 2. Model Cards (CPU-Trained, `seed=42`)
- **Selected Runtime ETA Model:** `XGBRegressor` (`n_estimators=250`, `max_depth=6`, `learning_rate=0.07`, `subsample=0.85`, `colsample_bytree=0.85`, `reg_lambda=1.5`, `early_stopping_rounds=20` on validation set, `tree_method="hist"`).
- **Random Forest Comparator:** `RandomForestRegressor` (`n_estimators=80`, `max_depth=12`, `min_samples_split=6`, `min_samples_leaf=4`).
- **Artifact Sizes (`backend/ml_artifacts/`):**
  - `preprocessor.joblib`: `5,347` bytes
  - `rf_eta.joblib`: `11,379,009` bytes (`~10.85 MiB`)
  - `xgb_eta.json`: `1,025,916` bytes (`~0.98 MiB`)
  - `xgb_prep.json`: `727,263` bytes (`~0.69 MiB`)
  - `xgb_delay.json`: `664,376` bytes (`~0.63 MiB`)
- **Permutation Feature Importance (Top 8 on Held-Out Test):**
  1. `num__quoted_sla_mins`: `0.5640` *(Note: `quoted_sla_mins` is computed at order placement from `est_prep + baseline_routing_eta + batch_size` and therefore acts as a composite pre-dispatch anchor; feature importance does not imply causation.)*
  2. `num__estimated_detour_km`: `0.0935`
  3. `num__baseline_routing_eta_mins`: `0.0722`
  4. `num__rider_to_rest_km`: `0.0390`
  5. `num__restaurant_hist_prep_std`: `0.0360`
  6. `num__road_distance_km`: `0.0281`
  7. `cat__weather_condition_CLEAR`: `0.0185`
  8. `cat__weather_condition_HEAVY_RAIN`: `0.0117`

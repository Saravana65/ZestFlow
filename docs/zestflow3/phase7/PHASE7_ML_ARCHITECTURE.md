# ZestFlow 3.0 — Phase 7 ML System Architecture & Integration

## 1. Overview
Phase 7 introduces a supervised machine learning subsystem for delivery ETA regression, restaurant preparation duration regression, and delivery delay risk classification, integrated into ZestFlow's Dynamic ETA, quality-aware optimization, and PostgreSQL persistence layers.

> [!IMPORTANT]
> All Phase 7 models are trained on **synthetic operational telemetry** (`provenance="synthetic_zestflow_v1"`, `is_synthetic_trained=True`). Synthetic-data accuracy does **not** represent real-world delivery accuracy.

## 2. Phase 6 Acceptance Gate & Latency Anomaly Resolution
- **Phase 6 Latency Anomaly (`10 orders ~1009.8 ms` vs `100 orders ~25.4 ms`):**
  Auditing [freshness_engine.py](file:///c:/Users/ssana/Desktop/Swiggy%20Hackathon/ZestFlow-3/backend/core/freshness_engine.py) and [batching_vrp.py](file:///c:/Users/ssana/Desktop/Swiggy%20Hackathon/ZestFlow-3/backend/core/batching_vrp.py) showed that in `QUALITY` mode, `optimize_batches_quality_aware` routes items with `deterioration_k_per_min >= 0.04` (`ICE_CREAM`, `FRIED_SNACKS`) through `BatchingStrategy.INDEPENDENT` (`max_orders_per_batch=1`) before passing remaining riders to `HYBRID_DBSCAN_VRP` (OR-Tools). In the `benchmark_freshness.py` synthetic mix, 40% of orders were sensitive, exhausting all riders (`20` riders for `40` sensitive orders in `100/20`), skipping OR-Tools entirely in `25/5`, `50/10`, and `100/20`, whereas `DISTANCE` mode invoked OR-Tools (`time_limit_seconds=1.0`). Furthermore, `QUALITY` mode assigned `<= n_riders` orders (`1` per rider), while `DISTANCE`/`TIME` batched multiple orders per rider; future comparative benchmarks must evaluate equal assigned order counts.

## 3. Data Engineering & Leakage Prevention
- **Generator (`backend/core/ml_dataset.py`):** Deterministic seeded generator (`seed=42`, `10,000` records) with log-normal kitchen shocks, weather x traffic x detour nonlinearities, and 5%–9% tail disruptions.
- **Chronological Split (`backend/core/ml_pipeline.py`):** 70% train (`7,000`), 15% validation (`1,500`), 15% test (`1,500`) sorted by `order_ts`, plus a separate `2,000`-record out-of-distribution (`scenario_shift=True`) split with unseen restaurant/rider IDs and shifted weather/traffic.
- **Strict Fit-on-Train:** `ColumnTransformer` (`SimpleImputer` + `StandardScaler` for 16 numeric features; `SimpleImputer` + `OneHotEncoder(handle_unknown="ignore")` for `vehicle_type`, `weather_condition`, `food_category`) is fit strictly on `train_df`. Post-delivery targets (`actual_eta_mins`, `actual_prep_mins`, `is_delayed`) are never used as inputs.

## 4. Model Registry, Inference & PostgreSQL Persistence
- **Artifact Registry (`backend/core/ml_trainer.py`):** Saves `preprocessor.joblib`, `rf_eta.joblib`, `xgb_eta.json`, `xgb_prep.json`, `xgb_delay.json`, and `registry.json` with SHA-256 checksums. Large model binaries (`backend/ml_artifacts/`) are excluded from Git via `.gitignore` and reproduced via `python -m scripts.train_ml_models`.
- **Inference Service (`backend/core/ml_inference.py`):** Verifies SHA-256 checksums before loading, clamps predictions to `[2.0, 240.0]` mins, falls back explicitly to `RULE_BASED_FALLBACK` on missing/corrupted artifacts or non-finite outputs, and tracks prediction/fallback/missing-feature/latency telemetry.
- **Dynamic ETA & API Integration (`backend/core/dynamic_eta.py`, `backend/main.py`):**
  - `DynamicETAEngine.compute_ml_enhanced_eta` supports `AUTO`, `RULE_BASED`, `RANDOM_FOREST`, and `XGBOOST` modes.
  - Endpoints: `POST /ml/predict-eta`, `POST /ml/predict-batch`, `POST /ml/predict-prep`, `POST /ml/predict-delay-risk`, `GET /ml/models`, `GET /ml/models/comparison`, `GET /ml/predictions/history`, `GET /ml/health` (using `asyncio.to_thread` so the event loop is not blocked).
- **Alembic Migration (`0006_phase7_ml_registry`):** Adds `ml_model_registry` and `ml_prediction_logs` persisted via `MLRepository` (`backend/database/ml_repository.py`).

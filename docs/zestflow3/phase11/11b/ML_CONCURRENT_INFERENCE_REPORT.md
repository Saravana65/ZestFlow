# ML Concurrent Inference Report

- **Root Cause:** `MLInferenceService.load()` previously set `self._loaded = True` before loading `preprocessor.joblib` and XGBoost models, causing concurrent cold-start callers to hit `self._prep is None` (`14/15` errors in Phase 11A).
- **Fix:** Added `threading.Lock()` double-checked single-flight loading in `backend/core/ml_inference.py`, startup pre-warming in `main.py` lifespan, and `_ml_semaphore = asyncio.Semaphore(4)`.
- **Corrected Measurements (`phase11b_summary.json`):**
  - `concurrency=15, requests=15`: **`0` errors**, `25.7 RPS`, median `477.777 ms`, P95 `513.464 ms`.
  - `concurrency=30, requests=30`: **`0` errors**, `145.2 RPS`, median `188.888 ms`, P95 `200.313 ms` (with Redis cache-aside).
  - Unit test `test_ml_inference_single_flight_concurrent_cold_start` (`16` threads, `32` cold-start calls): `32/32` succeeded.

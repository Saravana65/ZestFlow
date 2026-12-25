# ZestFlow 3.0 — Phase 6 Quality Architecture

## 1. Overview
Phase 6 introduces a quality-aware food delivery optimization subsystem in `backend/core/freshness_engine.py` with PostgreSQL persistence in `backend/database/quality_repository.py` and Alembic migration `0005_phase6_quality_assessments`.

> [!IMPORTANT]
> All quality profiles use `provenance="hypothetical_simulation_v1"` and `is_food_safety_certified=False`. Estimated freshness scores and simulated Newton cooling/warming temperatures are **quality proxies** for logistics optimization only and do **not** establish food safety or replace measured food temperatures.

## 2. Existing Implementation Preserved
- `backend/core/food_profile.py`: `FoodCategoryProfile` and `FOOD_CATEGORY_PROFILES` remain intact.
- `backend/core/kot_scheduler.py`: `KOTScheduler` and `KOTCalculation` reverse-KOT heap remain intact.
- Phase 3–5 routing, Hungarian allocation, Haversine DBSCAN clustering, and OR-Tools CVRPTW-PDP batching remain intact.

## 3. Domain Models & Configurable Profiles (`backend/core/freshness_engine.py`)
`QUALITY_PROFILES` defines 11 configurable profiles (10 food categories + `DEFAULT`):
- Hot items: `PIZZA`, `BURGERS`, `FRIES`, `BIRYANI`, `RICE_MEALS`, `INDIAN_BREADS`, `FRIED_SNACKS`
- Cold/ambient items: `ICE_CREAM`, `COLD_DESSERTS`, `BEVERAGES`, `DEFAULT`

Each profile specifies:
- Initial quality `F0`, deterioration coefficient `k`, and minimum quality threshold.
- Assumed initial temperature (`T0`), packaging thermal coefficient, and `is_food_safety_certified=False`.
- Explicit provenance (`hypothetical_simulation_v1`).

## 4. Mathematical Freshness & Thermal Models
### Freshness Deterioration (`compute_freshness_score`)
Supports three deterministic, bounded `[0.0, 1.0]` models:
1. `LINEAR`: `max(0.0, F0 - k * t)`
2. `EXPONENTIAL`: `F0 * exp(-k * t)`
3. `PIECEWISE`: two-regime deterioration separating initial grace/holding period from accelerated post-threshold decay.

### Thermal Proxy (`estimate_temperature_c`)
- Uses Newton's law of cooling/warming: `T(t) = Ta + (T0 - Ta) * exp(-k_thermal * t)` with `temp_is_simulated=True`.
- Supports optional `measured_temp_c` override (`temp_is_simulated=False`) when genuine sensor input is supplied; never fabricates sensor measurements.

### Risk, Uncertainty & Preparation Synchronization
- `assess_order_quality`: computes pickup quality, delivery quality, quality loss, risk level (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), remaining quality budget, and `+/-20%` deterioration-rate sensitivity bounds.
- `synchronize_preparation`: aligns kitchen start time with estimated rider arrival plus pickup buffer to minimize post-prep counter wait.
- `prioritize_orders_for_quality`: prioritizes quality-sensitive orders while applying wait-time aging to prevent starvation.

## 5. Quality-Aware Allocation & Batching
- `allocate_riders_quality_aware`: integrates quality loss and deadline/freshness penalties into rider-order assignment.
- `optimize_batches_quality_aware`: evaluates multi-order batching with quality-aware objective (`distance`, `time`, or `quality` mode) while respecting feasibility constraints.

## 6. Database Schema & APIs
- **Alembic Migration (`0005_phase6_quality_assessments`)**: adds `food_quality_profiles` and `order_quality_assessments` tables (`down_revision = "0004_phase5_batching_vrp"`).
- **Repository (`QualityRepository`)**: `seed_profiles`, `save_assessment`, `list_assessments`.
- **FastAPI Endpoints (`backend/main.py`)**:
  - `GET /quality/profiles`
  - `POST /quality/assess-preview`
  - `POST /quality/assess-execute` (persists to PostgreSQL when `pg_engine_manager` is active and broadcasts `quality_assessment_updated` over WebSocket)
  - `POST /quality/sync-prep`
  - `GET /quality/history`

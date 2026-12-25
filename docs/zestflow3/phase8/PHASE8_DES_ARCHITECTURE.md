# ZestFlow 3.0 — Phase 8 Discrete-Event Simulation Architecture

## 1. Overview
Phase 8 delivers a reproducible discrete-event logistics simulation engine (`backend/core/des_simulator.py`) that integrates ZestFlow's routing, Hungarian allocation, DBSCAN/OR-Tools batching, quality-aware optimization, and Phase 7 ML ETA/prep/delay-risk predictions under strict state isolation from live application orders.

> [!IMPORTANT]
> All simulation runs operate on synthetic Poisson/NHPP demand streams and synthetic-trained ML models (`is_synthetic=True`). They do **not** represent a validated real-world digital twin or production throughput.

## 2. Phase 7 & Quality Acceptance Gate Resolutions
- **Vectorized ML Batch Inference (`backend/core/ml_pipeline.py`, `backend/core/ml_inference.py`):** Replaced row-by-row `predict_single` loops with `feature_dicts_to_dataframe` + single `ColumnTransformer.transform` + vectorized model calls (`predict`, `predict_proba`), preserving SHA-256 verification, input validation, ordering, and bit-for-bit numerical equivalence (`[27.97, 30.31, 19.97]`).
- **Freshness-Sensitive Rider Exhaustion (`backend/core/freshness_engine.py`):** Replaced blanket `INDEPENDENT` assignment for all `k >= 0.04` orders with feasibility-based protection: only ultra-perishable items (`k >= 0.05`) are reserved for dedicated single-order trips (capped at `max(1, len(riders)//2)` when `orders > riders`), allowing remaining orders to batch under `max_orders_per_batch=3`.

## 3. Discrete-Event Architecture (`backend/core/des_simulator.py`)
- **Virtual Clock & Priority Queue:** `heapq` min-heap ordered by `(timestamp_mins, seq, event)` with `cancelled` flag for O(1) logical cancellation and deterministic tie-breaking.
- **Paired RNG Isolation:** `_demand_rng = random.Random(seed)` generates the Poisson/NHPP arrival stream, restaurant locations, categories, and true prep/transit realizations **independently** of the dispatch strategy, ensuring fair paired Monte Carlo comparisons.
- **Explicit State Machines:** `SimOrderState` (`VALID_ORDER_TRANSITIONS`) and `SimRiderState` reject invalid transitions (e.g., `CREATED -> DELIVERED` or `PICKED_UP -> PREPARING`), and picked-up orders are never reassigned.
- **Finite-Capacity Restaurant Queueing:** Each `SimRestaurant` enforces `prep_capacity` concurrent kitchen slots and FIFO `prep_queue`, dispatching orders only after preparation begins so pickup never precedes prep completion.
- **10 Reproducible Scenarios (`SCENARIO_LIBRARY`):** `small_campus`, `weekday_lunch`, `weekday_dinner`, `peak_surge`, `rider_shortage`, `restaurant_congestion`, `road_closure`, `high_quality_sensitive`, `mixed_geography`, `large_fleet`.

## 4. PostgreSQL Persistence, Replay & APIs
- **Alembic Migration (`0007_phase8_des_runs`):** Adds `des_simulation_runs` and `des_simulation_events` (with `ON DELETE CASCADE` and `(run_id, seq)` index).
- **Repository (`backend/database/des_repository.py`):** `DESRepository` (`save_run` with batched event inserts, `list_runs`, `get_run`, `get_replay_events`).
- **FastAPI Endpoints (`backend/main.py`):** `GET /des/scenarios`, `POST /des/run`, `POST /des/compare`, `GET /des/runs`, `GET /des/runs/{run_id}`, `GET /des/runs/{run_id}/replay` — bounded by `_DES_SEMAPHORE = asyncio.Semaphore(2)` and executed via `asyncio.to_thread`.

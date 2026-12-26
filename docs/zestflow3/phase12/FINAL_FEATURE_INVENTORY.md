# Final Feature Inventory — ZestFlow 3.0

## 1. Preserved Original Customer & Hackathon Features
- Restaurant catalogue, menu browsing, search, categories, and campus locations (`core/catalogue.py`).
- Order creation, tracking, and cancellation (`main.py`, `core/review_integrity.py`).
- Campus Food Pooling (`core/pooling.py`, `core/pool_manager.py`).
- Timely Ordering & Reverse KOT (`core/timely_ordering.py`, `core/kot_scheduler.py`, `core/kitchen_capacity.py`).
- Live-Pulse Reviews & Sentiment (`core/reviews.py`, `core/sentiment.py`).
- Expo / React Native mobile app (`frontend-mobile/`).

## 2. ZestFlow 3.0 Engineering Subsystems
- **PostgreSQL + PostGIS:** `database/pg_engine.py`, `database/pg_models.py`, `database/pg_repositories.py`, `database/spatial_repository.py`, `backend/migrations/versions/0001`..`0010`.
- **Advanced Routing:** `core/road_network.py`, `core/graph.py`, `core/graph_search.py`, `core/advanced_routing.py`.
- **Global Allocation:** `core/allocation.py`, `database/allocation_repository.py`.
- **DBSCAN & OR-Tools VRP:** `core/dbscan.py`, `core/batching_vrp.py`, `database/batching_repository.py`.
- **Freshness Intelligence:** `core/freshness_engine.py`, `core/food_profile.py`, `database/quality_repository.py`.
- **Predictive ML:** `core/ml_dataset.py`, `core/ml_trainer.py`, `core/ml_pipeline.py`, `core/ml_inference.py`, `database/ml_repository.py`.
- **Discrete-Event Simulation:** `core/des_simulator.py`, `core/dispatch_scheduler.py`, `database/des_repository.py`.
- **Fleet Command Centre:** `frontend/src/features/command-centre/CommandCentrePage.tsx`.
- **Distributed State, Security & Observability:** `security/auth.py`, `security/rate_limit.py`, `security/observability.py`, `services/redis_client.py`, `services/sim_coordinator.py`, `services/websocket_manager.py`, `infrastructure/helm/zestflow3/`.

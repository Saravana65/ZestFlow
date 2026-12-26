# Database Architecture — PostgreSQL 16.4 & PostGIS 3.4.3

## Alembic Migration Chain (`0001` – `0010`)
- `0001_phase2_initial_postgis`: Migrates 13 legacy SQLite tables (56 verified rows) + PostGIS `spatial_locations` with GiST index.
- `0002_phase3_road_network`: Persists road nodes and directed edges.
- `0003_phase4_allocation`: `allocation_runs`, `rider_assignments`.
- `0004_phase5_batching_vrp`: `batch_runs`, `delivery_batches`.
- `0005_phase6_quality_assessments`: `quality_assessments`.
- `0006_phase7_ml_registry`: `ml_model_versions`, `ml_prediction_logs`.
- `0007_phase8_des_runs`: `des_simulation_runs`, `des_simulation_events`.
- `0008_phase9_shared_locks`: Shared transactional assignment locks preventing cross-table rider/order conflicts.
- `0009_phase11a_security_auth`: Durable `auth_users`, `auth_refresh_tokens`, `auth_revoked_tokens`, `security_audit_logs`.
- `0010_phase11b_distributed_state`: Distributed simulation lifecycle commands and worker leases.

## Spatial Indexing
GiST spatial index on `spatial_locations.geom` (`ST_DWithin` / `<->` KNN) delivered an **89.29x** query speedup at `100,000` synthetic records compared to unindexed/Haversine scans.

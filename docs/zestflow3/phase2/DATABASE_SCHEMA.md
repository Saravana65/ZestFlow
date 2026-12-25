# ZestFlow 3.0 — Database Schema (`0001_phase2_initial_postgis`)

Defined in `backend/database/pg_models.py` and `backend/migrations/versions/0001_phase2_initial_postgis.py`:

- **Cache Tables (8, from `zestflow_cache.db`):** `geocoding_cache`, `route_cache`, `matrix_cache`, `food_intelligence_cache`, `review_sentiment_cache`, `review_pulse_cache`, `environment_cache`, `provider_request_metadata` (`SERIAL` PK).
- **Review & Telemetry Tables (2, from `zestflow_reviews.db`):** `order_telemetry`, `reviews` (indexed on `restaurant_id`, `created_at_ts`).
- **Scheduling Tables (3, from `zestflow_schedules.db`):** `scheduled_orders` (indexed on `schedule_status`, `restaurant_id`), `schedule_revisions` (`SERIAL` PK, FK `order_id -> scheduled_orders.order_id ON DELETE CASCADE`), `kot_events`.
- **Spatial Table (1, PostGIS):** `spatial_locations` (`id`, `entity_type` check constraint, `name`, `latitude` `[-90,90]`, `longitude` `[-180,180]`, `location_geog geography(Point, 4326) GENERATED ALWAYS AS (...) STORED`, `status`, `created_at TIMESTAMPTZ`, GiST index `idx_spatial_locations_geog`).

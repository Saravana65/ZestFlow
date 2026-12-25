# ZestFlow 3.0 — Database Indexing Report

Verified indexes in `0001_phase2_initial_postgis`:
- `idx_reviews_restaurant_id` (B-tree on `reviews(restaurant_id)`)
- `idx_reviews_created_at_ts` (B-tree on `reviews(created_at_ts)`)
- `idx_scheduled_orders_status` (B-tree on `scheduled_orders(schedule_status)`)
- `idx_scheduled_orders_restaurant_id` (B-tree on `scheduled_orders(restaurant_id)`)
- `idx_schedule_revisions_order_id` (B-tree on `schedule_revisions(order_id)`)
- `idx_spatial_locations_geog` (**GiST** on `spatial_locations(location_geog)`)
- `idx_spatial_locations_type_status` (B-tree on `spatial_locations(entity_type, status)`)

Confirmed via `pg_indexes` on both `zestflow3_test` and `zestflow3_restore_verify`.

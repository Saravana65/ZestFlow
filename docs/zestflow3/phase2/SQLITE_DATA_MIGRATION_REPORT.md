# ZestFlow 3.0 — SQLite to PostgreSQL Data Migration Report

**Utility:** `backend/scripts/migrate_sqlite_to_postgres.py`  
**Sources:** Read-only backups in `backend/data/backups/phase2_pre_migration/`

## Verified Source vs Destination Row Counts (56 / 56)

| Source DB | Table | Source Rows | Inserted | Target After | PKs Match |
|---|---|---:|---:|---:|---|
| `zestflow_cache.db` | `geocoding_cache` | 0 | 0 | 0 | `True` |
| `zestflow_cache.db` | `route_cache` | 1 | 1 | 1 | `True` |
| `zestflow_cache.db` | `matrix_cache` | 10 | 10 | 10 | `True` |
| `zestflow_cache.db` | `food_intelligence_cache` | 0 | 0 | 0 | `True` |
| `zestflow_cache.db` | `review_sentiment_cache` | 0 | 0 | 0 | `True` |
| `zestflow_cache.db` | `review_pulse_cache` | 2 | 2 | 2 | `True` |
| `zestflow_cache.db` | `environment_cache` | 3 | 3 | 3 | `True` |
| `zestflow_cache.db` | `provider_request_metadata` | 31 | 31 | 31 | `True` |
| `zestflow_reviews.db` | `order_telemetry` | 4 | 4 | 4 | `True` |
| `zestflow_reviews.db` | `reviews` | 2 | 2 | 2 | `True` |
| `zestflow_schedules.db` | `scheduled_orders` | 1 | 1 | 1 | `True` |
| `zestflow_schedules.db` | `schedule_revisions` | 2 | 2 | 2 | `True` |
| `zestflow_schedules.db` | `kot_events` | 0 | 0 | 0 | `True` |
| **Total** | **13 tables** | **56** | **56** | **56** | **All True** |

- `SERIAL` sequences (`provider_request_metadata.id`, `schedule_revisions.id`) synchronized via `setval(...)`.
- Idempotency (`--skip-existing`) and non-empty overwrite protection verified.

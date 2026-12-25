# ZestFlow 3.0 — Phase 2 Database Baseline Audit

**Date:** 2026-12-25  
**Branch:** `engineering/zestflow-3`  
**Backup Location:** `backend/data/backups/phase2_pre_migration/` (non-destructive copies; original `.db` files untouched)

## Verified SQLite Databases

| Database | Size (bytes) | SHA-256 | Tables & Row Counts |
|---|---:|---|---|
| `zestflow_cache.db` | 110,592 | `5990853fececb9237f5604621baaea284d8cad35af0d463554d41db8af8a63db` | `environment_cache`: 3, `food_intelligence_cache`: 0, `geocoding_cache`: 0, `matrix_cache`: 10, `provider_request_metadata`: 31, `review_pulse_cache`: 2, `review_sentiment_cache`: 0, `route_cache`: 1 (47 rows) |
| `zestflow_reviews.db` | 53,248 | `7ea343b17f84d63ee0a9edd636d6154758085ef48b43b2779af391f4a5155d38` | `order_telemetry`: 4, `reviews`: 2 (6 rows) |
| `zestflow_schedules.db` | 53,248 | `751f5b0e701823b23113baf392129b5ad246e029c3f4aa92dd3b1dc0ff7a39d1` | `kot_events`: 0, `schedule_revisions`: 2, `scheduled_orders`: 1 (3 rows) |

**Total verified source rows:** `56` across `13` tables in `3` SQLite databases.

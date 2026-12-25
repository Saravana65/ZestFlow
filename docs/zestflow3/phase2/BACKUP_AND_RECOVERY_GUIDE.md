# ZestFlow 3.0 — Backup and Recovery Guide

## Verified Backup & Restore (`pg_dump` / `pg_restore`)

```bash
docker compose -f docker-compose.zestflow3.yml exec -T postgres pg_dump -U zestflow -d zestflow3 -Fc < /dev/null > zestflow3.dump
docker compose -f docker-compose.zestflow3.yml exec -T postgres psql -U zestflow -d postgres -c "CREATE DATABASE zestflow3_restore_verify;" < /dev/null
docker compose -f docker-compose.zestflow3.yml exec -T postgres pg_restore -U zestflow -d zestflow3_restore_verify --no-owner < zestflow3.dump
```

- **Dump SHA-256 verified:** `c34533173c4be03e1f3566d19c43abc4ec1cddcb1c1ea05528bb2e70859d6e1c`
- **Verified in `zestflow3_restore_verify`:** All 5 extensions (`postgis 3.4.3`, etc.), all 3 `spatial_locations` indexes (including `idx_spatial_locations_geog`), and all 56 rows restored identically.
- **Restart Persistence:** `docker compose -f docker-compose.zestflow3.yml restart postgres` preserved all data (`reviews_after_restart = 2`).
- **SQLite Backups:** Original `.db` files and `phase2_pre_migration/` backups remain untouched.

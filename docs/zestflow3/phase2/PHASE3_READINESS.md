# ZestFlow 3.0 — Phase 3 Readiness

Phase 2 is **NOT** yet ready to transition to Phase 3.

## Remaining Steps to Complete Phase 2

1. Start Docker Desktop so `docker compose -f docker-compose.zestflow3.yml up -d` can launch `postgis/postgis:16-3.4`.
2. Install `sqlalchemy[asyncio]`, `asyncpg`, `alembic`, and `geoalchemy2` in the backend Python environment.
3. Add and run Alembic initial migration (`0001_phase2_initial_postgis.py`) against a disposable database.
4. Run live SQLite → PostgreSQL migration, integrity checks, PostGIS `EXPLAIN ANALYZE` benchmarks, and `pg_dump`/`pg_restore` test.

**Stopped before Phase 3 as instructed.**

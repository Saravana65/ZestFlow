# ZestFlow 3.0 — PostgreSQL & PostGIS Architecture

- **Engine:** `PostgreSQL 16.4` + `PostGIS 3.4.3` (`postgis/postgis:16-3.4` in `docker-compose.zestflow3.yml`).
- **Driver & ORM:** `SQLAlchemy 2.1.10` (`asyncio`), `asyncpg 0.32.0`, `Alembic 1.20.1`, `GeoAlchemy2 0.21.0`.
- **Connection Management:** `backend/database/pg_engine.py` (`PostgresEngineManager`) manages the `AsyncEngine`, `async_sessionmaker[AsyncSession]`, `pool_pre_ping=True`, bounded `pool_size` / `max_overflow`, `verify_connectivity()`, and graceful `dispose()`.
- **No Silent Fallback:** When `DATABASE_BACKEND=postgresql`, missing `DATABASE_URL` or unreachable PostgreSQL raises explicitly rather than falling back to SQLite.
- **SQLite Compatibility:** Retained explicitly (`DATABASE_BACKEND=sqlite`) for legacy regression tests.

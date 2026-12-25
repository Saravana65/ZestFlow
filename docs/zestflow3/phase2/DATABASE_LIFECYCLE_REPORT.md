# ZestFlow 3.0 — Database Lifecycle Report (Phase 2)

- **PostgreSQL Lifecycle (`PostgresEngineManager`):** Uses SQLAlchemy `AsyncEngine` + `asyncpg` with `pool_pre_ping=True`, `pool_recycle=1800`, scoped `AsyncSession` (`rollback()` on error), and `await mgr.dispose()` releasing all pool connections cleanly with zero thread-shutdown warnings.
- **SQLite Legacy Lifecycle:** Existing `aiosqlite` tests still emit 2 `PytestUnhandledThreadExceptionWarning` warnings in `test_environment_integration.py` and `test_food_intelligence.py` when `aiosqlite` worker threads complete after function-scoped loop teardown; left un-suppressed per policy.
- **`anyio` Warning:** Resolved in Codespaces (`anyio 4.16.0`).

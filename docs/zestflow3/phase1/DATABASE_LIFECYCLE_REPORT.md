# ZestFlow 3.0 — Database Lifecycle Report

## Current Persistence Layer

- Engine: SQLite via `aiosqlite` (`WAL` journal mode, `busy_timeout=5000`, `synchronous=NORMAL`).
- Managers/Repositories:
  - `backend/database/cache.py` (`SQLiteCacheManager`)
  - `backend/database/review_repository.py` (`ReviewRepository`)
  - `backend/database/scheduled_order_repository.py` (`ScheduledOrderRepository`)
- FastAPI `lifespan` in `backend/main.py` initializes all three on startup and closes them in reverse order during shutdown (`schedule_repository.close()`, `review_repository.close()`, `cache_manager.close()`).

## Async Event-Loop Shutdown Warnings Observed

During `python -m pytest -q` (183 passed, 3 warnings), two `PytestUnhandledThreadExceptionWarning` warnings originated from `aiosqlite/core.py` (`_connection_worker_thread`):

1. `tests/test_environment_integration.py::test_environment_endpoints_and_ws_snapshot_compliance`
2. `tests/test_food_intelligence.py::test_food_intelligence_caches_coalesces_and_invalidates_schema`

Root cause: `aiosqlite`'s background worker thread attempted `future.get_loop().call_soon_threadsafe(...)` after a previous test's function-scoped event loop had closed (under Python 3.14 / `pytest-asyncio` `asyncio_default_fixture_loop_scope = function`). Warnings were **not** suppressed.

## Recommendation for Phase 2

When introducing PostgreSQL/PostGIS and SQLAlchemy/asyncpg (or upgrading SQLite cleanup fixtures), ensure explicit `await conn.close()` inside matching event loops and add dedicated shutdown regression tests.

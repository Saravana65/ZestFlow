# ZestFlow 3.0 — Alembic Migration Guide

- **Config:** `backend/alembic.ini` (`script_location = migrations`, `path_separator = os`).
- **Async Runner:** `backend/migrations/env.py` uses `async_engine_from_config` with `postgresql+asyncpg://`.
- **Initial Revision:** `0001_phase2_initial_postgis` (`CREATE EXTENSION IF NOT EXISTS postgis`, 13 migrated tables, `spatial_locations`, relational & GiST indexes).

## Verified Commands (Codespaces)

```bash
cd /workspaces/ZestFlow/backend
.venv/bin/python -m alembic heads
.venv/bin/python -m alembic upgrade head
.venv/bin/python -m alembic current
```

- `alembic current` output: `0001_phase2_initial_postgis (head)`.
- Downgrade/upgrade repeatability verified in `test_alembic_upgrade_downgrade_repeatability` against isolated `zestflow3_test`.

# ZestFlow 3.0 — Database Configuration Reference

Implemented in `backend/database/postgres_config.py` (`DatabaseSettings`, `load_database_settings()`):

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_BACKEND` | `sqlite` | `sqlite` or `postgresql` |
| `DATABASE_URL` | *(empty)* | Required when `DATABASE_BACKEND=postgresql` |
| `TEST_DATABASE_URL` | *(empty)* | Isolated test DB URL (`zestflow3_test`) |
| `DB_POOL_SIZE` | `5` | SQLAlchemy async pool size |
| `DB_MAX_OVERFLOW` | `10` | Max overflow connections |
| `DB_POOL_TIMEOUT_SECONDS` | `30` | Pool checkout timeout |
| `DB_POOL_RECYCLE_SECONDS` | `1800` | Connection recycle interval |
| `DB_CONNECT_TIMEOUT_SECONDS` | `10` | `asyncpg` connect timeout |
| `DB_ECHO_SQL` | `false` | SQL statement logging |
| `POSTGIS_ENABLED` | `true` (when pg) | Enables `PostGIS_Full_Version()` check |

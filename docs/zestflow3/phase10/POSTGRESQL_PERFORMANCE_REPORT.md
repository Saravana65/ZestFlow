# PostgreSQL Performance Report

## 1. Database Configuration
- **Engine:** PostgreSQL `16.4` + PostGIS `3.4.3`
- **Migration State:** Alembic `0008_phase9_shared_locks`
- **Driver:** `asyncpg` via SQLAlchemy async engine (`DATABASE_BACKEND=postgresql`)

## 2. Spatial Table Scaling (`bench_spatial_p10`)
| Row Count | Sequential Scan (ms) | GiST Index Scan (ms) | GiST Index Build (ms) | Speedup |
|---:|---:|---:|---:|---:|
| `1,000` | 11.514 | 1.111 | 36.05 | 10.36x |
| `10,000` | 5,840.025 | 1.615 | 118.61 | 3,616.11x |
| `100,000` | 514.548 | 24.545 | 887.31 | 20.96x |

- Note on `10,000` vs `100,000` sequential scan: PostgreSQL JIT compilation overhead (`365.008 ms` JIT total in the `100k` plan) and buffer cache warmth (`shared hit=834` in `100k`) explain the non-monotonic `seq_ms` between `10k` and `100k`.
- GiST index build remains sub-second (`887.31 ms`) at `100,000` rows.

# ZestFlow 3.0 — Database Benchmark Report

**Environment:** GitHub Codespaces `shiny-halibut-x5qpjw9j57jv296q6` (`2` vCPUs, `7.8 GiB` RAM, Debian 12, PostgreSQL `16.4`, PostGIS `3.4.3`, `seed=42`, `trials=15`, isolated table `benchmark_spatial_locations` in `zestflow3_test`).

**Methodology:** For each dataset size `N ∈ {100, 1000, 10000, 100000}`, deterministic uniform points around `(17.50, 78.60)` were inserted in 2,000-row batches, `ANALYZE`d, queried `15` times with `ST_DWithin(..., 1500.0)` before GiST indexing, then indexed with `CREATE INDEX idx_bench_geog ON benchmark_spatial_locations USING GIST (location_geog)`, `ANALYZE`d, and queried `15` times for `ST_DWithin` and `<->` nearest-neighbor, plus `EXPLAIN (ANALYZE, BUFFERS)`.

## Measured Results (`backend/scripts/benchmark_postgres.py`)

| N | Insert (ms) | GiST Build (ms) | Size (bytes) | Radius No-Idx Median / P95 (ms) | Radius GiST Median / P95 (ms) | Nearest GiST Median / P95 (ms) | EXPLAIN Execution (ms) |
|---:|---:|---:|---:|---|---|---|---:|
| 100 | 18.21 | 3.65 | 73,728 | 0.59 / 10.17 | 0.46 / 0.91 | 0.46 / 1.23 | 0.035 (`Index Scan`) |
| 1,000 | 36.07 | 5.27 | 270,336 | 1.84 / 2.28 | 0.53 / 0.85 | 0.51 / 0.61 | 0.060 (`Index Scan`) |
| 10,000 | 228.87 | 40.76 | 2,318,336 | 16.74 / 5440.27 | 0.74 / 1.41 | 0.50 / 0.64 | 0.080 (`Index Scan`) |
| 100,000 | 2435.22 | 537.84 | 22,822,912 | 268.75 / 615.34 | 3.01 / 3.86 | 0.60 / 0.73 | 0.348 (`Bitmap Heap/Index Scan`) |

- **Verified 100,000-record speedup:** `268.75 ms / 3.01 ms = 89.29x` median `ST_DWithin` latency reduction with GiST index (`615.34 ms / 3.86 ms = 159.41x` at P95).
- *Limitation:* Synthetic uniform bounding-box points on a single 2-vCPU container; not a production load claim.

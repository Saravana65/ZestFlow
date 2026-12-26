# Benchmark Framework Architecture

## 1. Implementation
- **Script:** `backend/scripts/phase10_benchmark_suite.py` (commit `3a78a1af6d11fd020ca9363d3c4a4e72353b70ae`)
- **Artifact Output:** `docs/zestflow3/phase10/results/phase10_summary.json`
- **API Exposure:** `GET /des/benchmarks` in `backend/main.py` serves the verified benchmark artifact to the Fleet Command Centre `Benchmarks` tab.

## 2. Captured Metadata & Telemetry
Every run records:
- `timestamp_utc`: `2026-12-25T23:20:58.757101+00:00`
- `git_sha`: `3a78a1af6d11fd020ca9363d3c4a4e72353b70ae`
- `python`: `3.12.11`
- `platform`: `Linux-6.8.0-1073-azure-x86_64-with-glibc2.36`
- `cpu_count`: `2`
- Deterministic workload fingerprints and result checksums (e.g., `workload_fingerprint: 19fff553614b`, `result_checksum: 18ad8538a1f240eb`).

## 3. Subsystem Coverage
The unified suite measures:
1. Road-network routing (`dijkstra`, `astar`, `gbfs`, `bidir_dijkstra`, `bidir_astar`, `alt`)
2. Bipartite allocation (educational Hungarian vs SciPy `linear_sum_assignment`)
3. Multi-order VRP & DBSCAN batching (`INDEPENDENT`, `GREEDY_BATCHING`, `OR_TOOLS_VRP`, `HYBRID_DBSCAN_VRP`)
4. Fleet scaling (`100` to `10,000` orders) & `cProfile` hotspot breakdown
5. Ten operational stress scenarios (`BASELINE_B_NEAREST` vs `STRATEGY_G_ADAPTIVE`)
6. ML batch inference scaling & 4-scenario ML ablation
7. PostgreSQL + PostGIS spatial index scaling (`1,000` to `100,000` rows) with `EXPLAIN (ANALYZE, BUFFERS)`
8. Live `uvicorn` HTTP API concurrency (`c=1..100`) and WebSocket fan-out (`10..100` clients)

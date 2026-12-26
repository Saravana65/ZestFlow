# Consolidated Benchmark Report — ZestFlow 3.0

All benchmarks use deterministic seeds and synthetic workloads unless noted otherwise. Raw exports are preserved in `artifacts/` and `docs/zestflow3/`.

| Subsystem | Scale / Workload | Verified Measurement |
| :--- | :--- | :--- |
| **PostGIS Spatial Query** | `100,000` synthetic points | `89.29x` speedup with GiST index |
| **Graph Routing** | Up to `50,000` nodes | Dijkstra, A*, Bidir A*, ALT, Yen benchmarked |
| **Hungarian Allocation** | Up to `250 x 250` matrix | `scipy.optimize.linear_sum_assignment` vs pure-Python `O(n^3)` |
| **DBSCAN + OR-Tools VRP** | Up to `100` orders, `20` riders | Constrained multi-stop batching with freshness |
| **ML Batch Inference** | `1,000` prediction rows | `175.02 ms` vectorized (`3.016m` synthetic XGBoost MAE) |
| **DES Fleet Scaling** | `10,000` synthetic orders | `BASELINE_B_NEAREST`: `38,622` events in `6.27s`; `STRATEGY_C_HUNGARIAN` up to `5,000` orders |
| **API Throughput** | `c=50` concurrent clients | `421.3 RPS` |
| **WebSocket Fan-Out** | `10`, `25`, `50` live Ingress clients | `1.0000` delivery ratio (`250/250` events at `c=50`, `0` duplicates) |
| **K8s Pod Failover** | Live `k3d` pod termination | `11.06s` backend recovery (`6/6` HTTP `200`); `10.03s` Redis restart recovery |
| **Observability Overhead** | `300` samples (disabled vs enabled) | `+0.0288 ms/req` median (`0.0001 ms` -> `0.0289 ms`) |

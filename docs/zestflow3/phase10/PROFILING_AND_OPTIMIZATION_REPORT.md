# Profiling and Optimization Report

## 1. `cProfile` Hotspot Breakdown (`medium_500`, `STRATEGY_G_ADAPTIVE`)
Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`cprofile_medium_500`).

- **Total profiled wall time:** `36.369s` (benchmark recorded `36,381.698 ms`)
- `_run_dispatch`: `36.100s` (`99.3%`)
- `optimize_batches_quality_aware`: `31.008s` (`85.3%`)
- `_solve_ortools_vrp`: **`27.333s`** (**`75.2%`** of total simulation wall time)

## 2. Identified Bottlenecks & Speedups
1. **OR-Tools VRP invocation frequency:** Accounts for `75.2%` of `medium_500` simulation runtime. `HYBRID_DBSCAN_VRP` (`0.5s` budget) cuts VRP latency by **1.81x** (`612.22 ms` vs `1,109.40 ms` for `OR_TOOLS_VRP` `1.0s`) while assigning the same `72/100` orders.
2. **Pure-Python Hungarian $O(N^3)$ scaling:** Took `8,819.89s` at `5,000` orders (`STRATEGY_C_HUNGARIAN`). SciPy `linear_sum_assignment` is **780.7x faster** at `250x250` (`2.233 ms` vs `1,743.399 ms`).
3. **ML per-row inference:** Vectorized batching achieves **166.9x speedup** at `1,000` records (`183.590 ms` vs `30,647.66 ms`).
4. **PostGIS spatial queries:** GiST indexing achieves **20.96x** benchmark speedup (`24.545 ms` vs `514.548 ms`) and **22.28x** `EXPLAIN ANALYZE` execution speedup (`23.054 ms` vs `513.641 ms`) at `100,000` rows.

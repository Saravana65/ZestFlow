# OR-Tools Resource Optimization

## Implementation (`backend/core/des_simulator.py`)
- **Workload-aware solver budget:** `0.05s` when `n_batch_orders > 25`, `0.10s` when `> 12`, else `0.20s`.
- **Debouncing & state-change detection:** Skips redundant OR-Tools re-solves when `ortools_sig == _last_ortools_sig` or within `ortools_debounce_mins=4.0` unless an urgent order (`deadline_mins - clock_mins <= 15.0`) is pending.
- **Cumulative budget guard & fallback:** When cumulative `ortools_ms >= 15000.0`, gracefully falls back to `GREEDY_BATCHING` without dropping hard feasibility constraints.

## Before vs After (`medium_500`, `STRATEGY_G_ADAPTIVE`)
| Metric | Phase 10 Baseline | Phase 11A Optimized |
|---|---:|---:|
| Orders Generated | 522 | 566 |
| Orders Delivered | 408 | **476** |
| Eligible Completion | 0.8111 | **0.8623** |
| Mean Delivery (mins) | — | 31.484 |
| Mean Delivery Quality | — | 0.7455 |
| Quality Violations | — | 67 |
| OR-Tools Invocations | — | 55 (`14,396.41 ms`) |
| Greedy Fallbacks | 0 | 10 |
| Wall Clock (ms) | 36,381.698 | **18,415.851** (**1.98x** faster) |

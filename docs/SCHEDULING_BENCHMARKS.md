# ZestFlow — Timely Ordering & Dynamic ETA Benchmark Results

All scenarios below were executed directly via `cd backend && python -m core.scheduling_benchmark` against deterministic simulation clocks and routes.

| Scenario | Created / Rejected | On-Time % | Rider Trips / Avoided | Pooled % | Kitchen Util % | Freshness Violations | Exec Time (ms) | Notes |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **A. Advance Lunch Ordering (10:30 → 13:00)** | 1 / 0 | 100.0% | 1 / 0 | 0.0% | 8.3% | 0 | 23.22 | `held_until_kot=True`, `kot_trigger=12:40` |
| **B. Scheduled Campus Pool (10 orders)** | 10 / 0 | 100.0% | 4 / 6 | 90.0% | 83.3% | 0 | 73.75 | 9/10 pooled across 4 riders |
| **C. Kitchen Capacity Overload (cap=4, req=6)** | 4 / 2 | 100.0% | — | — | 100.0% | 0 | 3.56 | 2 overflow orders rejected with `alternative_slots` |
| **D. Traffic Before Preparation (4x)** | 2 / 0 | 100.0% | 1 / 0 | 0.0% | 16.7% | 0 | 2.54 | Pending `SCHEDULED_HOLD` KOT shifted `7.56m` earlier |
| **E. Kitchen Delay After KOT Fired (12m)** | 1 / 0 | 0.0% | 1 / 0 | 0.0% | 8.3% | 0 | 1.73 | Kept prep progress (`7.0m -> 19.0m`), ETA updated `12.02 -> 24.02m` |
| **F. Freshness Mix (Biryani / Pizza / Ice Cream)** | 3 / 0 | 100.0% | 1 / 2 | 100.0% | 25.0% | 0 | 21.99 | `ice_cream_freshness_violated=False` |

# Statistical Analysis Report

## 1. Paired-Seed Stress Comparison (`seed=101`, 10 Scenarios)
Across all 10 scenarios in `docs/zestflow3/phase10/results/phase10_summary.json`:
- **Surge & shortage scenarios (`lunch_surge`, `dinner_surge`, `severe_rider_shortage`, `road_closures`, `combined_disruption`):** `STRATEGY_G_ADAPTIVE` delivered more orders (`+35` lunch, `+16` dinner, `+14` shortage, `+14` road closures, `+6` combined) and reduced mean delivery time (`34.02m` vs `50.36m` lunch; `31.92m` vs `62.31m` shortage) and total distance.
- **Light-load / strict-prep scenarios (`prep_delays`, `quality_sensitive`):** `BASELINE_B_NEAREST` had slightly lower mean delivery time (`23.30m` vs `25.32m`; `21.01m` vs `22.07m`), while `STRATEGY_G_ADAPTIVE` reduced total distance (`226.19 km` vs `254.01 km`; `275.37 km` vs `302.72 km`).

## 2. API Latency Distribution (`httpx` Load Test)
- Sample sizes: `n=20` (`c=1`), `n=30` (`c=10`), `n=75` (`c=25`), `n=150` (`c=50`), `n=300` (`c=100`).
- At `c=50` (`n=150`), mean `98.106 ms`, median `92.966 ms`, std `66.827 ms`, P95 `216.229 ms`, P99 `305.927 ms`, max `336.527 ms`.
- Limitation: `c=1` (`n=20`) and `c=10` (`n=30`) have small sample sizes, so P99 equals max (`27.508 ms` and `94.551 ms`).

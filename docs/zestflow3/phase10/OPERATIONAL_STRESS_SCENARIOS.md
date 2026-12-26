# Operational Stress Scenarios Report

All 10 scenarios ran with paired deterministic seed `101` comparing `BASELINE_B_NEAREST` against `STRATEGY_G_ADAPTIVE` (`docs/zestflow3/phase10/results/phase10_summary.json`).

| Scenario | Strategy | Gen | Deliv | Mean (m) | P95 (m) | On-Time | Dist (km) | Mean Quality | Wall (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `normal_weekday` | `BASELINE_B_NEAREST` | 65 | 65 | 32.857 | 48.560 | 0.7385 | 359.059 | 0.6540 | 23.182 |
| `normal_weekday` | `STRATEGY_G_ADAPTIVE` | 65 | 65 | 29.192 | 46.773 | 0.8462 | 279.659 | 0.6995 | 4,766.179 |
| `lunch_surge` | `BASELINE_B_NEAREST` | 141 | 82 | 50.362 | 81.441 | 0.3902 | 400.048 | 0.5797 | 49.225 |
| `lunch_surge` | `STRATEGY_G_ADAPTIVE` | 141 | 117 | 34.018 | 49.055 | 0.6752 | 351.208 | 0.7270 | 13,127.883 |
| `dinner_surge` | `BASELINE_B_NEAREST` | 151 | 91 | 48.499 | 90.134 | 0.4396 | 440.058 | 0.6106 | 47.430 |
| `dinner_surge` | `STRATEGY_G_ADAPTIVE` | 151 | 107 | 32.627 | 51.487 | 0.7290 | 365.999 | 0.7084 | 14,790.561 |
| `severe_rider_shortage` | `BASELINE_B_NEAREST` | 111 | 37 | 62.309 | 107.476 | 0.2162 | 208.434 | 0.4367 | 23.535 |
| `severe_rider_shortage` | `STRATEGY_G_ADAPTIVE` | 111 | 51 | 31.921 | 45.887 | 0.8039 | 175.131 | 0.6763 | 10,949.822 |
| `prep_delays` | `BASELINE_B_NEAREST` | 57 | 56 | 23.298 | 33.042 | 1.0000 | 254.006 | 0.8200 | 21.550 |
| `prep_delays` | `STRATEGY_G_ADAPTIVE` | 57 | 56 | 25.317 | 45.003 | 0.9286 | 226.186 | 0.7960 | 3,083.801 |
| `traffic_congestion` | `BASELINE_B_NEAREST` | 54 | 51 | 44.307 | 74.847 | 0.4510 | 265.190 | 0.5909 | 40.924 |
| `traffic_congestion` | `STRATEGY_G_ADAPTIVE` | 54 | 54 | 36.318 | 62.801 | 0.6481 | 208.247 | 0.6703 | 2,832.580 |
| `road_closures` | `BASELINE_B_NEAREST` | 79 | 39 | 71.721 | 122.941 | 0.2308 | 282.146 | 0.4690 | 28.215 |
| `road_closures` | `STRATEGY_G_ADAPTIVE` | 79 | 53 | 55.143 | 86.759 | 0.2264 | 247.488 | 0.5136 | 8,547.645 |
| `high_cancellations` | `BASELINE_B_NEAREST` | 85 | 66 | 27.090 | 39.785 | 0.9545 | 362.836 | 0.7324 | 35.759 |
| `high_cancellations` | `STRATEGY_G_ADAPTIVE` | 85 | 66 | 26.729 | 39.122 | 0.9545 | 300.801 | 0.7459 | 4,502.683 |
| `quality_sensitive` | `BASELINE_B_NEAREST` | 67 | 65 | 21.010 | 30.049 | 1.0000 | 302.719 | 0.7812 | 23.638 |
| `quality_sensitive` | `STRATEGY_G_ADAPTIVE` | 67 | 65 | 22.066 | 36.041 | 0.9692 | 275.374 | 0.7697 | 2,039.460 |
| `combined_disruption` | `BASELINE_B_NEAREST` | 142 | 28 | 85.217 | 165.008 | 0.2143 | 214.608 | 0.3816 | 35.446 |
| `combined_disruption` | `STRATEGY_G_ADAPTIVE` | 142 | 34 | 56.232 | 91.740 | 0.1176 | 188.642 | 0.4022 | 6,386.677 |

## Key Findings
- Under surge and shortage (`lunch_surge`, `dinner_surge`, `severe_rider_shortage`), `STRATEGY_G_ADAPTIVE` substantially improves deliveries (`+35` in `lunch_surge`, `+14` in `severe_rider_shortage`), on-time rate (`0.8039` vs `0.2162` in `severe_rider_shortage`), mean delivery time, and total distance.
- Under low-load / `prep_delays` and `quality_sensitive`, `BASELINE_B_NEAREST` achieves slightly lower mean delivery time (`23.298m` vs `25.317m`, `21.010m` vs `22.066m`) while `STRATEGY_G_ADAPTIVE` reduces total fleet distance (`226.186 km` vs `254.006 km`).

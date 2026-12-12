# ZestFlow — Phase 4 Pooling Benchmark Results (`backend/core/pooling_benchmark.py`)

Measured locally using `python -m core.pooling_benchmark` (all values represent simulated logistics scenarios using Haversine/speed-scaled matrices and illustrative simulated INR fee estimates; real-world road geometry uses OSRM when live).

| Scenario | Orders | Riders (Ind → Pool) | Distance (km) | Dist. Reduction | Avg ETA (m) | Violations | On-Time % | Acc / Rej | Cost (INR) | Sim. Savings | Time (ms) | Nodes |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `1_two_orders_same_rest_same_gate` | 2 | 2 → 1 | 2.012 → 1.006 | 50.00% | 10.51 | 0 | 100.0% | 1 / 0 | 76.62 → 43.31 | INR 33.31 | 0.504 | 11 |
| `2_multi_restaurant_to_campus` | 3 | 3 → 2 | 4.944 → 4.283 | 13.37% | 11.55 | 0 | 100.0% | 1 / 1 | 130.74 → 101.34 | INR 29.40 | 0.452 | 15 |
| `3_three_orders_nearby_gates` | 3 | 3 → 1 | 2.435 → 1.006 | 58.69% | 10.03 | 0 | 100.0% | 2 / 0 | 109.53 → 48.31 | INR 61.22 | 1.844 | 27 |
| `4_short_freshness_ice_cream` | 2 | 2 → 2 | 2.012 → 2.012 | 0.00% | 9.51 | 0 | 100.0% | 0 / 1 | 75.62 → 75.62 | INR 0.00 | 0.238 | 6 |
| `5_five_simultaneous_orders` | 5 | 5 → 2 | 4.111 → 1.936 | 52.91% | 10.23 | 0 | 100.0% | 3 / 2 | 183.02 → 90.77 | INR 92.25 | 1.606 | 29 |
| `6_ten_simultaneous_orders` | 10 | 10 → 4 | 7.546 → 4.062 | 46.17% | 10.20 | 0 | 100.0% | 6 / 12 | 359.79 → 183.58 | INR 176.21 | 3.576 | 59 |
| `7_twenty_simultaneous_orders` | 20 | 20 → 7 | 14.893 → 7.510 | 49.57% | 10.21 | 0 | 100.0% | 13 / 57 | 711.74 → 337.48 | INR 374.26 | 5.741 | 104 |
| `8_traffic_congestion_pooled` | 2 | 2 → 1 | 1.820 → 1.006 | 44.73% | 10.28 | 0 | 100.0% | 1 / 0 | 78.25 → 43.31 | INR 34.94 | 0.336 | 10 |
| `9_kitchen_delay_pooled` | 2 | 2 → 2 | 2.012 → 2.012 | 0.00% | 13.52 | 0 | 100.0% | 0 / 1 | 79.62 → 79.62 | INR 0.00 | 0.165 | 6 |
| `10_scheduled_lunch_hour_demand` | 6 | 6 → 2 | 5.460 → 2.204 | 59.63% | 10.60 | 0 | 100.0% | 4 / 3 | 224.52 → 98.39 | INR 126.13 | 2.351 | 50 |

## Key Observations
- **Zero Freshness Violations:** Every scenario maintained `0` freshness violations and `100.0%` on-time delivery; `4_short_freshness_ice_cream` and `9_kitchen_delay_pooled` rejected pooling cleanly (`2 → 2` riders) rather than compromising deadlines or adding deadhead distance.
- **Distance & Rider Reduction:** Compatible campus batches achieved **13.37%–59.63%** simulated distance reduction and avoided up to `13` rider trips in the 20-order surge scenario.

# ZestFlow — Multi-Stop Routing Optimization (`backend/core/route_optimizer.py`)

## Search State Representation
Unlike single-source shortest-path routing, multi-order pickup-and-delivery optimization represents each state as:

$$\text{State} = (\text{coord\_idx}, \text{picked\_mask}, \text{delivered\_mask})$$

Tracking:
- Current rider coordinate index (`0` = rider start, `1..N` = restaurant pickups, `N+1..2N` = campus gate drops).
- Bitmask of orders already picked up (and fixed pickup timestamps for mid-route reoptimization).
- Bitmask of orders already delivered.
- Accumulated elapsed travel/waiting time $g(n)$ in minutes and current rider bag load.

## Algorithms & Switching Rule
- **Normal Demand (`active_zone_orders < 4`):** Executes **Freshness-Constrained A\*** ($f(n) = g(n) + h(n)$) using an admissible Haversine / upper-bound-speed lower bound $h(n)$ in minutes.
- **Surge Demand (`active_zone_orders >= 4`):** Executes **Greedy Best-First Search** ($f(n) = h(n)$) bounded by `max_expansions`. If GBFS fails to find a freshness-feasible sequence, the optimizer automatically falls back to A\* and records `fallback_used=True` and `executed_algorithm="A_STAR"`.
- **Small-Pool Baseline:** `optimize_exhaustive_small_pool` verifies exact optimality on pools of `<= 4` orders.

## Dynamic Disruptions (`POST /chaos/traffic`, `POST /chaos/kitchen-delay`)
- **Traffic Injection:** Updates route segment multipliers, checks alternative road paths where supported, increments `route_version` only when geometry changes, and honestly reports freshness warnings on already picked-up orders if compromised.
- **Kitchen Delay:** Updates `food_ready_dt`, evaluates whether pooled batch mates remain freshness-feasible, and splits un-picked-up compromised orders onto a separate rider instead of spoiling existing orders.

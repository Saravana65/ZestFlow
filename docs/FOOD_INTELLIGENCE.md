# ZestFlow — Food Intelligence & Prep-Time Model

## Category Profiles (`backend/core/food_profile.py`)

ZestFlow defines 10 configurable food category profiles plus an `OTHER` conservative default:

| Category | Base KPT Range (mins) | Simulated Freshness Limit (mins) | Temp Sensitivity | Pooling Suitability |
|---|---:|---:|---|---|
| `ICE_CREAM` | 3–8 | 8 | `CRITICAL` | `LOW` |
| `COLD_BEVERAGES` | 3–10 | 12 | `HIGH` | `LOW` |
| `HOT_BEVERAGES` | 3–9 | 15 | `HIGH` | `LOW` |
| `FRIED_SNACKS` | 6–16 | 18 | `HIGH` | `MEDIUM` |
| `BURGERS` | 5–15 | 20 | `MEDIUM` | `MEDIUM` |
| `PIZZA` | 8–20 | 25 | `MEDIUM` | `HIGH` |
| `SOUTH_INDIAN` | 6–16 | 22 | `MEDIUM` | `MEDIUM` |
| `DESSERTS` | 4–14 | 25 | `MEDIUM` | `MEDIUM` |
| `BIRYANI` | 8–22 | 30 | `MEDIUM` | `HIGH` |
| `NORTH_INDIAN` | 10–24 | 30 | `MEDIUM` | `HIGH` |
| `OTHER` | 6–20 | 25 | `MEDIUM` | `MEDIUM` |

> **Simulation Disclaimer**: Freshness limits and prep times are illustrative simulation thresholds only, not scientific food-safety standards or real restaurant telemetry.

## Deterministic Kitchen Prep-Time Estimation (`backend/core/prep_time.py`)

Once an order's base food profile is retrieved (from Gemini, cache, or rule-based fallback), `PrepTimeEstimator` computes deterministic adjustments:

- **Quantity Adjustment**: Extra preparation minutes for `quantity > 1`.
- **Kitchen Queue Depth**: Additive minutes scaled by active `KOT_FIRED_PREPARING` orders at the same restaurant.
- **Peak Hour Rush**: Configurable multiplier during lunch (`12:00–14:59 IST`) and dinner (`19:00–21:59 IST`).
- **Chaos Kitchen Delay**: `POST /chaos/kitchen-delay` deterministically adds delay minutes via `recalculate_after_delay(...)` without re-querying Gemini.

## Hard Constraints & Deterministic Optimization

Gemini provides dish classification and initial parameter estimates **only**. All route selection, pooling acceptance (`PoolingEngine`), freshness deadline checks (`evaluate_multi_stop_freshness`), and reverse-scheduled KOT timing (`T_KOT = T_target - (T_KPT + T_transit + T_buffer)`) execute deterministically using Dijkstra / A* / GBFS.

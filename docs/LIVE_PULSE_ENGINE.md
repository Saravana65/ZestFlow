# ZestFlow — Live-Pulse Review Engine (`backend/core/reviews.py`)

## Exponential Time-Decay Mathematics

ZestFlow replaces stale lifetime averages with a rolling **48-hour** exponentially decayed Live-Pulse rating:

$$
\lambda = \frac{\ln(2)}{H_{1/2}}, \qquad
S_{\text{live}} = \frac{\sum_{i} r_i \, e^{-\lambda \cdot a_i}}{\sum_{i} e^{-\lambda \cdot a_i}}
$$

- $r_i \in [1.0, 5.0]$ is the validated rating of eligible review $i$.
- $a_i \in [0, 48]$ is the review age in hours relative to a consistent domain clock (`SIM_CLOCK` for `VERIFIED_SIM_ORDER`/`DEMO_FIXTURE`, `WALL_CLOCK` for `EXTERNAL_PUBLIC`).
- $H_{1/2} = 6.0$ hours default half-life (`LIVE_PULSE_HALF_LIFE_HOURS`), giving $\lambda \approx 0.115525\,\text{hr}^{-1}$.
- Numerically stabilized via shifted log-weights ($a_i - \min_j a_j$) and strictly bounded to $[1.0, 5.0]$.
- Reviews older than `LIVE_PULSE_WINDOW_HOURS` (48h) or with invalid/future timestamps are excluded from $S_{\text{live}}$ while non-future historical records remain tracked separately in `lifetime_avg_rating`.
- Empty or zero-eligible datasets return `live_pulse_score: null` and `review_tags: []`.

## Effective Sample Size & Confidence Categories

Weighted contribution can skew toward a single brand-new review, so ZestFlow reports **Kish's Effective Sample Size**:

$$
n_{\text{eff}} = \frac{(\sum w_i)^2}{\sum w_i^2}, \qquad w_i = e^{-\lambda a_i}
$$

- `INSUFFICIENT_DATA`: `eligible_count == 0`
- `LOW`: `eligible_count < 3` or `n_eff < 3.0` (`REVIEW_MIN_CONFIDENCE_SAMPLE_SIZE`)
- `MEDIUM`: `3 <= eligible_count < 8` or `n_eff < 6.0`
- `HIGH`: `eligible_count >= 8` and `n_eff >= 6.0`

## Synthetic Fixture Benchmark (`python -m core.review_benchmark`)

| Scenario (Explicit Synthetic Fixture) | Eligible / Total | Lifetime Avg | Unweighted Recent Avg | Live-Pulse Score | Confidence ($n_{\text{eff}}$) | Evidence-Backed Tags | Time (ms) |
|---|---:|---:|---:|---:|---|---|---:|
| 1. High lifetime with recent negatives | 2 / 5 | 3.700 | 1.750 | **1.74** | `LOW` (1.993) | `2 of 2 recent reviews noted prep delays (last 2h)`, `Temperature loss reported`, `Limited recent reviews (2)` | 1.372 |
| 2. Low lifetime with recent positives | 2 / 4 | 3.325 | 4.900 | **4.91** | `LOW` (1.993) | `Generous portions (last 2h)`, `Limited recent reviews (2)` | 1.307 |
| 3. Very limited recent reviews | 1 / 1 | 4.500 | 4.500 | **4.50** | `LOW` (1.000) | `Generous portions`, `Limited recent reviews (1)` | 0.303 |
| 4. No eligible reviews (>48h stale) | 0 / 2 | 4.500 | `null` | **`null`** | `INSUFFICIENT_DATA` (0.000) | `[]` | 0.393 |
| 5. Mixed dish-level feedback | 4 / 4 | 3.500 | 3.500 | **3.58** | `MEDIUM` (3.717) | `Mixed feedback on taste` | 1.003 |
| 6. Sudden increase in prep-delay complaints | 5 / 5 | 2.960 | 2.960 | **1.92** | `MEDIUM` (3.198) | `3 of 5 recent reviews noted prep delays (last 2h)` | 1.356 |

## Branch & Dish Isolation + Proposed Endpoints

- `build_restaurant_branch_id(...)` scopes ratings to each geocoded branch (e.g. Keesara vs Miyapur never merge).
- Dish queries (`food_item`) match normalized dish names (`chicken dum biryani`) without bleeding into other dishes.
- Proposed endpoints (awaiting frontend coordination before freezing into `simulation.schema.json`):
  - `GET /reviews/pulse?restaurant=...&food_item=...&restaurant_branch_id=...`
  - `GET /reviews/restaurant?restaurant=...&food_item=...&restaurant_branch_id=...`
  - `POST /reviews/submit` (requires `X-Review-Token` HMAC authorization header + `DELIVERED` order state)

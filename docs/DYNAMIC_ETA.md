# ZestFlow — Advanced Piecewise Dynamic ETA (`backend/core/dynamic_eta.py`)

## State-Dependent Equations

1. **`SCHEDULED_HOLD`**:
   $$\text{ETA} = \text{hold\_mins} + \max(\text{kpt\_remaining}, \text{approach\_est}) + \text{remaining\_transit} + \text{handover\_buffer}$$
2. **`KOT_FIRED_PREPARING`**:
   $$\text{ETA} = \max(\text{kpt\_remaining}, \text{extra\_pickup\_wait}, \text{approach\_remaining}) + \text{remaining\_transit} + \text{stop\_service} + \text{handover\_buffer}$$
3. **`RIDER_WAITING_AT_RESTAURANT`**:
   $$\text{ETA} = \max(\text{kpt\_remaining}, \text{extra\_pickup\_wait}) + \text{remaining\_transit} + \text{stop\_service} + \text{handover\_buffer}$$
4. **`OUT_FOR_DELIVERY`**:
   $$\text{ETA} = \text{extra\_pickup\_wait} + \sum_{i=\text{idx}}^{\text{drop}-1} d_i \cdot m_i + \text{stop\_service} + \text{handover\_buffer}$$
   *(with current partial segment scaled by $1 - \text{segment\_progress}$ and individual drop boundaries per pooled order).*
5. **`DELIVERED`**: $\text{ETA} = 0$.

## No Frozen ETAs & Freshness Protection

- Every tick, kitchen delay, traffic jam, pool insertion, route mutation, and stop completion recalculates live ETAs immediately — waiting riders and delayed kitchens visibly increase ETA.
- Freshness clocks start strictly at `food_ready_dt` and never reset across traffic reroutes or rider reassignments.
- `OnTimeDeliveryPredictor` reports `ON_TRACK`, `AT_RISK`, `EXPECTED_LATE`, `DELIVERED_ON_TIME`, and `DELIVERED_LATE` (`HEURISTIC_RISK_ONLY` unless calibrated Gaussian uncertainty data is supplied).

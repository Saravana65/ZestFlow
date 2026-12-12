# ZestFlow — Multi-Order Pooling Engine (`backend/core/pooling.py`)

## Architecture Overview
The Phase 4 pooling engine evaluates incoming, scheduled, and mid-route orders against active riders before selecting between **dedicated dispatch** and **multi-order pooling**:

1. **Geographic Candidate Clustering (`backend/core/clustering.py`):**
   - Uses Haversine distances over real geocoded coordinates to form campus delivery zones, hostel-gate clusters, and restaurant proximity clusters.
   - Geographic clustering identifies candidates only; no order is ever pooled on proximity alone.
2. **Hard Freshness & Precedence Planning (`backend/core/heuristics.py`, `backend/core/route_optimizer.py`):**
   - Freshness timers begin at `food_ready_time` (not merely departure) and include both post-ready restaurant waiting and transit duration.
   - Restrictive items (e.g., ice cream at `8.0` mins simulated limit) are pooled **only** when the complete multi-stop sequence satisfies their deadline.
   - Pickup-before-delivery precedence and rider carrying capacity (`max_capacity = 3`) are enforced as hard pruning rules during state expansion.
3. **Rider Assignment & Mid-Route Insertion (`backend/core/rider_assignment.py`):**
   - Scores active pools, selects the nearest idle rider when dedicated dispatch wins, spawns overflow simulated riders when needed, and preserves already-travelled segments during mid-route insertions without teleporting riders.
4. **Scheduled Order Cohort Pooling:**
   - Pre-scheduled `SCHEDULED_HOLD` orders with overlapping delivery windows (`<= 15 mins`) and compatible locations are evaluated for shared dispatch without delaying any order past its target delivery time.
5. **Weighted Cost Model & Simulated Savings (`backend/core/cost_model.py`):**
   - Evaluates plans across duration, distance, rider dispatch overhead, extra post-ready waiting, detour distance, and scheduled lateness.
   - Rejects pseudo-pools that increase total route distance or degrade objective score compared to independent deliveries.
   - Computes **illustrative simulated delivery fee savings** (INR) — explicitly NOT Swiggy pricing or rider payouts.
6. **Pool Lifecycle Management (`backend/core/pool_manager.py`):**
   - Maintains internal `PoolRecord` objects (`FORMING`, `ASSIGNED`, `PICKING_UP`, `IN_TRANSIT`, `COMPLETED`, `CANCELLED`) while keeping public REST and WebSocket contracts unchanged.

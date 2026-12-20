# Technical documentation

## System and API

The Expo web customer application uses the server catalogue, campus locations, session-scoped quotes, order history, cancellation, reviews and order events. The original Vite engineering interface reads the simulation snapshot and engineering WebSocket. In the local rehearsal two loopback listeners share one FastAPI lifespan and engine. SQLite stores receipts and serving data. The public Render services have separate engines. See the [architecture](SYSTEM_ARCHITECTURE.md), [API matrix](../../API_COMPATIBILITY_MATRIX.md) and [security notes](../../SECURITY_VERIFICATION.md).

| Operation | Interface | Input → output |
|---|---|---|
| Discover and select | GET /restaurants, /restaurants/{id}/menu, /locations, /search | Search or known catalogue IDs → server catalogue |
| Checkout | POST /v1/customer/session, /quotes, /orders | Session, cart, quote and idempotency key → priced and owned receipt |
| History and lifecycle | GET /v1/customer/orders and /orders/{id} under the customer prefix, POST /cancel and /reviews under the order path | Owned order → state update, eligible cancellation or review |
| Customer streaming | /v1/customer/orders/{id}/events | Scoped order authorization → receipt and tracking updates |
| Engineering | GET /simulation/state and /ws/simulation | Local engineering listener → shared simulation snapshot |

## Load-aware route search

**Student problem.** A route choice needs useful travel estimates even when campus demand rises. **Input and output.** Directed road graph, current edge travel times, endpoints and active zone count produce a path, cost and execution label. Dijkstra prioritizes accumulated cost `g(n)`. A* prioritizes `g(n)+h(n)`, where the travel-time lower bound uses straight-line distance divided by a graph-derived upper-bound speed. GBFS prioritizes `h(n)`. Below four active zone orders dispatch selects A*. At four or more it selects GBFS, with A* fallback on failed or infeasible paths. The Dijkstra reference is invoked separately. See [dispatcher](../../backend/core/dispatcher.py), [search](../../backend/core/graph_search.py) and [heuristics](../../backend/core/heuristics.py).

**Evidence and integration.** A* matched the Dijkstra cost in the reachable benchmark and GBFS reduced expansions at the cost of longer routes. Swiggy could evaluate a similar policy against latency and service-level budgets on a representative trace. Host runtime is load- and graph-specific, and GBFS supplies no shortest-path guarantee.

## Freshness-constrained Campus Pooling

**Student problem.** Independent trips to the same gate duplicate distance and cost. **Input and output.** Eligible orders contribute pickup, drop, readiness, freshness budget and rider capacity. The planner compares a dedicated route with a compatible set of shared stops. A candidate freshness margin is `F - max(0, t_drop - t_ready)` in minutes. The modeled fee is `bR + kD + mT + p·max(0,N−R)`, for riders R, distance D, duration T and order count N. Availability, detour and timing also influence the dispatch decision. See [pooling](../../backend/core/pooling.py), [freshness](../../backend/core/heuristics.py) and [cost model](../../backend/core/cost_model.py).

**Evidence and integration.** Three same-gate hot meals used one rider and cost ₹16.85 per student in the model. Mean delivery increased and the mixed-temperature fixture recorded a violation. A campus pilot would need packaging limits, rider capacity, measured kitchen readiness and gate handover times. A requested pool may still leave separately.

## Reverse KOT and Timely Ordering

**Student problem.** A delivery arriving during class misses the student's handover window. **Input and output.** Target arrival, kitchen prep, rider approach, transit, handover and buffer yield a timed KOT and dispatch plan. The calculation is `t_KOT = t_target − [max(T_prep,T_approach)+T_transit+T_handover+B]`. The scheduler establishes the kitchen release and dispatch events against the simulator clock and preserves once-only firing. See [KOT scheduler](../../backend/core/kot_scheduler.py).

**Evidence and integration.** In two controlled cases, arrival was 2.75 minutes early and 5.25 minutes late. The delayed case shows the planning buffer cannot guarantee punctuality. An operator integration would require reliable restaurant prep estimates and rider reservation policies.

## Dynamic ETA

**Student problem.** A static ETA cannot reflect kitchen queues or road disruption. **Input and output.** The active state, remaining preparation and approach, weighted route, stop service and traffic produce a remaining-time estimate. As an example, while preparing, the overlap model combines `max(remaining prep, remaining pickup wait, remaining approach)` with remaining transit and stop service. Scheduled hold adds time to release and delivered sets ETA to zero. See [ETA implementation](../../backend/core/dynamic_eta.py).

**Evidence and integration.** 4× segment traffic added 3.92 minutes and the injected kitchen delay added 8 minutes to the first-order forecast. Waiting and surge results show revisions can diverge from actual delivery. A field pilot would feed observed route, prep and handover events and report forecast error by state.

## Live-Pulse

**Student problem.** Lifetime ratings can hide a recent change in food quality. **Input and output.** Eligible reviews within a 48-hour window produce a recent score and confidence. Age in hours gives `w_i = exp(−ln(2)·age_i/6)`. The score is `sum(w_i·stars_i)/sum(w_i)` and effective sample size is `sum(w_i)^2/sum(w_i^2)`. A delivered-order review enters the eligible stream, with insufficient evidence surfaced separately. See [reviews implementation](../../backend/core/reviews.py).

**Evidence and integration.** Synthetic decline yielded 1.33 and recovery 4.67. A cutoff can create a sudden jump. A platform pilot would need review authenticity controls and volume thresholds, with lifetime rating and sample confidence displayed alongside recent scores.

See [engineering results](ENGINEERING_RESULTS.md) for full measurements and raw evidence links.

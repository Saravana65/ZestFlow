# ZestFlow — Reverse-Scheduled KOT & Rider Dispatch (`backend/core/kot_scheduler.py`, `dispatch_scheduler.py`)

## Reverse KOT Mathematics

$$
T_{\text{KOT}} = T_{\text{target}} - \Big(\max(T_{\text{KPT}}, T_{\text{approach}}) + T_{\text{transit}} + T_{\text{handover}} + T_{\text{buffer}}\Big)
$$

$$
T_{\text{dispatch}} = T_{\text{food\_ready}} - T_{\text{approach}}, \qquad T_{\text{food\_ready}} = T_{\text{KOT}} + T_{\text{KPT}}
$$

- **Preparation–Approach Overlap**: When a rider approaches the restaurant while the dish is cooking ($T_{\text{approach}} \le T_{\text{KPT}}$), overlap avoids double-counting both durations.
- **Single-Fire Priority Queue**: Scheduled events enter an event min-heap (`heapq`) keyed by `(timestamp, seq, event_type, order_id)`. Monotonic revision numbers and persistent `fired_kot_orders` guarantees ensure every KOT fires **exactly once**.
- **Rescheduling Stability**: Traffic congestion shifts un-fired `SCHEDULED_HOLD` KOT triggers earlier only when the change meets `KOT_RESCHEDULE_THRESHOLD_MINS` (`2.0m`). Once preparation begins, completed progress is never reset and orders never revert to `SCHEDULED_HOLD`.

## Intelligent Rider Dispatch (`dispatch_scheduler.py`)

`RiderDispatchScheduler` selects riders based on distance, active route commitments, traffic-adjusted approach time, freshness deadlines, and scheduled deadlines so riders arrive close to `food_ready_time` without teleportation or double-booking.

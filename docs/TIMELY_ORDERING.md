# ZestFlow — Timely Ordering Engine (`backend/core/timely_ordering.py`)

## Overview

Timely Ordering allows students to schedule meals for future same-day breaks, lunch breaks, or advance dates without firing kitchens prematurely.

## Lifecycle Workflow

1. **Validation**: Rejects past timestamps, schedules exceeding `MAX_ADVANCE_ORDER_HOURS` (`168h`), and physically impossible deadlines (`target_time` before `min_kpt + transit`), returning alternative slots when infeasible.
2. **Reverse KOT & Dispatch Planning**: Computes $T_{\text{KOT}}$ and $T_{\text{dispatch}}$, reserving both a 15-minute `KitchenCapacityManager` preparation slot and a `DeliverySlotManager` delivery window atomically under `asyncio.Lock`.
3. **Hold State (`SCHEDULED_HOLD`)**: Keeps future orders out of the active kitchen queue while pre-evaluating compatible scheduled pools within `SCHEDULED_POOL_WINDOW_MINS` (`10m`). Previously accepted orders are never delayed beyond `MAX_LATE_DELIVERY_MINS` merely to pack a pool.
4. **Campus Break Profiles**: Supports configurable campus break windows (`BREAKFAST`, `MORNING_BREAK`, `LUNCH_BREAK`, `EVENING_SNACKS`, `DINNER`) without hardcoding real institution timetables.
5. **Cancellation & Rescheduling**: Allowed cleanly while in `SCHEDULED_HOLD`, releasing kitchen/delivery slot reservations immediately and persisting revisions in `zestflow_schedules.db`.
6. **Simulation Clock Consistency**: All scheduling transitions advance strictly on `SimulationEngine.sim_clock` — pausing pauses holds and countdowns; resetting clears active sessions without leaking stale demo data (`SCHEDULE_RESTORE_ON_STARTUP=false` by default).

> **Simulation Disclaimer**: Kitchen preparation rates, break demand multipliers, and counter handover durations are simulation parameters — ZestFlow does not transmit real KOTs to restaurants or process real payments.

# Tracking Persistence (`stores/useOrderStore.ts`)

- Store version bumped to `version: 3` (`zestflow-orders-storage-v1`).
- Persists canonical order fields (`status`, `trackingScenarioId`, `simulatedRouteId`, `deliveredAtIso`, `reviewSubmitted`) rather than writing on every animation frame.
- Transient rider position, route progress, and ETA countdown are reconstructed deterministically on screen focus, tab switch, or app restart from persisted timestamps + `SchedulingClock`.
- `markOrderDelivered()` persists `deliveredAtIso` idempotently (only once).

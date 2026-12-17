# Timely Ordering Backend Integration Plan (Phase 17)

`DemoSchedulingQuoteProvider` (`services/schedulingQuoteProvider.ts`) is designed to be replaced by `ZestFlowBackendSchedulingProvider` in Phase 17.

## Expected Backend Responsibilities

- Authoritative Reverse KOT scheduling and kitchen capacity reservations.
- Backend simulation clock synchronization and dynamic ETA updates.
- Freshness-constrained scheduled pooling and rider dispatch.
- REST order creation (`SCHEDULED_HOLD` -> `ORDER_CONFIRMED` -> `PREPARING`) and WebSocket status updates.

## Capability Gaps (No Backend Edits in Phase 11)

- Existing FastAPI backend was not modified; dedicated mobile slot-availability and scheduling-quote preview endpoints with TTL tokens will be wired in Phase 17.

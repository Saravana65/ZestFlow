# Dynamic ETA (`services/dynamicETAService.ts`)

- **`SCHEDULED_HOLD`**: Time until `prepStartMs` + `max(prepMinutes, riderApproachMinutes)` + remaining transit/stops/handover.
- **`PREPARING`**: `max(remainingPrepMinutes, riderApproachMinutes)` + remaining transit/stops/handover.
- **`OUT_FOR_DELIVERY`**: Remaining weighted route travel + remaining pool stops + handover.
- **`DELIVERED` / `CANCELLED`**: `0` minutes.
- **`computeScheduledDeliveryRisk`**: Compares predicted handover vs requested delivery timestamp (`<= 5m`: `on_track`, `<= 12m`: `possible_delay`, `> 12m`: `expected_late`).

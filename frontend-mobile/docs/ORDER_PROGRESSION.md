# Order Progression (`services/demoTrackingService.ts`)

- **Immediate Standard**: `ORDER_CONFIRMED` -> `PREPARING` -> `READY_FOR_PICKUP` -> `OUT_FOR_DELIVERY` -> `DELIVERED`.
- **Scheduled**: Starts in `SCHEDULED_HOLD` until `estimatedPrepStartIso`, then transitions along the saved timeline without mutating historical snapshots.
- **Campus Pool**: Tracks `poolingStatus` (`FINDING_COMPATIBLE_ORDERS` -> `SHARED_DELIVERY_PLANNED` -> `PREPARING` -> `RIDER_COLLECTING` -> `OUT_FOR_DELIVERY` -> `DELIVERED`) with max 3 orders per rider and no peer customer PII.

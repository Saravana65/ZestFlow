# Scheduled Campus Pooling

- Both `demoSchedulingService` and `demoPoolingService` include `deliveryTiming` and `requestedDeliveryIso` in `buildCartFingerprint()`.
- When `deliveryMode === 'campus_pool'` and `deliveryTiming === 'SCHEDULED'`, `demoSchedulingService` includes `POOL_EXTRA_STOP_MINUTES` (6 mins) in handover/freshness exposure and checks branch `supportsCampusPool`.
- `validateCheckout()` and `placeSimulatedOrder()` verify both quotes refer to the same cart, location, and requested delivery timestamp.

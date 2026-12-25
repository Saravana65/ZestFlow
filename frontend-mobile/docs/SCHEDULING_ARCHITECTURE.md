# Scheduling Architecture

- **Mode vs Timing Separation**: `deliveryMode` (`STANDARD` | `CAMPUS_POOL`) and `deliveryTiming` (`IMMEDIATE` | `SCHEDULED`) are independent dimensions so scheduled orders can also use Campus Pool when eligible.
- **State (`stores/useCheckoutStore.ts`)**: Holds `deliveryTiming`, `selectedDateKey`, `selectedSlotId`, `requestedDeliveryIso`, `lunchBreakPresetId`, and transient `schedulingQuote` / `needsSchedulingReview`.
- **Validation & Placement**: `checkoutValidation.ts` and `demoOrderService.ts` verify quote TTL, `cartFingerprint` (including `deliveryTiming` and `requestedDeliveryIso`), and slot capacity before persisting `Order` with `status: 'SCHEDULED_HOLD'`.

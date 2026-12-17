# Checkout Architecture

## State & Service Boundaries

- **Cart State (`stores/useCartStore.ts`)**: Single source of truth for `items`, `activeRestaurantId`, `appliedCoupon`, `cookingInstructions`, and `deliveryDraft`.
- **Location State (`stores/useLocationStore.ts`)**: Provides `selectedLocation: CampusLocation | null` and `deliveryPreference`.
- **Checkout State (`stores/useCheckoutStore.ts`)**:
  - Persisted: `selectedPaymentMethod`, `deliveryMode`.
  - Transient (non-persisted): `checkoutStatus` (`idle | validating | processing_payment | creating_order | completed | failed`), `submissionAttemptId`, `lastError`, `simulationScenario`.
- **Order State (`stores/useOrderStore.ts`)**: Persisted `AsyncStorage` (`zestflow-orders-storage-v1`) store initialized with `demoOrders`, exposing `addOrder`, `getOrderById`, `hasOrderForAttempt`, `getActiveOrders`, `getCompletedOrders`, and `updateOrderStatus`.
- **Validation (`services/checkoutValidation.ts`)**: Pure validation verifying non-empty cart, single-restaurant consistency, item availability, selected campus location, valid coupon, and selected payment method.
- **Orchestration (`services/demoOrderService.ts`)**: `placeSimulatedOrder()` enforces idempotency via `submissionAttemptId`, re-computes bill in integer paise, runs `simulateDemoPayment()`, persists the immutable `Order` snapshot before clearing the cart, and preserves the cart on any failure.

## Phase 10 Campus Pooling Extension

- `useCheckoutStore` manages `deliveryMode` (`standard` | `campus_pool`), transient `poolingQuote`, and `needsPoolingReview`.
- `calculateCartBill` accepts `deliveryChargePaiseOverride` for eligible Campus Pool quotes without duplicating pricing logic.
- `validateCheckout` and `placeSimulatedOrder` verify quote eligibility, TTL, and `cartFingerprint` before order placement.

## Phase 11 Timely Ordering Extension

- `useCheckoutStore` manages `deliveryTiming`, `selectedDateKey`, `selectedSlotId`, `requestedDeliveryIso`, `lunchBreakPresetId`, and transient `schedulingQuote`.
- `validateCheckout` and `placeSimulatedOrder` verify scheduling quote eligibility, TTL, `cartFingerprint`, and slot capacity, persisting scheduled orders with `status: 'SCHEDULED_HOLD'`.

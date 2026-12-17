# Order Data Model

Defined in `models/order.ts`:

- **`OrderStatus`**: `'ORDER_PLACED' | 'ORDER_CONFIRMED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED'`.
- **`OrderItemSnapshot`**: Immutable snapshot of each `CustomizedCartItem` at order placement (`lineId`, `foodItemId`, `name`, `dietaryType`, `quantity`, `baseUnitPrice`, `customizationAdjustment`, `unitPrice`, `lineTotal`, `selections`, `specialInstructions`).
- **`Order`**:
  - `id`: Unique local order ID (`ZF-DEMO-...`).
  - `submissionAttemptId`: Idempotency key preventing duplicate orders on repeated taps/retries.
  - `restaurantId`, `restaurantName`
  - `items`: `OrderItemSnapshot[]`
  - `appliedCoupon`: `DemoCoupon | null`
  - `bill`: `CartBillBreakdown` (integer-paise verified)
  - `deliveryLocation`: `CampusLocation`
  - `deliveryPreference`: `DeliveryPreference`
  - `deliveryInstructions`, `cookingInstructions`, `scheduledDelivery`
  - `paymentMethod`: `DemoPaymentMethod`
  - `paymentStatus`: `PaymentStatus`
  - `paymentTransactionRef`
  - `status`: `OrderStatus`
  - `placedAtIso`, `estimatedEtaMinutes`
  - `orderSource`: `'zestflow_mobile_prototype'`
  - `isDemoData`: `true`

## Phase 10 Pooling Fields on `Order`

- `deliveryMode?: 'STANDARD' | 'CAMPUS_POOL'`
- `deliveryTiming?: 'IMMEDIATE' | 'SCHEDULED'`
- `poolingQuoteSnapshot?: PoolingQuote`
- `standardDeliveryFeePaise?: number`
- `finalDeliveryFeePaise?: number`
- `poolingSavingsPaise?: number`
- `poolingStatus?: PoolingOrderStatus`
- `useOrderStore` v2 `migratePersistedOrderState` backfills `deliveryMode: 'STANDARD'` and `poolingSavingsPaise: 0` on historical orders.

## Phase 11 Scheduled Order Fields

- `OrderStatus` includes `'SCHEDULED_HOLD'`.
- `Order` supports `requestedDeliveryIso`, `estimatedArrivalWindow`, `schedulingQuoteSnapshot`, `estimatedPrepStartIso`, `estimatedFoodReadyIso`, `estimatedRiderPickupIso`, `estimatedDeliveryHandoverIso`, and `schedulingScenarioId`.

## Phase 12 Tracking Fields on `Order`

- `trackingScenarioId?: TrackingScenarioId`
- `simulatedRouteId?: string`
- `deliveredAtIso?: string`
- `reviewSubmitted?: boolean`

## Phase 13 Review Completion Fields on `Order`

- `restaurantReviewSubmitted?: boolean`
- `reviewedFoodItemIds?: string[]`
- `reviewSubmitted?: boolean`

## Phase 14 Cancellation Fields on `Order`

- `cancelledAtIso?: string`
- `cancellationReason?: string`

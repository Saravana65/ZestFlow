# Order Placement Flow

```text
Cart (app/cart.tsx)
  └─> Checkout (app/checkout.tsx)
        ├─[Validate: cart, location, paymentMethod, coupon]
        │    └─ invalid ─> Show validation state, PlaceOrder disabled
        ├─[beginAttempt() -> submissionAttemptId]
        ├─[placeSimulatedOrder()]
        │    ├─ Idempotency check (hasOrderForAttempt)
        │    ├─ Re-calculate bill in integer paise (calculateCartBill)
        │    ├─ simulateDemoPayment(method, totalPayablePaise, scenario, attemptId)
        │    │    ├─ FAILED / CANCELLED -> Preserve cart, show error + Retry
        │    │    └─ SUCCESS / PENDING  -> Build immutable Order snapshot
        │    ├─ persistOrder(order) via useOrderStore.addOrder()
        │    │    ├─ storage failure -> Preserve cart, show storage error
        │    │    └─ persisted       -> clearCartAfterOrder()
        └─> router.replace('/order-confirmation/' + order.id)
              ├─> Track Demo Order -> /tracking/[orderId]
              └─> Orders Tab       -> app/(tabs)/orders.tsx
```

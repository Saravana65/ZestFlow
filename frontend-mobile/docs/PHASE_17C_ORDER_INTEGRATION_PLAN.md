# Phase 17C Order Integration Plan

1. **Prerequisite**: Approve isolated integration branch on `ZestFlow` backend for multi-item `POST /orders/create` + `Idempotency-Key` support (or restrict Connected Mode Phase 17C orders to single-item uncustomized orders with explicit UI notice).
2. **Checkout Guard**: Currently `app/checkout.tsx` blocks simulated order placement when `operatingMode === 'connected'`.
3. **Phase 17C Deliverables**:
   - Authoritative backend order creation (`POST /orders/create` with `X-Customer-Session`).
   - Connected order history (`GET /orders`) and detail (`GET /orders/{order_id}`) kept separate from Demo Mode `useOrderStore` local orders.
   - Connected cancellation (`POST /orders/{order_id}/cancel`) and `409 Conflict` handling.

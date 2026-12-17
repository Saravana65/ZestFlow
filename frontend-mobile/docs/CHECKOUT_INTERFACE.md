# Checkout Interface

> **Prototype Disclaimer:** ZestFlow-Mobile is an unofficial Swiggy Hackathon prototype. All addresses, delivery estimates, coupons, and payment options are local demonstration data.

## Screen Structure (`app/checkout.tsx`)

1. **`CheckoutHeader`**: Back button (returns to cart while preserving items, customizations, coupons, and instructions), restaurant name, total item count, and `DEMO` badge.
2. **`DeliveryAddressCard`**: Displays the selected `CampusLocation` (`label`, `categoryLabel`, `buildingOrGate`, `campusName`, `landmark`) from `useLocationStore` with a `CHANGE` action that routes to `/location`.
3. **`DeliveryEstimateCard`**: Displays the demonstration ETA range from the selected restaurant catalogue record.
4. **`DeliveryPreferenceCard`**: Radio-style selector for Delivery Mode:
   - **Standard Delivery (Demo)** — selectable in Phase 9.
   - **Campus Food Pooling** — non-selectable Phase 10 preview.
   - **Timely Ordering (Scheduled)** — non-selectable Phase 11 preview.
5. **`CheckoutOrderSummary`**: Expandable/collapsible list of `CustomizedCartItem` lines with dietary indicators, selected customization option names, special instructions, line totals, and an `EDIT CART` link.
6. **`DeliveryInstructions` & `CookingInstructions`**: Reused from `components/cart/`, persisting edits in `useCartStore`.
7. **`CouponCard` & `CouponSelectionSheet`**: Displays applied demo coupon or opens the coupon selector.
8. **`PaymentMethodCard` & `PaymentSelectionSheet`**: Displays the selected simulated payment method (`DEMO` / `SIMULATED` badge) and opens the bottom sheet to switch between Demo UPI, Demo Card, Demo Wallet, and Cash on Delivery (Demo), plus QA outcome scenarios (`success`, `failed`, `cancelled`).
9. **`BillDetails`**: Integer-paise verified breakdown from `calculateCartBill`.
10. **`PlaceOrderBar`**: Sticky bottom bar with total payable and duplicate-tap protection while processing.

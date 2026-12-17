# Pooling Pricing

- **Integer-Paise Engine (`services/poolingPricingService.ts`)**: `calculatePoolingFeeBreakdown()` computes `savingsPaise = max(0, standardDeliveryFeePaise - pooledDeliveryFeePaise)` with non-negative guards.
- **Authoritative Bill (`services/cartPricingService.ts`)**: `calculateCartBill(items, coupon, restaurantId, { deliveryChargePaiseOverride })` replaces `DELIVERY_FEE_PAISE` (3500 paise / ₹35) with `pooledDeliveryFeePaise` (e.g., 1500 paise / ₹15) only when Campus Pool is selected and eligible.
- **Coupon Separation**: Food-item coupon discounts continue to be computed on `itemSubtotalPaise + customizationTotalPaise` and are never duplicated or conflated with delivery-fee savings.

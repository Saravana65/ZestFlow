# Cart Pricing (`services/cartPricingService.ts`)

All calculations run in integer paise (`Math.round(rupees * 100)`):

1. `itemSubtotalPaise`: Sum of `baseUnitPrice * quantity`
2. `customizationTotalPaise`: Sum of `customizationAdjustment * quantity` (never double-counted)
3. `packagingChargePaise`: `1500` (₹15 illustrative)
4. `deliveryChargePaise`: `3500` (₹35 illustrative)
5. `platformFeePaise`: `500` (₹5 illustrative)
6. `illustrativeTaxPaise`: `Math.round((itemSubtotalPaise + customizationTotalPaise) * 0.05)`
7. `couponDiscountPaise`: Validated via `validateCouponForCart()`
8. `totalPayablePaise`: `max(0, foodAndCustom + fees + tax - discount)`

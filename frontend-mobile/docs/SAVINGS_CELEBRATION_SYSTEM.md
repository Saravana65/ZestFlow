# Savings Celebration System (`ZestFlow-Mobile`)

- **`SavingsCelebration.tsx`**: Displays `"YAY! You saved ₹[actual savings] on this order!"` with `CouponAppliedBadge`, `MaskedReveal`, `AnimatedNumber`, `0.95 -> 1.00` scale (`220ms` enter / `130ms` exit, `easings.easeInOut`), lightweight confetti dots, `success()` haptics, dismiss button, and reduced-motion bypass. Only renders when `visible && savingsAmount > 0 && couponCode`.
- **`SavingsSummaryBanner.tsx`**: Persistent compact banner (`"You're saving ₹[total] on this order!"`) showing coupon + Campus Pool savings from `calculateCartBill`, without double-counting.
- **`CouponSelectionSheet.tsx`**: Highlights the highest-savings eligible coupon (`BEST OFFER` `BadgePill`) and displays `"Add ₹[X] more to unlock this offer."` when `subtotal < minOrderAmount`.
- **`OrderConfirmationCard.tsx`**: Displays `Total savings (Demo)` from the persisted order's `bill.couponDiscount + bill.poolingSavings`.

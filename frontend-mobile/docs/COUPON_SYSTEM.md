# Demonstration Coupon System (`services/couponService.ts` & `data/demoCoupons.ts`)

4 fictional prototype coupons (`CAMPUS50`, `STUDENT10`, `LUNCHDEAL`, `GROUPMEAL`):
- Supports `flat` and `percentage` discounts with `minOrderAmount` and `maxDiscount` caps.
- Automatically revalidates whenever cart lines are added, incremented, decremented, edited, or removed, clearing ineligible coupons immediately.

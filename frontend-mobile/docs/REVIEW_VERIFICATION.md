# Review Verification (`services/reviewSubmissionService.ts`)

- **Eligibility**: Requires local prototype order (`orderSource === 'zestflow_mobile_prototype'`), `status === 'DELIVERED'`, `deliveredAtIso`, valid rating (`1..5`), and food item present in `order.items`.
- **Verification States**: `VERIFIED_SIMULATION_ORDER` (user-submitted local simulation orders), `UNVERIFIED_DEMO_FIXTURE` (showcase fixtures only), `INVALID`.
- **Duplicate Prevention**: Checks `useReviewStore` per `(orderId, RESTAURANT)` and `(orderId, FOOD_ITEM, foodItemId)` before persisting.

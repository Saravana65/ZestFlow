# Review Data Model (`models/review.ts`)

- **`OrderReviewRecord`**: `id`, `orderId`, `restaurantId`, `branchId`, optional `foodItemId` & `foodItemName`, `reviewType` (`RESTAURANT` | `FOOD_ITEM` | `DELIVERY_EXPERIENCE`), `overallRating` (`1..5`), optional `aspects` (`taste`, `freshness`, `packaging`, `portion`, `preparationExperience`), `selectedTags`, `writtenFeedback`, `sentiment`, `createdAtIso`, `verificationStatus`, `clockDomain`, `provenance`, `isDemoData: true`.

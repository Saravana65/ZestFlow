# Live-Pulse Interface

- **Restaurant Integration (`components/restaurant/RestaurantInformationCard.tsx`)**: Embeds `LivePulseCard` (48h window, eligible count, top tags, `Not enough recent reviews` fallback) and `LivePulseInfoSheet`.
- **Review Submission (`app/review/[orderId].tsx`)**: `RestaurantRatingCard`, deduplicated `DishRatingCard`s, `StarRatingSelector` (no preselected rating), feedback tags, `ReviewCommentInput`, and `ReviewConfirmationCard`.
- **Browsing (`app/reviews/restaurant/[id].tsx`, `app/reviews/dish/[id].tsx`)**: `RatingComparisonCard` (Catalogue Demo vs Local History vs 48h Live-Pulse), `KitchenQualityBreakdown`, filter chips, and `ReviewList`.

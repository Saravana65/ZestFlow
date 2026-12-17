# Restaurant Image Overlays & Starting Prices

- **Service (`services/restaurantPricingHelper.ts`)**:
  - `getRestaurantStartingPrice(restaurantId)`: Computes the minimum price across available (`isAvailable && availabilityStatus !== 'sold_out'`) items in `demoRepository.getFoodItems(restaurantId)`.
  - `getDeliveryBenefitInfo(restaurant)`: Displays `FREE DELIVERY` only when `offer.discountType === 'free_delivery'`, `CAMPUS SAVINGS` when `branch.supportsCampusPool`, or `SPECIAL OFFER` when `offer` exists.
- **UI**: Integrated into `components/restaurant/DeliveryBenefitBadge.tsx`, `RestaurantCard.tsx`, and `FeaturedRestaurantsCarousel.tsx` (`ITEMS AT ₹XX`).

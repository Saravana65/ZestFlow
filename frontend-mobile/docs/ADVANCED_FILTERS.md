# Advanced Filters & Sorting (`services/restaurantFilterService.ts`)

## Restaurant Filters (`RestaurantFilterState`)
- `pureVegOnly`, `openOnly`, `favoritesOnly`, `hasOffersOnly`
- `cuisines`, `minRating`, `maxDeliveryMinutes`, `maxCostForTwo`, `locality`, `deliveryZoneId`

## Dish Filters (`DishFilterState`)
- `dietaryTypes` (`veg`, `non_veg`, `egg`)
- `minPrice`, `maxPrice`, `cuisines`, `foodCategories`
- `bestsellersOnly`, `availableOnly`, `customizableOnly`, `hasOffersOnly`

Restaurant-level `costForTwo` filters are strictly isolated from individual dish `price` filters.

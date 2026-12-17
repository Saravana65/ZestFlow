# Restaurant Filtering & Sorting (`services/restaurantFilterService.ts`)

## Filter Controls (`RestaurantFilterBar` & `RestaurantFilterSheet`)

- **Cuisines**: Multi-select cuisine matching against `restaurant.cuisines`.
- **Pure Veg**: Filters `restaurant.isVegOnly === true`.
- **Minimum Rating**: Filters `restaurant.rating >= minRating` (`4.0+`, `4.3+`, `4.5+`).
- **Delivery Time**: Filters `restaurant.etaMinutesMin <= maxDeliveryMinutes` (`20`, `25`).
- **Cost for Two**: Filters `restaurant.costForTwo <= maxCostForTwo` (`₹250`, `₹280`, `₹350`, `₹500`).
- **Offers Only**: Filters `Boolean(restaurant.offer)`.

## Sorting Options

- `relevance`: Deterministic provisional score (`rating * 0.5 + (offer ? 0.2 : 0) + (isPromoted ? 0.15 : 0) - etaMinutesMin * 0.02`).
- `delivery_time`: Ascending `etaMinutesMin` (tie-break `distanceKm`).
- `rating`: Descending `rating`.
- `price_low_to_high`: Ascending `costForTwo`.
- `price_high_to_low`: Descending `costForTwo`.

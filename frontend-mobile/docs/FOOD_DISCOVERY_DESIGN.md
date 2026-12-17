# Food Discovery Design (`app/(tabs)/food.tsx`)

## Architecture

The Food tab is built around a single outer virtualized `FlatList` (`RestaurantResultsList`) so vertical scrolling remains smooth and avoids nesting virtualized lists inside `ScrollView`:

1. **FoodDiscoveryHeader**: Location selector + `AnimatedSearchBar` with discovery-specific suggestions.
2. **PromotionCarousel**: Demonstration banners linking directly to `/category/[id]`.
3. **FoodCategorySection**: 21 food categories (`data/foodCategories.ts`), each routing to `/category/[slug]`.
4. **Curated Collections**: 10 horizontal `FoodCollectionCard` items (`data/collections.ts`) routing to `/collection/[id]`.
5. **Student Meal Collections**: `Meals Under ₹99`, `Meals Under ₹149`, `Budget Lunch`, `Hostel & Group Meals` with price-verified dish counts.
6. **RestaurantFilterBar + All Restaurants**: Interactive filter chips, `RestaurantFilterSheet`, and virtualized `RestaurantCard` results.

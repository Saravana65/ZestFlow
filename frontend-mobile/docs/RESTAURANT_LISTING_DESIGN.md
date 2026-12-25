# Restaurant Listing Design

## Components

- `RestaurantCard` (`components/restaurant/RestaurantCard.tsx`): 16:10 `FoodImage` with bottom scrim, offer overlay, optional `CAMPUS POOL DEMO` indicator, persisted favourite heart (`useFavoritesStore`), rating badge, ETA, cuisines, branch locality, and cost for two.
- `RestaurantResultsList` (`components/discovery/RestaurantResultsList.tsx`): Virtualized `FlatList` configured with `initialNumToRender={8}`, `maxToRenderPerBatch={10}`, `windowSize={5}`, `SkeletonLoader` loading state, and an empty-results card with `Clear Filters`.
- **Large Catalogue Readiness**: `demoRepository.getRestaurantsPaginated(source, page, pageSize)` prepares incremental pagination for Phase 5's 100+ restaurant expansion.

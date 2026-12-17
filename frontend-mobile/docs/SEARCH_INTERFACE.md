# Search Interface (`app/search.tsx` & `components/search/`)

## Flow

1. **Discovery State (Empty Query)**: Shows persisted `SearchHistory` (`useSearchStore`), curated `TrendingSearches`, and `FoodCategorySection`.
2. **Autocomplete State (Typing)**: `SearchSuggestions` highlights matching query substrings and shows type badges (`RESTAURANT`, `DISH`, `CUISINE`, `CATEGORY`).
3. **Results State**: `SearchResultTabs` (`Restaurants (N)` / `Dishes (M)`), `SearchFilterBar` (including interpreted budget chip), paginated virtualized `FlatList`s (`pageSize = 20`), `SearchFilterSheet`, `SortBottomSheet`, and `SearchEmptyState`.
4. **State Preservation**: `currentQuery` is preserved in `useSearchStore` across navigation to `/restaurant/[id]` or `/dish/[id]` and back.

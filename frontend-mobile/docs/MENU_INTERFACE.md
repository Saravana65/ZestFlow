# Menu Interface (`services/menuService.ts` & `components/restaurant/`)

- **Menu Search (`MenuSearchBar`)**: Scoped exclusively to the active restaurant's menu, supporting dish names, category names, descriptions, synonyms, and bounded typo tolerance.
- **Dietary Filters (`MenuDietaryFilters`)**: `Veg`, `Non-Veg`, `Egg` (strictly separate from Veg), `Bestseller`, and `Available Only`.
- **Menu Categories (`MenuCategoryHeader`)**: Preserves `sortOrder` across all 342 catalogue sections, hides 0-match sections when filtered, and supports expand/collapse.
- **Menu Item Cards (`MenuItemCard`)**: Left-aligned dietary indicator, bestseller tag, name, price/slashed price, serving size, and expandable description (`Read more` / `Read less`), paired with right-aligned `112x112` `FoodImage` and overlapping `AnimatedAddButton`.

# Reference-Based UI Redesign Summary

- **Homepage (`app/(tabs)/home.tsx`)**: `DeliveryHeader` (location trigger, favourites & profile shortcuts, savings chip), `CurvedServiceTabs`, sticky `AnimatedSearchBar` + `VegModeToggle` (CSS `position: sticky` on web, `stickyHeaderIndices` on native), `DiscoveryFilterStrip`, `PromotionalCampaignBanner`, `PromotionCarousel`, `FoodCategorySection`, `FeaturedRestaurantsCarousel`, `ReorderQuickMealsSection`, `RecentlyViewedHomeSection`, `StudentCollectionsBanner`, and `RestaurantSection`s.
- **Voice Search (`hooks/useVoiceSearch.ts`, `app/search.tsx`)**: Uses Web Speech API when available (mic permission on demand only) and displays a clear inline text-search fallback when unsupported or denied.

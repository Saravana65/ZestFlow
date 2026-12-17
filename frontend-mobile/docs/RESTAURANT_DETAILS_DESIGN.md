# Restaurant Details Design (`app/restaurant/[id].tsx`)

## Architecture

Supports all **105** restaurants dynamically via indexed `demoRepository.getRestaurantById(id)` and `getRestaurantMenuSections(id)`:

- **RestaurantNavigationHeader**: Back button, scroll-revealed restaurant name (`scrollY` interpolation), search focus button, persisted favourite heart (`useFavoritesStore`), and native `Share.share()` action.
- **RestaurantInformationCard**: Name, branch/locality, distance, demonstration rating + count, ETA, operating hours, cost for two, subtle `"Campus delivery options available"` placement, and Kitchen Pulse preview placeholder.
- **RestaurantOffersCarousel**: Horizontal offer strip with Offer Details `BottomSheet`.
- **Single-SectionList Architecture**: Uses `SectionList` (never nested inside `ScrollView`) with `ListHeaderComponent`, expandable `MenuCategoryHeader`, memoized `MenuItemCard`, `FloatingMenuButton`, and `StickyCartPreview`.

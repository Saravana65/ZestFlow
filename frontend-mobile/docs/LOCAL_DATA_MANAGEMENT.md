# Local Data Management (`app/settings/index.tsx`)

- Separate, confirmation-gated local resets via `BottomSheet`:
  1. Clear recent searches (`useSearchStore.clearRecentQueries`)
  2. Clear viewing history (`useSearchStore.clearRecentlyViewed`)
  3. Remove all favourites (`useFavoritesStore.clearFavorites`)
  4. Reset profile preferences (`useProfileStore.resetProfile`)
  5. Full local demonstration reset (restores orders, reviews, cart, and preferences on device; never touches the original ZestFlow backend)

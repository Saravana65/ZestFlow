# Reverse Transitions (`ZestFlow-Mobile`)

- Backward navigation (Android hardware back, header back button, swipe-back) uses native Expo Router stack/modal dismissal so navigation never hangs on stale or recycled list coordinates.
- `useTransitionCleanup` and `SpatialTransitionOverlay`'s `cancelTransition()` safety timer ensure any interrupted forward transition is cleared immediately on back navigation.
- Source scroll positions and `useSearchStore` query state remain preserved across stack pushes/pops.

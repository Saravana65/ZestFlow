# Search Expand Implementation (`ZestFlow-Mobile`)

1. User taps read-only `SearchBar` on Homepage or Food tab (`components/navigation/SearchBar.tsx`).
2. `useMeasuredElement` captures `x, y, width, height, borderRadius` via `measureInWindow` and calls `beginTransition('search-bar', rect)` while `onPress()` immediately pushes `/search` (`fade_from_bottom`).
3. `SearchHeader` (`components/search/SearchHeader.tsx`) measures its input container and calls `registerDestination('search-bar', rect)`.
4. `SpatialTransitionOverlay` interpolates from source to destination rect and fades out (`pointerEvents="none"`), while `SearchHeader` auto-focuses the `TextInput` and preserves query text via `useSearchStore`.
5. **Fallback**: If `measureInWindow` returns `null` (e.g., off-screen or Jest), standard `fade_from_bottom` navigation proceeds with zero delay.

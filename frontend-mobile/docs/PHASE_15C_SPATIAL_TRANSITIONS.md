# Phase 15C — Spatial Continuity, Shared Element Transitions & Gesture Architecture

Phase 15C introduces the **Measured Element Transition Engine** (`animations/spatialTransition.ts` + `SpatialTransitionOverlay.tsx`) and refines gesture coordination across `BottomSheet` and horizontal carousels.

- **Search Expand**: `SearchBar` captures its screen geometry via `useMeasuredElement` and triggers `beginTransition('search-bar', rect)` before navigating to `app/search.tsx`, where `SearchHeader` registers its destination rect and cleans up on unmount.
- **Priority Continuity Flows**: Restaurant -> Menu, Dish -> Dish Details, Promo -> Collection, Timely Ordering -> Sheet, Live-Pulse -> Reviews, Order -> Order Details use consistent `FoodImage` geometry, `StagedFocusContainer`, and Expo Router native stack/modal transitions (`fade_from_bottom`) without experimental `sharedTransitionTag`.
- **Gesture Refinement**: `BottomSheet` enforces `activeOffsetY([-10, 10])` and `canDismiss`; `FoodCategorySection` wraps horizontal categories in `ElasticScrollContainer`.

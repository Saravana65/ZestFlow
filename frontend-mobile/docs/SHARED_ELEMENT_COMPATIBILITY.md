# Shared Element Compatibility Audit (`ZestFlow-Mobile`)

- **Installed Stack**: `expo ~58.1.3`, `react-native 0.88.2`, `expo-router ~58.1.0`, `react-native-reanimated 4.7.1`, `react-native-gesture-handler ~3.3.0`.
- **Decision**: Experimental Reanimated `sharedTransitionTag` is **not** enabled because it is not stably supported across Expo Router native-stack screens on Android without custom native build flags.
- **Classification of 7 Priority Flows**:
  1. Search Bar -> Search: **Measured Overlay Transition** (`SpatialTransitionOverlay`) + `fade_from_bottom` fallback.
  2. Restaurant Card -> Menu: **In-Screen Continuity + Native Stack** (`FoodImage` aspect ratio + `AnimatedFavouriteButton` sync).
  3. Dish Image -> Dish Details: **Conventional Native Stack + Matching `FoodImage` Geometry**.
  4. Promo Card -> Collection: **In-Screen Continuity** (`VelocityTiltCard` + `MaskedReveal`) + Native Stack.
  5. Delivery Timing Card -> Schedule Sheet: **In-Screen Continuity** (`AnimatedSegmentedControl` + `BottomSheet` spring slide).
  6. Live-Pulse Card -> Reviews: **In-Screen Continuity** (`MaskedReveal` + Native Stack).
  7. Order Card -> Order Details: **Conventional Native Stack + Immutable Snapshot**.

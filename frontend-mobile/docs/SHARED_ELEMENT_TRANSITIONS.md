# Shared-Element Transitions (`ZestFlow-Mobile`)

- **Technical Reality**: Expo Router (`~58.1.0`) with React Native Reanimated (`4.7.1`) in this project uses native stack transitions (`stackScreenTransitionOptions`, `modalScreenTransitionOptions`, and `fade_from_bottom` for `app/search.tsx` and `app/location/search.tsx`) without experimental `sharedTransitionTag` flags.
- **Fallback**: Visual continuity is maintained through consistent `FoodImage` aspect ratios (`imageAspectRatios.restaurantCard`, `foodCard`), `fade_from_bottom` search presentation, and `OriginAwareMenu` anchor-measured popovers where applicable.
- **Honest Disclosure**: True cross-screen shared-element geometry morphing is **not** claimed; standard native stack + modal transitions are used to guarantee stability across Android and Expo Go.

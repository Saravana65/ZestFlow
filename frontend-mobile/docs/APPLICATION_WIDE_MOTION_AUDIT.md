# Application-Wide Motion Audit (`ZestFlow-Mobile`)

| # | Technique | Component | Integrated Customer Screens | Status |
|---|---|---|---|---|
| 1 | Toggle Squash | `SquashToggle` | `SettingsToggle`, `app/showcase/motion-lab.tsx` | Integrated |
| 2 | Hold to Confirm | `HoldToConfirmButton` | `app/cart.tsx`, `app/orders/[id].tsx`, `app/settings/index.tsx`, Motion Lab | Integrated |
| 3 | Magnetic Button | `MagneticButton` | `CartCheckoutBar.tsx`, Motion Lab | Integrated |
| 4 | Tap Pill Glide | `AnimatedSegmentedControl` | `SearchResultTabs`, `DeliveryPreferenceCard`, `DeliveryTimingCard`, `app/(tabs)/orders.tsx` | Integrated |
| 5 | Skeleton Handoff | `SkeletonHandoff` | Motion Lab (list skeletons use `SkeletonLoader`) | Partial / Reusable |
| 6 | Button to Progress | `MorphingProgressButton` | `PlaceOrderBar.tsx`, `app/review/[orderId].tsx`, Motion Lab | Integrated |
| 7 | Origin-Aware Menu | `OriginAwareMenu` | Motion Lab (filter/sort sheets use `BottomSheet`) | Partial / Reusable |
| 8 | Search Expand | `app/search.tsx` | Route transition (`fade_from_bottom`) from Home/Food search bars | Compatibility Fallback |
| 9 | Velocity Tilt | `VelocityTiltCard` | `PromotionCarousel.tsx`, Motion Lab | Integrated |
| 10 | Liquid Heart | `AnimatedFavouriteButton` | `RestaurantCard.tsx`, Motion Lab | Integrated |
| 11 | Cross-Fade Icons | `AnimatedIconTransition` | `app/(tabs)/_layout.tsx`, `DeliveryPreferenceCard`, `DeliveryTimingCard` | Opacity+Scale Fallback (no native blur) |
| 12 | Expand Same Element | Route transitions | Expo Router stack transitions (`stackScreenTransitionOptions`) | Compatibility Fallback |
| 13 | Rubber Band Edge | `ElasticScrollContainer` | Motion Lab (native ScrollView/FlatList overscroll used on feeds) | Partial / Reusable |
| 14 | Reveal with Masks | `MaskedReveal` | `PoolingSavingsBanner.tsx`, `DeliveryCompletionCard.tsx`, Motion Lab | Integrated |
| 15 | Stage the Focus | `StagedFocusContainer` | `app/cart.tsx`, `DeliveryPreferenceCard`, `LiveETACard` | Integrated |
| 16 | Fitts's Law | `touchTargets`, `AppButton` | `AppButton` (`hitSlop`), `IconButton`, `BottomSheet`, `PlaceOrderBar` | Integrated |

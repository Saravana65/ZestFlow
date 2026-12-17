# Final Motion Audit (`ZestFlow-Mobile`)

| # | Interaction | Component | Customer Screen(s) | Classification |
|---|---|---|---|---|
| 1 | Toggle Squash | `SquashToggle` | `SettingsToggle` (`profile/notifications`, `settings`, `addresses/edit`) | Integrated |
| 2 | Hold to Confirm | `HoldToConfirmButton` | `app/cart.tsx`, `app/orders/[id].tsx`, `app/settings/index.tsx` | Integrated |
| 3 | Magnetic Button | `MagneticButton` | `CartCheckoutBar.tsx` | Integrated |
| 4 | Tap Pill Glide | `AnimatedSegmentedControl` | `SearchResultTabs`, `DeliveryPreferenceCard`, `DeliveryTimingCard`, `app/(tabs)/orders.tsx` | Integrated |
| 5 | Skeleton Handoff | `SkeletonHandoff` | Motion Lab (local synchronous data renders immediately) | Selectively Integrated |
| 6 | Button to Progress | `MorphingProgressButton` | `PlaceOrderBar`, `app/review/[orderId].tsx`, `app/profile/edit.tsx`, `app/addresses/edit.tsx` | Integrated |
| 7 | Origin-Aware Menu | `OriginAwareMenu` | `app/(tabs)/orders.tsx`, Motion Lab | Integrated |
| 8 | Search Expand | `SearchBar` + `SearchHeader` + `SpatialTransitionOverlay` | Home & Food Search -> `app/search.tsx` | Measured Overlay + `fade_from_bottom` Fallback |
| 9 | Velocity Tilt | `VelocityTiltCard` | `PromotionCarousel.tsx` | Integrated |
| 10 | Liquid Heart | `AnimatedFavouriteButton` | `RestaurantCard.tsx`, `RestaurantNavigationHeader.tsx` | Integrated (spring squash/pop) |
| 11 | Cross-Fade Icons | `AnimatedIconTransition` | `app/(tabs)/_layout.tsx`, `DeliveryPreferenceCard`, `DeliveryTimingCard` | Opacity+Scale Fallback (no native blur) |
| 12 | Expand Same Element | `FoodImage` + `SpatialTransitionOverlay` | Restaurant/Dish/Order/Live-Pulse/Promo routes | In-Screen Continuity + Native Stack Fallback |
| 13 | Rubber Band Edge | `ElasticScrollContainer` | `FoodCategorySection.tsx`, Motion Lab | Integrated |
| 14 | Reveal with Masks | `MaskedReveal` | `PoolingSavingsBanner`, `DeliveryCompletionCard`, `OrderConfirmationCard`, `KitchenQualityBreakdown` | Integrated (`overflow: 'hidden'` clip) |
| 15 | Stage the Focus | `StagedFocusContainer` | `app/cart.tsx`, `DeliveryPreferenceCard`, `LiveETACard` | Integrated |
| 16 | Fitts's Law | `touchTargets`, `AppButton` | `AppButton` (`hitSlop`), `IconButton`, `BottomSheet` | Integrated |

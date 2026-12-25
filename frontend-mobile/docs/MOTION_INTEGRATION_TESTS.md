# Motion Integration Tests (`ZestFlow-Mobile`)

- `tests/motionSystem.test.tsx`: Unit/component coverage for `SquashToggle`, `HoldToConfirmButton`, `MorphingProgressButton`, `AnimatedSegmentedControl`, `OriginAwareMenu`, `AnimatedFavouriteButton`, `SkeletonHandoff`, and `MotionLabScreen`.
- `tests/phase15FinalIntegration.test.tsx`: Verifies `PromotionCarousel` + `VelocityTiltCard`, `SearchResultTabs` + `AnimatedSegmentedControl`, `CartCheckoutBar` + `MagneticButton`, `PlaceOrderBar` + `MorphingProgressButton`, `DeliveryPreferenceCard`, `DeliveryTimingCard`, `LiveETACard`, and `DeliveryCompletionCard`.
- `tests/phase15bIntegration.test.tsx`: Verifies `AnimatedNumber` (normal + reduced motion + `tabularNums`), `RestaurantNavigationHeader` + `AnimatedFavouriteButton`, `OrderConfirmationCard` + `MaskedReveal`, `KitchenQualityBreakdown` + `MaskedReveal`, and `OrdersTabScreen` + `OriginAwareMenu` sort selection.
- **Mock Note**: Jest mocks `react-native-reanimated` and `react-native-gesture-handler`; unit tests verify state synchronization and component wiring, not native 60 FPS frame pacing.

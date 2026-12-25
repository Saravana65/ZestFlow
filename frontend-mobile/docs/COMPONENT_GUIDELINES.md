# Component Guidelines

## Foundational Components (`components/`)

All Phase 1 components are built strictly on `@/theme` tokens, support `360dp–430dp` viewports without horizontal overflow, and include accessibility roles/labels.

- `common/AppText`: Enforces `typographyVariants` and theme text colours.
- `common/AppButton`: `primary`, `secondary`, `outline`, `ghost` variants; `sm`/`md`/`lg` heights; loading spinner; Reanimated press-scale + haptic feedback.
- `common/IconButton`: Circular `surface`, `tinted`, and `ghost` icon triggers.
- `common/AnimatedPressable`: Reusable UI-thread press-scale wrapper with optional `expo-haptics`.
- `common/ScreenContainer`: `SafeAreaView` + `StatusBar` + optional `ScrollView` and `KeyboardAvoidingView`.
- `common/SectionHeader`: Title, optional subtitle, and right-aligned action link.
- `navigation/SearchBar`: Read-only button mode (for Home) and interactive `TextInput` mode (for Search), with voice icon slot.
- `food/FoodImage`: `expo-image` wrapper with fade-in load transition, aspect-ratio lock, and optional `LinearGradient` bottom scrim.
- `food/RatingBadge`: Colour-coded star pill (`>=4.0` green, `>=3.0` amber, `<3.0` red) + optional count label.
- `food/OfferBadge`: `overlay` (white over image scrim) and `inline` (blue tint pill) modes.
- `restaurant/RestaurantCard`: Composes `FoodImage`, `OfferBadge`, `RatingBadge`, and formatted ETA/distance/cost metadata.
- `ordering/QuantitySelector`: `ADD` button transitioning to `− count +` stepper.
- `feedback/SkeletonLoader`: Animated shimmer placeholder respecting reduced motion.
- `feedback/BottomSheet`: Modal overlay with Reanimated fade/slide transitions and safe-area bottom padding.

# Phase 16A.2 Visual Techniques & Customer-Facing Integrations

| # | Technique | Implementation | Customer-Facing Integration | Notes / Platform Honesty |
|---|---|---|---|---|
| 1 | Concentric Radius | `getConcentricRadius(outer, inset)` in `theme/surfaces.ts` | `RestaurantCard`, `PopularDishCard`, `ColourStackCard`, `LogoCover`, `StudentCollectionsBanner` | Formula: `Math.max(0, outer - inset)`. |
| 2 | Alpha Borders | `alphaBorders` in `theme/appearance.ts`, `getCardDepthStyle` in `theme/depth.ts` | `RestaurantCard`, `PopularDishCard`, `ColourStackCard`, `AccountSection`, `ProfileHeader` | `rgba(22,25,30,0.06/0.10/0.14)` light; `rgba(255,255,255,0.06/0.10/0.16)` dark. |
| 3 | Matched Icon Weight | `Ionicons.font` + `MaterialCommunityIcons.font` preloaded in `app/_layout.tsx`; `cat-bakery` fixed | Tab bar, headers, `FoodCategorySection`, `AccountOptionRow` | Eliminated `?` fallback on `Bakery`. |
| 4 | Masked Edges | `components/motion/MaskedEdgeContainer.tsx` | `PromotionCarousel`, `FoodCategorySection`, `Curated Collections` (`/food`), `Bestsellers` (`/restaurant/[id]`), `Motion Lab` | `pointerEvents="none"` `LinearGradient` edge masks. |
| 5 | Blurred Icon Swaps | `components/motion/AnimatedIconTransition.tsx` | Bottom tab bar (`app/(tabs)/_layout.tsx`), `Motion Lab` | **Honest fallback**: cross-platform opacity + scale + rotation (no native animated icon blur shader). |
| 6 | Dark More Depth | `darkPalette` in `theme/appearance.ts`, `useAppTheme()`, `useProfileStore.setAppearanceMode` | `ScreenContainer`, `TabsLayout`, `/home`, `/food`, `/profile`, `/settings`, `/settings/about`, `/showcase/motion-lab`, `SectionHeader`, `CartCheckoutBar` | Layered dark surfaces `#101114` -> `#16181C` -> `#1D2025` -> `#252930` with Light/Dark/System selector. |
| 7 | Dynamic Viewpoint | `components/motion/DynamicViewpointImage.tsx` | `app/restaurant/[id].tsx` hero banner (linked to `scrollY`) | Scroll-driven `translateY` + subtle scale inside clipped frame; respects reduced motion. |
| 8 | Multiply Blending | `theme/blending.ts` | Scrims & pill backdrops on `FoodImage` / `RestaurantCard` | **Honest fallback**: `supportsNativeMultiply: false`; uses calibrated translucent scrims instead of mislabeling opacity as multiply. |
| 9 | Bending Images | `components/motion/BendingImage.tsx` | `PromotionCarousel` (`/home`, `/food`) | Curved bottom arc clip without distorting food proportions. |
| 10 | Blue Scribbles | `components/motion/BlueScribble.tsx` (`#3975F5` / `#76A4FF` / `#2454C6`) | `SavingsCelebration`, `StudentCollectionsBanner`, `LogoCover`, `Motion Lab` | Lightweight cross-platform RN primitives (`underline`, `circle`, `arrow`, `sparkle`). |
| 11 | Clip Reveal | `components/motion/MaskedReveal.tsx` (`direction`: `bottom` / `top` / `left` / `right` / `center`) | `SavingsCelebration`, `Motion Lab` | Overflow-clipped directional reveal respecting reduced motion. |
| 12 | Fade and Sweep | `components/motion/FadeSweep.tsx` | `/home`, `/food`, `/profile`, `/restaurant/[id]`, `SavingsCelebration`, `Motion Lab` | Directional fade + sweep entrance. |
| 13 | Colour Stack | `components/motion/ColourStackCard.tsx` | `StudentCollectionsBanner` (`Campus Pool`, `Schedule Lunch`), `Motion Lab` | Layered accent stripe + elevated outer frame + concentric inner surface. |
| 14 | Logo Cover | `components/motion/LogoCover.tsx` | `app/settings/about.tsx`, `app/showcase/motion-lab.tsx` | Original ZestFlow prototype cover with concentric emblem & Blue Scribble sparkle. |

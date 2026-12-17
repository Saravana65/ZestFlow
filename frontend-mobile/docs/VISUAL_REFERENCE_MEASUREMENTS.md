# Visual Reference Measurements (`ZestFlow-Mobile`)

> **Status**: Provisional baseline measurements from the `@/theme` design system. Authorized Swiggy Android reference screenshots were not provided in this workspace, and no physical Android device or `adb` emulator was attached. Do not treat these values as measured Swiggy APK pixels.

## Screen & Component Measurements (dp / sp)

| Surface / Element | Measured / Token Value | Source |
|---|---|---|
| Screen horizontal margin | `16 dp` (`layout.screenHorizontal`) | `theme/layout.ts` |
| Section vertical gap | `24 dp` (`layout.sectionGap`) | `theme/layout.ts` |
| Header height | `56 dp` (`layout.headerHeight`) | `theme/layout.ts` |
| Bottom navigation bar height | `60 dp + safeAreaBottom` (`layout.bottomTabHeight`) | `theme/layout.ts` |
| Minimum touch target | `48 dp` (`touchTargets.minSize`) | `theme/layout.ts` |
| Button heights (`sm` / `md` / `lg`) | `36 dp` / `44 dp` / `50 dp` | `theme/layout.ts` |
| Card padding / gap | `12 dp` / `12 dp` | `theme/layout.ts` |
| Restaurant card aspect ratio | `16 / 10` (`imageAspectRatios.restaurantCard`) | `theme/layout.ts` |
| Food card aspect ratio | `4 / 3` (`imageAspectRatios.foodCard`) | `theme/layout.ts` |
| Promotional banner aspect ratio | `2.1` (`imageAspectRatios.banner`) | `theme/layout.ts` |
| Bottom sheet corner radius | `24 dp` (`bottomSheetTokens.borderRadius`) | `theme/layout.ts` |
| Bottom sheet drag handle | `40 dp × 4 dp` | `theme/layout.ts` |
| Primary background | `#FFFFFF` (`colors.background.primary`) | `theme/colors.ts` |
| Secondary surface background | `#F5F5F7` (`colors.background.secondary`) | `theme/colors.ts` |
| Subtle divider / border | `#E8E8EB` (`colors.border.subtle`) | `theme/colors.ts` |
| Representative test viewports | `360 dp`, `393 dp`, `412 dp`, `430 dp` | `theme/layout.ts` |

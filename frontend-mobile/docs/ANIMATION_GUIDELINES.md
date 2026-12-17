# Animation Guidelines

## Architecture

All animations run via `react-native-reanimated` (v4) worklets targeting 60 FPS on Android without blocking the JS thread.

## Utilities (`animations/`)

- **Presets (`animations/presets.ts`)**: `fadeIn`, `fadeOut`, `slideUp`, `slideDown`, `slideFromRight`, `slideFromLeft`, plus `useAccessibleMotion()` which returns `undefined` when OS reduced-motion is enabled.
- **Interactive Hooks (`animations/hooks.ts` & `animations/splash.ts`)**:
  - `useEntrySplashAnimation()`: Controlled logo opacity, scale (`0.92 -> 1.0`), and settle (`10dp -> 0`) on launch, respecting `useReducedMotion()`.
  - `usePressScale()`: Snappy spring scale (`0.96`) on press-in/out.
  - `useShimmerProgress()`: Continuous `1200ms` linear loop for `SkeletonLoader` (static `0.5` when reduced motion is active).
  - `useImageLoadTransition()`: Smooth `240ms` opacity fade-in on `expo-image` `onLoadEnd`.
  - `useScrollHeaderAnimation()`: UI-thread `useAnimatedScrollHandler` for collapsing headers and parallax hero images.
- **Phase 3 Homepage Animations**:
  - `AnimatedSearchBar` uses `FadeInDown` / `FadeOutUp` for rotating placeholder transitions, paused when unfocused or when `useReducedMotion()` is active.
  - `PromotionCarousel` pauses autoplay on drag interaction, when unfocused, or under reduced motion.
  - `HomeScreen` uses `useScrollHeaderAnimation(48)` on the UI thread for sticky search bar elevation.
- **Navigation Transitions**: `slide_from_right` for standard stack pushes, `fade_from_bottom` for Search, and `slide_from_bottom` modal for Checkout.

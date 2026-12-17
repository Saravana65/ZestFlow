# ZestFlow-Mobile

An independent React Native + Expo Router mobile application prototype for campus food delivery, inspired by modern Android food-delivery interaction patterns.

> **Project Isolation Notice**: `ZestFlow-Mobile` is a standalone workspace. It does not modify, connect to, or share code with the existing `ZestFlow` web/backend repository. All Phase 1 data is local demonstration data.

## Tech Stack

- **Framework**: React Native + Expo SDK 58 + Expo Router
- **Language**: TypeScript (`strict: true`)
- **Animations & Gestures**: React Native Reanimated 4, React Native Gesture Handler 3
- **Media & Haptics**: Expo Image, Expo Linear Gradient, Expo Haptics
- **State Management**: Zustand
- **Safe Area**: React Native Safe Area Context

## Getting Started

```bash
cd ZestFlow-Mobile
npm install
npx expo start
```

### Run TypeScript, Linting, and Tests

```bash
npx tsc --noEmit
npm test
```

## Documentation

- [Design System](docs/DESIGN_SYSTEM.md)
- [UI Reference Analysis](docs/UI_REFERENCE_ANALYSIS.md)
- [Component Guidelines](docs/COMPONENT_GUIDELINES.md)
- [Animation Guidelines](docs/ANIMATION_GUIDELINES.md)
- [Splash Screen & Entry](docs/SPLASH_SCREEN.md)
- [Location Experience](docs/LOCATION_EXPERIENCE.md)
- [Navigation Flow](docs/NAVIGATION_FLOW.md)
- [Homepage Design](docs/HOMEPAGE_DESIGN.md)
- [Asset Sources](docs/ASSET_SOURCES.md)
- [Navigation Design](docs/NAVIGATION_DESIGN.md)
- [Homepage Visual QA](docs/HOMEPAGE_VISUAL_QA.md)
- [Food Discovery Design](docs/FOOD_DISCOVERY_DESIGN.md)
- [Restaurant Listing Design](docs/RESTAURANT_LISTING_DESIGN.md)
- [Restaurant Filters](docs/RESTAURANT_FILTERS.md)
- [Food Discovery Visual QA](docs/FOOD_DISCOVERY_VISUAL_QA.md)
- [Catalogue Architecture](docs/CATALOGUE_ARCHITECTURE.md)
- [Catalogue Data Sources](docs/CATALOGUE_DATA_SOURCES.md)
- [Catalogue Generation](docs/CATALOGUE_GENERATION.md)
- [Catalogue Validation](docs/CATALOGUE_VALIDATION.md)
- [Catalogue Performance](docs/CATALOGUE_PERFORMANCE.md)
- [Restaurant Menu Structure](docs/RESTAURANT_MENU_STRUCTURE.md)
- [Search Engine](docs/SEARCH_ENGINE.md)
- [Search Ranking](docs/SEARCH_RANKING.md)
- [Fuzzy Search](docs/FUZZY_SEARCH.md)
- [Search Interface](docs/SEARCH_INTERFACE.md)
- [Advanced Filters](docs/ADVANCED_FILTERS.md)
- [Search Performance](docs/SEARCH_PERFORMANCE.md)
- [Search Visual QA](docs/SEARCH_VISUAL_QA.md)
- [Restaurant Details Design](docs/RESTAURANT_DETAILS_DESIGN.md)
- [Menu Interface](docs/MENU_INTERFACE.md)
- [Dish Details](docs/DISH_DETAILS.md)
- [Menu Navigation](docs/MENU_NAVIGATION.md)
- [Cart Preview Integration](docs/CART_PREVIEW_INTEGRATION.md)
- [Menu Visual QA](docs/MENU_VISUAL_QA.md)
- [Food Customization](docs/FOOD_CUSTOMIZATION.md)
- [Customization Profiles](docs/CUSTOMIZATION_PROFILES.md)
- [Cart Architecture](docs/CART_ARCHITECTURE.md)
- [Cart Pricing](docs/CART_PRICING.md)
- [Coupon System](docs/COUPON_SYSTEM.md)
- [Cart Persistence](docs/CART_PERSISTENCE.md)
- [Cart Visual QA](docs/CART_VISUAL_QA.md)
- [Mobile Development Roadmap](docs/MOBILE_DEVELOPMENT_ROADMAP.md)

## Phase 9: Checkout, Demo Payment & Simulated Order Placement

- **Checkout Flow (`app/checkout.tsx`)**: Campus delivery confirmation (`DeliveryAddressCard`), ETA card, Delivery Mode selector (Standard selectable; Campus Food Pooling Phase 10 & Timely Ordering Phase 11 previews), expandable `CheckoutOrderSummary`, delivery/cooking instructions, coupons, simulated payment selector (`PaymentSelectionSheet`), integer-paise `BillDetails`, and `PlaceOrderBar` with duplicate-tap protection.
- **Simulated Payments (`services/demoPaymentService.ts`)**: Demo UPI, Demo Card, Demo Wallet, and Cash on Delivery (Demo) with deterministic QA outcomes (`success`, `failed`, `cancelled`). No real payment credentials, UPI IDs, PINs, or gateways are used.
- **Order Placement & Persistence (`services/demoOrderService.ts`, `stores/useOrderStore.ts`)**: Idempotent `submissionAttemptId`, write-before-clear guarantee (`AsyncStorage` key `zestflow-orders-storage-v1`), cart preservation on failed/cancelled payment or storage failure, `app/order-confirmation/[id].tsx`, `app/tracking/[orderId].tsx`, and `app/(tabs)/orders.tsx`.

## Phase 10: Campus Food Pooling Experience

- **Delivery Mode & Pooling (`components/pooling/*`, `DeliveryPreferenceCard.tsx`)**: Added selectable Campus Pool option alongside Standard Delivery inside Checkout, with savings badge, ETA comparison, eligibility messages, and `CampusPoolInfoSheet`.
- **Deterministic Pooling Quote Service (`services/demoPoolingService.ts`, `data/poolingScenarios.ts`)**: Implemented `DemoPoolingQuoteProvider` (`PoolingQuoteProvider` interface) with 8 scenarios, freshness & rider-capacity (max 3) checks, cart-location fingerprinting, and 5-minute TTL.
- **Pricing & Order Integration (`services/cartPricingService.ts`, `services/demoOrderService.ts`, `stores/useOrderStore.ts`)**: Integer-paise delivery fee override, Campus Pool order snapshot (`deliveryMode`, `poolingQuoteSnapshot`, `poolingSavingsPaise`, `poolingStatus`), version 2 order migration, and Campus Pool confirmation/history/tracking UI.

## Phase 11: Timely Ordering & Scheduled Delivery

- **Scheduling UI (`components/scheduling/*`)**: `DeliveryTimingCard`, `ScheduleDeliverySheet`, `DeliveryDateSelector` (7-day IST calendar), `DeliveryTimeSlotSelector` (15-min slots), `StudentLunchBreakCard`, `SchedulingEligibilityMessage`, and `TimelyOrderingInfoSheet`.
- **Scheduling Services & Clock (`utils/schedulingClock.ts`, `services/demoSchedulingService.ts`)**: `DemoSchedulingQuoteProvider` with Asia/Kolkata `+05:30` calendar arithmetic, Reverse KOT timeline preview (`Lead Time = max(Prep, Rider Approach) + Transit + Handover + Buffer`), overnight operating-hours validation, slot capacity checks, and 13 deterministic scenarios.
- **Freshness Audit & Correction**: Corrected `demoPoolingService.ts` and `demoSchedulingService.ts` so post-preparation freshness exposure equals `handoverTime - foodReadyTime` (excluding kitchen cooking duration).

## Phase 12: Live Order Tracking, Simulated Rider Movement & Dynamic ETA

- **Schematic Campus Map (`components/tracking/DeliveryMap.tsx`)**: Offline-capable schematic route map with `RestaurantMarker`, `DestinationMarker`, Reanimated `AnimatedRiderMarker`, zoom, and recenter controls.
- **Tracking Progression & Dynamic ETA (`services/demoTrackingService.ts`, `services/dynamicETAService.ts`, `services/routeProgressService.ts`)**: Deterministic state progression for immediate, scheduled (`SCHEDULED_HOLD`), and Campus Pool orders across 14 scenarios, with traffic/kitchen delay simulation, scheduled risk (`On Track`, `Possible Delay`, `Expected Late Arrival`), post-prep freshness monitoring, and `DeliveryCompletionCard`.
- **Developer Demo Controls (`app/showcase/tracking-demo.tsx`)**: Isolated internal screen for simulation speed (`1×`, `5×`, `10×`, `30×`), pause/resume, clock advance, and scenario switching.

## Phase 13: 48-Hour Live-Pulse & Verified Order Reviews

- **Review Workflow (`app/review/[orderId].tsx`, `components/reviews/*`)**: Delivered-order verified review submission for restaurants and deduplicated dishes, with `StarRatingSelector` (no preselected rating), feedback tags, `ReviewCommentInput`, and `ReviewConfirmationCard`.
- **Live-Pulse Math Engine (`services/livePulseEngine.ts`, `services/reviewAggregationService.ts`)**: Rolling 48-hour window (inclusive) with 6-hour half-life exponential decay (`λ = ln(2)/6`), separate restaurant vs dish denominators, `Not enough recent reviews` fallback, `RatingComparisonCard`, `KitchenQualityBreakdown`, and `app/reviews/restaurant/[id].tsx` + `app/reviews/dish/[id].tsx`.
- **Developer Demo (`app/showcase/live-pulse-demo.tsx`)**: Isolated fixture loader & clock offset inspector.

## Phase 14: Profile, Saved Addresses, Order History & Settings

- **Profile & Preferences (`app/(tabs)/profile.tsx`, `app/profile/*`, `stores/useProfileStore.ts`)**: Local optional profile editing, student preferences, notification toggles, and verified simulation review history (`app/profile/reviews.tsx`).
- **Order History, Reorder & Cancellation (`app/(tabs)/orders.tsx`, `app/orders/[id].tsx`, `services/reorderService.ts`)**: Searchable/filterable/sortable order history, immutable order details, `ReorderConfirmationSheet`, and eligible local order cancellation (`SCHEDULED_HOLD`, `ORDER_PLACED`, `ORDER_CONFIRMED`).
- **Addresses, Favourites, Help & Settings (`app/addresses/*`, `app/favourites.tsx`, `app/recently-viewed.tsx`, `app/help/index.tsx`, `app/settings/*`)**: Saved campus address CRUD, synchronized favourites, recently viewed items, prototype FAQs, safe local data management, and `docs/VISUAL_AUDIT_INVENTORY.md`.


## Phase 15 — Advanced UI/UX Motion Design & Microinteraction System

- **Centralized Motion Tokens**: Extended `theme/animations.ts` with `motionDurations`, `gestureResistance`, `staggerIntervals`, `fittsTargets`, `interactionScales.squashToggle`, and `interactionScales.heartPop`.
- **Effective Reduced-Motion Hook**: Added `useEffectiveReducedMotion()` in `animations/hooks.ts` combining OS `useReducedMotion()` and the local `useProfileStore` `reducedMotionOverride` preference.
- **Reusable Motion Components (`components/motion/`)**:
  - `SquashToggle`, `HoldToConfirmButton`, `MagneticButton`, `AnimatedSegmentedControl`, `MorphingProgressButton`, `OriginAwareMenu`, `AnimatedFavouriteButton`, `AnimatedIconTransition`, `VelocityTiltCard`, `ElasticScrollContainer`, `MaskedReveal`, `StagedFocusContainer`, `SkeletonHandoff`.
- **Screen & Component Integrations**: Integrated `SquashToggle` into `SettingsToggle`, `AnimatedFavouriteButton` into `RestaurantCard`, `HoldToConfirmButton` into `app/orders/[id].tsx` and `app/settings/index.tsx`, and `MaskedReveal` into `PoolingSavingsBanner`.
- **Motion Lab Showcase**: Added `app/showcase/motion-lab.tsx` (registered in `app/_layout.tsx`) demonstrating all 16 microinteractions with Normal vs Reduced-Motion mode switching and Reset controls.
- **Documentation**: Added `docs/MOTION_DESIGN_SYSTEM.md`, `docs/MICROINTERACTIONS.md`, `docs/ANIMATION_COMPONENT_LIBRARY.md`, `docs/GESTURE_ARCHITECTURE.md`, `docs/FITTS_LAW_ACCESSIBILITY.md`, `docs/MOTION_PERFORMANCE.md`, and `docs/MOTION_VISUAL_QA.md`.


## Phase 15A — Visual Refinement, Typography, Photography & Design System

- **Typography**: Bundled **Inter** (`@expo-google-fonts/inter`, SIL OFL 1.1) in `app/_layout.tsx` and `theme/typography.ts`, with `tabular-nums` `price` and `etaDisplay` variants.
- **Modular Theme**: Added `theme/layout.ts` (`touchTargets`, `bottomSheetTokens`, `viewports`) and `theme/icons.ts` (`iconFamily`, `iconPairings`), refined `colors.background.secondary` (`#F5F5F7`) and `colors.border.subtle` (`#E8E8EB`).
- **Food Photography**: Upgraded category photography from 6 to **19 of 29** categories with newly generated studio photos (`26` unique food JPGs total; `52` files / `22,684,207` bytes in `assets/images/`). Remaining 10 categories hit `gemini-nano-banana-3` quota limits and retain intentional icon fallbacks.
- **Documentation**: Added `docs/VISUAL_REFERENCE_MEASUREMENTS.md`, `docs/PREMIUM_DESIGN_SYSTEM.md`, `docs/TYPOGRAPHY_SYSTEM.md`, `docs/COLOUR_GRADING.md`, `docs/FOOD_PHOTOGRAPHY.md`, `docs/IMAGE_ASSET_REGISTRY.md`, `docs/ICONOGRAPHY_SYSTEM.md`, `docs/VISUAL_COMPARISON_REPORT.md`, `docs/MICROINTERACTION_IMPLEMENTATION_MATRIX.md`, and `docs/PHASE_15A_VISUAL_QA.md`.


## Phase 15B — Application-Wide Microinteractions

- Added `AnimatedNumber` (`components/motion/AnimatedNumber.tsx`) with `tabular-nums` formatting and reduced-motion support, integrated into `CartCheckoutBar`, `PlaceOrderBar`, and `LiveETACard`.
- Integrated `AnimatedFavouriteButton` into `RestaurantNavigationHeader`, `MorphingProgressButton` into `app/profile/edit.tsx` and `app/addresses/edit.tsx`, `OriginAwareMenu` into `app/(tabs)/orders.tsx`, and `MaskedReveal` into `OrderConfirmationCard` and `KitchenQualityBreakdown`.
- Added `docs/PHASE_15B_INTEGRATION.md`, `docs/SIGNATURE_INTERACTION_SEQUENCES.md`, `docs/MOTION_INTEGRATION_TESTS.md`, `docs/PHASE_15B_VISUAL_QA.md`, and `tests/phase15bIntegration.test.tsx`.


## Phase 15C — Spatial Continuity, Measured Transitions & Gesture Architecture

- **Measured Transition Engine**: Added `animations/spatialTransition.ts` (`useSpatialTransitionStore`, `useMeasuredElement`, `useTransitionCleanup`) and `SpatialTransitionOverlay.tsx` mounted in `app/_layout.tsx`.
- **Search Expand**: `SearchBar.tsx` captures source geometry and `SearchHeader.tsx` registers destination geometry for `'search-bar'`, with immediate `fade_from_bottom` fallback.
- **Gesture & Scroll**: Refined `BottomSheet.tsx` (`activeOffsetY`, `canDismiss`) and wrapped `FoodCategorySection.tsx` in `ElasticScrollContainer`.
- **Documentation & Tests**: Added 9 Phase 15C docs and `tests/phase15cSpatialTransitions.test.tsx`.


## Phase 15D — Final Optimization, Accessibility & Asset Compression

- **Image Asset Optimization**: Optimized 32 food/banner/restaurant/category JPGs (`21,334,182` -> `2,198,903` bytes, 89.69% JPG reduction; total `assets/images/` `22,684,207` -> `3,548,928` bytes, 84.36% reduction).
- **WCAG AA Contrast**: Updated `colors.text.tertiary` (`#686B78`, ~5.3:1) and `colors.text.muted` (`#6E717E`, ~4.8:1) on `#FFFFFF`.
- **Benchmark & Motion Lab**: Added `scripts/benchmarkMotionUtilities.ts` (`100,000` ops in `21.66 ms`) and `AnimatedNumber` demo in `app/showcase/motion-lab.tsx`.
- **Docs & Tests**: Added 10 Phase 15D docs and `tests/phase15dOptimization.test.tsx`.


## Phase 15E — Advanced UX Principles & Premium Motion Rules

- Added `StickyActionBar`, `UndoSnackbar` (wired into `app/cart.tsx` for reversible cart line removal), `StaggeredRow`, and `BadgePill`.
- Refined `theme/animations.ts` (`popoverEnter: 220ms`, `popoverExit: 130ms`, `popoverScales.initial: 0.95`, `easings.easeInOut`, `springs.everyday` with `overshootClamping: true`, `pressDown: 0.97`).
- Updated `OriginAwareMenu` (`0.95 -> 1.00` scale, `220ms`/`130ms`), `SpatialTransitionOverlay` (ease-in-out + subtle arc), `data/searchSynonyms.ts` (`birani`, `dosai`, `burgr`), and `app/favourites.tsx` (`SquashToggle`).
- Added 8 Phase 15E docs and `tests/phase15eUxAndMotion.test.tsx`.

# Mobile Development Roadmap

## Phase 1 — Foundation & Design System (Current)
- Isolated `ZestFlow-Mobile` Expo Router + TypeScript workspace.
- Centralized `theme/` tokens, `animations/` utilities, `models/`, `data/` (demo dataset), `services/` repository layer, and `stores/` (Zustand).
- 14 reusable UI components + Component Showcase screen + Android `app.json`/`eas.json` configuration.

## Phase 2 — Splash, Entry Animations & Location Selection (Current)
- Seamless native splash handoff (`expo-splash-screen`) into Reanimated entry sequence (`useEntrySplashAnimation`).
- Persistent first-launch & location state via Zustand + `AsyncStorage` (`useAppStore`, `useLocationStore`).
- Dedicated Location Selection (`/location`), local Location Search (`/location/search`), Campus & Hostel Gate Directory (`/location/campus`), device GPS permission flow (`expo-location`), and drag-to-dismiss `LocationConfirmationSheet`.
- Provisional Home header displaying and allowing updates to the confirmed delivery location.

## Phase 3 — High-Fidelity Home Screen & Food Discovery (Current)
- Complete scrollable Home feed (`app/(tabs)/home.tsx`) with sticky `AnimatedSearchBar`, `DeliveryHeader`, `PromotionCarousel`, `FoodCategorySection`, `StudentCollectionsBanner`, `RestaurantSection`, and `PopularDishesSection`.
- Locally bundled offline-safe food, category, restaurant, and banner photography (`assets/images/`).
- Persisted restaurant favourites (`useFavoritesStore`) and quick-add `PopularDishCard`.

## Phase 4 — Food Discovery & Restaurant Listing (Current)
- Complete Food discovery tab (`app/(tabs)/food.tsx`) with 21 food categories, 10 curated restaurant collections, and 4 price-verified student meal collections.
- Reusable `CategoryResultsScreen` (`app/category/[id].tsx`) and `CollectionResultsScreen` (`app/collection/[id].tsx`).
- Interactive `RestaurantFilterBar`, `RestaurantFilterSheet`, deterministic sorting/filtering (`restaurantFilterService.ts`), and pagination-ready virtualized `RestaurantResultsList`.

## Phase 5 — Large-Scale Restaurant Catalogue & Asset Registry (Current)
- Deterministic 105-restaurant, 1,078-item Hyderabad demonstration catalogue (`data/catalogue/`) with 29 food categories, 20 restaurant collections, 10 student meal collections, and 22 campus locations.
- O(1) indexed `demoRepository` lookups, pagination, and `validateCatalogueIntegrity()` checks.
- Centralized `data/imageRegistry.ts` for locally bundled illustrative photography.

## Phase 6 — Intelligent Search, Ranking & Advanced Filtering (Current)
- Local indexed search engine (`searchIndex.ts`, `searchRanking.ts`, `searchEngine.ts`) across 105 restaurants and 1,078 dishes.
- Bounded Levenshtein typo tolerance (`fuzzySearch.ts`), regional synonyms (`searchSynonyms.ts`), and student budget query parser.
- Persisted `useSearchStore`, `Restaurants` & `Dishes` result tabs, tab-specific `SearchFilterSheet` & `SortBottomSheet`, and provisional `/dish/[id]` preview.

## Phase 7 — Restaurant Details, Menu & Food Selection (Current)
- Dynamic `app/restaurant/[id].tsx` supporting all 105 restaurants with `SectionList` menu categories, `RestaurantNavigationHeader`, `RestaurantInformationCard`, `RestaurantOffersCarousel`, `MenuSearchBar`, `MenuDietaryFilters`, `MenuItemCard`, `FloatingMenuButton`, and `StickyCartPreview`.
- Complete `app/dish/[id].tsx` (`DishDetails`) and single-restaurant cart conflict confirmation in `useCartStore`.

## Phase 8 — Food Customization, Add-Ons & Complete Cart (Current)
- 7 cuisine-specific customization profiles (`data/customizationProfiles.ts`), `FoodCustomizationSheet`, integer-paise `customizationPricing.ts`, and `cartPricingService.ts`.
- Versioned `useCartStore` persistence + migration, separate customized cart lines, `Edit` customization, `CookingInstructions`, `DeliveryInstructions`, `CouponSelectionSheet`, `BillDetails`, `CartValidation`, and `EmptyCart`.

## Phase 9 — Checkout & Order Placement Flow
- Complete Checkout screen, payment method selection UI, and order confirmation transitions.

## Phase 3 — ZestFlow Innovations & Ordering Flow
- **Intelligent Campus Food Pooling**: Group order pooling UI at hostel/academic block drop zones.
- **Timely Ordering**: Scheduled delivery slot picker in Checkout.
- **Live-Pulse Reviews**: Real-time campus delivery pulse tags and review feed.
- **Dynamic Delivery ETA**: Live tracking screen with campus drop-zone ETA updates.

## Phase 4 — Backend Integration & Release
- Swap `services/demoRepository.ts` with FastAPI HTTP/WebSocket clients.
- Production Android APK/AAB builds via EAS.

## Phase 9 — Checkout, Delivery Confirmation & Simulated Order Placement (Completed)

- Built `stores/useCheckoutStore.ts` and `stores/useOrderStore.ts` (persisted `AsyncStorage` order history).
- Built `components/checkout/*` and `components/orders/*`.
- Implemented `services/checkoutValidation.ts`, `services/demoPaymentService.ts`, and `services/demoOrderService.ts` with integer-paise bill verification, idempotency, and cart preservation on failure.
- Implemented `app/checkout.tsx`, `app/order-confirmation/[id].tsx`, `app/tracking/[orderId].tsx`, and `app/(tabs)/orders.tsx`.

## Phase 10 — Campus Food Pooling Experience (Completed)

- Created `models/pooling.ts`, `data/poolingScenarios.ts`, `services/poolingQuoteProvider.ts`, `services/demoPoolingService.ts`, `services/poolingPricingService.ts`.
- Extended `cartPricingService.ts`, `checkoutValidation.ts`, `demoOrderService.ts`, `useCheckoutStore.ts`, `useOrderStore.ts` (v2 migration).
- Built `components/pooling/*` and integrated Campus Pool into `app/checkout.tsx`, `app/order-confirmation/[id].tsx`, `app/tracking/[orderId].tsx`, `components/orders/OrderHistoryCard.tsx`, and `app/(tabs)/home.tsx`.

## Phase 11 — Timely Ordering & Scheduled Delivery (Completed)

- Created `utils/schedulingClock.ts`, `models/scheduling.ts`, `data/schedulingScenarios.ts`, `services/schedulingQuoteProvider.ts`, `services/demoSchedulingService.ts`.
- Audited and corrected post-preparation freshness calculation in `demoPoolingService.ts` (`handoverTime - foodReadyTime`).
- Built `components/scheduling/*` and integrated Timely Ordering into `app/checkout.tsx`, `app/order-confirmation/[id].tsx`, `app/tracking/[orderId].tsx`, `components/orders/OrderHistoryCard.tsx`, and `app/(tabs)/home.tsx`.

## Phase 12 — Live Order Tracking & Dynamic ETA (Completed)

- Created `models/tracking.ts`, `data/trackingRoutes.ts`, `data/trackingScenarios.ts`, `services/routeProgressService.ts`, `services/dynamicETAService.ts`, `services/trackingProvider.ts`, `services/demoTrackingService.ts`.
- Extended `utils/schedulingClock.ts` with `createAcceleratedClock` (`1×`/`5×`/`10×`/`30×`, pause/resume, advance).
- Extended `models/order.ts` and `stores/useOrderStore.ts` (`version: 3`) with `markOrderDelivered` and `isOrderEligibleForReview`.
- Built `components/tracking/*`, `app/tracking/[orderId].tsx`, and `app/showcase/tracking-demo.tsx`.

## Phase 13 — Live-Pulse Reviews & Kitchen Quality Intelligence (Completed)

- Created `models/review.ts`, `data/reviewTags.ts`, `data/reviewScenarios.ts`, `stores/useReviewStore.ts`.
- Built `services/livePulseEngine.ts`, `services/reviewAggregationService.ts`, `services/reviewTagAggregation.ts`, `services/sentimentService.ts`, `services/reviewSubmissionService.ts`, `services/reviewProvider.ts`.
- Built `components/reviews/*`, `app/review/[orderId].tsx`, `app/reviews/restaurant/[id].tsx`, `app/reviews/dish/[id].tsx`, and `app/showcase/live-pulse-demo.tsx`.

## Phase 14 — Profile, Saved Addresses & Complete Order History (Completed)

- Created `models/profile.ts`, `stores/useProfileStore.ts`, `services/reorderService.ts`, `components/profile/*`, `components/orders/ReorderConfirmationSheet.tsx`.
- Extended `useLocationStore` (saved address CRUD), `useOrderStore` (`cancelOrder`), and `useSearchStore` (`clearRecentlyViewed`).
- Implemented `app/(tabs)/profile.tsx`, `app/profile/*`, `app/(tabs)/orders.tsx`, `app/orders/[id].tsx`, `app/addresses/*`, `app/favourites.tsx`, `app/recently-viewed.tsx`, `app/help/index.tsx`, `app/settings/*`, and `docs/VISUAL_AUDIT_INVENTORY.md`.


## Phase 15 — Advanced UI/UX Motion Design & Microinteraction System (Completed)

- Extended `theme/animations.ts` and `animations/hooks.ts` (`useEffectiveReducedMotion`) for centralized motion tokens and reduced-motion accessibility.
- Built 13 reusable motion components in `components/motion/` and exported them from `components/index.ts`.
- Integrated `SquashToggle`, `AnimatedFavouriteButton`, `HoldToConfirmButton`, and `MaskedReveal` into existing settings, restaurant card, order detail, and pooling banner experiences.
- Added `app/showcase/motion-lab.tsx` for interactive verification of all 16 microinteractions.
- Added 7 Phase 15 motion architecture and QA documents in `docs/`.
- Added automated unit & component tests in `tests/motionSystem.test.tsx`.


## Phase 15A — High-Fidelity Visual Refinement, Typography & Photography (Completed)

- Installed `@expo-google-fonts/inter` (OFL 1.1) and wired `useFonts` in `app/_layout.tsx`.
- Modularized `theme/layout.ts` and `theme/icons.ts`; refined `theme/colors.ts` and `theme/typography.ts`.
- Upgraded food category photography from 6 to 19 dedicated studio photos and expanded `IMAGE_REGISTRY` / `resolveRepresentativeAsset`.
- Added 10 Phase 15A visual & microinteraction-readiness docs and `tests/phase15aVisualRefinement.test.tsx`.


## Phase 15 Final Integration — Application-Wide Motion Wiring (Completed)

- Wired motion primitives across `PromotionCarousel.tsx` (`VelocityTiltCard`), `app/(tabs)/_layout.tsx` (`AnimatedIconTransition`), `SearchResultTabs.tsx` (`AnimatedSegmentedControl`), `CartCheckoutBar.tsx` (`MagneticButton`), `app/cart.tsx` (`StagedFocusContainer`, `HoldToConfirmButton`), `PlaceOrderBar.tsx` (`MorphingProgressButton`), `DeliveryPreferenceCard.tsx` (`AnimatedSegmentedControl`, `AnimatedIconTransition`, `StagedFocusContainer`), `DeliveryTimingCard.tsx` (`AnimatedSegmentedControl`, `AnimatedIconTransition`), `LiveETACard.tsx` (`StagedFocusContainer`), `DeliveryCompletionCard.tsx` (`MaskedReveal`), `app/(tabs)/orders.tsx` (`AnimatedSegmentedControl`), and `app/review/[orderId].tsx` (`MorphingProgressButton`).
- Added `docs/PHASE_15_FINAL_INTEGRATION.md`, `docs/APPLICATION_WIDE_MOTION_AUDIT.md`, `docs/SHARED_ELEMENT_TRANSITIONS.md`, `docs/ANDROID_RUNTIME_QA.md`, `docs/PHASE_16_READINESS.md`, and `tests/phase15FinalIntegration.test.tsx`.


## Phase 15B — Application-Wide Advanced Microinteractions (Completed)

- Created `AnimatedNumber` (`components/motion/AnimatedNumber.tsx`) and integrated it into `CartCheckoutBar`, `PlaceOrderBar`, and `LiveETACard`.
- Completed customer-screen integrations for `OriginAwareMenu`, `MorphingProgressButton`, `AnimatedFavouriteButton`, and `MaskedReveal`.
- Added `docs/PHASE_15B_INTEGRATION.md`, `docs/SIGNATURE_INTERACTION_SEQUENCES.md`, `docs/MOTION_INTEGRATION_TESTS.md`, `docs/PHASE_15B_VISUAL_QA.md`, and `tests/phase15bIntegration.test.tsx`.


## Phase 15C — Spatial Continuity & Gesture Architecture (Completed)

- Built `animations/spatialTransition.ts` and `SpatialTransitionOverlay.tsx` (mounted in `app/_layout.tsx`) for safe measured element transitions without experimental `sharedTransitionTag`.
- Integrated Search Expand source/destination measurement in `SearchBar.tsx` and `SearchHeader.tsx`.
- Refined `BottomSheet.tsx` (`activeOffsetY([-10, 10])`, `canDismiss`) and `FoodCategorySection.tsx` (`ElasticScrollContainer`).
- Added 9 Phase 15C docs and `tests/phase15cSpatialTransitions.test.tsx`.


## Phase 15D — Final UI/UX, Motion, Accessibility & Asset Optimization (Completed)

- Resized and compressed 32 food JPGs (`21,334,182` -> `2,198,903` bytes, 89.69% reduction; total `assets/images/` `3,548,928` bytes).
- Refined `colors.text.tertiary` and `colors.text.muted` for WCAG AA `4.5:1` contrast.
- Added `AnimatedNumber` demo in `app/showcase/motion-lab.tsx` and `scripts/benchmarkMotionUtilities.ts`.
- Added 10 Phase 15D docs and `tests/phase15dOptimization.test.tsx`.


## Phase 15E — Advanced UX & Premium Motion Refinement (Completed)

- Created `StickyActionBar`, `UndoSnackbar`, `StaggeredRow`, and `BadgePill`.
- Refined `theme/animations.ts` (`popoverScales`, `popoverEnter`/`popoverExit`, `easings.easeInOut`, `springs.everyday`), `OriginAwareMenu`, and `SpatialTransitionOverlay`.
- Extended `data/searchSynonyms.ts` for forgiving search (`birani`, `dosai`, `burgr`) and wired `UndoSnackbar` into `app/cart.tsx` and `SquashToggle` into `app/favourites.tsx`.
- Added 8 Phase 15E docs and `tests/phase15eUxAndMotion.test.tsx`.

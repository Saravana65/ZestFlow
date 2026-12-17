# Microinteractions Catalog

1. **Toggle Squash** (`SquashToggle`) — Settings toggles, notification preferences.
2. **Hold to Confirm** (`HoldToConfirmButton`) — Order cancellation (`app/orders/[id].tsx`), full demo reset (`app/settings/index.tsx`).
3. **Magnetic Button** (`MagneticButton`) — Prominent CTA touch-position spring micro-translation.
4. **Tap Pill Glide** (`AnimatedSegmentedControl`) — Measured pill glide across options.
5. **Skeleton Handoff** (`SkeletonHandoff`) — Fade-out placeholder to content reveal without layout jump.
6. **Button to Progress** (`MorphingProgressButton`) — `idle | processing | success | failure | disabled`.
7. **Origin-Aware Menu** (`OriginAwareMenu`) — Trigger-measured menu with edge clamping and back-button dismissal.
8. **Search Expand** (`AnimatedSearchBar` -> `app/search.tsx`) — Smooth search transition preserving query & history.
9. **Velocity Tilt** (`VelocityTiltCard`) — Clamped `±3.5°` pan-velocity tilt.
10. **Liquid Heart** (`AnimatedFavouriteButton`) — `RestaurantCard` favourite synchronization with `useFavoritesStore`.
11. **Cross-Fade Icons** (`AnimatedIconTransition`) — Opacity, scale, and optional 180° rotation.
12. **Expand the Same Element** — Continuity card/element expansion with reliable standard fallback.
13. **Rubber Band Past the Edge** (`ElasticScrollContainer`) — Clamped elastic pan resistance (`0.35` damping, max `44px`).
14. **Reveal with Masks** (`MaskedReveal`) — `PoolingSavingsBanner` & confirmation reveals.
15. **Stage the Focus** (`StagedFocusContainer`) — Subtle `1.015×` focus highlight without hiding checkout details.
16. **Fitts's Law** (`fittsTargets`) — `48dp` minimum touch targets and `hitSlopDefault` (`8dp`).


## Phase 15B — Customer Screen Wiring

- `AnimatedNumber`: `CartCheckoutBar`, `PlaceOrderBar`, `LiveETACard`.
- `OriginAwareMenu`: `app/(tabs)/orders.tsx` (`orders-sort-toggle`).
- `MorphingProgressButton`: `PlaceOrderBar`, `app/review/[orderId].tsx`, `app/profile/edit.tsx`, `app/addresses/edit.tsx`.
- `MaskedReveal`: `PoolingSavingsBanner`, `DeliveryCompletionCard`, `OrderConfirmationCard`, `KitchenQualityBreakdown`.


## Phase 15E — Undo & Staggered Row

- `UndoSnackbar`: Integrated in `app/cart.tsx` for reversible item removal (`5000ms` window, `130ms` exit).
- `StaggeredRow`: Demonstrated in `app/showcase/motion-lab.tsx` and capped to initial visible rows.

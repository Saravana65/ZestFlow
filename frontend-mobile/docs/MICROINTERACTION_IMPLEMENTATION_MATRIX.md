# Microinteraction Implementation Matrix (`ZestFlow-Mobile`)

| # | Technique | Target Screen / Component | Trigger | Reduced-Motion Fallback | Accessibility Alternative |
|---|---|---|---|---|---|
| 1 | Toggle Squash | Filters & `SettingsToggle` (`SquashToggle`) | Press / toggle | Immediate thumb snap | `switch` role + state |
| 2 | Hold to Confirm | Order cancel & Demo Reset (`HoldToConfirmButton`) | Long-press hold | Instant progress fill on hold | Tap-twice accessible button |
| 3 | Magnetic Button | Primary CTAs (`MagneticButton`) | Pan / press | Scale-free static press | Standard pressable CTA |
| 4 | Tap Pill Glide | Tabs, Delivery mode/timing (`AnimatedSegmentedControl`) | Option press | Instant active pill switch | `tab` role + `selected` state |
| 5 | Skeleton Handoff | Lists & cards (`SkeletonHandoff`) | `loading` -> `false` | Instant swap without fade | Preserved container height |
| 6 | Button to Progress | Place Order / Submit (`MorphingProgressButton`) | Async submit | Static state label change | `busy` & `disabled` state |
| 7 | Origin-Aware Menu | Sort & contextual menus (`OriginAwareMenu`) | Anchor press | Instant modal display | Modal list + close button |
| 8 | Search Expand | Home/Food search (`app/search.tsx`) | Search bar press | Standard route push | Direct input focus |
| 9 | Velocity Tilt | Promotional cards (`VelocityTiltCard`) | Horizontal pan | Zero tilt | Static card press |
| 10 | Liquid Heart | Restaurant cards (`AnimatedFavouriteButton`) | Heart tap | Instant colour swap | Toggle button + label |
| 11 | Cross-Fade Icons | Dynamic icons (`AnimatedIconTransition`) | Active boolean | Instant icon swap | Distinct state labels |
| 12 | Expand Same Element | Restaurant & dish detail navigation | Card tap | Standard stack push | Standard route navigation |
| 13 | Rubber Band Edge | Scroll containers (`ElasticScrollContainer`) | Overscroll drag | Standard ScrollView | Native scroll behavior |
| 14 | Reveal with Masks | Savings banner (`MaskedReveal`) | Mount / reveal | Immediate full visibility | Full-opacity text |
| 15 | Stage the Focus | Checkout highlights (`StagedFocusContainer`) | Focus active | Static border highlight | Clear focus outline |
| 16 | Fitts's Law | `AppButton`, `IconButton`, `touchTargets.minSize` | All taps | Preserved 48 dp targets | `hitSlop` on compact buttons |


## Phase 15B Integration Status Updates

- `OriginAwareMenu`: Integrated in `app/(tabs)/orders.tsx` (`orders-sort-toggle`).
- `MorphingProgressButton`: Integrated in `PlaceOrderBar.tsx`, `app/review/[orderId].tsx`, `app/profile/edit.tsx`, and `app/addresses/edit.tsx`.
- `AnimatedFavouriteButton`: Integrated in `RestaurantCard.tsx` and `RestaurantNavigationHeader.tsx`.
- `MaskedReveal`: Integrated in `PoolingSavingsBanner.tsx`, `DeliveryCompletionCard.tsx`, `OrderConfirmationCard.tsx`, and `KitchenQualityBreakdown.tsx`.
- `AnimatedNumber`: Integrated in `CartCheckoutBar.tsx`, `PlaceOrderBar.tsx`, and `LiveETACard.tsx`.

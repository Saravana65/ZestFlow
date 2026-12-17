# Phase 15 Visual Audit Inventory

Prepared at the end of Phase 14 as the checklist for Phase 15 visual refinement.

## Global Visual Limitations (Current Baseline)

- **Typography**: Uses platform default sans-serif stack (`Roboto` / `System`) rather than custom bundled geometric sans fonts.
- **Food Category Imagery**: Dedicated bundled photography exists for core categories, while 23 secondary food categories still reuse fallback category imagery (`docs/VISUAL_AUDIT_INVENTORY.md` target for Phase 15).
- **Delivery Map**: Offline schematic campus route diagram (`DeliveryMap.tsx`) rather than geographic road tiles.
- **Reference Screenshots**: Authorized Swiggy Android screenshots were not supplied; current screens are provisional designs using `@/theme`.
- **Device Verification**: Pending physical Android / emulator visual capture.

## Implemented Customer-Facing Screens

| Screen Route | Main Components | Current Reference Status | Required Verification |
|---|---|---|---|
| `app/index.tsx` | Splash & Entry sequence | Provisional `@/theme` | Physical Android launch & transition |
| `app/location/*` | Location search, campus gate list, confirmation sheet | Provisional `@/theme` | 360–430dp layout & keyboard QA |
| `app/(tabs)/home.tsx` | `DeliveryHeader`, `AnimatedSearchBar`, `PromotionCarousel`, `FoodCategorySection`, `RestaurantSection`, `PopularDishesSection` | Provisional `@/theme` | Scroll header & carousel snap QA |
| `app/(tabs)/food.tsx` | `RestaurantFilterBar`, `FilterBottomSheet`, `RestaurantResultsList` | Provisional `@/theme` | Sticky filters & list virtualization QA |
| `app/search.tsx` | Search tabs, autocomplete, recent searches | Provisional `@/theme` | Keyboard & tab switch QA |
| `app/restaurant/[id].tsx` | `RestaurantInformationCard`, `LivePulseCard`, `MenuItemCard`, `StickyCartPreview` | Provisional `@/theme` | Menu collapse & ADD transition QA |
| `app/cart.tsx` | `CartItemCard`, `CouponCard`, `BillDetails`, `CartCheckoutBar` | Provisional `@/theme` | Customization edit & coupon sheet QA |
| `app/checkout.tsx` | `DeliveryAddressCard`, `DeliveryPreferenceCard`, `DeliveryTimingCard`, `PaymentSelectionSheet`, `PlaceOrderBar` | Provisional `@/theme` | Pooled + Scheduled checkout flow QA |
| `app/order-confirmation/[id].tsx` | `OrderConfirmationCard`, `BillDetails` | Provisional `@/theme` | Confirmation animation & back nav QA |
| `app/tracking/[orderId].tsx` | `DeliveryMap`, `LiveETACard`, `TrackingBottomSheet`, `DeliveryCompletionCard` | Provisional schematic map | Rider marker & sheet gesture QA |
| `app/review/[orderId].tsx` | `RestaurantRatingCard`, `DishRatingCard`, `ReviewConfirmationCard` | Provisional `@/theme` | Star rating & keyboard QA |
| `app/reviews/restaurant/[id].tsx` & `dish/[id].tsx` | `RatingComparisonCard`, `KitchenQualityBreakdown`, `ReviewList` | Provisional `@/theme` | Filter chips & breakdown bar QA |
| `app/(tabs)/orders.tsx` & `app/orders/[id].tsx` | `OrderHistoryCard`, `ReorderConfirmationSheet` | Provisional `@/theme` | Search, filters & reorder flow QA |
| `app/(tabs)/profile.tsx` & `app/profile/*` | `ProfileHeader`, `AccountOptionRow`, `SettingsToggle` | Provisional `@/theme` | Profile edit & preferences QA |
| `app/addresses/*`, `app/favourites.tsx`, `app/recently-viewed.tsx`, `app/help/index.tsx`, `app/settings/*` | Saved addresses, favourites, recent items, FAQ, settings, about | Provisional `@/theme` | Safe-area & back navigation QA |


## Phase 15A Updates

- **Typography**: Upgraded from platform-default sans-serif to bundled `Inter` (`@expo-google-fonts/inter`).
- **Food Category Imagery**: Expanded from 6 to 19 dedicated category photos (`13` newly generated); 10 categories remain on vector icon fallbacks due to `gemini-nano-banana-3` quota limits.
- **Modular Theme**: Added `theme/layout.ts` and `theme/icons.ts` (`touchTargets`, `bottomSheetTokens`, `iconPairings`).

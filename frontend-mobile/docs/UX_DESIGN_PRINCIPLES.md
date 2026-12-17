# UX Design Principles (`ZestFlow-Mobile`)

1. **Sticky Action Bar**: `StickyActionBar`, `CartCheckoutBar`, and `PlaceOrderBar` keep primary actions safe-area-aligned and thumb-reachable.
2. **One Primary Button**: Each screen has one dominant `#FC8019` primary CTA; secondary actions use outline/neutral/ghost treatments.
3. **Total Price Upfront**: Prices, delivery charges, Campus Pool savings, and payable totals appear upfront with integer-paise accuracy.
4. **Forgiving Search**: Typo-tolerant synonym matching + fuzzy ranking via `searchEngine.ts` and `searchSynonyms.ts`.
5. **Icons Need Labels**: Tab bar, filters, Campus Pool, Timely Ordering, and account rows pair `Ionicons` with clear labels; icon-only controls carry `accessibilityLabel`s.
6. **Inline Validation**: Validation feedback renders directly beside affected inputs/controls (profile edit, coupon, customization, scheduling).
7. **Smart Defaults**: Uses neutral Standard/Immediate delivery defaults unless valid saved preferences apply; never pre-selects paid add-ons or Campus Pool manipulatively.
8. **Recently Viewed**: Deduplicated local history via `useSearchStore` across Home/Search/Profile.
9. **Text Before Assets**: Restaurant/dish names, prices, ratings, and ADD controls render immediately without waiting for images.
10. **Undo, Don't Confirm**: `UndoSnackbar` (5s window) handles reversible removals (cart item); `HoldToConfirmButton` guards destructive actions (clear cart, cancel order, reset demo data).
11. **Quick Add to Cart**: One-tap add for non-customized items; opens `FoodCustomizationSheet` when required selections exist.
12. **Star Rating & Sale/Bestseller Badges**: `BadgePill` (`SALE`, `BESTSELLER`, `SPECIAL_OFFER`, `STUDENT_PICK`, `VALUE_MEAL`) backed by catalogue/order provenance.

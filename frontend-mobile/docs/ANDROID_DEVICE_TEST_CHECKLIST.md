# Android Device Test Checklist (`ZestFlow-Mobile`)

Run `npx expo start` in `.\ZestFlow-Mobile` on a physical Android device or emulator:
- [ ] Cold launch splash (`#FC8019`) -> Location Selection -> Homepage without white flash
- [ ] Inter font weights & `₹` tabular-nums alignment across 360/393/412/430 dp widths
- [ ] Search Expand (`SearchBar` -> `/search`), keyboard focus, query preservation, back nav
- [ ] Promo carousel `VelocityTiltCard` & horizontal `FoodCategorySection` `ElasticScrollContainer`
- [ ] Restaurant menu, `AnimatedFavouriteButton`, customization `BottomSheet` drag & `canDismiss`
- [ ] Cart `HoldToConfirmButton` (Clear Cart), `MagneticButton` (Proceed to Checkout)
- [ ] Checkout Campus Pool `AnimatedSegmentedControl` + `MaskedReveal` savings + `MorphingProgressButton` Place Order
- [ ] Timely Ordering slot selection + Live Tracking `LiveETACard` + Delivery Completion `MaskedReveal`
- [ ] Live-Pulse 48h `KitchenQualityBreakdown` + `MorphingProgressButton` review submission
- [ ] Reduced-Motion toggle in `Settings` & `app/showcase/motion-lab`

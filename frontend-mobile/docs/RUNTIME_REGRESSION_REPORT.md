# Runtime Regression Report (`http://localhost:8081`, 393×851)

- **`/home` Scroll, Sticky Search, VEG Toggle, `DeliveryAddressSheet` (`eacfac7d-84e4-4b9d-a6dd-437ca7f37805`)**:
  - Replaced `react-native-web` `stickyHeaderIndices` JS polyfill with native CSS `position: sticky` on web, resolving main-thread freeze.
  - Verified smooth scrolling (`step_154.png`, `step_156.png`), `FeaturedRestaurantsCarousel`, `ReorderQuickMealsSection`, `PromotionalCampaignBanner` + `CampaignCountdown`, `DeliveryAddressSheet` open/close (`step_168.png`, `step_170.png`), and `VEG` toggle pure-veg filtering (`step_166.png`) with **0 console errors**.
- **Cold `/location` & `/showcase/motion-lab`**: **0 console errors** (`step_129.png`, `step_18.png`).
- **Checkout Regression**: `/food` -> `Tiffin Bhavan` (`/restaurant/rest-hyd-010`) -> `Kompally Special Combo Box` (`₹145`) -> `/cart` (`₹207`) -> `/checkout` (Campus Pool `₹187`, `Demo UPI (Simulated)`) -> `/order-confirmation/ZF-DEMO-246073-GB0W` (**0 console errors**, `step_67.png`).

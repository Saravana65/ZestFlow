# Checkout Runtime Test Report (`ZestFlow-Mobile`)

- **Browser Reproduction & Verification (`http://localhost:8081`, `393×851` mobile viewport)**:
  - Before `"web.output": "single"`: Expo SSR crashed with `EMFILE` / `HTTP 500` on `/restaurant/rest-hyd-016`.
  - After `"web.output": "single"`: Full journey completed cleanly (`Location` -> `Tiffin Bhavan` -> `Kompally Special Combo Box ₹145` -> `Cart` -> `Checkout` -> `Place Demo Order • ₹207` -> `Order Confirmation ZF-DEMO-453029-XU5Q`, `Demo UPI (Simulated) (SUCCESS)`, `Estimated arrival: 28 mins`).
- **Additional Browser Scenarios**: Tested coupon application + `SavingsCelebration`, Campus Pool + Scheduled delivery, and `Order History` / `Tracking` routes in live Expo web preview.

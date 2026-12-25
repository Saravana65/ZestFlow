# Phase 16A.2 Runtime QA

- **Web Preview Server**: `npx expo start --web --port 8081 --clear` (`app.json` `"web.output": "single"`).
- **Console Errors**: 0 on `/home`, `/food`, `/search`, `/profile` (Light & Dark), `/showcase/motion-lab`, `/restaurant/rest-dakshin-tiffin`. `/cart` nested `<button>` inside `CartCheckoutBar` (`MagneticButton` wrapping `AppButton`) was subsequently resolved by replacing the inner `AppButton` with a styled non-button `View`.
- **Checkout Regression**: Added `Madhapur Special Combo Box` (₹193) + `Warm Gulab Jamun (2 Pcs)` (₹54) -> subtotal ₹247 -> applied `CAMPUS50` (-₹50, `SavingsCelebration` visible) -> Total ₹264 -> `Demo UPI (Simulated)` -> Order confirmed (`ZF-DEMO-106261-XAFV`).

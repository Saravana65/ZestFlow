# Final Frontend Regression

- **TypeScript (`npx tsc --noEmit`)**: Exit `0`.
- **Automated Tests (`npm test`)**: `36/36` suites, `190/190` tests (includes `CampaignCountdown` `>=24h` `Xd Yh Zm` & `<24h` `HH:MM:SS` assertions).
- **Web Preview (`http://localhost:8081`, `393×851`)**: `app.json` maintains `"web": { "output": "single" }`. Browser verification covers countdown formatting, `DeliveryLoader`, Coupon + Campus Pool checkout -> Tracking, Scheduled delivery, and Order cancellation.

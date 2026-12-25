# Promotional Campaign System

- **Components**: `components/home/PromotionalCampaignBanner.tsx`, `components/home/CampaignCountdown.tsx`.
- **Behavior**: Displays active local demo offer (`CAMPUS50` — `FLAT ₹50 OFF` on orders `₹199+`) matching checkout coupon rules, paired with `BlueScribble` accents and a fixed-timestamp `CampaignCountdown` (`HH:MM:SS`) that syncs on `AppState` foreground resume, cleans up timers on unmount, and hides on expiration without resetting on refresh.

# Live-Pulse Visual QA

- **Accessibility**: `StarRatingSelector` exposes `1 star: Very poor`..`5 stars: Excellent` labels; `KitchenQualityBreakdown` pairs bars with numeric labels and `Not enough feedback` text.
- **Reduced Motion**: `ReviewConfirmationCard` checks `useReducedMotion()` and skips spring entrance animation when enabled.
- **Limitation**: No physical Android device or emulator was attached in this session; verification is based on Jest component/screen tests and Android Metro bundle export.

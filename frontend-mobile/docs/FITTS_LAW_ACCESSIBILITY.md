# Fitts's Law & Accessibility

- `fittsTargets.minTouchSize = 48` (Android 48dp minimum interactive height) and `hitSlopDefault = { top: 8, bottom: 8, left: 8, right: 8 }`.
- Every motion component checks `useEffectiveReducedMotion()` (OS reduced-motion OR profile override).
- `HoldToConfirmButton` includes a two-tap accessible alternative for screen-reader and motor-accessibility users.
- State is always communicated with text/icons/accessibilityState, never animation or colour alone.

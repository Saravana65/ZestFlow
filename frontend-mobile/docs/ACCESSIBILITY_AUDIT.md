# Accessibility Audit (`ZestFlow-Mobile`)

- **Touch Targets (`theme/layout.ts`)**: `touchTargets.minSize = 48` dp; `AppButton` `sm` applies `touchTargets.hitSlop`; `IconButton` and `BottomSheet` controls maintain >= 44–48 dp hit areas.
- **Reduced Motion**: `useEffectiveReducedMotion()` combines OS `useReducedMotion()` and `useProfileStore.profile.reducedMotionOverride`, bypassing `SpatialTransitionOverlay`, `VelocityTiltCard`, `MaskedReveal`, and spring delays.
- **Screen Readers & Alternatives**: `HoldToConfirmButton` provides an explicit accessible tap-twice alternative; `AnimatedNumber` sets `accessibilityLabel` to the authoritative formatted string; dietary/status states use text + icons + colour.

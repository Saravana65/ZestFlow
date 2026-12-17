# Motion Design System (`theme/animations.ts` & `animations/hooks.ts`)

- **`motionDurations`**: `touchFeedback: 90ms`, `micro: 150ms`, `component: 240ms`, `screen: 320ms`, `expansion: 400ms`, `holdConfirm: 900ms`.
- **`springs`**: `snappy` (`damping: 18, stiffness: 280, mass: 0.8`), `gentle` (`damping: 22, stiffness: 180, mass: 1`), `bouncy` (`damping: 12, stiffness: 240, mass: 0.8`).
- **`gestureResistance`**: `overscrollDamping: 0.35`, `maxOverscrollPx: 44`, `magneticMaxOffset: 6`, `maxVelocityTiltDeg: 3.5`.
- **`useEffectiveReducedMotion()`**: Combines OS `useReducedMotion()` with `useProfileStore.profile.reducedMotionOverride`.


## Phase 15B — Screen Integration Summary

See `docs/PHASE_15B_INTEGRATION.md` and `docs/APPLICATION_WIDE_MOTION_AUDIT.md` for the complete mapping of all 14 `components/motion/` primitives (including `AnimatedNumber`) across customer screens.


## Phase 15E — Motion Rules Update

- `OriginAwareMenu`: starts at `scale: 0.95` (`popoverEnter: 220ms`) and exits in `130ms`.
- `SpatialTransitionOverlay`: uses `easings.easeInOut` and subtle vertical arc.
- `springs.everyday`: critically damped (`overshootClamping: true`) for everyday UI.
- `StaggeredRow`: caps stagger to first 6 initial rows with `useEffectiveReducedMotion()` bypass.

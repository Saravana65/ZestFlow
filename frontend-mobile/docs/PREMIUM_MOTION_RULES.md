# Premium Motion Rules (`ZestFlow-Mobile`)

- **Centralized Tokens (`theme/animations.ts`)**:
  - `touchFeedback: 80 ms`, `micro: 150 ms`, `popoverEnter: 220 ms`, `popoverExit: 130 ms`, `component: 240 ms`, `screen: 320 ms`, `staggerIntervals.fast: 35 ms`.
  - `interactionScales.pressDown: 0.97`, `popoverScales: { initial: 0.95, final: 1, exit: 0.96 }`.
  - `easings.easeInOut: Easing.bezier(0.42, 0, 0.58, 1)`.
  - `springs.everyday: { damping: 26, stiffness: 280, mass: 1, overshootClamping: true }` (no bounce on everyday UI).
- **Rules**:
  - **Stagger List Rows**: `StaggeredRow` staggers only first 6 visible rows once (`35 ms` step) and disables under reduced motion.
  - **Make Exit Shorter**: `OriginAwareMenu` & `UndoSnackbar` exit in `130 ms` vs `220 ms` enter.
  - **Start Popovers at 0.95**: `OriginAwareMenu` animates `0.95 -> 1.00`.
  - **Move in Arcs**: `SpatialTransitionOverlay` applies a `-12px` mid-flight arc on vertical transitions.

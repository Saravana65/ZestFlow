# Transition Recovery (`ZestFlow-Mobile`)

- `SpatialTransitionOverlay` runs a `motionDurations.screen + 120 ms` safety timeout that invokes `cancelTransition()` so no overlay can ever remain stuck on screen.
- Invalid or zero-dimension source measurements (`width <= 0`, `height <= 0`) immediately reset state to `idle` and allow standard navigation to proceed.
- `useTransitionCleanup(key)` clears active state on destination unmount; reduced motion bypasses overlay rendering completely.

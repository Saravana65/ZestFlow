# Route Progress (`services/routeProgressService.ts`)

- `calculateRouteProgress(route, elapsedTransitSeconds)` computes segment-weighted traversal across `DemonstrationRoute.segments` (applying per-segment `trafficMultiplier`).
- Outputs clamped `completionRatio` (`0..1`), `remainingDistanceMeters`, `remainingDurationSeconds`, interpolated `riderPosition`, and `riderHeadingDeg` (`atan2(dy, dx)`).
- Completed routes cap at `completionRatio = 1` and `remainingDistanceMeters = 0`.

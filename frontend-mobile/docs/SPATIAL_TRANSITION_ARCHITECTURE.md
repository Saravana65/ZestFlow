# Spatial Transition Architecture (`ZestFlow-Mobile`)

- **Store (`animations/spatialTransition.ts`)**: Ephemeral Zustand store (`useSpatialTransitionStore`) holding `activeKey`, `sourceRect`, `destinationRect`, and `status` (`idle`, `expanding`, `settling`, `cancelled`).
- **Hooks**:
  - `useMeasuredElement(borderRadius)`: Safely calls `measureInWindow` with a 60 ms timeout fallback so missing/unmounted/mocked views resolve `null` immediately without blocking navigation.
  - `useTransitionCleanup(key)`: Cleans up active transitions on destination unmount.
- **Overlay (`components/motion/SpatialTransitionOverlay.tsx`)**: Mounted once at root `app/_layout.tsx` with `pointerEvents="none"`, animating `left`, `top`, `width`, `height`, `borderRadius`, and `opacity`, with a `screen + 120 ms` safety timeout and instant reduced-motion bypass.

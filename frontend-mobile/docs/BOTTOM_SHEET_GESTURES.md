# Bottom Sheet Gestures (`ZestFlow-Mobile`)

- `components/feedback/BottomSheet.tsx` uses `Gesture.Pan().activeOffsetY([-10, 10]).enabled(canDismiss)`.
- Dismissal triggers when `translationY > 90` or `velocityY > 600` (if `canDismiss` is true); otherwise springs back with `springs.snappy`.
- `canDismiss={false}` guards critical confirmation flows from accidental backdrop/swipe/hardware-back dismissal.

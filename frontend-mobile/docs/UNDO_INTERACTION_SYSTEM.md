# Undo Interaction System (`ZestFlow-Mobile`)

- **Component**: `components/feedback/UndoSnackbar.tsx` (`durationMs = 5000`, `accessibilityLiveRegion="polite"`, shorter `popoverExit = 130 ms` exit than `popoverEnter = 220 ms` entrance).
- **Cart Integration (`app/cart.tsx`)**: Removing an individual cart item captures the exact `CustomizedCartItem` (`foodItem`, `selectedCustomizations`, `quantity`) and restores it via `tryAddItem` if `Undo` is pressed within 5 seconds, without overwriting newer cart edits.
- **Destructive Actions**: Clear Cart, Cancel Order, and Reset All Demo Data continue to require `HoldToConfirmButton` (with accessible tap-twice alternative).

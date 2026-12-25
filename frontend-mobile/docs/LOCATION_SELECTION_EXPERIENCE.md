# Location Selection Experience

- **Address Sheet (`components/location/DeliveryAddressSheet.tsx`)**: Expandable `BottomSheet` opened from `DeliveryHeader`, containing `LocationPermissionBanner`, `SAVED ADDRESSES` (with independent Edit action, no nested buttons), `CAMPUS DROP POINTS (DEMO)`, and `Enter Location Manually`.
- **Permission Recovery (`components/location/LocationPermissionBanner.tsx`)**: Requests browser/device location only on tap, avoids repeated loops after denial, and provides direct manual/campus fallbacks.
- **Cold-Load & Nested Button Fixes**: Fixed `router.canGoBack()` render error in `app/location/index.tsx` and nested button structure in `LocationResultCard.tsx` (`0` console errors verified on cold `/location`).

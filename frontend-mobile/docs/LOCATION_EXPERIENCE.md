# Location Selection Experience

## Overview

ZestFlow-Mobile provides a dedicated student-friendly delivery location flow (`app/location/`) backed by local demonstration data (`data/campusLocations.ts`) and persisted Zustand state (`stores/useLocationStore.ts`).

## Supported Flows

1. **Main Location Hub (`app/location/index.tsx`)**:
   - Pressable `LocationSearchBar` navigating to `/location/search`.
   - `CurrentLocationButton` triggering `fetchDeviceCurrentLocation()` only on explicit user tap.
   - Quick entry to `/location/campus` for browsing all 8 campus & hostel gate categories.
   - Saved Addresses and Recent Locations lists.
2. **Local Location Search (`app/location/search.tsx`)**:
   - Animated focus border (`#FC8019`), clear-text button, recent searches (persisted locally), suggested campus queries, live filtering, and empty/no-results state.
   - Zero external location or geocoding API calls.
3. **Campus & Hostel Gate Directory (`app/location/campus.tsx`)**:
   - Filterable across 8 fictional demonstration categories: `College Campus`, `Boys Hostel`, `Girls Hostel`, `Main Campus Gate`, `Hostel Gate`, `Academic Block`, `Library`, and `Sports Complex`.
4. **Location Confirmation Bottom Sheet (`components/location/LocationConfirmationSheet.tsx`)**:
   - Reuses `BottomSheet` with drag-to-dismiss gesture (`Gesture.Pan()`), backdrop tap dismissal, safe-area bottom padding, and haptic success feedback.

## Device GPS & Permission Handling

`services/locationService.ts` handles:
- `granted`: Reads on-device coordinates (`Lat, Lng`) and clearly labels them as raw device GPS without external reverse-geocoding.
- `denied`: Explains why permission is needed and keeps manual campus selection available.
- `permanently_denied`: Offers an `Open App Settings` button alongside manual selection.
- `services_disabled`: Prompts the user to enable GPS or pick a campus location manually.

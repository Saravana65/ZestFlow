# Navigation Flow

## Launch Decision Tree

Evaluated in `resolveLaunchDestination(hasCompletedFirstLaunch, selectedLocation)` (`stores/useAppStore.ts`):

- **First Launch** (`hasCompletedFirstLaunch === false`):
  `Splash (/)` → `Location Selection (/location)` → `Confirm Location` → `Home (/(tabs)/home)`
- **Returning User with Saved Location** (`hasCompletedFirstLaunch === true && selectedLocation !== null`):
  `Splash (/)` → `Home (/(tabs)/home)`
- **Returning User without Saved Location** (`hasCompletedFirstLaunch === true && selectedLocation === null`):
  `Splash (/)` → `Location Selection (/location)` → `Confirm Location` → `Home (/(tabs)/home)`

## Transition & Back-Stack Rules

- `app/index.tsx` always navigates via `router.replace()` so the Android hardware back button cannot return to the splash screen.
- `LocationHeader` only renders a back button when `hasCompletedFirstLaunch && router.canGoBack()` (preventing dead-end back actions during onboarding).
- `/location/search` uses `fade_from_bottom`; `/location/campus` uses `slide_from_right`; `/checkout` uses modal `slide_from_bottom`.

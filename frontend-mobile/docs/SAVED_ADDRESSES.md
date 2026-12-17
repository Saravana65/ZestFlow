# Saved Addresses (`app/addresses/index.tsx` & `app/addresses/edit.tsx`)

- Reuses `useLocationStore` (`savedLocations`, `selectedLocation`, `addOrUpdateSavedLocation`, `removeSavedLocation`, `setDefaultSavedLocation`).
- Supports adding, editing labels/gates/landmarks, setting default, and removing saved campus locations.
- Changing or removing a saved address never mutates the immutable `deliveryLocation` snapshot on historical orders.

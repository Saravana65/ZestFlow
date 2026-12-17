# Smart Defaults (`ZestFlow-Mobile`)

- **Delivery Location**: Restores persisted `useLocationStore.selectedLocation` or saved default gate.
- **Delivery Mode & Timing**: Defaults neutrally to `Standard Delivery` and `Deliver Now` (`IMMEDIATE`); Campus Pool is never auto-selected to pressure users.
- **Preferences**: Uses saved `useProfileStore` dietary and lunch-break preferences while keeping all controls editable and never reusing expired pooling/scheduling quotes.

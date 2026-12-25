# Tracking Interface (`app/tracking/[orderId].tsx`)

> **Prototype Disclaimer:** All map visuals, rider positions, ETAs, and delivery updates are local simulations.

- **`DeliveryMap`**: Offline-capable schematic campus route map with restaurant/destination pins, animated rider marker, zoom, and recenter controls.
- **`LiveETACard`**: Displays remaining ETA (never negative), arrival window, status badge, and scheduled delivery risk (`On Track`, `Possible Delay`, `Expected Late Arrival`, `Delivered`).
- **`DeliveryUpdateBanner`**: State-derived delivery status & freshness notice banner.
- **`TrackingBottomSheet`**: Expandable/collapsible container with `DeliveryPartnerCard`, `CampusPickupCard`, `OrderProgressTimeline`, and immutable order bill summary.
- **`DeliveryCompletionCard`**: Shown on `DELIVERED` with Reanimated checkmark, View Order Details, and Phase 13 `Rate Your Order` preview entry point.
- **`DeliveryHelpSheet`**: Contextual local FAQ sheet.

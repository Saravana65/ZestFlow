# Signature Interaction Sequences (`ZestFlow-Mobile`)

1. **Campus Food Pooling**: Tap `Campus Pool` -> `AnimatedSegmentedControl` pill glides -> `AnimatedIconTransition` switches `person` to `people` -> `StagedFocusContainer` highlights Campus Pool card -> `PoolingSavingsBanner` reveals via `MaskedReveal` -> `PlaceOrderBar` `AnimatedNumber` updates total.
2. **Timely Ordering**: Tap `Schedule Later` -> `AnimatedSegmentedControl` pill glides -> `AnimatedIconTransition` switches `flash` to `calendar` -> `ScheduleDeliverySheet` opens -> selected slot updates arrival window.
3. **Live-Pulse**: Open restaurant -> `KitchenQualityBreakdown` reveals via `MaskedReveal` -> customer submits review via `MorphingProgressButton` in `app/review/[orderId].tsx`.
4. **Order Tracking & Completion**: `LiveETACard` highlights active ETA via `StagedFocusContainer` + `AnimatedNumber` -> on delivery, `DeliveryCompletionCard` reveals completion message via `MaskedReveal`.

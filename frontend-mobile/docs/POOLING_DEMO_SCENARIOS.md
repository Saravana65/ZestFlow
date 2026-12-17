# Pooling Demonstration Scenarios

Defined in `data/poolingScenarios.ts` (`POOLING_SCENARIOS`):

1. **`eligible_pool`**: Compatible demo orders exist; ₹15 pooled fee vs ₹35 standard fee (Save ₹20, +6 mins).
2. **`no_compatible_orders`**: No matching orders; Campus Pool unavailable, Standard remains available.
3. **`freshness_constraint`**: Temperature-sensitive cart items require direct delivery.
4. **`rider_capacity_reached`**: Simulated rider at 3/3 capacity.
5. **`unsupported_location`**: Selected location/branch does not support Campus Pool.
6. **`cart_changed`**: Cart fingerprint changed; quote invalidated for review.
7. **`location_changed`**: Pickup location changed; quote invalidated for review.
8. **`quote_expired`**: Quote TTL elapsed; requires customer review before placement.

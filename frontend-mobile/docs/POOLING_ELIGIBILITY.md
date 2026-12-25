# Pooling Eligibility & Constraints

Defined in `models/pooling.ts` and `services/demoPoolingService.ts`:

- **Eligibility States**: `ELIGIBLE`, `CHECKING`, `NO_COMPATIBLE_ORDERS`, `LOCATION_NOT_SUPPORTED`, `FRESHNESS_CONSTRAINT`, `RIDER_CAPACITY_REACHED`, `DELIVERY_TIME_CONSTRAINT`, `QUOTE_EXPIRED`, `UNAVAILABLE`.
- **Freshness Awareness**: Evaluates the most restrictive `freshnessProfile.optimalWindowMinutes` (or category fallback for temperature-sensitive items like ice cream, desserts, hot beverages) against preparation + pooled delivery duration.
- **Rider Capacity**: Enforces `MAX_RIDER_CAPACITY = 3` orders per rider without exposing other customers' names, addresses, or order contents.
- **Location Support**: `device_gps` and non-supporting branches resolve to `LOCATION_NOT_SUPPORTED`.

## Phase 11 Freshness Correction

- Audited `demoPoolingService.ts`: post-preparation freshness exposure now measures `handoverTime - foodReadyTime` (transit + pooled stop buffer + handover) and no longer includes kitchen cooking duration.

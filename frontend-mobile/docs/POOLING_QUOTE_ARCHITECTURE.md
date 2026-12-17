# Pooling Quote Architecture

- **Contract (`services/poolingQuoteProvider.ts`)**: `PoolingQuoteProvider` defines `generateQuote(request, clock?)` and `isQuoteExpired(quote, clock?)`.
- **Current Implementation (`services/demoPoolingService.ts`)**: `DemoPoolingQuoteProvider` with injectable `clock: () => number`, 5-minute TTL (`QUOTE_TTL_MS`), and `buildCartFingerprint(restaurantId, items, campusLocationId)`.
- **Checkout State (`stores/useCheckoutStore.ts`)**: Holds `poolingQuote`, `needsPoolingReview`, and `lastReviewedQuoteId` transiently (never persisted as confirmed reservations).
- **Revalidation**: Quotes are regenerated whenever cart items, restaurant, delivery location, or scenario override change, and revalidated in `checkoutValidation.ts` and `demoOrderService.ts` before order placement.

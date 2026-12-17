# Scheduling Quote Provider

- **Interface (`services/schedulingQuoteProvider.ts`)**: `SchedulingQuoteProvider` defines `generateQuote(request, clock?, existingOrdersForSlot?)` and `isQuoteExpired(quote, clock?)`.
- **Current Implementation (`services/demoSchedulingService.ts`)**: `DemoSchedulingQuoteProvider` uses `SchedulingClock`, evaluates operating hours (including overnight schedules), 7-day horizon, lead time, local slot capacity, and post-preparation freshness exposure.
- **Future Implementation (Phase 17)**: `ZestFlowBackendSchedulingProvider`.

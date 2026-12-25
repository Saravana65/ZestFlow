import { SchedulingQuote, SchedulingQuoteRequest } from '@/models';
import { SchedulingClock } from '@/utils';

/**
 * Replaceable provider contract for Timely Ordering / Scheduled Delivery quotes.
 * Current implementation: DemoSchedulingQuoteProvider (local deterministic scenarios).
 * Future Phase 17 implementation: ZestFlowBackendSchedulingProvider.
 */
export interface SchedulingQuoteProvider {
  readonly providerName: string;
  generateQuote(
    request: SchedulingQuoteRequest,
    clock?: SchedulingClock,
    existingOrdersForSlot?: number,
  ): SchedulingQuote;
  isQuoteExpired(quote: SchedulingQuote, clock?: SchedulingClock): boolean;
}

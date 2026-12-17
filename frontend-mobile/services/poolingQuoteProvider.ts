import { PoolingQuote, PoolingQuoteRequest } from '@/models';

/**
 * Replaceable provider contract for Campus Food Pooling quotes.
 * Current implementation: DemoPoolingQuoteProvider (local deterministic scenarios).
 * Future Phase 17 implementation: ZestFlowBackendPoolingProvider.
 */
export interface PoolingQuoteProvider {
  readonly providerName: string;
  generateQuote(request: PoolingQuoteRequest, clock?: () => number): PoolingQuote;
  isQuoteExpired(quote: PoolingQuote, clock?: () => number): boolean;
}

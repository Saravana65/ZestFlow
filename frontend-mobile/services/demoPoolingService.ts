import { POOLING_SCENARIOS } from '@/data/poolingScenarios';
import {
  CampusLocation,
  CustomizedCartItem,
  PoolingQuote,
  PoolingQuoteRequest,
  PoolingScenarioId,
} from '@/models';

import {
  calculatePoolingFeeBreakdown,
  STANDARD_DELIVERY_FEE_PAISE,
} from './poolingPricingService';
import { PoolingQuoteProvider } from './poolingQuoteProvider';

export const QUOTE_TTL_MS = 5 * 60 * 1000; // 5-minute demonstration quote validity
export const MAX_RIDER_CAPACITY = 3;

const SENSITIVE_CATEGORIES = new Set([
  'ice_cream',
  'ice cream',
  'desserts',
  'tea',
  'coffee',
  'beverages',
]);

export function buildCartFingerprint(
  restaurantId: string,
  items: CustomizedCartItem[],
  campusLocationId: string,
  deliveryTiming: 'IMMEDIATE' | 'SCHEDULED' = 'IMMEDIATE',
  requestedDeliveryIso?: string,
): string {
  const lineParts = items
    .map(
      (line) =>
        `${line.foodItem.id}:${line.canonicalCustomizationKey}:${line.quantity}`,
    )
    .sort()
    .join('|');
  const timingPart =
    deliveryTiming === 'SCHEDULED'
      ? `SCHEDULED@${requestedDeliveryIso ?? 'unset'}`
      : 'IMMEDIATE';
  return `${restaurantId}::${campusLocationId}::${timingPart}::${lineParts}`;
}

export function getMostRestrictiveFreshnessMinutes(
  items: CustomizedCartItem[],
): number {
  if (items.length === 0) return 30;
  let minWindow = Infinity;
  for (const line of items) {
    const windowMins = line.foodItem.freshnessProfile?.optimalWindowMinutes;
    if (typeof windowMins === 'number' && windowMins > 0) {
      minWindow = Math.min(minWindow, windowMins);
      continue;
    }
    const cat = (line.foodItem.foodCategory ?? '').toLowerCase();
    const fallback = SENSITIVE_CATEGORIES.has(cat) ? 18 : 35;
    minWindow = Math.min(minWindow, fallback);
  }
  return Number.isFinite(minWindow) ? minWindow : 30;
}

export function isLocationPoolingSupported(location: CampusLocation): boolean {
  if (location.category === 'device_gps') {
    return false;
  }
  return true;
}

function resolveScenarioId(request: PoolingQuoteRequest): PoolingScenarioId {
  if (request.scenarioOverride) {
    return request.scenarioOverride;
  }

  if (
    !isLocationPoolingSupported(request.deliveryLocation) ||
    !request.restaurant.branch.supportsCampusPool
  ) {
    return 'unsupported_location';
  }

  /**
   * Post-preparation freshness exposure = handoverTime - foodReadyTime.
   * Excludes kitchen cooking duration (freshness starts when food is ready).
   */
  const mostRestrictiveFreshness = getMostRestrictiveFreshnessMinutes(request.items);
  const estimatedTransitMinutes = Math.max(
    8,
    Math.min(20, Math.round((request.restaurant.distanceKm ?? 2.5) * 4)),
  );
  const pooledStopBufferMinutes = 6;
  const handoverMinutes = 3;
  const postPrepFreshnessExposure =
    estimatedTransitMinutes + pooledStopBufferMinutes + handoverMinutes;

  if (mostRestrictiveFreshness < postPrepFreshnessExposure) {
    return 'freshness_constraint';
  }

  return 'eligible_pool';
}

export class DemoPoolingQuoteProvider implements PoolingQuoteProvider {
  readonly providerName = 'DemoPoolingQuoteProvider';

  generateQuote(
    request: PoolingQuoteRequest,
    clock: () => number = () => Date.now(),
  ): PoolingQuote {
    const nowMs = clock();
    const createdAtIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + QUOTE_TTL_MS).toISOString();

    const scenarioId = resolveScenarioId(request);
    const scenario = POOLING_SCENARIOS[scenarioId];
    const isEligible = scenario.eligibility === 'ELIGIBLE';

    const feeBreakdown = calculatePoolingFeeBreakdown({
      standardDeliveryFeePaise: STANDARD_DELIVERY_FEE_PAISE,
      pooledDeliveryFeePaise: scenario.pooledDeliveryFeePaise,
      isEligible,
    });

    const standardEtaMin = request.restaurant.etaMinutesMin;
    const standardEtaMax = request.restaurant.etaMinutesMax;
    const pooledEtaMin = isEligible
      ? standardEtaMin + scenario.additionalWaitMinutes
      : standardEtaMin;
    const pooledEtaMax = isEligible
      ? standardEtaMax + scenario.additionalWaitMinutes
      : standardEtaMax;

    const fingerprint = buildCartFingerprint(
      request.restaurant.id,
      request.items,
      request.deliveryLocation.id,
      request.deliveryTiming ?? 'IMMEDIATE',
      request.requestedDeliveryIso,
    );

    const mostRestrictiveFreshness = getMostRestrictiveFreshnessMinutes(
      request.items,
    );

    return {
      quoteId: `POOL-DEMO-${nowMs.toString(36).toUpperCase()}`,
      createdAtIso,
      expiresAtIso,
      restaurantId: request.restaurant.id,
      campusLocationId: request.deliveryLocation.id,
      cartFingerprint: fingerprint,
      eligibility: scenario.eligibility,
      eligibilityTitle: scenario.title,
      eligibilityMessage: scenario.message,
      standardDeliveryFeePaise: feeBreakdown.standardDeliveryFeePaise,
      pooledDeliveryFeePaise: feeBreakdown.pooledDeliveryFeePaise,
      estimatedSavingsPaise: feeBreakdown.savingsPaise,
      standardEtaMin,
      standardEtaMax,
      pooledEtaMin,
      pooledEtaMax,
      additionalWaitMinutes: scenario.additionalWaitMinutes,
      mostRestrictiveFreshnessMinutes: mostRestrictiveFreshness,
      maxRiderCapacity: scenario.maxRiderCapacity,
      simulatedCandidateOrderCount: scenario.simulatedCandidateOrderCount,
      scenarioId,
      isDemoData: true,
    };
  }

  isQuoteExpired(
    quote: PoolingQuote,
    clock: () => number = () => Date.now(),
  ): boolean {
    if (quote.eligibility === 'QUOTE_EXPIRED') {
      return true;
    }
    const expiresMs = Date.parse(quote.expiresAtIso);
    if (Number.isNaN(expiresMs)) return true;
    return clock() >= expiresMs;
  }
}

export const demoPoolingService = new DemoPoolingQuoteProvider();

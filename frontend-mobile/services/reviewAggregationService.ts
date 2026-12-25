import {
  LivePulseAggregate,
  LivePulseConfidenceState,
  OrderReviewRecord,
  ReviewAspectRatings,
} from '@/models';

import {
  calculateLivePulseScore,
  LivePulseCalculationOptions,
  SUFFICIENT_SAMPLE_THRESHOLD,
  WeightedReviewEntry,
} from './livePulseEngine';
import { aggregateReviewTags } from './reviewTagAggregation';

function computeWeightedAspectAverage(
  entries: WeightedReviewEntry[],
  aspectKey: keyof ReviewAspectRatings,
): number | null {
  let sum = 0;
  let weightSum = 0;
  for (const entry of entries) {
    const val = entry.review.aspects?.[aspectKey];
    if (typeof val === 'number' && val >= 1 && val <= 5) {
      sum += val * entry.weight;
      weightSum += entry.weight;
    }
  }
  if (weightSum <= 0) return null;
  return sum / weightSum;
}

function getConfidenceState(count: number): LivePulseConfidenceState {
  if (count === 0) return 'NO_RECENT_DATA';
  if (count < SUFFICIENT_SAMPLE_THRESHOLD) return 'LIMITED_RECENT_DATA';
  return 'SUFFICIENT_RECENT_DATA';
}

export function aggregateEntityReviews(params: {
  entityId: string;
  entityType: 'restaurant' | 'branch' | 'food_item';
  reviews: OrderReviewRecord[];
  nowMs: number;
  options?: LivePulseCalculationOptions;
}): LivePulseAggregate {
  const { entityId, entityType, reviews, nowMs, options } = params;

  // Keep restaurant-level and dish-level denominators strictly separate
  const matching = reviews.filter((r) => {
    if (entityType === 'restaurant') {
      return r.restaurantId === entityId && r.reviewType === 'RESTAURANT';
    }
    if (entityType === 'branch') {
      return r.branchId === entityId && r.reviewType === 'RESTAURANT';
    }
    return r.foodItemId === entityId && r.reviewType === 'FOOD_ITEM';
  });

  const verifiedAll = matching.filter(
    (r) =>
      r.verificationStatus === 'VERIFIED_SIMULATION_ORDER' ||
      (options?.allowDemoFixtures &&
        r.verificationStatus === 'UNVERIFIED_DEMO_FIXTURE'),
  );

  const historicalAverage =
    verifiedAll.length > 0
      ? verifiedAll.reduce((sum, r) => sum + r.overallRating, 0) /
        verifiedAll.length
      : null;

  const { score, eligibleReviews } = calculateLivePulseScore(
    matching,
    nowMs,
    options,
  );

  const sortedRecent = [...eligibleReviews].sort(
    (a, b) => Date.parse(b.review.createdAtIso) - Date.parse(a.review.createdAtIso),
  );

  return {
    entityId,
    entityType,
    livePulseScore: score,
    historicalAverage,
    eligibleRecentCount: eligibleReviews.length,
    totalLocalCount: verifiedAll.length,
    confidenceState: getConfidenceState(eligibleReviews.length),
    windowHours: 48,
    lastEligibleReviewIso: sortedRecent[0]?.review.createdAtIso,
    aspectAverages: {
      taste: computeWeightedAspectAverage(eligibleReviews, 'taste'),
      freshness: computeWeightedAspectAverage(eligibleReviews, 'freshness'),
      packaging: computeWeightedAspectAverage(eligibleReviews, 'packaging'),
      portion: computeWeightedAspectAverage(eligibleReviews, 'portion'),
      preparationExperience: computeWeightedAspectAverage(
        eligibleReviews,
        'preparationExperience',
      ),
    },
    topTags: aggregateReviewTags(eligibleReviews, 1),
  };
}

import { OrderReviewRecord, ReviewClockDomain } from '@/models';

export const LIVE_PULSE_WINDOW_HOURS = 48;
export const LIVE_PULSE_HALF_LIFE_HOURS = 6;
export const LIVE_PULSE_DECAY_LAMBDA = Math.LN2 / LIVE_PULSE_HALF_LIFE_HOURS;
export const SUFFICIENT_SAMPLE_THRESHOLD = 5;

export interface WeightedReviewEntry {
  review: OrderReviewRecord;
  ageHours: number;
  weight: number;
}

export interface LivePulseCalculationOptions {
  clockDomain?: ReviewClockDomain;
  allowDemoFixtures?: boolean;
}

/**
 * Exponential time decay with 6-hour half-life:
 * w = exp(-ln(2)/6 * ageHours)
 */
export function calculateDecayWeight(ageHours: number): number {
  if (ageHours < 0 || !Number.isFinite(ageHours)) return 0;
  return Math.exp(-LIVE_PULSE_DECAY_LAMBDA * ageHours);
}

/**
 * Boundary rule: reviews with 0 <= ageHours <= 48 (exact 48-hour boundary inclusive)
 * are eligible for Live-Pulse when verified and matching clock domain.
 */
export function isReviewEligibleForLivePulse(
  review: OrderReviewRecord,
  nowMs: number,
  options: LivePulseCalculationOptions = {},
): boolean {
  const allowFixtures = options.allowDemoFixtures ?? false;
  const isVerifiedSim =
    review.verificationStatus === 'VERIFIED_SIMULATION_ORDER';
  const isAllowedFixture =
    allowFixtures && review.verificationStatus === 'UNVERIFIED_DEMO_FIXTURE';

  if (!isVerifiedSim && !isAllowedFixture) {
    return false;
  }

  if (options.clockDomain && review.clockDomain !== options.clockDomain) {
    return false;
  }

  const createdMs = Date.parse(review.createdAtIso);
  if (Number.isNaN(createdMs)) return false;

  const ageHours = (nowMs - createdMs) / 3_600_000;
  if (ageHours < 0 || ageHours > LIVE_PULSE_WINDOW_HOURS) {
    return false;
  }

  return review.overallRating >= 1 && review.overallRating <= 5;
}

export function calculateLivePulseScore(
  reviews: OrderReviewRecord[],
  nowMs: number,
  options: LivePulseCalculationOptions = {},
): {
  score: number | null;
  eligibleReviews: WeightedReviewEntry[];
  totalWeight: number;
} {
  const seenIds = new Set<string>();
  const eligibleReviews: WeightedReviewEntry[] = [];
  let weightedSum = 0;
  let totalWeight = 0;

  for (const review of reviews) {
    if (seenIds.has(review.id)) continue;
    if (!isReviewEligibleForLivePulse(review, nowMs, options)) continue;
    seenIds.add(review.id);

    const createdMs = Date.parse(review.createdAtIso);
    const ageHours = Math.max(0, (nowMs - createdMs) / 3_600_000);
    const weight = calculateDecayWeight(ageHours);

    eligibleReviews.push({ review, ageHours, weight });
    weightedSum += review.overallRating * weight;
    totalWeight += weight;
  }

  if (eligibleReviews.length === 0 || totalWeight <= 0) {
    return { score: null, eligibleReviews: [], totalWeight: 0 };
  }

  return {
    score: weightedSum / totalWeight,
    eligibleReviews,
    totalWeight,
  };
}

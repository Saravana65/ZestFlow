/**
 * Node.js CPU benchmark for Phase 13 Live-Pulse rolling 48h filtering,
 * exponential time-decay weighting, and tag/aspect aggregation.
 *
 * Note: Measures Node.js CPU execution time only; not Android UI rendering FPS.
 */
import type { OrderReviewRecord } from '../models/review';
const { aggregateEntityReviews } = require('../services/reviewAggregationService');

function buildSyntheticReviews(count: number, nowMs: number): OrderReviewRecord[] {
  return Array.from({ length: count }, (_, i) => {
    const ageHours = (i % 60); // Mix of inside and outside 48h window
    return {
      id: `BENCH-REV-${i + 1}`,
      orderId: `ZF-BENCH-${i + 1}`,
      restaurantId: 'rest-1',
      branchId: 'rest-1-branch-1',
      reviewType: 'RESTAURANT',
      overallRating: (i % 5) + 1,
      aspects: {
        taste: (i % 5) + 1,
        freshness: ((i + 1) % 5) + 1,
        packaging: ((i + 2) % 5) + 1,
      },
      selectedTags: i % 2 === 0 ? ['great_taste', 'fresh_food'] : ['preparation_delay'],
      writtenFeedback: 'Synthetic benchmark review entry.',
      sentiment: i % 2 === 0 ? 'positive' : 'negative',
      createdAtIso: new Date(nowMs - ageHours * 3_600_000).toISOString(),
      verificationStatus: 'VERIFIED_SIMULATION_ORDER',
      clockDomain: 'fixed',
      provenance: 'user_local_simulation',
      isDemoData: true,
    };
  });
}

function runWorkload(reviewCount: number) {
  const nowMs = 1_700_000_000_000;
  const reviews = buildSyntheticReviews(reviewCount, nowMs);

  const start = performance.now();
  const result = aggregateEntityReviews({
    entityId: 'rest-1',
    entityType: 'restaurant',
    reviews,
    nowMs,
  });
  const elapsedMs = performance.now() - start;
  console.log(
    `Workload ${reviewCount} reviews: elapsed=${elapsedMs.toFixed(3)}ms, eligible=${result.eligibleRecentCount}, score=${result.livePulseScore?.toFixed(4)}`,
  );
}

runWorkload(100);
runWorkload(1000);
runWorkload(5000);
runWorkload(10000);

import { REVIEW_SCENARIO_LIST } from '@/data';
import { demoOrders } from '@/data/demoData';
import { Order, OrderReviewRecord } from '@/models';
import {
  aggregateEntityReviews,
  analyzeReviewSentiment,
  calculateDecayWeight,
  calculateLivePulseScore,
  submitOrderReviews,
} from '@/services';
import { useOrderStore, useReviewStore } from '@/stores';
import { createFixedClock } from '@/utils';

function makeDeliveredOrder(overrides: Partial<Order> = {}): Order {
  return {
    ...demoOrders[0],
    id: 'ZF-REV-ORD-1',
    submissionAttemptId: 'ATT-REV-1',
    status: 'DELIVERED',
    deliveredAtIso: '2026-12-16T12:00:00+05:30',
    reviewSubmitted: false,
    restaurantReviewSubmitted: false,
    reviewedFoodItemIds: [],
    ...overrides,
  };
}

describe('Phase 13: 48-Hour Live-Pulse Engine, Verification & Aggregation', () => {
  beforeEach(() => {
    useReviewStore.getState().resetReviews();
    useOrderStore.getState().resetOrders();
  });

  it('defines at least 14 deterministic review scenarios', () => {
    expect(REVIEW_SCENARIO_LIST.length).toBeGreaterThanOrEqual(14);
  });

  it('computes exact exponential decay weights for 6-hour half-life across 0h..48h', () => {
    expect(calculateDecayWeight(0)).toBeCloseTo(1.0, 6);
    expect(calculateDecayWeight(6)).toBeCloseTo(0.5, 6);
    expect(calculateDecayWeight(12)).toBeCloseTo(0.25, 6);
    expect(calculateDecayWeight(18)).toBeCloseTo(0.125, 6);
    expect(calculateDecayWeight(24)).toBeCloseTo(0.0625, 6);
    expect(calculateDecayWeight(36)).toBeCloseTo(0.015625, 6);
    expect(calculateDecayWeight(48)).toBeCloseTo(0.003906, 6);
  });

  it('enforces rolling 48-hour window (inclusive at 48h, excludes >48h and future timestamps)', () => {
    const nowMs = 1_700_000_000_000;
    const base: Omit<OrderReviewRecord, 'id' | 'createdAtIso' | 'overallRating'> = {
      orderId: 'ZF-1',
      restaurantId: 'rest-1',
      branchId: 'rest-1-b1',
      reviewType: 'RESTAURANT',
      selectedTags: [],
      sentiment: 'neutral',
      verificationStatus: 'VERIFIED_SIMULATION_ORDER',
      clockDomain: 'fixed',
      provenance: 'user_local_simulation',
      isDemoData: true,
    };

    const reviews: OrderReviewRecord[] = [
      { ...base, id: 'r-0h', overallRating: 5, createdAtIso: new Date(nowMs).toISOString() },
      { ...base, id: 'r-6h', overallRating: 1, createdAtIso: new Date(nowMs - 6 * 3_600_000).toISOString() },
      { ...base, id: 'r-48h', overallRating: 4, createdAtIso: new Date(nowMs - 48 * 3_600_000).toISOString() },
      { ...base, id: 'r-49h', overallRating: 1, createdAtIso: new Date(nowMs - 49 * 3_600_000).toISOString() },
      { ...base, id: 'r-future', overallRating: 5, createdAtIso: new Date(nowMs + 3_600_000).toISOString() },
    ];

    const res = calculateLivePulseScore(reviews, nowMs, { clockDomain: 'fixed' });
    expect(res.eligibleReviews.map((e) => e.review.id)).toEqual(['r-0h', 'r-6h', 'r-48h']);

    // Independent expected calculation: (5*1 + 1*0.5 + 4*0.00390625) / (1 + 0.5 + 0.00390625)
    const expected = (5 * 1 + 1 * 0.5 + 4 * 0.00390625) / (1 + 0.5 + 0.00390625);
    expect(res.score).toBeCloseTo(expected, 6);
  });

  it('handles empty recent reviews, missing aspects, and restaurant vs dish separation', () => {
    const nowMs = 1_700_000_000_000;
    const emptyAgg = aggregateEntityReviews({
      entityId: 'rest-1',
      entityType: 'restaurant',
      reviews: [],
      nowMs,
    });
    expect(emptyAgg.livePulseScore).toBeNull();
    expect(emptyAgg.confidenceState).toBe('NO_RECENT_DATA');

    const reviews: OrderReviewRecord[] = [
      {
        id: 'r-rest-1',
        orderId: 'ZF-1',
        restaurantId: 'rest-1',
        branchId: 'rest-1-b1',
        reviewType: 'RESTAURANT',
        overallRating: 4,
        aspects: { packaging: 5 }, // taste omitted intentionally
        selectedTags: ['good_packaging'],
        sentiment: 'positive',
        createdAtIso: new Date(nowMs).toISOString(),
        verificationStatus: 'VERIFIED_SIMULATION_ORDER',
        clockDomain: 'fixed',
        provenance: 'user_local_simulation',
        isDemoData: true,
      },
      {
        id: 'r-dish-1',
        orderId: 'ZF-1',
        restaurantId: 'rest-1',
        branchId: 'rest-1-b1',
        foodItemId: 'food-1',
        reviewType: 'FOOD_ITEM',
        overallRating: 2,
        aspects: { taste: 2 },
        selectedTags: ['taste_could_improve'],
        sentiment: 'negative',
        createdAtIso: new Date(nowMs).toISOString(),
        verificationStatus: 'VERIFIED_SIMULATION_ORDER',
        clockDomain: 'fixed',
        provenance: 'user_local_simulation',
        isDemoData: true,
      },
    ];

    const restAgg = aggregateEntityReviews({
      entityId: 'rest-1',
      entityType: 'restaurant',
      reviews,
      nowMs,
    });
    expect(restAgg.eligibleRecentCount).toBe(1);
    expect(restAgg.livePulseScore).toBeCloseTo(4.0, 5);
    expect(restAgg.aspectAverages.packaging).toBeCloseTo(5.0, 5);
    expect(restAgg.aspectAverages.taste).toBeNull();
    expect(restAgg.confidenceState).toBe('LIMITED_RECENT_DATA');

    const dishAgg = aggregateEntityReviews({
      entityId: 'food-1',
      entityType: 'food_item',
      reviews,
      nowMs,
    });
    expect(dishAgg.eligibleRecentCount).toBe(1);
    expect(dishAgg.livePulseScore).toBeCloseTo(2.0, 5);
  });

  it('validates delivered order eligibility, blocks duplicates/unrelated dishes, and recovers from storage failure', async () => {
    const clock = createFixedClock(1_700_000_000_000);
    const undelivered = makeDeliveredOrder({ status: 'PREPARING', deliveredAtIso: undefined });
    const undeliveredRes = await submitOrderReviews({
      order: undelivered,
      restaurantRating: 5,
      existingReviews: [],
      clock,
      persistReviews: useReviewStore.getState().addReviews,
    });
    expect(undeliveredRes.ok).toBe(false);

    const delivered = makeDeliveredOrder();
    await useOrderStore.getState().addOrder(delivered);

    const unrelatedDishRes = await submitOrderReviews({
      order: delivered,
      dishReviews: [{ foodItemId: 'NOT-IN-ORDER', overallRating: 4 }],
      existingReviews: [],
      clock,
      persistReviews: useReviewStore.getState().addReviews,
    });
    expect(unrelatedDishRes.ok).toBe(false);

    // Storage failure preserves state and does not mark order reviewed
    useReviewStore.getState().setSimulateStorageFailure(true);
    const storageFailRes = await submitOrderReviews({
      order: delivered,
      restaurantRating: 5,
      existingReviews: [],
      clock,
      persistReviews: useReviewStore.getState().addReviews,
      onOrderReviewed: useOrderStore.getState().markOrderReviewed,
    });
    expect(storageFailRes.ok).toBe(false);
    expect(useOrderStore.getState().getOrderById(delivered.id)?.restaurantReviewSubmitted).toBe(false);

    // Successful submission
    useReviewStore.getState().setSimulateStorageFailure(false);
    const okRes = await submitOrderReviews({
      order: delivered,
      restaurantRating: 5,
      restaurantTags: ['great_taste', 'fresh_food'],
      restaurantFeedback: 'Hot and fresh biryani!',
      dishReviews: [
        {
          foodItemId: delivered.items[0].foodItemId,
          overallRating: 5,
          selectedTags: ['great_taste'],
        },
      ],
      existingReviews: useReviewStore.getState().reviews,
      clock,
      persistReviews: useReviewStore.getState().addReviews,
      onOrderReviewed: useOrderStore.getState().markOrderReviewed,
    });
    expect(okRes.ok).toBe(true);
    expect(useReviewStore.getState().reviews).toHaveLength(2);

    // Duplicate restaurant review blocked
    const dupRes = await submitOrderReviews({
      order: delivered,
      restaurantRating: 4,
      existingReviews: useReviewStore.getState().reviews,
      clock,
      persistReviews: useReviewStore.getState().addReviews,
    });
    expect(dupRes.ok).toBe(false);
  });

  it('classifies sentiment deterministically with negation awareness', () => {
    expect(analyzeReviewSentiment('Food was great and fresh', ['great_taste'])).toBe('positive');
    expect(analyzeReviewSentiment('Not good, food was cold', ['food_arrived_cold'])).toBe('negative');
    expect(analyzeReviewSentiment('', [])).toBe('insufficient');
  });
});

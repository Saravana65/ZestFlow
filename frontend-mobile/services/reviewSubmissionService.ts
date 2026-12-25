import { REVIEW_TAG_BY_ID } from '@/data/reviewTags';
import {
  Order,
  OrderReviewRecord,
  ReviewAspectRatings,
} from '@/models';
import { SchedulingClock, systemSchedulingClock } from '@/utils';

import { demoRepository } from './demoRepository';
import { aggregateEntityReviews } from './reviewAggregationService';
import { ReviewProvider } from './reviewProvider';
import { analyzeReviewSentiment } from './sentimentService';

export interface DishReviewDraft {
  foodItemId: string;
  overallRating: number;
  aspects?: ReviewAspectRatings;
  selectedTags?: string[];
  writtenFeedback?: string;
}

export interface SubmitOrderReviewsInput {
  order: Order | undefined;
  restaurantRating?: number;
  restaurantAspects?: ReviewAspectRatings;
  restaurantTags?: string[];
  restaurantFeedback?: string;
  dishReviews?: DishReviewDraft[];
  existingReviews: OrderReviewRecord[];
  clock?: SchedulingClock;
  persistReviews: (records: OrderReviewRecord[]) => Promise<boolean> | boolean;
  onOrderReviewed?: (orderId: string, reviewedFoodItemIds: string[], restaurantReviewed: boolean) => void;
}

export type SubmitReviewsOutcome =
  | { ok: true; createdReviews: OrderReviewRecord[] }
  | { ok: false; errors: string[] };

function isValidRating(val: unknown): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 5;
}

function normalizeComment(text?: string): string | undefined {
  if (!text) return undefined;
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return undefined;
  return normalized.slice(0, 300);
}

export async function submitOrderReviews(
  input: SubmitOrderReviewsInput,
): Promise<SubmitReviewsOutcome> {
  const { order } = input;
  const errors: string[] = [];

  if (!order) {
    return { ok: false, errors: ['Order not found.'] };
  }
  if (order.orderSource !== 'zestflow_mobile_prototype') {
    return { ok: false, errors: ['Only local prototype orders can be reviewed here.'] };
  }
  if (order.status !== 'DELIVERED' || !order.deliveredAtIso) {
    return {
      ok: false,
      errors: ['You can review an order only after simulated delivery is completed.'],
    };
  }

  const hasRestaurantDraft = typeof input.restaurantRating === 'number';
  const dishDrafts = input.dishReviews ?? [];

  if (!hasRestaurantDraft && dishDrafts.length === 0) {
    return {
      ok: false,
      errors: ['Please select a star rating for the restaurant or at least one dish.'],
    };
  }

  const restaurant = demoRepository.getRestaurantById(order.restaurantId);
  const branchId = restaurant?.branch.id ?? `${order.restaurantId}-branch-1`;
  const clock = input.clock ?? systemSchedulingClock;
  const nowIso = clock.nowIso();

  const recordsToCreate: OrderReviewRecord[] = [];

  if (hasRestaurantDraft) {
    if (!isValidRating(input.restaurantRating)) {
      errors.push('Restaurant rating must be between 1 and 5 stars.');
    }
    const alreadyReviewedRestaurant = input.existingReviews.some(
      (r) => r.orderId === order.id && r.reviewType === 'RESTAURANT',
    );
    if (alreadyReviewedRestaurant) {
      errors.push('You have already submitted a restaurant review for this order.');
    }

    const validTags = (input.restaurantTags ?? []).filter(
      (id) => Boolean(REVIEW_TAG_BY_ID[id]),
    );
    const feedback = normalizeComment(input.restaurantFeedback);

    if (errors.length === 0 && isValidRating(input.restaurantRating)) {
      recordsToCreate.push({
        id: `REV-REST-${order.id}-${Date.now().toString(36).toUpperCase()}`,
        orderId: order.id,
        restaurantId: order.restaurantId,
        branchId,
        reviewType: 'RESTAURANT',
        overallRating: input.restaurantRating,
        aspects: input.restaurantAspects,
        selectedTags: validTags,
        writtenFeedback: feedback,
        sentiment: analyzeReviewSentiment(feedback, validTags),
        createdAtIso: nowIso,
        verificationStatus: 'VERIFIED_SIMULATION_ORDER',
        clockDomain: clock.mode,
        provenance: 'user_local_simulation',
        isDemoData: true,
      });
    }
  }

  const orderedFoodIds = new Set(order.items.map((item) => item.foodItemId));
  const seenDishIdsInRequest = new Set<string>();

  for (const draft of dishDrafts) {
    if (!orderedFoodIds.has(draft.foodItemId)) {
      errors.push('Cannot review a dish that was not part of this order.');
      continue;
    }
    if (seenDishIdsInRequest.has(draft.foodItemId)) {
      errors.push('Duplicate dish review in the same submission.');
      continue;
    }
    seenDishIdsInRequest.add(draft.foodItemId);

    const alreadyReviewedDish = input.existingReviews.some(
      (r) =>
        r.orderId === order.id &&
        r.reviewType === 'FOOD_ITEM' &&
        r.foodItemId === draft.foodItemId,
    );
    if (alreadyReviewedDish) {
      errors.push('You have already reviewed one of the selected dishes for this order.');
      continue;
    }

    if (!isValidRating(draft.overallRating)) {
      errors.push('Dish ratings must be between 1 and 5 stars.');
      continue;
    }

    const orderedLine = order.items.find((i) => i.foodItemId === draft.foodItemId);
    const validTags = (draft.selectedTags ?? []).filter(
      (id) => Boolean(REVIEW_TAG_BY_ID[id]),
    );
    const feedback = normalizeComment(draft.writtenFeedback);

    recordsToCreate.push({
      id: `REV-DISH-${order.id}-${draft.foodItemId}-${Date.now().toString(36).toUpperCase()}`,
      orderId: order.id,
      restaurantId: order.restaurantId,
      branchId,
      foodItemId: draft.foodItemId,
      foodItemName: orderedLine?.name,
      reviewType: 'FOOD_ITEM',
      overallRating: draft.overallRating,
      aspects: draft.aspects,
      selectedTags: validTags,
      writtenFeedback: feedback,
      sentiment: analyzeReviewSentiment(feedback, validTags),
      createdAtIso: nowIso,
      verificationStatus: 'VERIFIED_SIMULATION_ORDER',
      clockDomain: clock.mode,
      provenance: 'user_local_simulation',
      isDemoData: true,
    });
  }

  if (errors.length > 0 || recordsToCreate.length === 0) {
    return { ok: false, errors };
  }

  try {
    const persisted = await input.persistReviews(recordsToCreate);
    if (!persisted) {
      return {
        ok: false,
        errors: ['Unable to save your review locally. Your feedback was preserved.'],
      };
    }
  } catch {
    return {
      ok: false,
      errors: ['Storage error while saving review. Please try again.'],
    };
  }

  const reviewedDishIds = recordsToCreate
    .filter((r) => r.reviewType === 'FOOD_ITEM' && r.foodItemId)
    .map((r) => r.foodItemId!);
  const restaurantReviewed = recordsToCreate.some(
    (r) => r.reviewType === 'RESTAURANT',
  );
  input.onOrderReviewed?.(order.id, reviewedDishIds, restaurantReviewed);

  return { ok: true, createdReviews: recordsToCreate };
}

export class DemoReviewProvider implements ReviewProvider {
  readonly providerName = 'DemoReviewProvider';

  getRestaurantAggregate(
    restaurantId: string,
    reviews: OrderReviewRecord[],
    clock: SchedulingClock = systemSchedulingClock,
    allowDemoFixtures = false,
  ) {
    return aggregateEntityReviews({
      entityId: restaurantId,
      entityType: 'restaurant',
      reviews,
      nowMs: clock.nowMs(),
      options: { allowDemoFixtures },
    });
  }

  getDishAggregate(
    foodItemId: string,
    reviews: OrderReviewRecord[],
    clock: SchedulingClock = systemSchedulingClock,
    allowDemoFixtures = false,
  ) {
    return aggregateEntityReviews({
      entityId: foodItemId,
      entityType: 'food_item',
      reviews,
      nowMs: clock.nowMs(),
      options: { allowDemoFixtures },
    });
  }
}

export const demoReviewService = new DemoReviewProvider();

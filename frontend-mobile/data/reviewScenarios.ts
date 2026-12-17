import { OrderReviewRecord, ReviewScenarioId } from '@/models';

export interface ReviewScenarioDefinition {
  id: ReviewScenarioId;
  label: string;
  description: string;
  isDemoData: true;
}

export const REVIEW_SCENARIOS: Record<ReviewScenarioId, ReviewScenarioDefinition> = {
  successful_delivered_review: {
    id: 'successful_delivered_review',
    label: '1. Successful Delivered-Order Review',
    description: 'Delivered simulation order qualifies for restaurant and dish reviews.',
    isDemoData: true,
  },
  restaurant_level_review: {
    id: 'restaurant_level_review',
    label: '2. Restaurant-Level Review',
    description: 'Customer rates overall restaurant experience, packaging, and prep.',
    isDemoData: true,
  },
  individual_dish_review: {
    id: 'individual_dish_review',
    label: '3. Individual Dish Review',
    description: 'Customer rates ordered dish taste, freshness, and portion.',
    isDemoData: true,
  },
  duplicate_restaurant_rejected: {
    id: 'duplicate_restaurant_rejected',
    label: '4. Duplicate Restaurant Review Rejected',
    description: 'Prevents submitting a second restaurant review for the same order.',
    isDemoData: true,
  },
  duplicate_dish_rejected: {
    id: 'duplicate_dish_rejected',
    label: '5. Duplicate Dish Review Rejected',
    description: 'Prevents duplicate dish review for the same order and food item.',
    isDemoData: true,
  },
  undelivered_order_rejected: {
    id: 'undelivered_order_rejected',
    label: '6. Undelivered Order Rejected',
    description: 'Blocks review submission while order is preparing or out for delivery.',
    isDemoData: true,
  },
  cancelled_order_rejected: {
    id: 'cancelled_order_rejected',
    label: '7. Cancelled Order Rejected',
    description: 'Blocks review submission for cancelled orders.',
    isDemoData: true,
  },
  unrelated_dish_rejected: {
    id: 'unrelated_dish_rejected',
    label: '8. Unrelated Dish Rejected',
    description: 'Blocks reviewing food items that were not in the order snapshot.',
    isDemoData: true,
  },
  recent_positive_feedback: {
    id: 'recent_positive_feedback',
    label: '9. Recent Positive Feedback',
    description: 'Fresh 5-star review strongly lifts the 48-hour Live-Pulse score.',
    isDemoData: true,
  },
  recent_negative_feedback: {
    id: 'recent_negative_feedback',
    label: '10. Recent Negative Feedback',
    description: 'Fresh low rating lowers Live-Pulse faster than older ratings.',
    isDemoData: true,
  },
  excluded_after_48_hours: {
    id: 'excluded_after_48_hours',
    label: '11. Excluded After 48 Hours',
    description: 'Reviews older than 48 hours leave Live-Pulse but stay in history.',
    isDemoData: true,
  },
  future_dated_rejected: {
    id: 'future_dated_rejected',
    label: '12. Future-Dated Review Rejected',
    description: 'Excludes reviews with timestamps in the future.',
    isDemoData: true,
  },
  insufficient_recent_feedback: {
    id: 'insufficient_recent_feedback',
    label: '13. Insufficient Recent Feedback',
    description: 'Returns null Live-Pulse score when no eligible recent reviews exist.',
    isDemoData: true,
  },
  score_updated_after_review: {
    id: 'score_updated_after_review',
    label: '14. Score Updated After New Review',
    description: 'Recalculates restaurant and dish Live-Pulse immediately on submission.',
    isDemoData: true,
  },
};

export const REVIEW_SCENARIO_LIST = Object.values(REVIEW_SCENARIOS);

/**
 * Explicitly labelled demonstration review fixtures for the internal Live-Pulse
 * showcase. Never mixed into user-submitted VERIFIED_SIMULATION_ORDER records
 * unless explicitly loaded by the developer showcase.
 */
export function buildDemoReviewFixtures(
  nowMs: number,
  restaurantId: string,
  branchId: string,
): OrderReviewRecord[] {
  return [
    {
      id: 'FIX-REV-1',
      orderId: 'ZF-FIX-101',
      restaurantId,
      branchId,
      reviewType: 'RESTAURANT',
      overallRating: 5,
      aspects: { taste: 5, freshness: 5, packaging: 4, preparationExperience: 5 },
      selectedTags: ['great_taste', 'fresh_food', 'prepared_on_time'],
      writtenFeedback: 'Hot and fresh lunch combo, well packed.',
      sentiment: 'positive',
      createdAtIso: new Date(nowMs - 1 * 3600_000).toISOString(),
      verificationStatus: 'UNVERIFIED_DEMO_FIXTURE',
      clockDomain: 'simulated',
      provenance: 'demo_fixture',
      isDemoData: true,
    },
    {
      id: 'FIX-REV-2',
      orderId: 'ZF-FIX-102',
      restaurantId,
      branchId,
      reviewType: 'RESTAURANT',
      overallRating: 4,
      aspects: { taste: 4, freshness: 4, packaging: 5, preparationExperience: 4 },
      selectedTags: ['good_packaging', 'order_accurate'],
      writtenFeedback: 'Good portion and accurate customization.',
      sentiment: 'positive',
      createdAtIso: new Date(nowMs - 8 * 3600_000).toISOString(),
      verificationStatus: 'UNVERIFIED_DEMO_FIXTURE',
      clockDomain: 'simulated',
      provenance: 'demo_fixture',
      isDemoData: true,
    },
    {
      id: 'FIX-REV-3',
      orderId: 'ZF-FIX-103',
      restaurantId,
      branchId,
      reviewType: 'RESTAURANT',
      overallRating: 2,
      aspects: { taste: 3, freshness: 2, packaging: 2, preparationExperience: 2 },
      selectedTags: ['preparation_delay', 'poor_packaging'],
      writtenFeedback: 'Slight prep delay during peak lunch.',
      sentiment: 'negative',
      createdAtIso: new Date(nowMs - 30 * 3600_000).toISOString(),
      verificationStatus: 'UNVERIFIED_DEMO_FIXTURE',
      clockDomain: 'simulated',
      provenance: 'demo_fixture',
      isDemoData: true,
    },
  ];
}

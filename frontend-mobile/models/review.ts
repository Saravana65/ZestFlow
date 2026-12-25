export type ReviewType = 'RESTAURANT' | 'FOOD_ITEM' | 'DELIVERY_EXPERIENCE';

export type ReviewVerificationStatus =
  | 'VERIFIED_SIMULATION_ORDER'
  | 'UNVERIFIED_DEMO_FIXTURE'
  | 'INVALID';

export type ReviewClockDomain = 'system' | 'fixed' | 'simulated';

export type LivePulseConfidenceState =
  | 'NO_RECENT_DATA'
  | 'LIMITED_RECENT_DATA'
  | 'SUFFICIENT_RECENT_DATA';

export type SentimentLabel =
  | 'positive'
  | 'neutral'
  | 'negative'
  | 'mixed'
  | 'insufficient';

export interface ReviewAspectRatings {
  taste?: number;
  freshness?: number;
  packaging?: number;
  portion?: number;
  preparationExperience?: number;
}

export interface OrderReviewRecord {
  id: string;
  orderId: string;
  restaurantId: string;
  branchId: string;
  foodItemId?: string;
  foodItemName?: string;
  reviewType: ReviewType;
  overallRating: number; // 1..5
  aspects?: ReviewAspectRatings;
  selectedTags: string[];
  writtenFeedback?: string;
  sentiment: SentimentLabel;
  createdAtIso: string;
  verificationStatus: ReviewVerificationStatus;
  clockDomain: ReviewClockDomain;
  provenance: 'user_local_simulation' | 'demo_fixture';
  isDemoData: true;
}

export interface LivePulseTagSummary {
  tagId: string;
  label: string;
  polarity: 'positive' | 'negative';
  count: number;
  weightedScore: number;
}

export interface LivePulseAggregate {
  entityId: string;
  entityType: 'restaurant' | 'branch' | 'food_item';
  livePulseScore: number | null;
  historicalAverage: number | null;
  eligibleRecentCount: number;
  totalLocalCount: number;
  confidenceState: LivePulseConfidenceState;
  windowHours: 48;
  lastEligibleReviewIso?: string;
  aspectAverages: {
    taste: number | null;
    freshness: number | null;
    packaging: number | null;
    portion: number | null;
    preparationExperience: number | null;
  };
  topTags: LivePulseTagSummary[];
}

export type ReviewScenarioId =
  | 'successful_delivered_review'
  | 'restaurant_level_review'
  | 'individual_dish_review'
  | 'duplicate_restaurant_rejected'
  | 'duplicate_dish_rejected'
  | 'undelivered_order_rejected'
  | 'cancelled_order_rejected'
  | 'unrelated_dish_rejected'
  | 'recent_positive_feedback'
  | 'recent_negative_feedback'
  | 'excluded_after_48_hours'
  | 'future_dated_rejected'
  | 'insufficient_recent_feedback'
  | 'score_updated_after_review';

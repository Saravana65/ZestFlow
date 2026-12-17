import { z } from 'zod';

export const ReviewScopeSchema = z.enum(['RESTAURANT', 'FOOD_ITEM']);
export type ReviewScope = z.infer<typeof ReviewScopeSchema>;

export const ReviewConfidenceSchema = z.enum(['INSUFFICIENT_DATA', 'LOW', 'MEDIUM', 'HIGH']);
export type ReviewConfidence = z.infer<typeof ReviewConfidenceSchema>;

export const ReviewSentimentSchema = z.enum(['POSITIVE', 'NEUTRAL', 'CRITICAL']);
export type ReviewSentiment = z.infer<typeof ReviewSentimentSchema>;

export const ReviewSortSchema = z.enum(['latest', 'oldest', 'highest_rated', 'lowest_rated']);
export type ReviewSort = z.infer<typeof ReviewSortSchema>;

export const ReviewSentimentFilterSchema = z.enum(['all', 'positive', 'neutral', 'critical']);
export type ReviewSentimentFilter = z.infer<typeof ReviewSentimentFilterSchema>;

export const POSITIVE_QUALITY_TAGS = [
  { value: 'FRESH_FOOD', label: 'Fresh food' },
  { value: 'GOOD_TASTE', label: 'Good taste' },
  { value: 'HOT_FOOD', label: 'Hot food' },
  { value: 'GOOD_PACKAGING', label: 'Good packaging' },
  { value: 'GOOD_PORTION', label: 'Good portion' },
  { value: 'WELL_PREPARED', label: 'Well prepared' },
] as const;

export const CRITICAL_QUALITY_TAGS = [
  { value: 'FOOD_ARRIVED_COLD', label: 'Arrived cold' },
  { value: 'POOR_TASTE', label: 'Poor taste' },
  { value: 'POOR_PACKAGING', label: 'Poor packaging' },
  { value: 'SMALL_PORTION', label: 'Small portion' },
  { value: 'INCORRECT_ITEM', label: 'Incorrect item' },
  { value: 'POOR_PREPARATION', label: 'Poor preparation' },
  { value: 'CUSTOMER_REPORTED_STALE_FOOD', label: 'Reported stale food' },
] as const;

const QUALITY_TAG_LABEL_MAP = new Map<string, string>([
  ...POSITIVE_QUALITY_TAGS.map((t) => [t.value, t.label] as const),
  ...CRITICAL_QUALITY_TAGS.map((t) => [t.value, t.label] as const),
]);

const CRITICAL_TAG_SET = new Set<string>(CRITICAL_QUALITY_TAGS.map((t) => t.value));

export function formatQualityTagLabel(tag: string): string {
  return QUALITY_TAG_LABEL_MAP.get(tag) ?? tag.replace(/_/g, ' ').toLowerCase();
}

export function isCriticalQualityTag(tag: string): boolean {
  return CRITICAL_TAG_SET.has(tag);
}

export const StructuredRatingsSchema = z
  .object({
    taste: z.number().min(1).max(5).nullable().optional(),
    freshness: z.number().min(1).max(5).nullable().optional(),
    packaging: z.number().min(1).max(5).nullable().optional(),
    portion_size: z.number().min(1).max(5).nullable().optional(),
    restaurant_service: z.number().min(1).max(5).nullable().optional(),
  })
  .nullable()
  .optional();

export const PublicReviewItemSchema = z.object({
  review_id: z.string().min(1),
  order_id: z.string().nullable().optional(),
  restaurant_id: z.string().min(1),
  restaurant_name: z.string().min(1),
  menu_item_id: z.string().nullable().optional(),
  review_scope: ReviewScopeSchema,
  food_item: z.string().min(1),
  reviewer_display_name: z.string().min(1),
  rating: z.number().min(1).max(5),
  sentiment_category: ReviewSentimentSchema,
  review_text: z.string(),
  quality_tags: z.array(z.string()).default([]),
  structured_ratings: StructuredRatingsSchema,
  created_at: z.string().min(1),
  updated_at: z.string().nullable().optional(),
  verified_order: z.boolean(),
  is_demo_review: z.boolean(),
});
export type PublicReviewItem = z.infer<typeof PublicReviewItemSchema>;

export const ReviewSummaryResponseSchema = z.object({
  restaurant_id: z.string().min(1),
  menu_item_id: z.string().nullable().optional(),
  average_rating: z.number().min(1).max(5).nullable().optional(),
  total_review_count: z.number().int().min(0).default(0),
  recent_average_rating: z.number().min(1).max(5).nullable().optional(),
  recent_review_count: z.number().int().min(0).default(0),
  recent_window_hours: z.number().optional(),
  live_pulse_score: z.number().min(1).max(5).nullable().optional(),
  rating_distribution: z.record(z.string(), z.number().int().min(0)).default({}),
  positive_tags: z.array(z.string()).default([]),
  critical_tags: z.array(z.string()).default([]),
  latest_review_at: z.string().nullable().optional(),
  confidence: ReviewConfidenceSchema.default('INSUFFICIENT_DATA'),
  data_status: z.enum(['AVAILABLE', 'INSUFFICIENT_DATA']).default('INSUFFICIENT_DATA'),
});
export type ReviewSummaryResponse = z.infer<typeof ReviewSummaryResponseSchema>;

export const ReviewListResponseSchema = z.object({
  restaurant_id: z.string().min(1),
  restaurant_name: z.string().min(1),
  menu_item_id: z.string().nullable().optional(),
  food_item: z.string().nullable().optional(),
  historical_average_rating: z.number().min(1).max(5).nullable().optional(),
  total_review_count: z.number().int().min(0).default(0),
  recent_48h_average_rating: z.number().min(1).max(5).nullable().optional(),
  recent_48h_review_count: z.number().int().min(0).default(0),
  live_pulse_score: z.number().min(1).max(5).nullable().optional(),
  confidence: ReviewConfidenceSchema.default('INSUFFICIENT_DATA'),
  rating_distribution: z.record(z.string(), z.number().int().min(0)).default({}),
  positive_tags: z.array(z.string()).default([]),
  critical_tags: z.array(z.string()).default([]),
  reviews: z.array(PublicReviewItemSchema).default([]),
  total: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).default(20),
  offset: z.number().int().min(0).default(0),
  has_more: z.boolean().default(false),
  data_status: z.enum(['AVAILABLE', 'INSUFFICIENT_DATA']).default('INSUFFICIENT_DATA'),
});
export type ReviewListResponse = z.infer<typeof ReviewListResponseSchema>;

export const OrderReviewEligibilitySchema = z.object({
  order_id: z.string().min(1),
  order_state: z.string().min(1),
  can_review_restaurant: z.boolean(),
  can_review_food_item: z.boolean(),
  restaurant_review_submitted: z.boolean(),
  food_item_review_submitted: z.boolean(),
  eligibility_block_reason: z.string().nullable().optional(),
  restaurant_review_id: z.string().nullable().optional(),
  food_item_review_id: z.string().nullable().optional(),
});
export type OrderReviewEligibility = z.infer<typeof OrderReviewEligibilitySchema>;

export const CreateReviewRequestSchema = z.object({
  review_scope: ReviewScopeSchema,
  rating: z.number().int().min(1).max(5),
  review_text: z.string().min(3).max(2000),
  quality_tags: z.array(z.string()).default([]),
  reviewer_display_name: z.string().min(1).max(60).optional(),
  structured_ratings: StructuredRatingsSchema,
});
export type CreateReviewRequest = z.infer<typeof CreateReviewRequestSchema>;

export const CreateReviewResponseSchema = z.object({
  success: z.boolean().default(true),
  review: PublicReviewItemSchema.optional(),
  review_id: z.string().optional(),
  message: z.string().optional(),
});
export type CreateReviewResponse = z.infer<typeof CreateReviewResponseSchema>;

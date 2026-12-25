import { z } from 'zod';
import { ReviewSummaryResponseSchema } from './reviews';
import {
  AlgorithmModeSchema,
  CoordinateSchema,
  OrderStateSchema,
  RiderStateSchema,
} from './simulation';

export const DietaryTypeSchema = z.enum(['VEG', 'NON_VEG']);
export const LocationTypeSchema = z.enum(['HOSTEL', 'ACADEMIC', 'GATE']);
export const PulseConfidenceSchema = z.enum(['INSUFFICIENT_DATA', 'LOW', 'MEDIUM', 'HIGH']);

export const CampusLocationSchema = z.strictObject({
  location_id: z.string().min(1),
  name: z.string().min(1),
  gate_name: z.string().min(1),
  location_type: LocationTypeSchema,
  display_address: z.string().min(1),
  coords: CoordinateSchema,
  campus_zone_id: z.string().min(1),
  aliases: z.array(z.string()),
});

export const CampusLocationsResponseSchema = z.strictObject({
  locations: z.array(CampusLocationSchema),
  total: z.int().min(0),
});

export const MenuItemSchema = z.strictObject({
  item_id: z.string().min(1),
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  price_inr: z.number().gt(0),
  image_url: z.string().min(1),
  estimated_kpt_mins: z.number().gt(0),
  freshness_limit_mins: z.number().gt(0),
  available: z.boolean(),
  dietary_type: DietaryTypeSchema,
  is_catalogue_estimate: z.boolean(),
  review_summary: ReviewSummaryResponseSchema.nullable().optional(),
});

export const RestaurantSummarySchema = z.strictObject({
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  cuisine_categories: z.array(z.string()),
  image_url: z.string().min(1),
  coords: CoordinateSchema,
  available: z.boolean(),
  estimated_kpt_mins: z.number().gt(0),
  campus_zone_id: z.string().min(1),
  address: z.string().min(1),
  live_pulse_score: z.number().min(1).max(5).nullable(),
  review_tags: z.array(z.string()),
  is_demo_catalogue: z.boolean(),
  review_summary: ReviewSummaryResponseSchema.nullable().optional(),
  starting_price_inr: z.number().nullable().optional(),
  is_veg_only: z.boolean().nullable().optional(),
  available_menu_count: z.int().min(0).nullable().optional(),
});

export const RestaurantsListResponseSchema = z.strictObject({
  restaurants: z.array(RestaurantSummarySchema),
  total: z.int().min(0),
});

export const PreparationPerformanceSchema = z.object({
  avg_kpt_mins: z.number().nullable().optional(),
  sample_size: z.int().min(0).optional(),
});

export const RestaurantPulseResponseSchema = z.strictObject({
  restaurant_id: z.string().min(1),
  restaurant_name: z.string().min(1),
  live_pulse_score: z.number().min(1).max(5).nullable(),
  lifetime_avg_rating: z.number().min(1).max(5).nullable(),
  review_tags: z.array(z.string()),
  eligible_count: z.int().min(0),
  confidence: z.union([PulseConfidenceSchema, z.string()]),
  preparation_performance: PreparationPerformanceSchema,
  contains_demo_data: z.boolean(),
});

export const RestaurantDetailResponseSchema = z.strictObject({
  restaurant: RestaurantSummarySchema,
  menu: z.array(MenuItemSchema),
  pulse: RestaurantPulseResponseSchema,
});

export const RestaurantMenuResponseSchema = z.strictObject({
  restaurant_id: z.string().min(1),
  restaurant_name: z.string().min(1),
  items: z.array(MenuItemSchema),
  total: z.int().min(0),
});

export const CategorySummarySchema = z.strictObject({
  category_id: z.string().min(1),
  name: z.string().min(1),
  item_count: z.int().min(0),
  restaurant_count: z.int().min(0),
  image_url: z.string().min(1),
});

export const CategoriesListResponseSchema = z.strictObject({
  categories: z.array(CategorySummarySchema),
  total: z.int().min(0),
});

export const SearchResponseSchema = z.strictObject({
  query: z.string(),
  restaurants: z.array(RestaurantSummarySchema),
  items: z.array(MenuItemSchema),
  total_restaurants: z.int().min(0),
  total_items: z.int().min(0),
});

export const OrderDetailViewSchema = z.strictObject({
  order_id: z.string().min(1),
  rider_id: z.string().nullable(),
  restaurant: z.string().min(1),
  food_item: z.string().min(1),
  location: z.string().min(1),
  restaurant_coords: CoordinateSchema,
  drop_coords: CoordinateSchema,
  state: OrderStateSchema,
  created_at: z.string().min(1),
  target_time: z.string().nullable(),
  kot_trigger_time: z.string().min(1),
  kot_fired: z.boolean(),
  kpt_remaining_mins: z.number().min(0),
  kpt_total_mins: z.number().min(0),
  live_eta_mins: z.number().min(0),
  freshness_limit_mins: z.number().gt(0),
  freshness_remaining_mins: z.number().min(0),
  freshness_violated: z.boolean(),
  live_pulse_score: z.number().min(1).max(5).nullable(),
  review_tags: z.array(z.string()),
  is_pooled: z.boolean(),
  pool_id: z.string().nullable(),
  executed_algorithm: z.union([AlgorithmModeSchema, z.string()]),
  rider_coords: CoordinateSchema.nullable(),
  route_coords: z.array(CoordinateSchema),
  restaurant_id: z.string().nullable(),
  menu_item_id: z.string().nullable(),
  location_id: z.string().nullable(),
  campus_zone_id: z.string().nullable(),
  price_inr: z.number().nullable(),
  dietary_type: DietaryTypeSchema.nullable(),
  cancelled_at: z.string().nullable().optional(),
  cancellation_deadline: z.string().nullable().optional(),
  can_cancel: z.boolean().optional(),
  cancellation_block_reason: z.string().nullable().optional(),
});

export const OrderListResponseSchema = z.strictObject({
  orders: z.array(OrderDetailViewSchema),
  total: z.int().min(0),
  counts: z.record(z.string(), z.int().min(0)),
});

export const EligiblePoolingOpportunitySchema = z.strictObject({
  rider_id: z.string().min(1),
  pool_id: z.string().nullable(),
  rider_state: z.union([RiderStateSchema, z.string()]),
  current_order_ids: z.array(z.string()),
  restaurants: z.array(z.string()),
  drop_locations: z.array(z.string()),
  campus_zone_ids: z.array(z.string()),
  remaining_capacity: z.int().min(0),
  min_freshness_remaining_mins: z.number().min(0),
  eligible_for_pooling: z.boolean(),
  reason: z.string(),
});

export const EligiblePoolingResponseSchema = z.strictObject({
  active_algorithm: z.union([AlgorithmModeSchema, z.string()]),
  opportunities: z.array(EligiblePoolingOpportunitySchema),
  total_eligible_riders: z.int().min(0),
});

export const ScheduleEstimateRequestSchema = z.strictObject({
  restaurant: z.string().min(1).max(120).optional(),
  food_item: z.string().min(1).max(120).optional(),
  location: z.string().min(1).max(120).optional(),
  restaurant_id: z.string().min(1).max(64).optional(),
  menu_item_id: z.string().min(1).max(64).optional(),
  location_id: z.string().min(1).max(64).optional(),
  target_time: z.string().nullable().optional(),
  kpt_mins: z.number().min(0).max(180).optional(),
  transit_mins: z.number().min(0).max(180).optional(),
});

export const ScheduleEstimateResponseSchema = z.strictObject({
  feasible: z.boolean(),
  restaurant: z.string(),
  food_item: z.string(),
  target_time: z.string().nullable().optional(),
  kot_trigger_time: z.string(),
  estimated_food_ready_time: z.string(),
  planned_rider_dispatch_time: z.string(),
  predicted_delivery_time: z.string(),
  estimated_kpt_mins: z.number(),
  min_kpt_mins: z.number(),
  max_kpt_mins: z.number(),
  estimated_transit_mins: z.number(),
  operational_buffer_mins: z.number(),
  handover_buffer_mins: z.number(),
  freshness_limit_mins: z.number(),
  kitchen_slot_available: z.boolean(),
  delivery_slot_available: z.boolean(),
  alternative_slots: z.array(z.string()),
  reason: z.string().nullable().optional(),
});

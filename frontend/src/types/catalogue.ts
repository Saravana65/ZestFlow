import type { z } from 'zod';
import type {
  CampusLocationSchema,
  CampusLocationsResponseSchema,
  CategoriesListResponseSchema,
  CategorySummarySchema,
  DietaryTypeSchema,
  EligiblePoolingOpportunitySchema,
  EligiblePoolingResponseSchema,
  LocationTypeSchema,
  MenuItemSchema,
  OrderDetailViewSchema,
  OrderListResponseSchema,
  RestaurantDetailResponseSchema,
  RestaurantMenuResponseSchema,
  RestaurantPulseResponseSchema,
  RestaurantsListResponseSchema,
  RestaurantSummarySchema,
  ScheduleEstimateRequestSchema,
  ScheduleEstimateResponseSchema,
  SearchResponseSchema,
} from '../schemas/catalogue';

export type DietaryType = z.infer<typeof DietaryTypeSchema>;
export type LocationType = z.infer<typeof LocationTypeSchema>;
export type CampusLocation = z.infer<typeof CampusLocationSchema>;
export type CampusLocationsResponse = z.infer<typeof CampusLocationsResponseSchema>;
export type MenuItem = z.infer<typeof MenuItemSchema>;
export type RestaurantSummary = z.infer<typeof RestaurantSummarySchema>;
export type RestaurantsListResponse = z.infer<typeof RestaurantsListResponseSchema>;
export type RestaurantPulseResponse = z.infer<typeof RestaurantPulseResponseSchema>;
export type RestaurantDetailResponse = z.infer<typeof RestaurantDetailResponseSchema>;
export type RestaurantMenuResponse = z.infer<typeof RestaurantMenuResponseSchema>;
export type CategorySummary = z.infer<typeof CategorySummarySchema>;
export type CategoriesListResponse = z.infer<typeof CategoriesListResponseSchema>;
export type SearchResponse = z.infer<typeof SearchResponseSchema>;
export type OrderDetailView = z.infer<typeof OrderDetailViewSchema>;
export type OrderListResponse = z.infer<typeof OrderListResponseSchema>;
export type EligiblePoolingOpportunity = z.infer<typeof EligiblePoolingOpportunitySchema>;
export type EligiblePoolingResponse = z.infer<typeof EligiblePoolingResponseSchema>;
export type ScheduleEstimateRequest = z.infer<typeof ScheduleEstimateRequestSchema>;
export type ScheduleEstimateResponse = z.infer<typeof ScheduleEstimateResponseSchema>;

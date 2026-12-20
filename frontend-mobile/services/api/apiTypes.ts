export type AppOperatingMode = 'demo' | 'connected';

export interface BackendHealthResponse {
  status: string;
  running: boolean;
  demo_mode: boolean;
  sim_time: string;
  active_algorithm: string;
  active_orders: number;
  riders: number;
}

export interface BackendCampusLocation {
  location_id: string;
  name: string;
  gate_name: string;
  location_type: 'HOSTEL' | 'ACADEMIC' | 'GATE' | string;
  display_address: string;
  coords: [number, number];
  campus_zone_id: string;
  aliases: string[];
}

export interface BackendCampusLocationsResponse {
  locations: BackendCampusLocation[];
  total: number;
}

export interface BackendReviewSummary {
  scope?: string;
  restaurant_id?: string;
  food_item_id?: string | null;
  live_pulse_score: number | null;
  lifetime_avg_rating?: number | null;
  eligible_count?: number;
  total_reviews?: number;
  confidence?: string;
  review_tags?: string[];
  contains_demo_data?: boolean;
}

export interface BackendRestaurantSummary {
  restaurant_id: string;
  name: string;
  cuisine_categories: string[];
  image_url: string;
  coords: [number, number];
  available: boolean;
  estimated_kpt_mins: number;
  campus_zone_id: string;
  address: string;
  live_pulse_score: number | null;
  review_tags: string[];
  is_demo_catalogue: boolean;
  starting_price_inr?: number | null;
  is_veg_only?: boolean | null;
  available_menu_count?: number | null;
  review_summary?: BackendReviewSummary | null;
}

export interface BackendRestaurantsListResponse {
  restaurants: BackendRestaurantSummary[];
  total: number;
}

export interface BackendMenuItem {
  item_id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  price_inr: number;
  image_url: string;
  estimated_kpt_mins: number;
  freshness_limit_mins: number;
  available: boolean;
  dietary_type: 'VEG' | 'NON_VEG';
  is_catalogue_estimate: boolean;
  review_summary?: BackendReviewSummary | null;
}

export interface BackendRestaurantPulseResponse {
  restaurant_id: string;
  restaurant_name: string;
  live_pulse_score: number | null;
  lifetime_avg_rating: number | null;
  review_tags: string[];
  eligible_count: number;
  confidence: string;
  preparation_performance: {
    avg_kpt_mins?: number | null;
    sample_size?: number;
  };
  contains_demo_data: boolean;
}

export interface BackendRestaurantDetailResponse {
  restaurant: BackendRestaurantSummary;
  menu: BackendMenuItem[];
  pulse: BackendRestaurantPulseResponse;
}

export interface BackendRestaurantMenuResponse {
  restaurant_id: string;
  restaurant_name: string;
  items: BackendMenuItem[];
  total: number;
}

export interface BackendCategorySummary {
  category_id: string;
  name: string;
  item_count: number;
}

export interface BackendCategoriesListResponse {
  categories: BackendCategorySummary[];
  total: number;
}

export interface BackendSearchResponse {
  query: string;
  restaurants: BackendRestaurantSummary[];
  items: BackendMenuItem[];
  total_restaurants: number;
  total_items: number;
}

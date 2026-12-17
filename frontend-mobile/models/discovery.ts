import { Restaurant } from './restaurant';

export type RestaurantSortOption =
  | 'relevance'
  | 'delivery_time'
  | 'rating'
  | 'price_low_to_high'
  | 'price_high_to_low';

export interface RestaurantFilterState {
  cuisines: string[];
  pureVegOnly: boolean;
  minRating: number | null;
  maxDeliveryMinutes: number | null;
  maxCostForTwo: number | null;
  hasOffersOnly: boolean;
  openOnly?: boolean;
  locality?: string | null;
  deliveryZoneId?: string | null;
  favoritesOnly?: boolean;
}

export interface RestaurantCollection {
  id: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  tag?: NonNullable<Restaurant['tags']>[number];
  cuisineFilter?: string;
  filterPatch?: Partial<RestaurantFilterState>;
  isDemoData: true;
}

export interface StudentMealCollection {
  id: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  maxPrice?: number;
  iconName: string;
  isDemoData: true;
}

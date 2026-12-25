export type DietaryType = 'veg' | 'non_veg' | 'egg';

/**
 * Accepts either a Metro-bundled static asset (`require(...)` -> number)
 * or a remote image URI string.
 */
export type ImageAssetSource = number | string;

export type FoodAvailabilityStatus =
  | 'available'
  | 'temporarily_unavailable'
  | 'sold_out';

export interface FoodCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  itemCount: number;
  imageUrl?: ImageAssetSource;
  iconName?: string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  itemCount: number;
}

export interface FoodItem {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  categoryId: string;
  name: string;
  description: string;
  foodCategory?: string;
  cuisine?: string;
  price: number;
  originalPrice?: number;
  servingSize?: string;
  portionDescription?: string;
  dietaryType: DietaryType;
  rating?: number;
  ratingCount?: number;
  isBestseller?: boolean;
  customizationAvailable?: boolean;
  addOnAvailable?: boolean;
  isAvailable: boolean;
  availabilityStatus?: FoodAvailabilityStatus;
  imageUrl: ImageAssetSource;
  caloriesLabel?: string;
  preparationMinutes: number;
  freshnessProfile?: {
    optimalWindowMinutes: number;
    packagingStyle: string;
  };
  dataSource?: 'fictional_demo';
  isDemoData: true;
}

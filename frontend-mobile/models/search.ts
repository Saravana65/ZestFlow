import { DietaryType, FoodItem, ImageAssetSource } from './food';
import { Restaurant } from './restaurant';

export type SearchTab = 'restaurants' | 'dishes';

export type DishSortOption =
  | 'relevance'
  | 'price_low_to_high'
  | 'price_high_to_low'
  | 'bestseller'
  | 'restaurant_rating'
  | 'delivery_duration';

export interface DishFilterState {
  dietaryTypes: DietaryType[];
  minPrice: number | null;
  maxPrice: number | null;
  cuisines: string[];
  foodCategories: string[];
  bestsellersOnly: boolean;
  availableOnly: boolean;
  customizableOnly: boolean;
  hasOffersOnly: boolean;
}

export interface ParsedBudgetQuery {
  rawQuery: string;
  cleanedQuery: string;
  maxPrice: number | null;
  dietaryHint: DietaryType | null;
  isBudgetQuery: boolean;
}

export interface SearchSuggestion {
  id: string;
  text: string;
  type: 'restaurant' | 'dish' | 'cuisine' | 'category';
  entityId?: string;
  imageUrl?: ImageAssetSource;
  subtitle?: string;
}

export interface RankedRestaurantMatch {
  restaurant: Restaurant;
  score: number;
  matchedTerms: string[];
  matchingDishesPreview: FoodItem[];
}

export interface RankedDishMatch {
  item: FoodItem;
  restaurant?: Restaurant;
  score: number;
  matchedTerms: string[];
}

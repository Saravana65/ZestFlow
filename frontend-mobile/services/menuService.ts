import { getSynonymsForTerm } from '@/data';
import { DietaryType, FoodItem, Offer, Restaurant } from '@/models';
import {
  boundedLevenshtein,
  getFuzzyMaxDistance,
  normalizeSearchText,
  tokenizeSearchText,
} from '@/utils';

import { demoRepository } from './demoRepository';

export interface MenuFilterState {
  dietaryTypes: DietaryType[];
  bestsellersOnly: boolean;
  availableOnly: boolean;
}

export const DEFAULT_MENU_FILTERS: MenuFilterState = {
  dietaryTypes: [],
  bestsellersOnly: false,
  availableOnly: false,
};

export interface MenuSectionData {
  categoryId: string;
  title: string;
  sortOrder: number;
  data: FoodItem[];
  totalCount: number;
}

function matchesMenuQuery(
  item: FoodItem,
  categoryTitle: string,
  normalizedQuery: string,
  queryTokens: string[],
  synonymTokens: string[],
): boolean {
  if (!normalizedQuery) return true;

  const haystack = normalizeSearchText(
    `${item.name} ${categoryTitle} ${item.description} ${item.foodCategory ?? ''}`,
  );
  if (haystack.includes(normalizedQuery)) return true;

  const haystackTokens = tokenizeSearchText(haystack);

  // Multi-word / token matching
  if (queryTokens.every((qt) => haystackTokens.some((ht) => ht.includes(qt)))) {
    return true;
  }

  // Synonym matching
  if (synonymTokens.some((st) => haystackTokens.some((ht) => ht.includes(st)))) {
    return true;
  }

  // Bounded typo tolerance on dish tokens
  for (const qt of queryTokens) {
    const maxDist = getFuzzyMaxDistance(qt.length);
    if (maxDist === 0) continue;
    if (haystackTokens.some((ht) => boundedLevenshtein(qt, ht, maxDist) <= maxDist)) {
      return true;
    }
  }

  return false;
}

/**
 * Retrieves and filters structured menu sections for a single restaurant
 * using O(1) indexed lookups from demoRepository.
 */
export function getRestaurantMenuSections(
  restaurantId: string,
  rawQuery = '',
  filters: MenuFilterState = DEFAULT_MENU_FILTERS,
): MenuSectionData[] {
  const categories = [...demoRepository.getMenuCategories(restaurantId)].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  const normalizedQuery = normalizeSearchText(rawQuery);
  const queryTokens = tokenizeSearchText(rawQuery);
  const synonymTokens = Array.from(
    new Set(queryTokens.flatMap((t) => getSynonymsForTerm(t))),
  );

  const sections: MenuSectionData[] = [];

  for (const cat of categories) {
    const rawItems = demoRepository.getMenuItemsByCategory(cat.id);
    const filtered = rawItems.filter((item) => {
      if (
        filters.dietaryTypes.length > 0 &&
        !filters.dietaryTypes.includes(item.dietaryType)
      ) {
        return false;
      }
      if (filters.bestsellersOnly && !item.isBestseller) {
        return false;
      }
      if (filters.availableOnly && !item.isAvailable) {
        return false;
      }
      if (
        !matchesMenuQuery(item, cat.name, normalizedQuery, queryTokens, synonymTokens)
      ) {
        return false;
      }
      return true;
    });

    if (filtered.length > 0) {
      sections.push({
        categoryId: cat.id,
        title: cat.name,
        sortOrder: cat.sortOrder,
        data: filtered,
        totalCount: rawItems.length,
      });
    }
  }

  return sections;
}

export function getRecommendedBestsellers(restaurantId: string, limit = 6): FoodItem[] {
  const items = demoRepository.getFoodItems(restaurantId);
  const seen = new Set<string>();
  const result: FoodItem[] = [];

  for (const item of items) {
    if ((item.isBestseller || (item.rating ?? 0) >= 4.4) && !seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
      if (result.length >= limit) break;
    }
  }
  return result;
}

export function getRestaurantOffers(restaurant: Restaurant): Offer[] {
  return restaurant.offer ? [restaurant.offer] : [];
}

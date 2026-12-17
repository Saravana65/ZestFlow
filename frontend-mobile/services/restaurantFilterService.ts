import {
  DishFilterState,
  DishSortOption,
  FoodItem,
  RankedDishMatch,
  Restaurant,
  RestaurantFilterState,
  RestaurantSortOption,
  StudentMealCollection,
} from '@/models';

export const DEFAULT_RESTAURANT_FILTERS: RestaurantFilterState = {
  cuisines: [],
  pureVegOnly: false,
  minRating: null,
  maxDeliveryMinutes: null,
  maxCostForTwo: null,
  hasOffersOnly: false,
  openOnly: false,
  locality: null,
  deliveryZoneId: null,
  favoritesOnly: false,
};

export const DEFAULT_DISH_FILTERS: DishFilterState = {
  dietaryTypes: [],
  minPrice: null,
  maxPrice: null,
  cuisines: [],
  foodCategories: [],
  bestsellersOnly: false,
  availableOnly: false,
  customizableOnly: false,
  hasOffersOnly: false,
};

export const SORT_OPTION_LABELS: Record<RestaurantSortOption, string> = {
  relevance: 'Relevance',
  delivery_time: 'Delivery Time',
  rating: 'Rating',
  price_low_to_high: 'Cost: Low to High',
  price_high_to_low: 'Cost: High to Low',
};

export const DISH_SORT_LABELS: Record<DishSortOption, string> = {
  relevance: 'Relevance',
  price_low_to_high: 'Price: Low to High',
  price_high_to_low: 'Price: High to Low',
  bestseller: 'Bestsellers First',
  restaurant_rating: 'Restaurant Rating',
  delivery_duration: 'Fastest Delivery',
};

export function countActiveFilters(filters: RestaurantFilterState): number {
  let count = 0;
  if (filters.cuisines.length > 0) count += filters.cuisines.length;
  if (filters.pureVegOnly) count += 1;
  if (filters.minRating !== null) count += 1;
  if (filters.maxDeliveryMinutes !== null) count += 1;
  if (filters.maxCostForTwo !== null) count += 1;
  if (filters.hasOffersOnly) count += 1;
  if (filters.openOnly) count += 1;
  if (filters.locality) count += 1;
  if (filters.deliveryZoneId) count += 1;
  if (filters.favoritesOnly) count += 1;
  return count;
}

export function countActiveDishFilters(filters: DishFilterState): number {
  let count = 0;
  if (filters.dietaryTypes.length > 0) count += filters.dietaryTypes.length;
  if (filters.minPrice !== null) count += 1;
  if (filters.maxPrice !== null) count += 1;
  if (filters.cuisines.length > 0) count += filters.cuisines.length;
  if (filters.foodCategories.length > 0) count += filters.foodCategories.length;
  if (filters.bestsellersOnly) count += 1;
  if (filters.availableOnly) count += 1;
  if (filters.customizableOnly) count += 1;
  if (filters.hasOffersOnly) count += 1;
  return count;
}

export function filterRestaurants(
  restaurants: Restaurant[],
  filters: RestaurantFilterState,
  categoryQuery?: string,
  favoriteIds?: Set<string>,
): Restaurant[] {
  const normalizedCat = categoryQuery?.trim().toLowerCase();

  return restaurants.filter((restaurant) => {
    if (normalizedCat) {
      const matchesCat =
        restaurant.cuisines.some((c) => c.toLowerCase().includes(normalizedCat)) ||
        restaurant.name.toLowerCase().includes(normalizedCat);
      if (!matchesCat) return false;
    }

    if (filters.pureVegOnly && !restaurant.isVegOnly) return false;
    if (filters.minRating !== null && restaurant.rating < filters.minRating) return false;
    if (
      filters.maxDeliveryMinutes !== null &&
      restaurant.etaMinutesMin > filters.maxDeliveryMinutes
    ) {
      return false;
    }
    if (filters.maxCostForTwo !== null && restaurant.costForTwo > filters.maxCostForTwo) {
      return false;
    }
    if (filters.hasOffersOnly && !restaurant.offer) return false;
    if (filters.openOnly && (restaurant.isAvailable === false || !restaurant.branch.isOpen)) {
      return false;
    }
    if (
      filters.locality &&
      (restaurant.locality ?? restaurant.branch.branchName).toLowerCase() !==
        filters.locality.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.deliveryZoneId &&
      restaurant.deliveryZoneId !== filters.deliveryZoneId
    ) {
      return false;
    }
    if (filters.favoritesOnly && favoriteIds && !favoriteIds.has(restaurant.id)) {
      return false;
    }

    if (filters.cuisines.length > 0) {
      const lowerCuisines = restaurant.cuisines.map((c) => c.toLowerCase());
      const matchesAny = filters.cuisines.some((selected) =>
        lowerCuisines.some((rc) => rc.includes(selected.toLowerCase())),
      );
      if (!matchesAny) return false;
    }

    return true;
  });
}

function computeRelevanceScore(r: Restaurant): number {
  return (
    r.rating * 0.5 +
    (r.offer ? 0.2 : 0) +
    (r.isPromoted ? 0.15 : 0) -
    r.etaMinutesMin * 0.02
  );
}

export function sortRestaurants(
  restaurants: Restaurant[],
  sortBy: RestaurantSortOption,
): Restaurant[] {
  const copy = [...restaurants];

  switch (sortBy) {
    case 'delivery_time':
      return copy.sort((a, b) =>
        a.etaMinutesMin !== b.etaMinutesMin
          ? a.etaMinutesMin - b.etaMinutesMin
          : a.distanceKm - b.distanceKm,
      );
    case 'rating':
      return copy.sort((a, b) => b.rating - a.rating);
    case 'price_low_to_high':
      return copy.sort((a, b) => a.costForTwo - b.costForTwo);
    case 'price_high_to_low':
      return copy.sort((a, b) => b.costForTwo - a.costForTwo);
    case 'relevance':
    default:
      return copy.sort((a, b) => computeRelevanceScore(b) - computeRelevanceScore(a));
  }
}

export function filterDishes(
  matches: RankedDishMatch[],
  filters: DishFilterState,
): RankedDishMatch[] {
  return matches.filter(({ item, restaurant }) => {
    if (
      filters.dietaryTypes.length > 0 &&
      !filters.dietaryTypes.includes(item.dietaryType)
    ) {
      return false;
    }
    if (filters.minPrice !== null && item.price < filters.minPrice) return false;
    if (filters.maxPrice !== null && item.price > filters.maxPrice) return false;
    if (filters.bestsellersOnly && !item.isBestseller) return false;
    if (filters.availableOnly && !item.isAvailable) return false;
    if (filters.customizableOnly && !item.customizationAvailable) return false;
    if (filters.hasOffersOnly && item.originalPrice === undefined && !restaurant?.offer) {
      return false;
    }
    if (filters.cuisines.length > 0) {
      const itemCuisine = (item.cuisine ?? '').toLowerCase();
      if (!filters.cuisines.some((c) => itemCuisine.includes(c.toLowerCase()))) {
        return false;
      }
    }
    if (filters.foodCategories.length > 0) {
      const itemCat = (item.foodCategory ?? '').toLowerCase();
      if (!filters.foodCategories.some((c) => itemCat.includes(c.toLowerCase()))) {
        return false;
      }
    }
    return true;
  });
}

export function sortDishes(
  matches: RankedDishMatch[],
  sortBy: DishSortOption,
): RankedDishMatch[] {
  const copy = [...matches];
  switch (sortBy) {
    case 'price_low_to_high':
      return copy.sort((a, b) => a.item.price - b.item.price || b.score - a.score);
    case 'price_high_to_low':
      return copy.sort((a, b) => b.item.price - a.item.price || b.score - a.score);
    case 'bestseller':
      return copy.sort(
        (a, b) =>
          Number(Boolean(b.item.isBestseller)) - Number(Boolean(a.item.isBestseller)) ||
          b.score - a.score,
      );
    case 'restaurant_rating':
      return copy.sort(
        (a, b) =>
          (b.restaurant?.rating ?? b.item.rating ?? 0) -
            (a.restaurant?.rating ?? a.item.rating ?? 0) ||
          b.score - a.score,
      );
    case 'delivery_duration':
      return copy.sort(
        (a, b) =>
          (a.restaurant?.etaMinutesMin ?? a.item.preparationMinutes) -
            (b.restaurant?.etaMinutesMin ?? b.item.preparationMinutes) ||
          b.score - a.score,
      );
    case 'relevance':
    default:
      return copy.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));
  }
}

export function getEligibleStudentDishes(
  dishes: FoodItem[],
  collection: StudentMealCollection,
): FoodItem[] {
  return dishes.filter((dish) => {
    if (collection.maxPrice !== undefined && dish.price > collection.maxPrice) {
      return false;
    }
    return true;
  });
}

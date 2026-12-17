import {
  CAMPUS_LOCATION_CATEGORIES,
  CATALOGUE_METADATA,
  catalogueBranches,
  catalogueDeliveryZones,
  catalogueFoodItems,
  catalogueMenuCategories,
  catalogueOffers,
  catalogueRestaurants,
  demoCampusLocations,
  demoCuisines,
  demoDiscoveryCategories,
  demoFoodCategories,
  demoOrders,
  demoPromotions,
  demoRestaurantCollections,
  demoReviews,
  demoStudentMealCollections,
  LOCATION_SEARCH_SUGGESTIONS,
} from '@/data';
import {
  CampusLocation,
  CampusLocationCategory,
  Cuisine,
  DeliveryZone,
  FoodCategory,
  FoodItem,
  MenuCategory,
  Offer,
  Order,
  PromotionBanner,
  Restaurant,
  RestaurantCollection,
  Review,
  StudentMealCollection,
} from '@/models';

import { DEFAULT_RESTAURANT_FILTERS, filterRestaurants } from './restaurantFilterService';

// Pre-computed O(1) lookup indices for large-scale catalogue performance
const restaurantByIdMap = new Map<string, Restaurant>();
const restaurantByBranchIdMap = new Map<string, Restaurant>();
const restaurantsByLocalityMap = new Map<string, Restaurant[]>();
const restaurantsByZoneMap = new Map<string, Restaurant[]>();

for (const r of catalogueRestaurants) {
  restaurantByIdMap.set(r.id, r);
  restaurantByBranchIdMap.set(r.branch.id, r);

  const locKey = (r.locality ?? r.branch.branchName).toLowerCase();
  const locList = restaurantsByLocalityMap.get(locKey) ?? [];
  locList.push(r);
  restaurantsByLocalityMap.set(locKey, locList);

  if (r.deliveryZoneId) {
    const zList = restaurantsByZoneMap.get(r.deliveryZoneId) ?? [];
    zList.push(r);
    restaurantsByZoneMap.set(r.deliveryZoneId, zList);
  }
}

const foodItemByIdMap = new Map<string, FoodItem>();
const foodItemsByRestaurantMap = new Map<string, FoodItem[]>();
const foodItemsByCategoryMap = new Map<string, FoodItem[]>();
const bestsellerItemsList: FoodItem[] = [];

for (const item of catalogueFoodItems) {
  foodItemByIdMap.set(item.id, item);

  const restList = foodItemsByRestaurantMap.get(item.restaurantId) ?? [];
  restList.push(item);
  foodItemsByRestaurantMap.set(item.restaurantId, restList);

  const catList = foodItemsByCategoryMap.get(item.categoryId) ?? [];
  catList.push(item);
  foodItemsByCategoryMap.set(item.categoryId, catList);

  if (item.isBestseller && bestsellerItemsList.length < 30) {
    bestsellerItemsList.push(item);
  }
}

const menuCategoriesByRestaurantMap = new Map<string, MenuCategory[]>();
for (const mc of catalogueMenuCategories) {
  const list = menuCategoriesByRestaurantMap.get(mc.restaurantId) ?? [];
  list.push(mc);
  menuCategoriesByRestaurantMap.set(mc.restaurantId, list);
}

/**
 * Local demonstration data repository with O(1) indexed lookups.
 * Isolates UI components from data-source details so later phases can swap in
 * FastAPI HTTP clients without modifying screen or component contracts.
 */
export const demoRepository = {
  getCampusLocations(): CampusLocation[] {
    return demoCampusLocations;
  },
  getCampusCategories() {
    return CAMPUS_LOCATION_CATEGORIES;
  },
  getLocationSearchSuggestions(): string[] {
    return LOCATION_SEARCH_SUGGESTIONS;
  },
  getLocationsByCategory(category?: CampusLocationCategory): CampusLocation[] {
    if (!category) return demoCampusLocations;
    return demoCampusLocations.filter((loc) => loc.category === category);
  },
  searchLocations(query: string, category?: CampusLocationCategory): CampusLocation[] {
    const normalized = query.trim().toLowerCase();
    const pool = category ? this.getLocationsByCategory(category) : demoCampusLocations;
    if (!normalized) return pool;
    return pool.filter((loc) =>
      [loc.label, loc.categoryLabel, loc.buildingOrGate, loc.landmark, loc.campusName]
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    );
  },
  getDeliveryZones(): DeliveryZone[] {
    return catalogueDeliveryZones;
  },
  getPromotions(): PromotionBanner[] {
    return demoPromotions;
  },
  getDiscoveryCategories(): FoodCategory[] {
    return demoDiscoveryCategories;
  },
  getCategoryByIdOrSlug(idOrSlug: string): FoodCategory | undefined {
    return demoDiscoveryCategories.find(
      (cat) => cat.id === idOrSlug || cat.slug === idOrSlug,
    );
  },
  getRestaurantCollections(): RestaurantCollection[] {
    return demoRestaurantCollections;
  },
  getRestaurantCollectionById(id: string): RestaurantCollection | undefined {
    return demoRestaurantCollections.find((col) => col.id === id);
  },
  getRestaurantsForCollection(collection: RestaurantCollection): Restaurant[] {
    let pool = catalogueRestaurants;
    if (collection.tag) {
      pool = pool.filter((r) => r.tags?.includes(collection.tag!));
    }
    const mergedFilters = {
      ...DEFAULT_RESTAURANT_FILTERS,
      ...collection.filterPatch,
    };
    return filterRestaurants(pool, mergedFilters, collection.cuisineFilter);
  },
  getStudentMealCollections(): StudentMealCollection[] {
    return demoStudentMealCollections;
  },
  getCuisines(): Cuisine[] {
    return demoCuisines;
  },
  getFoodCategories(): FoodCategory[] {
    return demoFoodCategories;
  },
  getOffers(): Offer[] {
    return catalogueOffers;
  },
  getRestaurants(): Restaurant[] {
    return catalogueRestaurants;
  },
  getAvailableRestaurants(): Restaurant[] {
    return catalogueRestaurants.filter((r) => r.isAvailable !== false);
  },
  getFeaturedRestaurants(limit = 12): Restaurant[] {
    return catalogueRestaurants.filter((r) => r.isPromoted || r.rating >= 4.4).slice(0, limit);
  },
  getRestaurantsByCuisine(cuisine: string): Restaurant[] {
    const q = cuisine.trim().toLowerCase();
    return catalogueRestaurants.filter((r) =>
      r.cuisines.some((c) => c.toLowerCase().includes(q)),
    );
  },
  getRestaurantsByLocality(locality: string): Restaurant[] {
    return restaurantsByLocalityMap.get(locality.trim().toLowerCase()) ?? [];
  },
  getRestaurantsByDeliveryZone(zoneId: string): Restaurant[] {
    return restaurantsByZoneMap.get(zoneId) ?? [];
  },
  getRestaurantsPaginated(
    source: Restaurant[],
    page: number,
    pageSize = 20,
  ): { items: Restaurant[]; hasMore: boolean } {
    const end = page * pageSize;
    return {
      items: source.slice(0, end),
      hasMore: end < source.length,
    };
  },
  getRestaurantsByTag(
    tag: NonNullable<Restaurant['tags']>[number],
    limit?: number,
  ): Restaurant[] {
    const matched = catalogueRestaurants.filter((r) => r.tags?.includes(tag));
    return limit ? matched.slice(0, limit) : matched;
  },
  getRestaurantById(id: string): Restaurant | undefined {
    return restaurantByIdMap.get(id);
  },
  getRestaurantByBranchId(branchId: string): Restaurant | undefined {
    return restaurantByBranchIdMap.get(branchId);
  },
  getMenuCategories(restaurantId: string): MenuCategory[] {
    return menuCategoriesByRestaurantMap.get(restaurantId) ?? [];
  },
  getFoodItemById(id: string): FoodItem | undefined {
    return foodItemByIdMap.get(id);
  },
  getFoodItems(restaurantId?: string): FoodItem[] {
    if (!restaurantId) return catalogueFoodItems;
    return foodItemsByRestaurantMap.get(restaurantId) ?? [];
  },
  getMenuItemsByCategory(categoryId: string): FoodItem[] {
    return foodItemsByCategoryMap.get(categoryId) ?? [];
  },
  getFoodItemsPaginated(
    source: FoodItem[],
    page: number,
    pageSize = 24,
  ): { items: FoodItem[]; hasMore: boolean } {
    const end = page * pageSize;
    return {
      items: source.slice(0, end),
      hasMore: end < source.length,
    };
  },
  getPopularDishes(limit = 16): FoodItem[] {
    return bestsellerItemsList.slice(0, limit);
  },
  getBestsellerItems(): FoodItem[] {
    return bestsellerItemsList;
  },
  getCatalogueStats() {
    return {
      ...CATALOGUE_METADATA,
      branchesCount: catalogueBranches.length,
      categoriesCount: demoDiscoveryCategories.length,
      restaurantCollectionsCount: demoRestaurantCollections.length,
      studentCollectionsCount: demoStudentMealCollections.length,
      campusLocationsCount: demoCampusLocations.length,
    };
  },
  getReviews(restaurantId?: string): Review[] {
    if (!restaurantId) return demoReviews;
    return demoReviews.filter((rev) => rev.restaurantId === restaurantId);
  },
  getOrders(): Order[] {
    return demoOrders;
  },
};

import { FoodItem, Restaurant, SearchSuggestion } from '@/models';
import { normalizeSearchText, tokenizeSearchText } from '@/utils';

import { demoRepository } from './demoRepository';

export interface IndexedRestaurantDoc {
  idx: number;
  restaurant: Restaurant;
  normalizedName: string;
  nameTokens: string[];
  cuisineTokens: string[];
  categoryTokens: string[];
  localityTokens: string[];
  descTokens: string[];
  menuNamesNormalized: string;
  menuTokens: string[];
  allTokens: Set<string>;
}

export interface IndexedDishDoc {
  idx: number;
  item: FoodItem;
  restaurant?: Restaurant;
  normalizedName: string;
  nameTokens: string[];
  cuisineTokens: string[];
  categoryTokens: string[];
  restaurantNameTokens: string[];
  descTokens: string[];
  allTokens: Set<string>;
}

export interface SearchIndex {
  restaurantDocs: IndexedRestaurantDoc[];
  dishDocs: IndexedDishDoc[];
  tokenToRestaurantIndices: Map<string, Set<number>>;
  tokenToDishIndices: Map<string, Set<number>>;
  vocabularyTokens: string[];
  suggestionPool: SearchSuggestion[];
}

let cachedIndex: SearchIndex | null = null;

function addTokenToMap(map: Map<string, Set<number>>, token: string, idx: number) {
  let set = map.get(token);
  if (!set) {
    set = new Set<number>();
    map.set(token, set);
  }
  set.add(idx);
}

export function buildSearchIndex(): SearchIndex {
  const restaurants = demoRepository.getRestaurants();
  const foodItems = demoRepository.getFoodItems();
  const categories = demoRepository.getDiscoveryCategories();
  const cuisines = demoRepository.getCuisines();

  const tokenToRestaurantIndices = new Map<string, Set<number>>();
  const tokenToDishIndices = new Map<string, Set<number>>();
  const vocabSet = new Set<string>();

  const restaurantDocs: IndexedRestaurantDoc[] = restaurants.map((restaurant, idx) => {
    const normalizedName = normalizeSearchText(restaurant.name);
    const nameTokens = tokenizeSearchText(restaurant.name);
    const cuisineTokens = tokenizeSearchText(restaurant.cuisines.join(' '));
    const categoryTokens = tokenizeSearchText((restaurant.foodCategories ?? []).join(' '));
    const localityTokens = tokenizeSearchText(
      `${restaurant.locality ?? ''} ${restaurant.branch.branchName}`,
    );
    const descTokens = tokenizeSearchText(restaurant.description ?? '');
    const restItems = demoRepository.getFoodItems(restaurant.id);
    const menuNamesNormalized = normalizeSearchText(restItems.map((i) => i.name).join(' '));
    const menuTokens = tokenizeSearchText(menuNamesNormalized);

    const allTokens = new Set<string>([
      ...nameTokens,
      ...cuisineTokens,
      ...categoryTokens,
      ...localityTokens,
      ...descTokens,
      ...menuTokens,
    ]);

    for (const token of allTokens) {
      addTokenToMap(tokenToRestaurantIndices, token, idx);
      vocabSet.add(token);
    }

    return {
      idx,
      restaurant,
      normalizedName,
      nameTokens,
      cuisineTokens,
      categoryTokens,
      localityTokens,
      descTokens,
      menuNamesNormalized,
      menuTokens,
      allTokens,
    };
  });

  const dishDocs: IndexedDishDoc[] = foodItems.map((item, idx) => {
    const restaurant = demoRepository.getRestaurantById(item.restaurantId);
    const normalizedName = normalizeSearchText(item.name);
    const nameTokens = tokenizeSearchText(item.name);
    const cuisineTokens = tokenizeSearchText(item.cuisine ?? '');
    const categoryTokens = tokenizeSearchText(
      `${item.foodCategory ?? ''} ${item.dietaryType === 'veg' ? 'veg vegetarian' : item.dietaryType === 'non_veg' ? 'non veg' : 'egg'}`,
    );
    const restaurantNameTokens = tokenizeSearchText(restaurant?.name ?? item.restaurantName ?? '');
    const descTokens = tokenizeSearchText(item.description);

    const allTokens = new Set<string>([
      ...nameTokens,
      ...cuisineTokens,
      ...categoryTokens,
      ...restaurantNameTokens,
      ...descTokens,
    ]);

    for (const token of allTokens) {
      addTokenToMap(tokenToDishIndices, token, idx);
      vocabSet.add(token);
    }

    return {
      idx,
      item,
      restaurant,
      normalizedName,
      nameTokens,
      cuisineTokens,
      categoryTokens,
      restaurantNameTokens,
      descTokens,
      allTokens,
    };
  });

  // Pre-build deduplicated autocomplete suggestion pool
  const seenLabels = new Set<string>();
  const suggestionPool: SearchSuggestion[] = [];

  for (const cat of categories) {
    const key = `cat:${cat.name.toLowerCase()}`;
    if (!seenLabels.has(key)) {
      seenLabels.add(key);
      suggestionPool.push({
        id: `sug-${cat.id}`,
        text: cat.name,
        type: 'category',
        entityId: cat.slug,
        imageUrl: cat.imageUrl,
        subtitle: 'Category',
      });
    }
  }

  for (const cui of cuisines) {
    const key = `cui:${cui.name.toLowerCase()}`;
    if (!seenLabels.has(key)) {
      seenLabels.add(key);
      suggestionPool.push({
        id: `sug-${cui.id}`,
        text: cui.name,
        type: 'cuisine',
        entityId: cui.name,
        imageUrl: cui.imageUrl,
        subtitle: 'Cuisine',
      });
    }
  }

  for (const r of restaurants) {
    const key = `rest:${r.name.toLowerCase()}`;
    if (!seenLabels.has(key)) {
      seenLabels.add(key);
      suggestionPool.push({
        id: `sug-${r.id}`,
        text: r.name,
        type: 'restaurant',
        entityId: r.id,
        imageUrl: r.imageUrl,
        subtitle: `${r.cuisines[0]} • ${r.locality ?? r.branch.branchName}`,
      });
    }
  }

  for (const item of foodItems) {
    const key = `dish:${item.name.toLowerCase()}`;
    if (!seenLabels.has(key)) {
      seenLabels.add(key);
      suggestionPool.push({
        id: `sug-${item.id}`,
        text: item.name,
        type: 'dish',
        entityId: item.id,
        imageUrl: item.imageUrl,
        subtitle: `Dish • ${item.foodCategory ?? item.cuisine ?? 'Menu'}`,
      });
    }
  }

  return {
    restaurantDocs,
    dishDocs,
    tokenToRestaurantIndices,
    tokenToDishIndices,
    vocabularyTokens: Array.from(vocabSet),
    suggestionPool,
  };
}

export function getSearchIndex(): SearchIndex {
  if (!cachedIndex) {
    cachedIndex = buildSearchIndex();
  }
  return cachedIndex;
}

export function invalidateSearchIndex(): void {
  cachedIndex = null;
}

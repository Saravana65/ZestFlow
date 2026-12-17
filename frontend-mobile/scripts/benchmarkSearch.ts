import { performance } from 'perf_hooks';

(globalThis as Record<string, unknown>).__DEV__ = false;

const Module = require('module');
const origLoad = Module._load;
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request.endsWith('.jpg') || request.endsWith('.png')) {
    return 1;
  }
  if (request === 'react-native-reanimated') {
    return {
      Easing: { bezier: () => (t: number) => t, linear: (t: number) => t },
    };
  }
  if (
    request === 'expo-location' ||
    request === '@react-native-async-storage/async-storage'
  ) {
    return {};
  }
  if (request === 'react-native') {
    return {
      Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android },
      PixelRatio: { roundToNearestPixel: (n: number) => Math.round(n) },
    };
  }
  return origLoad.call(this, request, parent, isMain);
};

async function run() {
  const {
    DEFAULT_DISH_FILTERS,
    DEFAULT_RESTAURANT_FILTERS,
    filterDishes,
    filterRestaurants,
    getAutocompleteSuggestions,
    getSearchIndex,
    invalidateSearchIndex,
    searchCatalogue,
    sortDishes,
    sortRestaurants,
  } = await import('../services');

  invalidateSearchIndex();
  const tIdx0 = performance.now();
  const index = getSearchIndex();
  const indexInitMs = performance.now() - tIdx0;

  const measure = (label: string, fn: () => { count: number }) => {
    const t0 = performance.now();
    const res = fn();
    const ms = performance.now() - t0;
    return { label, ms: Number(ms.toFixed(3)), count: res.count };
  };

  const results = [
    { label: 'indexInit', ms: Number(indexInitMs.toFixed(3)), count: index.restaurantDocs.length + index.dishDocs.length },
    measure('exactRestaurant', () => ({ count: searchCatalogue('Saffron Bowl & Biryani').restaurants.length })),
    measure('exactDish', () => ({ count: searchCatalogue('Ghee Roast Masala Dosa').dishes.length })),
    measure('prefixSearch', () => ({ count: searchCatalogue('Bir').restaurants.length })),
    measure('fuzzySearch (Biriyani)', () => ({ count: searchCatalogue('Biriyani').dishes.length })),
    measure('fuzzySearch (Mommos)', () => ({ count: searchCatalogue('Mommos').dishes.length })),
    measure('synonymSearch (Dahi)', () => ({ count: searchCatalogue('Dahi').dishes.length })),
    measure('multiWordSearch (Chicken Dum Biryani)', () => ({ count: searchCatalogue('Chicken Dum Biryani').dishes.length })),
    measure('budgetQuery (Biryani under 250)', () => ({ count: searchCatalogue('Biryani under 250').dishes.length })),
    measure('autocomplete (bir)', () => ({ count: getAutocompleteSuggestions('bir', 8).length })),
    measure('combinedRestaurantFilter', () => {
      const m = searchCatalogue('Biryani').restaurants.map((r) => r.restaurant);
      const filtered = filterRestaurants(m, { ...DEFAULT_RESTAURANT_FILTERS, minRating: 4.0, openOnly: true });
      return { count: sortRestaurants(filtered, 'rating').length };
    }),
    measure('combinedDishFilterAndSort', () => {
      const d = searchCatalogue('Biryani').dishes;
      const filtered = filterDishes(d, { ...DEFAULT_DISH_FILTERS, dietaryTypes: ['veg'], maxPrice: 250 });
      return { count: sortDishes(filtered, 'price_low_to_high').length };
    }),
    measure('paginationSlice', () => {
      const d = searchCatalogue('a').dishes;
      return { count: d.slice(0, 20).length };
    }),
  ];

  console.log(JSON.stringify(results, null, 2));
}

run();

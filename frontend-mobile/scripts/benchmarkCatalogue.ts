/**
 * Phase 5 Catalogue Performance Benchmark Script.
 * Measures actual Node/TS execution timings on the 105-restaurant, 1,078-item dataset.
 */
import { performance } from 'perf_hooks';

(globalThis as Record<string, unknown>).__DEV__ = false;

// Stub require for .jpg assets & native expo modules when running outside Metro/Jest
const Module = require('module');
const origLoad = Module._load;
Module._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request.endsWith('.jpg') || request.endsWith('.png')) {
    return 1;
  }
  if (request === 'expo-location' || request === '@react-native-async-storage/async-storage') {
    return {};
  }
  return origLoad.call(this, request, parent, isMain);
};

async function runBenchmark() {
  const tInit0 = performance.now();
  const { demoRepository, filterRestaurants, getEligibleStudentDishes, sortRestaurants, DEFAULT_RESTAURANT_FILTERS } =
    await import('../services');
  const tInit = performance.now() - tInit0;

  const restaurants = demoRepository.getRestaurants();
  const dishes = demoRepository.getFoodItems();

  const tRest0 = performance.now();
  for (let i = 0; i < 1000; i += 1) {
    demoRepository.getRestaurantById('rest-hyd-050');
  }
  const tRestLookupAvg = (performance.now() - tRest0) / 1000;

  const tFood0 = performance.now();
  for (let i = 0; i < 1000; i += 1) {
    demoRepository.getFoodItemById(dishes[500].id);
  }
  const tFoodLookupAvg = (performance.now() - tFood0) / 1000;

  const tPag0 = performance.now();
  demoRepository.getRestaurantsPaginated(restaurants, 2, 20);
  const tPagination = performance.now() - tPag0;

  const tCuisine0 = performance.now();
  filterRestaurants(restaurants, { ...DEFAULT_RESTAURANT_FILTERS, cuisines: ['Biryani'] });
  const tCuisineFilter = performance.now() - tCuisine0;

  const tPrice0 = performance.now();
  filterRestaurants(restaurants, { ...DEFAULT_RESTAURANT_FILTERS, maxCostForTwo: 280 });
  const tPriceFilter = performance.now() - tPrice0;

  const tRating0 = performance.now();
  filterRestaurants(restaurants, { ...DEFAULT_RESTAURANT_FILTERS, minRating: 4.3 });
  const tRatingFilter = performance.now() - tRating0;

  const tSort0 = performance.now();
  sortRestaurants(restaurants, 'rating');
  const tSort = performance.now() - tSort0;

  const tCol0 = performance.now();
  const cols = demoRepository.getRestaurantCollections();
  cols.map((c) => demoRepository.getRestaurantsForCollection(c));
  const tCollections = performance.now() - tCol0;

  const tStudent0 = performance.now();
  const studentCols = demoRepository.getStudentMealCollections();
  studentCols.map((sc) => getEligibleStudentDishes(dishes, sc));
  const tStudentCols = performance.now() - tStudent0;

  console.log(
    JSON.stringify(
      {
        catalogueInitMs: Number(tInit.toFixed(3)),
        restaurantLookupAvgMs: Number(tRestLookupAvg.toFixed(5)),
        foodItemLookupAvgMs: Number(tFoodLookupAvg.toFixed(5)),
        restaurantPaginationMs: Number(tPagination.toFixed(3)),
        cuisineFilterMs: Number(tCuisineFilter.toFixed(3)),
        priceFilterMs: Number(tPriceFilter.toFixed(3)),
        ratingFilterMs: Number(tRatingFilter.toFixed(3)),
        restaurantSortMs: Number(tSort.toFixed(3)),
        all20CollectionsMs: Number(tCollections.toFixed(3)),
        all10StudentCollectionsMs: Number(tStudentCols.toFixed(3)),
      },
      null,
      2,
    ),
  );
}

runBenchmark();

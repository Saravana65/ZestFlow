import {
  catalogueBranches,
  catalogueFoodItems,
  catalogueMenuCategories,
  catalogueRestaurants,
  IMAGE_REGISTRY_LIST,
} from '@/data';
import {
  demoRepository,
  filterRestaurants,
  getEligibleStudentDishes,
  sortRestaurants,
  validateCatalogueIntegrity,
} from '@/services';

describe('Phase 5: Large-Scale Catalogue Integrity & Benchmarks', () => {
  it('meets minimum scale requirements (100+ restaurants, 1000+ food items, 25+ categories, 20+ campus locations)', () => {
    const stats = demoRepository.getCatalogueStats();
    expect(stats.totalRestaurants).toBeGreaterThanOrEqual(100);
    expect(stats.totalFoodItems).toBeGreaterThanOrEqual(1000);
    expect(stats.categoriesCount).toBeGreaterThanOrEqual(25);
    expect(stats.restaurantCollectionsCount).toBeGreaterThanOrEqual(20);
    expect(stats.studentCollectionsCount).toBeGreaterThanOrEqual(8);
    expect(stats.campusLocationsCount).toBeGreaterThanOrEqual(20);
  });

  it('passes full catalogue integrity validation with zero errors', () => {
    const report = validateCatalogueIntegrity({
      restaurants: catalogueRestaurants,
      branches: catalogueBranches,
      menuCategories: catalogueMenuCategories,
      foodItems: catalogueFoodItems,
      studentCollections: demoRepository.getStudentMealCollections(),
    });

    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it('validates image registry entries and static asset references', () => {
    expect(IMAGE_REGISTRY_LIST.length).toBeGreaterThanOrEqual(13);
    for (const entry of IMAGE_REGISTRY_LIST) {
      expect(entry.imageId).toBeTruthy();
      expect(entry.asset).toBeTruthy();
      expect(entry.isIllustrative).toBe(true);
    }
  });

  it('supports indexed lookups by restaurant, branch, locality, zone, and menu category', () => {
    const first = catalogueRestaurants[0];
    expect(demoRepository.getRestaurantById(first.id)?.name).toBe(first.name);
    expect(demoRepository.getRestaurantByBranchId(first.branch.id)?.id).toBe(first.id);

    const menuCats = demoRepository.getMenuCategories(first.id);
    expect(menuCats.length).toBeGreaterThan(0);

    const catItems = demoRepository.getMenuItemsByCategory(menuCats[0].id);
    expect(catItems.length).toBeGreaterThan(0);

    const firstItem = catItems[0];
    expect(demoRepository.getFoodItemById(firstItem.id)?.name).toBe(firstItem.name);

    const gachibowli = demoRepository.getRestaurantsByLocality('Gachibowli');
    expect(gachibowli.length).toBeGreaterThan(0);

    const westTech = demoRepository.getRestaurantsByDeliveryZone('zone-west-tech');
    expect(westTech.length).toBeGreaterThan(0);
  });

  it('supports restaurant & food availability states and food pagination', () => {
    const all = demoRepository.getRestaurants();
    const available = demoRepository.getAvailableRestaurants();
    expect(available.length).toBeLessThan(all.length);
    expect(available.length).toBeGreaterThan(90);

    const foodPage1 = demoRepository.getFoodItemsPaginated(catalogueFoodItems, 1, 24);
    expect(foodPage1.items).toHaveLength(24);
    expect(foodPage1.hasMore).toBe(true);
  });

  it('verifies all 10 student meal collections enforce price eligibility', () => {
    const studentCols = demoRepository.getStudentMealCollections();
    expect(studentCols).toHaveLength(10);

    for (const col of studentCols) {
      const eligible = getEligibleStudentDishes(catalogueFoodItems, col);
      expect(eligible.length).toBeGreaterThan(0);
      if (col.maxPrice !== undefined) {
        expect(eligible.every((d) => d.price <= col.maxPrice!)).toBe(true);
      }
    }
  });

  it('executes catalogue lookup, filter, sort, and collection benchmarks cleanly', () => {
    const t0 = performance.now();
    const r = demoRepository.getRestaurantById('rest-hyd-050');
    const tLookup = performance.now() - t0;
    expect(r).toBeDefined();

    const t1 = performance.now();
    const filtered = filterRestaurants(catalogueRestaurants, {
      cuisines: ['Biryani'],
      pureVegOnly: false,
      minRating: 4.0,
      maxDeliveryMinutes: null,
      maxCostForTwo: 400,
      hasOffersOnly: true,
    });
    const sorted = sortRestaurants(filtered, 'rating');
    const tFilterSort = performance.now() - t1;

    expect(sorted.length).toBeGreaterThan(0);
    expect(tLookup).toBeLessThan(50);
    expect(tFilterSort).toBeLessThan(100);
  });
});

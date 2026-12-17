import {
  countActiveFilters,
  DEFAULT_RESTAURANT_FILTERS,
  demoRepository,
  filterRestaurants,
  getEligibleStudentDishes,
  sortRestaurants,
} from '@/services';

describe('Phase 4: Food Discovery Filtering, Sorting & Collections', () => {
  const allRestaurants = demoRepository.getRestaurants();

  it('provides 29 food categories without reusing biryani imagery on unrelated categories', () => {
    const categories = demoRepository.getDiscoveryCategories();
    expect(categories).toHaveLength(29);

    const withImages = categories.filter((c) => Boolean(c.imageUrl));
    expect(withImages.map((c) => c.slug)).toEqual([
      'biryani',
      'pizza',
      'burger',
      'dosa',
      'idli',
      'chinese',
      'rolls',
      'north-indian',
      'south-indian',
      'punjabi',
      'sandwiches',
      'fried-chicken',
      'ice-cream',
      'cakes',
      'desserts',
      'tea',
      'pasta',
      'fried-snacks',
      'family-meals',
    ]);
    expect(new Set(withImages.map((c) => c.imageUrl)).size).toBe(withImages.length);
  });

  it('filters restaurants by pure veg, minimum rating, cost cap, delivery time, and category', () => {
    const pureVeg = filterRestaurants(allRestaurants, {
      ...DEFAULT_RESTAURANT_FILTERS,
      pureVegOnly: true,
    });
    expect(pureVeg.length).toBeGreaterThan(0);
    expect(pureVeg.every((r) => r.isVegOnly)).toBe(true);

    const highRated = filterRestaurants(allRestaurants, {
      ...DEFAULT_RESTAURANT_FILTERS,
      minRating: 4.5,
    });
    expect(highRated.every((r) => r.rating >= 4.5)).toBe(true);

    const budget = filterRestaurants(allRestaurants, {
      ...DEFAULT_RESTAURANT_FILTERS,
      maxCostForTwo: 250,
    });
    expect(budget.every((r) => r.costForTwo <= 250)).toBe(true);

    const fast = filterRestaurants(allRestaurants, {
      ...DEFAULT_RESTAURANT_FILTERS,
      maxDeliveryMinutes: 18,
    });
    expect(fast.every((r) => r.etaMinutesMin <= 18)).toBe(true);

    const biryaniOnly = filterRestaurants(
      allRestaurants,
      DEFAULT_RESTAURANT_FILTERS,
      'Biryani',
    );
    expect(biryaniOnly.some((r) => r.id === 'rest-saffron-kitchen')).toBe(true);
  });

  it('counts active filters accurately and resets cleanly', () => {
    expect(countActiveFilters(DEFAULT_RESTAURANT_FILTERS)).toBe(0);
    expect(
      countActiveFilters({
        cuisines: ['Biryani', 'Pizzas'],
        pureVegOnly: true,
        minRating: 4.0,
        maxDeliveryMinutes: 20,
        maxCostForTwo: 350,
        hasOffersOnly: true,
      }),
    ).toBe(7);
  });

  it('sorts restaurants deterministically by delivery time, rating, and cost', () => {
    const byTime = sortRestaurants(allRestaurants, 'delivery_time');
    for (let i = 1; i < byTime.length; i += 1) {
      expect(byTime[i].etaMinutesMin).toBeGreaterThanOrEqual(byTime[i - 1].etaMinutesMin);
    }

    const byRating = sortRestaurants(allRestaurants, 'rating');
    for (let i = 1; i < byRating.length; i += 1) {
      expect(byRating[i].rating).toBeLessThanOrEqual(byRating[i - 1].rating);
    }

    const byPriceAsc = sortRestaurants(allRestaurants, 'price_low_to_high');
    for (let i = 1; i < byPriceAsc.length; i += 1) {
      expect(byPriceAsc[i].costForTwo).toBeGreaterThanOrEqual(byPriceAsc[i - 1].costForTwo);
    }

    const byPriceDesc = sortRestaurants(allRestaurants, 'price_high_to_low');
    for (let i = 1; i < byPriceDesc.length; i += 1) {
      expect(byPriceDesc[i].costForTwo).toBeLessThanOrEqual(byPriceDesc[i - 1].costForTwo);
    }
  });

  it('strictly enforces demonstration price caps in student meal collections', () => {
    const dishes = demoRepository.getPopularDishes();
    const under99 = demoRepository
      .getStudentMealCollections()
      .find((c) => c.id === 'student-under-99')!;

    const eligible = getEligibleStudentDishes(dishes, under99);
    expect(eligible.length).toBeGreaterThan(0);
    expect(eligible.every((d) => d.price <= 99)).toBe(true);
  });

  it('supports pagination-ready repository slicing', () => {
    const sample = allRestaurants.slice(0, 5);
    const page1 = demoRepository.getRestaurantsPaginated(sample, 1, 2);
    expect(page1.items).toHaveLength(2);
    expect(page1.hasMore).toBe(true);

    const page3 = demoRepository.getRestaurantsPaginated(sample, 3, 2);
    expect(page3.items).toHaveLength(5);
    expect(page3.hasMore).toBe(false);
  });
});

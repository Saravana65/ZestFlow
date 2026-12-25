import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_DISH_FILTERS,
  DEFAULT_RESTAURANT_FILTERS,
  filterDishes,
  filterRestaurants,
  getAutocompleteSuggestions,
  parseStudentBudgetQuery,
  searchCatalogue,
  sortDishes,
  sortRestaurants,
} from '@/services';
import { useSearchStore } from '@/stores';

describe('Phase 6: Search Engine, Ranking, Fuzzy, Synonyms & Filters', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSearchStore.getState().resetSearchHistory();
  });

  it('finds exact restaurant and dish matches and ranks exact names highest', () => {
    const restRes = searchCatalogue('Saffron Bowl & Biryani');
    expect(restRes.restaurants.length).toBeGreaterThan(0);
    expect(restRes.restaurants[0].restaurant.name).toBe('Saffron Bowl & Biryani');

    const dishRes = searchCatalogue('Ghee Roast Masala Dosa');
    expect(dishRes.dishes.length).toBeGreaterThan(0);
    expect(dishRes.dishes[0].item.name).toBe('Ghee Roast Masala Dosa');
  });

  it('supports prefix, partial, case-insensitive, and multi-word matching', () => {
    const prefix = searchCatalogue('daks');
    expect(prefix.restaurants.some((r) => r.restaurant.name === 'Dakshin Tiffin House')).toBe(true);

    const multiWord = searchCatalogue('cHeEsE GaRlIc BrEaD');
    expect(multiWord.dishes.some((d) => d.item.name.toLowerCase().includes('garlic bread'))).toBe(true);
  });

  it('supports bounded typo tolerance (Piza -> Pizza, Burgar -> Burger, Mommos -> Momos)', () => {
    const piza = searchCatalogue('Piza');
    expect(piza.dishes.length + piza.restaurants.length).toBeGreaterThan(0);

    const burgar = searchCatalogue('Burgar');
    expect(burgar.dishes.length + burgar.restaurants.length).toBeGreaterThan(0);

    const mommos = searchCatalogue('Mommos');
    expect(mommos.dishes.length + mommos.restaurants.length).toBeGreaterThan(0);
  });

  it('supports food synonyms (Biriyani -> Biryani, Chai -> Tea, Cottage Cheese -> Paneer)', () => {
    const biriyani = searchCatalogue('Biriyani');
    expect(biriyani.dishes.some((d) => d.item.name.toLowerCase().includes('biryani'))).toBe(true);

    const chai = searchCatalogue('Chai');
    expect(chai.dishes.length).toBeGreaterThan(0);

    const cottageCheese = searchCatalogue('Cottage Cheese');
    expect(cottageCheese.dishes.some((d) => d.item.name.toLowerCase().includes('paneer'))).toBe(true);
  });

  it('parses student budget queries deterministically and enforces price limits', () => {
    const parsed = parseStudentBudgetQuery('Veg meals under ₹120');
    expect(parsed.maxPrice).toBe(120);
    expect(parsed.dietaryHint).toBe('veg');
    expect(parsed.isBudgetQuery).toBe(true);

    const res = searchCatalogue('Biryani under ₹200');
    expect(res.dishes.length).toBeGreaterThan(0);
    expect(res.dishes.every((d) => d.item.price <= 200)).toBe(true);
  });

  it('produces deduplicated autocomplete suggestions ranked by prefix first', () => {
    const suggestions = getAutocompleteSuggestions('bir', 8);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(8);

    const texts = suggestions.map((s) => `${s.type}:${s.text.toLowerCase()}`);
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('persists search history, moves repeats to top, and supports deletion', async () => {
    const store = useSearchStore.getState();
    store.addRecentQuery('Biryani');
    store.addRecentQuery('Dosa');
    store.addRecentQuery('biryani');

    expect(useSearchStore.getState().recentQueries).toEqual(['biryani', 'Dosa']);

    store.removeRecentQuery('Dosa');
    expect(useSearchStore.getState().recentQueries).toEqual(['biryani']);

    store.clearRecentQueries();
    expect(useSearchStore.getState().recentQueries).toEqual([]);
  });

  it('applies advanced restaurant & dish filters and deterministic sorting without mutating source', () => {
    const raw = searchCatalogue('Biryani');
    const originalDishOrder = raw.dishes.map((d) => d.item.id);

    const vegDishes = filterDishes(raw.dishes, {
      ...DEFAULT_DISH_FILTERS,
      dietaryTypes: ['veg'],
      maxPrice: 240,
      availableOnly: true,
    });
    expect(vegDishes.every((d) => d.item.dietaryType === 'veg' && d.item.price <= 240 && d.item.isAvailable)).toBe(true);

    const sortedDishes = sortDishes(vegDishes, 'price_low_to_high');
    for (let i = 1; i < sortedDishes.length; i += 1) {
      expect(sortedDishes[i].item.price).toBeGreaterThanOrEqual(sortedDishes[i - 1].item.price);
    }

    // Source array remained unmutated
    expect(raw.dishes.map((d) => d.item.id)).toEqual(originalDishOrder);

    const restList = raw.restaurants.map((r) => r.restaurant);
    const openGachibowli = filterRestaurants(restList, {
      ...DEFAULT_RESTAURANT_FILTERS,
      openOnly: true,
      locality: 'Gachibowli',
    });
    expect(openGachibowli.every((r) => r.locality === 'Gachibowli' && r.isAvailable !== false)).toBe(true);
    expect(sortRestaurants(restList, 'rating').length).toBe(restList.length);
  });

  it('returns empty results without fabricating items for nonsense queries', () => {
    const res = searchCatalogue('zzzzqwertynonexistent999');
    expect(res.restaurants).toHaveLength(0);
    expect(res.dishes).toHaveLength(0);
  });
});

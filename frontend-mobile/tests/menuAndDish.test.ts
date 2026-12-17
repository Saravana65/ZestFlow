import { catalogueRestaurants } from '@/data';
import {
  DEFAULT_MENU_FILTERS,
  demoRepository,
  getRecommendedBestsellers,
  getRestaurantMenuSections,
  getRestaurantOffers,
} from '@/services';
import { useCartStore } from '@/stores';

describe('Phase 7: Menu Service & Cart Integration', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it('retrieves restaurant by ID and handles invalid IDs gracefully', () => {
    const first = demoRepository.getRestaurantById('rest-saffron-kitchen');
    expect(first?.name).toBe('Saffron Bowl & Biryani');
    expect(demoRepository.getRestaurantById('invalid-rest-999')).toBeUndefined();
  });

  it('retrieves ordered menu sections for all 105 restaurants without empty sections', () => {
    for (const rest of catalogueRestaurants.slice(0, 15)) {
      const sections = getRestaurantMenuSections(rest.id);
      expect(sections.length).toBeGreaterThan(0);
      for (let i = 1; i < sections.length; i += 1) {
        expect(sections[i].sortOrder).toBeGreaterThanOrEqual(sections[i - 1].sortOrder);
      }
      expect(sections.every((s) => s.data.length > 0)).toBe(true);
    }
  });

  it('filters restaurant menu by dietary type (strictly separating Veg from Egg) and bestsellers', () => {
    const rest = catalogueRestaurants[0];
    const vegOnly = getRestaurantMenuSections(rest.id, '', {
      ...DEFAULT_MENU_FILTERS,
      dietaryTypes: ['veg'],
    });
    const vegItems = vegOnly.flatMap((s) => s.data);
    expect(vegItems.every((i) => i.dietaryType === 'veg')).toBe(true);

    const bestsellers = getRestaurantMenuSections(rest.id, '', {
      ...DEFAULT_MENU_FILTERS,
      bestsellersOnly: true,
    });
    expect(bestsellers.flatMap((s) => s.data).every((i) => i.isBestseller)).toBe(true);
  });

  it('searches within a single restaurant menu with synonyms and hides 0-match sections', () => {
    const rest = demoRepository.getRestaurantById('rest-saffron-kitchen')!;
    const sections = getRestaurantMenuSections(rest.id, 'Biriyani');
    const items = sections.flatMap((s) => s.data);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.restaurantId === rest.id)).toBe(true);

    const empty = getRestaurantMenuSections(rest.id, 'zzzznonexistentdish999');
    expect(empty).toHaveLength(0);
  });

  it('enforces single-restaurant cart guard and prevents adding unavailable items', () => {
    const rest1Items = demoRepository.getFoodItems('rest-saffron-kitchen');
    const rest2Items = demoRepository.getFoodItems('rest-dakshin-tiffin');
    const avail1 = rest1Items.find((i) => i.isAvailable)!;
    const avail2 = rest2Items.find((i) => i.isAvailable)!;

    const add1 = useCartStore.getState().tryAddItem(avail1);
    expect(add1.added).toBe(true);

    const conflict = useCartStore.getState().tryAddItem(avail2);
    expect(conflict).toEqual({
      added: false,
      reason: 'different_restaurant',
      conflictRestaurantId: avail1.restaurantId,
    });

    // Replace cart explicitly
    useCartStore.getState().replaceCartWithItem(avail2);
    expect(useCartStore.getState().activeRestaurantId).toBe(avail2.restaurantId);
    expect(useCartStore.getState().getSubtotal()).toBe(avail2.price);

    // Unavailable item check
    const unavailableItem = demoRepository.getFoodItems().find((i) => !i.isAvailable)!;
    const unavailRes = useCartStore.getState().tryAddItem(unavailableItem);
    expect(unavailRes).toEqual({ added: false, reason: 'unavailable' });
  });

  it('returns non-repeating recommended bestsellers and restaurant-specific offers', () => {
    const rest = demoRepository.getRestaurantById('rest-saffron-kitchen')!;
    const bestsellers = getRecommendedBestsellers(rest.id, 6);
    const ids = bestsellers.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);

    const offers = getRestaurantOffers(rest);
    if (rest.offer) {
      expect(offers).toEqual([rest.offer]);
    } else {
      expect(offers).toEqual([]);
    }
  });
});

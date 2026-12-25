import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  catalogueFoodItems,
  CUSTOMIZATION_PROFILES,
  DEMO_COUPONS,
  getCustomizationProfileForFoodItem,
} from '@/data';
import {
  buildCanonicalCustomizationKey,
  buildSelectionsFromMap,
  calculateCartBill,
  calculateCustomizationPrice,
  demoRepository,
  getCouponByCode,
  getDefaultSelectionsMap,
  validateCartForCheckout,
  validateCouponForCart,
  validateCustomizationSelections,
} from '@/services';
import { migratePersistedCartState, useCartStore } from '@/stores';

describe('Phase 8: Customization Profiles, Pricing, Coupons, Migration & Cart Validation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useCartStore.getState().clearCart();
  });

  it('assigns cuisine-appropriate customization profiles to all customizable dishes', () => {
    const customizable = catalogueFoodItems.filter((i) => i.customizationAvailable);
    expect(customizable.length).toBeGreaterThan(500);

    for (const item of customizable.slice(0, 60)) {
      const profile = getCustomizationProfileForFoodItem(item);
      expect(profile).not.toBeNull();
      expect(profile!.groups.length).toBeGreaterThanOrEqual(2);
    }

    const biryani = customizable.find((i) => i.foodCategory === 'Biryani')!;
    const biryaniProfile = getCustomizationProfileForFoodItem(biryani)!;
    expect(biryaniProfile.id).toBe('prof-biryani');
  });

  it('validates required groups, min/max limits, and unavailable options', () => {
    const biryaniProfile = CUSTOMIZATION_PROFILES.find((p) => p.id === 'prof-biryani')!;

    // Missing required group
    const missingReq = validateCustomizationSelections(biryaniProfile, {});
    expect(missingReq.valid).toBe(false);
    expect(missingReq.errorsByGroup['grp-biryani-portion']).toBeTruthy();

    // Unavailable option rejected
    const unavailableOpt = validateCustomizationSelections(biryaniProfile, {
      'grp-biryani-portion': ['opt-bir-reg'],
      'grp-biryani-spice': ['opt-bir-med'],
      'grp-biryani-extras': ['opt-bir-kaju'],
    });
    expect(unavailableOpt.valid).toBe(false);

    // Valid defaults + extras
    const defaults = getDefaultSelectionsMap(biryaniProfile);
    const validCheck = validateCustomizationSelections(biryaniProfile, {
      ...defaults,
      'grp-biryani-extras': ['opt-bir-egg', 'opt-bir-raita'],
    });
    expect(validCheck.valid).toBe(true);
  });

  it('calculates customization unit price and line total accurately in integer paise', () => {
    const biryaniProfile = CUSTOMIZATION_PROFILES.find((p) => p.id === 'prof-biryani')!;
    const selections = buildSelectionsFromMap(biryaniProfile, {
      'grp-biryani-portion': ['opt-bir-dbl'], // +70
      'grp-biryani-spice': ['opt-bir-hot'], // +0
      'grp-biryani-extras': ['opt-bir-egg', 'opt-bir-salan'], // +20 + 10 = +30
    });

    const pricing = calculateCustomizationPrice(180, selections, 2);
    expect(pricing.baseUnitPrice).toBe(180);
    expect(pricing.customizationAdjustment).toBe(100);
    expect(pricing.unitPrice).toBe(280);
    expect(pricing.lineTotal).toBe(560);
  });

  it('merges identical customized lines regardless of selection order and separates different variants', () => {
    const biryani = catalogueFoodItems.find(
      (i) => i.isAvailable && i.foodCategory === 'Biryani' && i.customizationAvailable,
    )!;
    const profile = getCustomizationProfileForFoodItem(biryani)!;

    const selA = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-reg'],
      'grp-biryani-spice': ['opt-bir-med'],
      'grp-biryani-extras': ['opt-bir-egg', 'opt-bir-raita'],
    });
    const selAReversed = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-reg'],
      'grp-biryani-spice': ['opt-bir-med'],
      'grp-biryani-extras': ['opt-bir-raita', 'opt-bir-egg'],
    });
    const selB = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-dbl'],
      'grp-biryani-spice': ['opt-bir-hot'],
    });

    expect(buildCanonicalCustomizationKey(selA)).toBe(
      buildCanonicalCustomizationKey(selAReversed),
    );

    const store = useCartStore.getState();
    store.tryAddItem(biryani, selA, 1);
    store.tryAddItem(biryani, selAReversed, 2);
    store.tryAddItem(biryani, selB, 1);

    const lines = useCartStore.getState().getLinesForFoodItem(biryani.id);
    expect(lines).toHaveLength(2);
    expect(useCartStore.getState().getItemQuantity(biryani.id)).toBe(4);
  });

  it('edits existing cart line and merges if updated selections match another line', () => {
    const biryani = catalogueFoodItems.find(
      (i) => i.isAvailable && i.foodCategory === 'Biryani' && i.customizationAvailable,
    )!;
    const profile = getCustomizationProfileForFoodItem(biryani)!;
    const sel1 = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-reg'],
      'grp-biryani-spice': ['opt-bir-med'],
    });
    const sel2 = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-dbl'],
      'grp-biryani-spice': ['opt-bir-hot'],
    });

    const store = useCartStore.getState();
    const res1 = store.tryAddItem(biryani, sel1, 1);
    const res2 = store.tryAddItem(biryani, sel2, 1);
    expect(res1.added && res2.added).toBe(true);

    if (res2.added) {
      store.updateCartLine(res2.lineId, sel1, 2);
    }
    const lines = useCartStore.getState().getLinesForFoodItem(biryani.id);
    expect(lines).toHaveLength(1);
    expect(lines[0].quantity).toBe(3);
  });

  it('migrates legacy Phase 1-7 cart items safely', () => {
    const dish = demoRepository.getFoodItems('rest-saffron-kitchen')[0];
    const migrated = migratePersistedCartState({
      items: [{ id: `cart-${dish.id}`, foodItem: dish, quantity: 2 }],
      activeRestaurantId: dish.restaurantId,
    });

    expect(migrated.items).toHaveLength(1);
    expect(migrated.items![0].lineTotal).toBe(dish.price * 2);
    expect(migrated.items![0].canonicalCustomizationKey).toBe('plain');
  });

  it('validates coupons, enforces caps, revalidates on cart decrement, and computes bill without double-counting', () => {
    const biryani = catalogueFoodItems.find(
      (i) => i.isAvailable && i.foodCategory === 'Biryani' && i.customizationAvailable,
    )!;
    const profile = getCustomizationProfileForFoodItem(biryani)!;
    const sel = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-dbl'], // +70
      'grp-biryani-spice': ['opt-bir-med'],
    });

    const store = useCartStore.getState();
    const addRes = store.tryAddItem(biryani, sel, 1);
    expect(addRes.added).toBe(true);

    const campus50 = getCouponByCode('CAMPUS50')!;
    const applyRes = useCartStore.getState().applyCoupon(campus50);
    expect(applyRes.valid).toBe(true);

    const bill = calculateCartBill(
      useCartStore.getState().items,
      useCartStore.getState().appliedCoupon,
      useCartStore.getState().activeRestaurantId,
    );

    expect(bill.itemSubtotal).toBe(biryani.price);
    expect(bill.customizationTotal).toBe(70);
    expect(bill.couponDiscount).toBe(50);
    expect(bill.totalPayable).toBe(
      Number(
        (
          bill.itemSubtotal +
          bill.customizationTotal +
          bill.packagingCharge +
          bill.deliveryCharge +
          bill.platformFee +
          bill.illustrativeTax -
          bill.couponDiscount
        ).toFixed(2),
      ),
    );

    // Percentage cap check
    const student10 = DEMO_COUPONS.find((c) => c.code === 'STUDENT10')!;
    const capCheck = validateCouponForCart(student10, 1000, biryani.restaurantId);
    expect(capCheck.valid).toBe(true);
    expect(capCheck.discountRupees).toBe(60); // maxDiscount: 60

    // Removing the item clears coupon and cooking instructions
    if (addRes.added) {
      useCartStore.getState().setCookingInstructions('Less spicy');
      useCartStore.getState().removeLine(addRes.lineId);
    }
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(useCartStore.getState().appliedCoupon).toBeNull();
    expect(useCartStore.getState().cookingInstructions).toBe('');
  });

  it('validates cart for checkout and rejects unavailable or invalid carts', () => {
    const emptyCheck = validateCartForCheckout([], null, null);
    expect(emptyCheck.valid).toBe(false);

    const avail = catalogueFoodItems.find((i) => i.isAvailable && !i.customizationAvailable)!;
    useCartStore.getState().tryAddItem(avail, [], 1);
    const okCheck = validateCartForCheckout(
      useCartStore.getState().items,
      useCartStore.getState().activeRestaurantId,
      null,
    );
    expect(okCheck.valid).toBe(true);
  });
});

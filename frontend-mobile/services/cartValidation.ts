import { getCustomizationProfileForFoodItem } from '@/data';
import { CustomizedCartItem, DemoCoupon } from '@/models';

import { validateCouponForCart } from './couponService';
import { calculateCustomizationPrice, validateCustomizationSelections } from './customizationPricing';
import { demoRepository } from './demoRepository';

export const MAX_ITEM_QUANTITY = 20;

export interface CartValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCartForCheckout(
  items: CustomizedCartItem[],
  activeRestaurantId: string | null,
  appliedCoupon: DemoCoupon | null,
): CartValidationResult {
  const errors: string[] = [];

  if (items.length === 0) {
    errors.push('Your cart is empty.');
    return { valid: false, errors };
  }

  if (!activeRestaurantId) {
    errors.push('No active restaurant associated with the cart.');
    return { valid: false, errors };
  }

  const restaurant = demoRepository.getRestaurantById(activeRestaurantId);
  if (!restaurant) {
    errors.push('Selected restaurant is missing from the catalogue.');
  } else if (restaurant.isAvailable === false || !restaurant.branch.isOpen) {
    errors.push(`${restaurant.name} is currently closed in the demonstration schedule.`);
  }

  let foodAndCustomSubtotal = 0;

  for (const line of items) {
    if (line.restaurantId !== activeRestaurantId) {
      errors.push(`Cart item ${line.foodItem.name} belongs to a different restaurant.`);
    }

    const catalogueItem = demoRepository.getFoodItemById(line.foodItem.id);
    if (!catalogueItem) {
      errors.push(`${line.foodItem.name} is no longer in the catalogue.`);
      continue;
    }

    if (!catalogueItem.isAvailable) {
      errors.push(`${catalogueItem.name} is currently unavailable.`);
    }

    if (line.quantity <= 0 || line.quantity > MAX_ITEM_QUANTITY) {
      errors.push(`Invalid quantity (${line.quantity}) for ${catalogueItem.name}.`);
    }

    const profile = getCustomizationProfileForFoodItem(catalogueItem);
    if (profile) {
      const selMap: Record<string, string[]> = {};
      for (const s of line.selections) {
        selMap[s.groupId] = s.optionIds;
      }
      const check = validateCustomizationSelections(profile, selMap);
      if (!check.valid) {
        errors.push(`Invalid customization selections for ${catalogueItem.name}.`);
      }
    }

    const pricing = calculateCustomizationPrice(
      catalogueItem.price,
      line.selections,
      line.quantity,
    );
    foodAndCustomSubtotal += pricing.lineTotal;
  }

  if (appliedCoupon) {
    const couponCheck = validateCouponForCart(
      appliedCoupon,
      foodAndCustomSubtotal,
      activeRestaurantId,
    );
    if (!couponCheck.valid) {
      errors.push(couponCheck.reason ?? `Coupon ${appliedCoupon.code} is invalid.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

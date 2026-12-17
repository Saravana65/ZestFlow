import { getCustomizationProfileForFoodItem } from '@/data';
import {
  CustomizationSelection,
  FoodItem,
  Order,
  OrderItemSnapshot,
} from '@/models';

import {
  calculateCustomizationPrice,
  validateCustomizationSelections,
} from './customizationPricing';
import { demoRepository } from './demoRepository';

export interface ReorderEligibleLine {
  snapshot: OrderItemSnapshot;
  foodItem: FoodItem;
  selections: CustomizationSelection[];
  currentUnitPrice: number;
  currentLineTotal: number;
  priceChanged: boolean;
}

export interface ReorderUnavailableLine {
  snapshot: OrderItemSnapshot;
  reason: string;
}

export interface ReorderPreview {
  restaurantId: string;
  restaurantName: string;
  restaurantAvailable: boolean;
  hasCartConflict: boolean;
  eligibleLines: ReorderEligibleLine[];
  unavailableLines: ReorderUnavailableLine[];
  estimatedNewSubtotal: number;
  canReorder: boolean;
}

export function prepareReorder(
  order: Order,
  activeCartRestaurantId: string | null,
): ReorderPreview {
  const restaurant = demoRepository.getRestaurantById(order.restaurantId);
  const restaurantAvailable = Boolean(
    restaurant && restaurant.isAvailable !== false && restaurant.branch.isOpen,
  );
  const hasCartConflict = Boolean(
    activeCartRestaurantId && activeCartRestaurantId !== order.restaurantId,
  );

  const eligibleLines: ReorderEligibleLine[] = [];
  const unavailableLines: ReorderUnavailableLine[] = [];

  for (const snap of order.items) {
    const foodItem = demoRepository.getFoodItemById(snap.foodItemId);
    if (!foodItem || !foodItem.isAvailable) {
      unavailableLines.push({
        snapshot: snap,
        reason: 'Item is currently unavailable in the demonstration catalogue.',
      });
      continue;
    }

    const profile = getCustomizationProfileForFoodItem(foodItem);
    if (profile && snap.selections.length > 0) {
      const selMap: Record<string, string[]> = {};
      for (const s of snap.selections) {
        selMap[s.groupId] = s.optionIds;
      }
      const check = validateCustomizationSelections(profile, selMap);
      if (!check.valid) {
        unavailableLines.push({
          snapshot: snap,
          reason: 'Previous customization options are no longer valid.',
        });
        continue;
      }
    }

    const pricing = calculateCustomizationPrice(
      foodItem.price,
      snap.selections,
      snap.quantity,
    );

    eligibleLines.push({
      snapshot: snap,
      foodItem,
      selections: snap.selections,
      currentUnitPrice: pricing.unitPrice,
      currentLineTotal: pricing.lineTotal,
      priceChanged: pricing.lineTotal !== snap.lineTotal,
    });
  }

  const estimatedNewSubtotal = eligibleLines.reduce(
    (sum, line) => sum + line.currentLineTotal,
    0,
  );

  return {
    restaurantId: order.restaurantId,
    restaurantName: restaurant?.name ?? order.restaurantName,
    restaurantAvailable,
    hasCartConflict,
    eligibleLines,
    unavailableLines,
    estimatedNewSubtotal,
    canReorder: restaurantAvailable && eligibleLines.length > 0,
  };
}

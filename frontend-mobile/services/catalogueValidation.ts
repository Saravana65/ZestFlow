import { CUSTOMIZATION_PROFILES, getCustomizationProfileForFoodItem } from '@/data';
import {
  FoodItem,
  MenuCategory,
  Restaurant,
  RestaurantBranch,
  StudentMealCollection,
} from '@/models';
import { getEligibleStudentDishes } from './restaurantFilterService';

export interface CatalogueValidationReport {
  valid: boolean;
  errors: string[];
  stats: {
    restaurants: number;
    branches: number;
    menuCategories: number;
    foodItems: number;
  };
}

export function validateCatalogueIntegrity(params: {
  restaurants: Restaurant[];
  branches: RestaurantBranch[];
  menuCategories: MenuCategory[];
  foodItems: FoodItem[];
  studentCollections: StudentMealCollection[];
}): CatalogueValidationReport {
  const { restaurants, branches, menuCategories, foodItems, studentCollections } = params;
  const errors: string[] = [];

  if (restaurants.length < 100) {
    errors.push(`Expected >= 100 restaurants, got ${restaurants.length}`);
  }
  if (foodItems.length < 1000) {
    errors.push(`Expected >= 1000 food items, got ${foodItems.length}`);
  }

  const restaurantIds = new Set<string>();
  for (const r of restaurants) {
    if (restaurantIds.has(r.id)) errors.push(`Duplicate restaurant ID: ${r.id}`);
    restaurantIds.add(r.id);
    if (!r.cuisines.length) errors.push(`Restaurant ${r.id} has no cuisines`);
    if (r.costForTwo <= 0) errors.push(`Restaurant ${r.id} has invalid costForTwo`);
    if (!r.imageUrl) errors.push(`Restaurant ${r.id} missing imageUrl`);
  }

  const branchIds = new Set<string>();
  for (const b of branches) {
    if (branchIds.has(b.id)) errors.push(`Duplicate branch ID: ${b.id}`);
    branchIds.add(b.id);
    if (!restaurantIds.has(b.restaurantId)) {
      errors.push(`Orphan branch ${b.id} references missing restaurant ${b.restaurantId}`);
    }
  }

  const categoryIds = new Set<string>();
  for (const c of menuCategories) {
    if (categoryIds.has(c.id)) errors.push(`Duplicate menuCategory ID: ${c.id}`);
    categoryIds.add(c.id);
    if (!restaurantIds.has(c.restaurantId)) {
      errors.push(`Orphan menuCategory ${c.id} references missing restaurant ${c.restaurantId}`);
    }
  }

  const foodIds = new Set<string>();
  for (const item of foodItems) {
    if (foodIds.has(item.id)) errors.push(`Duplicate foodItem ID: ${item.id}`);
    foodIds.add(item.id);
    if (!restaurantIds.has(item.restaurantId)) {
      errors.push(`Orphan foodItem ${item.id} references missing restaurant ${item.restaurantId}`);
    }
    if (!categoryIds.has(item.categoryId)) {
      errors.push(`FoodItem ${item.id} references missing menuCategory ${item.categoryId}`);
    }
    if (item.price <= 0) {
      errors.push(`FoodItem ${item.id} has non-positive price ${item.price}`);
    }
    if (item.originalPrice !== undefined && item.originalPrice < item.price) {
      errors.push(`FoodItem ${item.id} has originalPrice < price`);
    }
    if (!item.imageUrl) {
      errors.push(`FoodItem ${item.id} missing imageUrl`);
    }
    if (item.customizationAvailable) {
      const profile = getCustomizationProfileForFoodItem(item);
      if (!profile || profile.groups.length === 0) {
        errors.push(`Customizable FoodItem ${item.id} has no valid customization profile`);
      }
    }
  }

  for (const profile of CUSTOMIZATION_PROFILES) {
    for (const grp of profile.groups) {
      const availableOpts = grp.options.filter((o) => o.isAvailable);
      if (grp.required && availableOpts.length < grp.minSelections) {
        errors.push(
          `CustomizationGroup ${grp.id} in ${profile.id} lacks available options for minSelections=${grp.minSelections}`,
        );
      }
      for (const opt of grp.options) {
        if (opt.additionalPrice < 0) {
          errors.push(`CustomizationOption ${opt.id} has negative price`);
        }
      }
    }
  }

  for (const col of studentCollections) {
    const eligible = getEligibleStudentDishes(foodItems, col);
    if (col.maxPrice !== undefined) {
      const invalid = eligible.find((d) => d.price > col.maxPrice!);
      if (invalid) {
        errors.push(`Student collection ${col.id} contains item ${invalid.id} above ₹${col.maxPrice}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      restaurants: restaurants.length,
      branches: branches.length,
      menuCategories: menuCategories.length,
      foodItems: foodItems.length,
    },
  };
}

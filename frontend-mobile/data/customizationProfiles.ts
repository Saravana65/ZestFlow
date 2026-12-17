import { CustomizationProfile, FoodItem } from '@/models';

/**
 * DEMONSTRATION CUSTOMIZATION PROFILES
 * Cuisine-specific customization groups & options.
 * Pricing rule: All portion/size options apply an additive adjustment (+₹) on top of base price.
 */
export const CUSTOMIZATION_PROFILES: CustomizationProfile[] = [
  {
    id: 'prof-biryani',
    name: 'Biryani Customization',
    categoryKeys: ['biryani'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-biryani-portion',
        name: 'Choose Portion',
        description: 'Additive adjustment over base serving',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-bir-reg', groupId: 'grp-biryani-portion', name: 'Regular Single', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-bir-dbl', groupId: 'grp-biryani-portion', name: 'Double Serving', additionalPrice: 70, isAvailable: true, isDemoData: true },
          { id: 'opt-bir-fam', groupId: 'grp-biryani-portion', name: 'Family Pack', additionalPrice: 220, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-biryani-spice',
        name: 'Spice Preference',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-bir-mild', groupId: 'grp-biryani-spice', name: 'Mild Masala', additionalPrice: 0, isAvailable: true, isDemoData: true },
          { id: 'opt-bir-med', groupId: 'grp-biryani-spice', name: 'Medium Hyderabadi', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-bir-hot', groupId: 'grp-biryani-spice', name: 'Extra Spicy', additionalPrice: 0, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-biryani-extras',
        name: 'Add Extras',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: 'opt-bir-egg', groupId: 'grp-biryani-extras', name: 'Extra Boiled Egg', additionalPrice: 20, dietaryType: 'egg', isAvailable: true, isDemoData: true },
          { id: 'opt-bir-raita', groupId: 'grp-biryani-extras', name: 'Extra Mint Raita', additionalPrice: 15, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-bir-salan', groupId: 'grp-biryani-extras', name: 'Extra Mirchi Ka Salan', additionalPrice: 10, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-bir-kaju', groupId: 'grp-biryani-extras', name: 'Roasted Cashews (Sold Out)', additionalPrice: 35, dietaryType: 'veg', isAvailable: false, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-pizza',
    name: 'Pizza Customization',
    categoryKeys: ['pizza'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-pizza-size',
        name: 'Choose Size',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-piz-reg', groupId: 'grp-pizza-size', name: 'Regular (7")', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-piz-med', groupId: 'grp-pizza-size', name: 'Medium (10")', additionalPrice: 110, isAvailable: true, isDemoData: true },
          { id: 'opt-piz-lrg', groupId: 'grp-pizza-size', name: 'Large (12")', additionalPrice: 210, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-pizza-crust',
        name: 'Choose Crust',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-piz-hand', groupId: 'grp-pizza-crust', name: 'Classic Hand-Tossed', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-piz-thin', groupId: 'grp-pizza-crust', name: 'Crispy Thin Crust', additionalPrice: 30, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-pizza-toppings',
        name: 'Add Toppings & Dips',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: 'opt-piz-cheese', groupId: 'grp-pizza-toppings', name: 'Extra Mozzarella Cheese', additionalPrice: 55, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-piz-olives', groupId: 'grp-pizza-toppings', name: 'Black Olives & Jalapenos', additionalPrice: 40, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-piz-dip', groupId: 'grp-pizza-toppings', name: 'Cheesy Garlic Dip', additionalPrice: 25, dietaryType: 'veg', isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-burger',
    name: 'Burger & Wrap Customization',
    categoryKeys: ['burger', 'shawarma', 'rolls', 'sandwiches'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-burger-patty',
        name: 'Choose Patty / Filling',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-bur-single', groupId: 'grp-burger-patty', name: 'Regular Single', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-bur-double', groupId: 'grp-burger-patty', name: 'Double Patty Upgrade', additionalPrice: 55, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-burger-addons',
        name: 'Make It a Meal / Add-Ons',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: 'opt-bur-cheese', groupId: 'grp-burger-addons', name: 'Extra Cheddar Slice', additionalPrice: 25, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-bur-fries', groupId: 'grp-burger-addons', name: 'Medium Salted Fries', additionalPrice: 65, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-bur-drink', groupId: 'grp-burger-addons', name: 'Chilled Cola (250ml)', additionalPrice: 40, dietaryType: 'veg', isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-dosa',
    name: 'Dosa & Tiffin Customization',
    categoryKeys: ['dosa', 'idli', 'south-indian', 'breakfast'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-dosa-prep',
        name: 'Preparation Style',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-dosa-reg', groupId: 'grp-dosa-prep', name: 'Classic Crisp', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-dosa-ghee', groupId: 'grp-dosa-prep', name: 'Pure Ghee Roast', additionalPrice: 25, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-dosa-extras',
        name: 'Extra Sides',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: 'opt-dosa-chutney', groupId: 'grp-dosa-extras', name: 'Extra Coconut Chutney', additionalPrice: 15, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-dosa-sambar', groupId: 'grp-dosa-extras', name: 'Extra Hot Sambar', additionalPrice: 20, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-dosa-podi', groupId: 'grp-dosa-extras', name: 'Milagai Podi Sprinkle', additionalPrice: 15, dietaryType: 'veg', isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-beverage',
    name: 'Coffee & Beverage Customization',
    categoryKeys: ['coffee', 'tea', 'juices', 'beverages'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-bev-size',
        name: 'Choose Cup Size',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-bev-sm', groupId: 'grp-bev-size', name: 'Small (200ml)', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-bev-md', groupId: 'grp-bev-size', name: 'Medium (300ml)', additionalPrice: 30, isAvailable: true, isDemoData: true },
          { id: 'opt-bev-lg', groupId: 'grp-bev-size', name: 'Large (400ml)', additionalPrice: 55, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-bev-sugar',
        name: 'Sugar & Ice Preference',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 2,
        options: [
          { id: 'opt-bev-nosugar', groupId: 'grp-bev-sugar', name: 'No Added Sugar', additionalPrice: 0, isAvailable: true, isDemoData: true },
          { id: 'opt-bev-lessice', groupId: 'grp-bev-sugar', name: 'Less Ice', additionalPrice: 0, isAvailable: true, isDemoData: true },
          { id: 'opt-bev-hazelnut', groupId: 'grp-bev-sugar', name: 'Hazelnut Shot', additionalPrice: 30, isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-ice-cream',
    name: 'Ice Cream & Dessert Customization',
    categoryKeys: ['ice cream', 'desserts', 'cakes', 'bakery'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-ice-scoop',
        name: 'Serving Portion',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-ice-single', groupId: 'grp-ice-scoop', name: 'Single Portion', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-ice-double', groupId: 'grp-ice-scoop', name: 'Double Scoop / Portion', additionalPrice: 60, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-ice-toppings',
        name: 'Toppings & Sauces',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: 'opt-ice-choco', groupId: 'grp-ice-toppings', name: 'Hot Chocolate Fudge', additionalPrice: 25, isAvailable: true, isDemoData: true },
          { id: 'opt-ice-nuts', groupId: 'grp-ice-toppings', name: 'Roasted Almonds', additionalPrice: 30, isAvailable: true, isDemoData: true },
          { id: 'opt-ice-sprinkles', groupId: 'grp-ice-toppings', name: 'Choco Chips', additionalPrice: 20, isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
  {
    id: 'prof-mains',
    name: 'Curries, Noodles & Meals Customization',
    categoryKeys: ['north indian', 'punjabi', 'chinese', 'pasta', 'thali', 'healthy meals', 'protein meals', 'momos'],
    isDemoData: true,
    groups: [
      {
        id: 'grp-mains-spice',
        name: 'Spice Level',
        required: true,
        selectionType: 'single',
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: 'opt-main-mild', groupId: 'grp-mains-spice', name: 'Mild', additionalPrice: 0, isAvailable: true, isDemoData: true },
          { id: 'opt-main-med', groupId: 'grp-mains-spice', name: 'Medium (Standard)', additionalPrice: 0, isAvailable: true, isDefault: true, isDemoData: true },
          { id: 'opt-main-hot', groupId: 'grp-mains-spice', name: 'Spicy', additionalPrice: 0, isAvailable: true, isDemoData: true },
        ],
      },
      {
        id: 'grp-mains-addons',
        name: 'Add Sides',
        required: false,
        selectionType: 'multiple',
        minSelections: 0,
        maxSelections: 2,
        options: [
          { id: 'opt-main-butter', groupId: 'grp-mains-addons', name: 'Extra Butter / Ghee', additionalPrice: 20, dietaryType: 'veg', isAvailable: true, isDemoData: true },
          { id: 'opt-main-dip', groupId: 'grp-mains-addons', name: 'Extra Chilli-Garlic Dip', additionalPrice: 15, dietaryType: 'veg', isAvailable: true, isDemoData: true },
        ],
      },
    ],
  },
];

const profileById = new Map(CUSTOMIZATION_PROFILES.map((p) => [p.id, p]));

export function getCustomizationProfileById(id: string): CustomizationProfile | undefined {
  return profileById.get(id);
}

/**
 * Resolves a cuisine-appropriate customization profile for a customizable FoodItem.
 * Returns null for non-customizable items.
 */
export function getCustomizationProfileForFoodItem(
  item: FoodItem,
): CustomizationProfile | null {
  if (!item.customizationAvailable) return null;

  const key = `${item.foodCategory ?? ''} ${item.cuisine ?? ''} ${item.name}`.toLowerCase();

  if (key.includes('biryani')) return profileById.get('prof-biryani')!;
  if (key.includes('pizza')) return profileById.get('prof-pizza')!;
  if (key.includes('burger') || key.includes('shawarma') || key.includes('roll') || key.includes('sandwich')) {
    return profileById.get('prof-burger')!;
  }
  if (key.includes('dosa') || key.includes('idli') || key.includes('south indian') || key.includes('breakfast')) {
    return profileById.get('prof-dosa')!;
  }
  if (key.includes('coffee') || key.includes('tea') || key.includes('juice') || key.includes('beverage') || key.includes('shake')) {
    return profileById.get('prof-beverage')!;
  }
  if (key.includes('ice cream') || key.includes('dessert') || key.includes('cake') || key.includes('brownie') || key.includes('rasmalai')) {
    return profileById.get('prof-ice-cream')!;
  }
  return profileById.get('prof-mains')!;
}

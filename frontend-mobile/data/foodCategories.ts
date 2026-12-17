import { FoodCategory } from '@/models';

/**
 * DEMONSTRATION FOOD DISCOVERY CATEGORIES (29 categories)
 * 19 categories use unique locally bundled studio photos in assets/images/categories/.
 * Remaining 10 categories use culinary vector icons due to generation quota limits.
 */
export const demoDiscoveryCategories: FoodCategory[] = [
  { id: 'cat-biryani', name: 'Biryani', slug: 'biryani', itemCount: 18, imageUrl: require('@/assets/images/categories/biryani.jpg'), iconName: 'rice' },
  { id: 'cat-pizza', name: 'Pizza', slug: 'pizza', itemCount: 15, imageUrl: require('@/assets/images/categories/pizza.jpg'), iconName: 'pizza' },
  { id: 'cat-burger', name: 'Burger', slug: 'burger', itemCount: 14, imageUrl: require('@/assets/images/categories/burger.jpg'), iconName: 'hamburger' },
  { id: 'cat-dosa', name: 'Dosa', slug: 'dosa', itemCount: 16, imageUrl: require('@/assets/images/categories/dosa.jpg'), iconName: 'silverware-fork-knife' },
  { id: 'cat-idli', name: 'Idli', slug: 'idli', itemCount: 14, imageUrl: require('@/assets/images/categories/idli.jpg'), iconName: 'circle-slice-8' },
  { id: 'cat-chinese', name: 'Chinese', slug: 'chinese', itemCount: 16, imageUrl: require('@/assets/images/categories/chinese.jpg'), iconName: 'noodles' },
  { id: 'cat-momos', name: 'Momos', slug: 'momos', itemCount: 13, iconName: 'food-variant' },
  { id: 'cat-shawarma', name: 'Shawarma', slug: 'shawarma', itemCount: 13, iconName: 'food-drumstick-outline' },
  { id: 'cat-rolls', name: 'Rolls', slug: 'rolls', itemCount: 13, imageUrl: require('@/assets/images/categories/rolls.jpg'), iconName: 'baguette' },
  { id: 'cat-north-indian', name: 'North Indian', slug: 'north-indian', itemCount: 20, imageUrl: require('@/assets/images/categories/north-indian.jpg'), iconName: 'pot-steam-outline' },
  { id: 'cat-south-indian', name: 'South Indian', slug: 'south-indian', itemCount: 18, imageUrl: require('@/assets/images/categories/south-indian.jpg'), iconName: 'food-outline' },
  { id: 'cat-punjabi', name: 'Punjabi', slug: 'punjabi', itemCount: 14, imageUrl: require('@/assets/images/categories/punjabi.jpg'), iconName: 'fire' },
  { id: 'cat-thali', name: 'Thali', slug: 'thali', itemCount: 16, iconName: 'silverware-clean' },
  { id: 'cat-sandwiches', name: 'Sandwiches', slug: 'sandwiches', itemCount: 14, imageUrl: require('@/assets/images/categories/sandwiches.jpg'), iconName: 'bread-slice-outline' },
  { id: 'cat-fried-chicken', name: 'Fried Chicken', slug: 'fried-chicken', itemCount: 13, imageUrl: require('@/assets/images/categories/fried-chicken.jpg'), iconName: 'food-drumstick' },
  { id: 'cat-ice-cream', name: 'Ice Cream', slug: 'ice-cream', itemCount: 13, imageUrl: require('@/assets/images/categories/ice-cream.jpg'), iconName: 'ice-cream' },
  { id: 'cat-cakes', name: 'Cakes', slug: 'cakes', itemCount: 13, imageUrl: require('@/assets/images/categories/cakes.jpg'), iconName: 'cake-variant-outline' },
  { id: 'cat-desserts', name: 'Desserts', slug: 'desserts', itemCount: 15, imageUrl: require('@/assets/images/categories/desserts.jpg'), iconName: 'cupcake' },
  { id: 'cat-tea', name: 'Tea', slug: 'tea', itemCount: 14, imageUrl: require('@/assets/images/categories/tea.jpg'), iconName: 'tea-outline' },
  { id: 'cat-coffee', name: 'Coffee', slug: 'coffee', itemCount: 14, iconName: 'coffee-outline' },
  { id: 'cat-healthy-meals', name: 'Healthy Meals', slug: 'healthy-meals', itemCount: 13, iconName: 'leaf' },
  { id: 'cat-breakfast', name: 'Breakfast', slug: 'breakfast', itemCount: 14, iconName: 'weather-sunny' },
  { id: 'cat-pasta', name: 'Pasta', slug: 'pasta', itemCount: 13, imageUrl: require('@/assets/images/categories/pasta.jpg'), iconName: 'pasta' },
  { id: 'cat-juices', name: 'Juices', slug: 'juices', itemCount: 13, iconName: 'cup-water' },
  { id: 'cat-fried-snacks', name: 'Fried Snacks', slug: 'fried-snacks', itemCount: 14, imageUrl: require('@/assets/images/categories/fried-snacks.jpg'), iconName: 'french-fries' },
  { id: 'cat-family-meals', name: 'Family Meals', slug: 'family-meals', itemCount: 14, imageUrl: require('@/assets/images/categories/family-meals.jpg'), iconName: 'account-group-outline' },
  { id: 'cat-bakery', name: 'Bakery', slug: 'bakery', itemCount: 13, iconName: 'cake-variant-outline' },
  { id: 'cat-protein-meals', name: 'Protein Meals', slug: 'protein-meals', itemCount: 13, iconName: 'arm-flex-outline' },
  { id: 'cat-street-food', name: 'Street Food', slug: 'street-food', itemCount: 14, iconName: 'storefront-outline' },
];

import { RestaurantCollection, StudentMealCollection } from '@/models';

/**
 * DEMONSTRATION RESTAURANT COLLECTIONS (20 Collections)
 * Selection logic is deterministic against the 105-restaurant catalogue.
 */
export const demoRestaurantCollections: RestaurantCollection[] = [
  { id: 'col-top-rated', title: 'Top Restaurants Near You', subtitle: 'Rated 4.3+ by demo diners', badgeText: 'TOP RATED', tag: 'top_rated', filterPatch: { minRating: 4.3 }, isDemoData: true },
  { id: 'col-campus-popular', title: 'Popular Around Campus', subtitle: 'Campus pool & hostel-ready kitchens', badgeText: 'CAMPUS PICK', tag: 'campus_popular', isDemoData: true },
  { id: 'col-quick-delivery', title: 'Quick Delivery', subtitle: 'Estimated under 20 mins', badgeText: 'FAST', tag: 'quick_delivery', filterPatch: { maxDeliveryMinutes: 20 }, isDemoData: true },
  { id: 'col-pure-veg', title: 'Pure Vegetarian', subtitle: '100% vegetarian kitchens', badgeText: 'PURE VEG', filterPatch: { pureVegOnly: true }, isDemoData: true },
  { id: 'col-biryani-spots', title: 'Biryani Favourites', subtitle: 'Hyderabadi handi & dum kitchens', cuisineFilter: 'Biryani', isDemoData: true },
  { id: 'col-pizza-specialists', title: 'Pizza Specialists', subtitle: 'Woodfire & sourdough slices', cuisineFilter: 'Pizzas', isDemoData: true },
  { id: 'col-burger-favourites', title: 'Burger Favourites', subtitle: 'Loaded smash & crispy burgers', cuisineFilter: 'Burgers', isDemoData: true },
  { id: 'col-chinese-cravings', title: 'Chinese Cravings', subtitle: 'Hakka noodles, momos & wok bowls', cuisineFilter: 'Chinese', isDemoData: true },
  { id: 'col-north-indian', title: 'North Indian Meals', subtitle: 'Curries, naans & homestyle thalis', cuisineFilter: 'North Indian', isDemoData: true },
  { id: 'col-south-indian', title: 'South Indian Breakfast', subtitle: 'Crispy dosas, idlis & filter coffee', cuisineFilter: 'South Indian', isDemoData: true },
  { id: 'col-punjabi-food', title: 'Punjabi Food', subtitle: 'Dal makhani, chole & kulchas', cuisineFilter: 'Punjabi', isDemoData: true },
  { id: 'col-shawarma-rolls', title: 'Shawarma & Rolls', subtitle: 'Quick pita wraps & kathi rolls', cuisineFilter: 'Shawarma', isDemoData: true },
  { id: 'col-group-meals', title: 'Group Meals', subtitle: 'Ideal for hostel & study groups', badgeText: 'POOL READY', tag: 'campus_popular', isDemoData: true },
  { id: 'col-budget-restaurants', title: 'Budget Restaurants', subtitle: 'Cost for two under ₹240 (demo)', badgeText: 'VALUE', filterPatch: { maxCostForTwo: 240 }, isDemoData: true },
  { id: 'col-premium-dining', title: 'Premium Dining', subtitle: 'Curated kitchens above ₹380 for two', badgeText: 'PREMIUM', tag: 'top_rated', isDemoData: true },
  { id: 'col-healthy-meals', title: 'Healthy Meals', subtitle: 'Protein bowls, salads & sprouts', cuisineFilter: 'Healthy Food', isDemoData: true },
  { id: 'col-bakeries', title: 'Bakeries & Cakes', subtitle: 'Freshly baked slices & pastries', cuisineFilter: 'Bakery', isDemoData: true },
  { id: 'col-desserts', title: 'Desserts', subtitle: 'Brownies, cheesecakes & rasmalai', cuisineFilter: 'Desserts', isDemoData: true },
  { id: 'col-ice-cream', title: 'Ice Cream Parlours', subtitle: 'Gelato scoops & sundaes', cuisineFilter: 'Ice Cream', isDemoData: true },
  { id: 'col-late-night', title: 'Late-Night Snacks', subtitle: 'Open for hostel night cravings', tag: 'late_night', isDemoData: true },
];

/**
 * DEMONSTRATION STUDENT MEAL COLLECTIONS (10 Collections)
 * Eligibility is strictly verified against actual FoodItem demonstration prices.
 */
export const demoStudentMealCollections: StudentMealCollection[] = [
  { id: 'student-under-99', title: 'Meals Under ₹99', subtitle: 'Pocket snacks & mini tiffins', badgeLabel: 'UNDER ₹99', maxPrice: 99, iconName: 'pricetag-outline', isDemoData: true },
  { id: 'student-under-149', title: 'Meals Under ₹149', subtitle: 'Filling student combos', badgeLabel: 'UNDER ₹149', maxPrice: 149, iconName: 'wallet-outline', isDemoData: true },
  { id: 'student-under-199', title: 'Meals Under ₹199', subtitle: 'Full bowls, dosas & rolls', badgeLabel: 'UNDER ₹199', maxPrice: 199, iconName: 'cash-outline', isDemoData: true },
  { id: 'student-budget-breakfast', title: 'Budget Breakfast', subtitle: 'Idli, dosa & chai under ₹120', badgeLabel: 'BREAKFAST', maxPrice: 120, iconName: 'sunny-outline', isDemoData: true },
  { id: 'student-budget-lunch', title: 'Affordable Lunch', subtitle: 'Thalis & rice bowls under ₹180', badgeLabel: 'LUNCH', maxPrice: 180, iconName: 'time-outline', isDemoData: true },
  { id: 'student-hostel-favs', title: 'Hostel Favourites', subtitle: 'Popular campus drop picks', badgeLabel: 'HOSTEL', maxPrice: 220, iconName: 'bed-outline', isDemoData: true },
  { id: 'student-group-meals', title: 'Group Meal Combos', subtitle: 'Campus Pool compatible picks', badgeLabel: 'POOL DEMO', iconName: 'people-outline', isDemoData: true },
  { id: 'student-evening-snacks', title: 'Evening Snacks', subtitle: 'Momos, fries & chai under ₹130', badgeLabel: 'SNACKS', maxPrice: 130, iconName: 'cafe-outline', isDemoData: true },
  { id: 'student-late-night', title: 'Late-Night Cravings', subtitle: 'Burgers, brownies & shakes', badgeLabel: 'NIGHT', maxPrice: 210, iconName: 'moon-outline', isDemoData: true },
  { id: 'student-healthy', title: 'Healthy Student Meals', subtitle: 'High-protein & salad bowls', badgeLabel: 'HEALTHY', maxPrice: 250, iconName: 'leaf-outline', isDemoData: true },
];

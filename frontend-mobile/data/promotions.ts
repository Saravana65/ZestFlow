import { PromotionBanner } from '@/models';

/**
 * DEMONSTRATION PROMOTIONAL CAMPAIGNS
 * Uses locally bundled royalty-free assets in assets/images/banners/.
 */
export const demoPromotions: PromotionBanner[] = [
  {
    id: 'promo-campus-lunch',
    title: 'Campus Lunch Specials',
    subtitle: 'Demo student combos starting at ₹119 • Schedule for break',
    ctaLabel: 'Explore Meals',
    tag: 'DEMO CAMPAIGN',
    imageSource: require('@/assets/images/banners/campus-lunch.jpg'),
    targetCategorySlug: 'biryani',
    isDemoData: true,
  },
  {
    id: 'promo-biryani-fest',
    title: 'Handi Biryani Festival',
    subtitle: 'Sample offer: Up to ₹100 off on group hostel orders',
    ctaLabel: 'Order Biryani',
    tag: 'DEMO OFFER',
    imageSource: require('@/assets/images/banners/biryani-fest.jpg'),
    targetCategorySlug: 'biryani',
    isDemoData: true,
  },
  {
    id: 'promo-pizza-night',
    title: 'Late-Night Woodfire Cravings',
    subtitle: 'Fresh sourdough pizzas delivered to hostel gates',
    ctaLabel: 'View Pizzas',
    tag: 'DEMO SPECIAL',
    imageSource: require('@/assets/images/banners/pizza-night.jpg'),
    targetCategorySlug: 'pizza',
    isDemoData: true,
  },
];

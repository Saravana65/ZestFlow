import {
  Cuisine,
  DeliveryPreference,
  FoodCategory,
  Offer,
  Order,
  Review,
} from '@/models';

import { demoCampusLocations } from './campusLocations';
import {
  catalogueFoodItems,
  catalogueOffers,
  catalogueRestaurants,
} from './catalogue';

/**
 * DEMONSTRATION DATASET NOTICE
 * All restaurants, menus, prices, ratings, reviews, and offers below are
 * synthetic demonstration data for prototype UI/UX development only.
 */
export const DEMO_DATA_DISCLAIMER =
  'Demonstration catalogue (105 fictional Hyderabad kitchens, 1,078 sample dishes) for ZestFlow prototype UI development.';

export const demoCuisines: Cuisine[] = [
  { id: 'cui-biryani', name: 'Biryani', slug: 'biryani', imageUrl: require('@/assets/images/categories/biryani.jpg') },
  { id: 'cui-pizza', name: 'Pizzas', slug: 'pizzas', imageUrl: require('@/assets/images/categories/pizza.jpg') },
  { id: 'cui-burgers', name: 'Burgers', slug: 'burgers', imageUrl: require('@/assets/images/categories/burger.jpg') },
  { id: 'cui-south-indian', name: 'South Indian', slug: 'south-indian', imageUrl: require('@/assets/images/categories/dosa.jpg') },
  { id: 'cui-chinese', name: 'Chinese', slug: 'chinese', imageUrl: require('@/assets/images/categories/chinese.jpg') },
];

export const demoFoodCategories: FoodCategory[] = [
  { id: 'cat-recommended', name: 'Recommended', slug: 'recommended', itemCount: 4 },
  { id: 'cat-mains', name: 'Signature Mains', slug: 'mains', itemCount: 3 },
  { id: 'cat-beverages', name: 'Coolers & Chai', slug: 'beverages', itemCount: 2 },
];

export const demoOffers: Offer[] = catalogueOffers;
export const demoRestaurants = catalogueRestaurants;
export const demoFoodItems = catalogueFoodItems;

export const demoReviews: Review[] = [
  {
    id: 'rev-1',
    restaurantId: 'rest-saffron-kitchen',
    authorName: 'Aarav M.',
    rating: 5,
    comment: 'Arrived piping hot at Engineering Block B before the 25-minute mark.',
    createdAtIso: '2026-12-15T09:15:00Z',
    isLivePulse: true,
    tags: ['Hot Food', 'On Time'],
    isDemoData: true,
  },
  {
    id: 'rev-2',
    restaurantId: 'rest-dakshin-tiffin',
    authorName: 'Priya S.',
    rating: 4,
    comment: 'Crispy dosa even after delivery, packaging kept chutneys spill-free.',
    createdAtIso: '2026-12-15T08:40:00Z',
    isLivePulse: true,
    tags: ['Great Packaging'],
    isDemoData: true,
  },
];

export const demoDefaultDeliveryPreference: DeliveryPreference = {
  mode: 'standard',
  leaveAtDoor: false,
  avoidCalling: false,
  campusLocationId: demoCampusLocations[0].id,
};

export const demoOrders: Order[] = [
  {
    id: 'ZF-DEMO-1001',
    submissionAttemptId: 'seed-attempt-1001',
    restaurantId: 'rest-dakshin-tiffin',
    restaurantName: 'Dakshin Tiffin House',
    items: [
      {
        lineId: `line-${catalogueFoodItems[0].id}::plain`,
        foodItemId: catalogueFoodItems[0].id,
        name: catalogueFoodItems[0].name,
        dietaryType: catalogueFoodItems[0].dietaryType,
        quantity: 2,
        baseUnitPrice: catalogueFoodItems[0].price,
        customizationAdjustment: 0,
        unitPrice: catalogueFoodItems[0].price,
        lineTotal: catalogueFoodItems[0].price * 2,
        selections: [],
      },
    ],
    appliedCoupon: null,
    bill: {
      itemSubtotalPaise: catalogueFoodItems[0].price * 200,
      customizationTotalPaise: 0,
      packagingChargePaise: 1500,
      deliveryChargePaise: 3500,
      platformFeePaise: 500,
      illustrativeTaxPaise: Math.round(catalogueFoodItems[0].price * 200 * 0.05),
      couponDiscountPaise: 0,
      totalPayablePaise:
        catalogueFoodItems[0].price * 200 +
        5500 +
        Math.round(catalogueFoodItems[0].price * 200 * 0.05),
      itemSubtotal: catalogueFoodItems[0].price * 2,
      customizationTotal: 0,
      packagingCharge: 15,
      deliveryCharge: 35,
      platformFee: 5,
      illustrativeTax: Number((catalogueFoodItems[0].price * 2 * 0.05).toFixed(2)),
      couponDiscount: 0,
      totalPayable: Number(
        (catalogueFoodItems[0].price * 2 + 55 + catalogueFoodItems[0].price * 2 * 0.05).toFixed(2),
      ),
    },
    deliveryLocation: demoCampusLocations[0],
    deliveryPreference: demoDefaultDeliveryPreference,
    paymentMethod: {
      id: 'pay-demo-cod',
      type: 'demo_cod',
      title: 'Cash on Delivery (Simulated)',
      subtitle: 'Pay on simulated campus drop-off',
      iconName: 'cash-outline',
      isSimulated: true,
    },
    paymentStatus: 'SUCCESS',
    paymentTransactionRef: 'SIM-COD-1001',
    status: 'DELIVERED',
    placedAtIso: '2026-12-14T13:20:00Z',
    deliveredAtIso: '2026-12-14T13:38:00Z',
    estimatedEtaMinutes: 18,
    orderSource: 'zestflow_mobile_prototype',
    isDemoData: true,
  },
];

import type {
  CampusLocation,
  CategorySummary,
  MenuItem,
  RestaurantSummary,
} from '../src/types/catalogue';

export const MOCK_CAMPUS_LOCATIONS: readonly CampusLocation[] = [
  {
    location_id: 'LOC_HOSTEL_GATE_2',
    name: 'Boys Hostel Gate 2',
    gate_name: 'Hostel Gate 2',
    location_type: 'HOSTEL',
    display_address: 'Hostel Gate 2, Campus Zone, Cheeryal, Keesara, Telangana, India',
    coords: [17.523, 78.6338],
    campus_zone_id: 'ZONE_NORTH_HOSTELS',
    aliases: ['hostel gate 2', 'boys hostel gate 2', 'bh2 gate', 'bh2'],
  },
  {
    location_id: 'LOC_GIRLS_HOSTEL_GATE',
    name: 'Girls Hostel Gate',
    gate_name: 'Girls Hostel Gate',
    location_type: 'HOSTEL',
    display_address: 'Girls Hostel Gate, Campus Zone, Cheeryal, Keesara, Telangana, India',
    coords: [17.5218, 78.6325],
    campus_zone_id: 'ZONE_NORTH_HOSTELS',
    aliases: ['girls hostel gate', 'gh gate', 'girls hostel'],
  },
  {
    location_id: 'LOC_ACADEMIC_MAIN',
    name: 'Main Academic Block Gate',
    gate_name: 'Main Academic Block Gate',
    location_type: 'ACADEMIC',
    display_address: 'Main Academic Block Gate, Cheeryal, Keesara, Telangana, India',
    coords: [17.5205, 78.6312],
    campus_zone_id: 'ZONE_ACADEMIC_CORE',
    aliases: ['main academic block gate', 'academic block gate', 'academic block c'],
  },
  {
    location_id: 'LOC_CAMPUS_MAIN_GATE',
    name: 'Campus Main Gate',
    gate_name: 'Campus Main Gate',
    location_type: 'GATE',
    display_address: 'Campus Main Gate, Cheeryal, Keesara, Telangana, India',
    coords: [17.5198, 78.6305],
    campus_zone_id: 'ZONE_SOUTH_GATE',
    aliases: ['campus main gate', 'gcet main gate', 'main gate'],
  },
  {
    location_id: 'LOC_SPORTS_COMPLEX',
    name: 'Campus Sports & Innovation Hostel',
    gate_name: 'Sports Block Gate',
    location_type: 'HOSTEL',
    display_address: 'Sports Block Gate, Cheeryal, Keesara, Telangana, India',
    coords: [17.5224, 78.6319],
    campus_zone_id: 'ZONE_NORTH_HOSTELS',
    aliases: ['sports block gate', 'sports hostel', 'innovation hostel'],
  },
];

export const MOCK_RESTAURANTS: readonly RestaurantSummary[] = [
  {
    restaurant_id: 'REST_MEHFIL',
    name: 'Mehfil Biryani',
    cuisine_categories: ['Biryani', 'Hyderabadi', 'North Indian'],
    image_url:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
    coords: [17.5165, 78.6272],
    available: true,
    estimated_kpt_mins: 14.0,
    campus_zone_id: 'ZONE_KEESARA_HUB',
    address: 'Mehfil Biryani, Keesara Main Road, Hyderabad, Telangana',
    live_pulse_score: null,
    review_tags: [],
    is_demo_catalogue: true,
  },
  {
    restaurant_id: 'REST_PISTA',
    name: 'Pista House',
    cuisine_categories: ['Shawarma', 'Haleem', 'Mughlai'],
    image_url:
      'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=800&q=80',
    coords: [17.512, 78.622],
    available: true,
    estimated_kpt_mins: 12.0,
    campus_zone_id: 'ZONE_KEESARA_HUB',
    address: 'Pista House, Cheeryal Cross Road, Hyderabad, Telangana',
    live_pulse_score: null,
    review_tags: [],
    is_demo_catalogue: true,
  },
  {
    restaurant_id: 'REST_CREAM',
    name: 'Cream Stone',
    cuisine_categories: ['Ice Cream', 'Desserts', 'Beverages'],
    image_url:
      'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
    coords: [17.508, 78.618],
    available: true,
    estimated_kpt_mins: 5.0,
    campus_zone_id: 'ZONE_SAINIKPURI_WEST',
    address: 'Cream Stone, Sainikpuri-Keesara Link Road, Hyderabad, Telangana',
    live_pulse_score: null,
    review_tags: [],
    is_demo_catalogue: true,
  },
  {
    restaurant_id: 'REST_TANDOOR',
    name: 'Campus Tandoor Hub',
    cuisine_categories: ['North Indian', 'Pizza', 'Rolls'],
    image_url:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
    coords: [17.5168, 78.6278],
    available: true,
    estimated_kpt_mins: 13.0,
    campus_zone_id: 'ZONE_KEESARA_HUB',
    address: 'Campus Tandoor Hub, Keesara Road, Hyderabad, Telangana',
    live_pulse_score: null,
    review_tags: [],
    is_demo_catalogue: true,
  },
  {
    restaurant_id: 'REST_ZAIKA',
    name: 'Campus Zaika',
    cuisine_categories: ['Rolls', 'Snacks', 'Beverages'],
    image_url:
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80',
    coords: [17.5172, 78.6281],
    available: true,
    estimated_kpt_mins: 8.0,
    campus_zone_id: 'ZONE_KEESARA_HUB',
    address: 'Campus Zaika, Cheeryal Road, Hyderabad, Telangana',
    live_pulse_score: null,
    review_tags: [],
    is_demo_catalogue: true,
  },
];

export const MOCK_MENU_ITEMS: readonly MenuItem[] = [
  {
    item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
    restaurant_id: 'REST_MEHFIL',
    name: 'Chicken Dum Biryani',
    description:
      'Slow-cooked Hyderabadi basmati rice with spiced chicken, mirchi ka salan, and raita.',
    category: 'Biryani',
    price_inr: 249.0,
    image_url:
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 14.0,
    freshness_limit_mins: 30.0,
    available: true,
    dietary_type: 'NON_VEG',
    is_catalogue_estimate: true,
  },
  {
    item_id: 'ITEM_MEHFIL_VEG_BIRYANI',
    restaurant_id: 'REST_MEHFIL',
    name: 'Veg Zafrani Biryani',
    description: 'Fragrant saffron basmati rice layered with seasonal vegetables and herbs.',
    category: 'Biryani',
    price_inr: 199.0,
    image_url:
      'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 12.0,
    freshness_limit_mins: 30.0,
    available: true,
    dietary_type: 'VEG',
    is_catalogue_estimate: true,
  },
  {
    item_id: 'ITEM_PISTA_SHAWARMA',
    restaurant_id: 'REST_PISTA',
    name: 'Classic Chicken Shawarma',
    description: 'Char-grilled chicken wrapped in rumali roti with garlic toum.',
    category: 'Shawarma',
    price_inr: 159.0,
    image_url:
      'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 10.0,
    freshness_limit_mins: 22.0,
    available: true,
    dietary_type: 'NON_VEG',
    is_catalogue_estimate: true,
  },
  {
    item_id: 'ITEM_CREAM_BELGIAN_CHOC',
    restaurant_id: 'REST_CREAM',
    name: 'Belgian Dark Chocolate',
    description: 'Rich dark chocolate ice cream folded on a cold stone slab.',
    category: 'Desserts',
    price_inr: 189.0,
    image_url:
      'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 5.0,
    freshness_limit_mins: 15.0,
    available: true,
    dietary_type: 'VEG',
    is_catalogue_estimate: true,
  },
  {
    item_id: 'ITEM_TANDOOR_PANEER_PIZZA',
    restaurant_id: 'REST_TANDOOR',
    name: 'Tandoori Paneer Pizza',
    description: 'Wood-fired crust topped with smoky tandoori paneer and bell peppers.',
    category: 'Pizza',
    price_inr: 269.0,
    image_url:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 13.0,
    freshness_limit_mins: 25.0,
    available: true,
    dietary_type: 'VEG',
    is_catalogue_estimate: true,
  },
  {
    item_id: 'ITEM_ZAIKA_PANEER_ROLL',
    restaurant_id: 'REST_ZAIKA',
    name: 'Paneer Tikka Roll',
    description: 'Flaky paratha stuffed with spiced paneer tikka and mint chutney.',
    category: 'Rolls',
    price_inr: 129.0,
    image_url:
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80',
    estimated_kpt_mins: 8.0,
    freshness_limit_mins: 25.0,
    available: true,
    dietary_type: 'VEG',
    is_catalogue_estimate: true,
  },
];

export function buildMockCategories(): CategorySummary[] {
  const byCat = new Map<
    string,
    { itemCount: number; restaurantIds: Set<string>; imageUrl: string }
  >();

  for (const item of MOCK_MENU_ITEMS) {
    if (!item.available) {
      continue;
    }
    const existing = byCat.get(item.category);
    if (existing) {
      existing.itemCount += 1;
      existing.restaurantIds.add(item.restaurant_id);
    } else {
      byCat.set(item.category, {
        itemCount: 1,
        restaurantIds: new Set([item.restaurant_id]),
        imageUrl: item.image_url,
      });
    }
  }

  return Array.from(byCat.entries()).map(([name, info]) => ({
    category_id: `CAT_${name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`,
    name,
    item_count: info.itemCount,
    restaurant_count: info.restaurantIds.size,
    image_url: info.imageUrl,
  }));
}

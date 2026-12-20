import {
  CampusLocation,
  FoodItem,
  Restaurant,
} from '@/models';
import {
  BackendCampusLocation,
  BackendMenuItem,
  BackendRestaurantSummary,
} from '@/services/api/apiTypes';

export interface BackendRestaurantMapping {
  backendRestaurantId: string;
  mobilePresentationId: string;
  name: string;
  campusZoneId: string;
  coords: [number, number];
  mappingProvenance: 'verified_backend_catalogue';
}

export interface BackendLocationMapping {
  backendLocationId: string;
  name: string;
  campusZoneId: string;
  coords: [number, number];
  serviceable: boolean;
  mappingProvenance: 'verified_backend_location';
}

export const BACKEND_RESTAURANT_MAPPINGS: Record<string, BackendRestaurantMapping> = {
  REST_MEHFIL: {
    backendRestaurantId: 'REST_MEHFIL',
    mobilePresentationId: 'REST_MEHFIL',
    name: 'Mehfil Biryani',
    campusZoneId: 'ZONE_KEESARA_HUB',
    coords: [17.5165, 78.6272],
    mappingProvenance: 'verified_backend_catalogue',
  },
  REST_PISTA: {
    backendRestaurantId: 'REST_PISTA',
    mobilePresentationId: 'REST_PISTA',
    name: 'Pista House',
    campusZoneId: 'ZONE_KEESARA_HUB',
    coords: [17.512, 78.622],
    mappingProvenance: 'verified_backend_catalogue',
  },
  REST_CREAM: {
    backendRestaurantId: 'REST_CREAM',
    mobilePresentationId: 'REST_CREAM',
    name: 'Cream Stone',
    campusZoneId: 'ZONE_SAINIKPURI_WEST',
    coords: [17.508, 78.618],
    mappingProvenance: 'verified_backend_catalogue',
  },
  REST_TANDOOR: {
    backendRestaurantId: 'REST_TANDOOR',
    mobilePresentationId: 'REST_TANDOOR',
    name: 'Campus Tandoor Hub',
    campusZoneId: 'ZONE_KEESARA_HUB',
    coords: [17.5168, 78.6278],
    mappingProvenance: 'verified_backend_catalogue',
  },
  REST_NIGHT: {
    backendRestaurantId: 'REST_NIGHT',
    mobilePresentationId: 'REST_NIGHT',
    name: 'Night Canteen',
    campusZoneId: 'ZONE_ACADEMIC_CORE',
    coords: [17.519, 78.6295],
    mappingProvenance: 'verified_backend_catalogue',
  },
};

export const BACKEND_LOCATION_MAPPINGS: Record<string, BackendLocationMapping> = {
  LOC_HOSTEL_GATE_2: {
    backendLocationId: 'LOC_HOSTEL_GATE_2',
    name: 'Boys Hostel Gate 2',
    campusZoneId: 'ZONE_NORTH_HOSTELS',
    coords: [17.523, 78.6338],
    serviceable: true,
    mappingProvenance: 'verified_backend_location',
  },
  LOC_GIRLS_HOSTEL_GATE: {
    backendLocationId: 'LOC_GIRLS_HOSTEL_GATE',
    name: 'Girls Hostel Gate',
    campusZoneId: 'ZONE_NORTH_HOSTELS',
    coords: [17.5218, 78.6325],
    serviceable: true,
    mappingProvenance: 'verified_backend_location',
  },
  LOC_ACADEMIC_MAIN: {
    backendLocationId: 'LOC_ACADEMIC_MAIN',
    name: 'Main Academic Block Gate',
    campusZoneId: 'ZONE_ACADEMIC_CORE',
    coords: [17.5205, 78.6312],
    serviceable: true,
    mappingProvenance: 'verified_backend_location',
  },
  LOC_CAMPUS_MAIN_GATE: {
    backendLocationId: 'LOC_CAMPUS_MAIN_GATE',
    name: 'Campus Main Gate',
    campusZoneId: 'ZONE_SOUTH_GATE',
    coords: [17.5198, 78.6305],
    serviceable: true,
    mappingProvenance: 'verified_backend_location',
  },
  LOC_SPORTS_COMPLEX: {
    backendLocationId: 'LOC_SPORTS_COMPLEX',
    name: 'Campus Sports & Innovation Hostel',
    campusZoneId: 'ZONE_NORTH_HOSTELS',
    coords: [17.5224, 78.6319],
    serviceable: true,
    mappingProvenance: 'verified_backend_location',
  },
};

export function isVerifiedBackendLocationId(locationId: string | undefined): boolean {
  if (!locationId) return false;
  return Boolean(BACKEND_LOCATION_MAPPINGS[locationId]);
}

export function mapBackendRestaurantToMobile(r: BackendRestaurantSummary): Restaurant {
  const etaMin = Math.max(12, Math.round(r.estimated_kpt_mins + 8));
  const etaMax = etaMin + 8;
  const rating =
    typeof r.live_pulse_score === 'number' && Number.isFinite(r.live_pulse_score)
      ? Number(r.live_pulse_score.toFixed(1))
      : 4.3;

  return {
    id: r.restaurant_id,
    brandId: r.restaurant_id,
    name: r.name,
    description: r.address,
    cuisines: r.cuisine_categories.length > 0 ? r.cuisine_categories : ['Campus Dining'],
    foodCategories: r.cuisine_categories,
    locality: 'Keesara • Hyderabad',
    deliveryZoneId: r.campus_zone_id,
    rating,
    ratingCountLabel: r.live_pulse_score !== null ? 'Live-Pulse' : 'Backend Demo',
    etaMinutesMin: etaMin,
    etaMinutesMax: etaMax,
    distanceKm: 1.4,
    costForTwo: 300,
    imageUrl: r.image_url,
    isVegOnly: r.is_veg_only === true,
    connectedPresentation: {
      startingPrice: typeof r.starting_price_inr === "number" && Number.isFinite(r.starting_price_inr) && r.starting_price_inr > 0 ? r.starting_price_inr : null,
      prepMinutes: r.estimated_kpt_mins,
      rating: typeof r.live_pulse_score === "number" && Number.isFinite(r.live_pulse_score) && r.live_pulse_score >= 1 && r.live_pulse_score <= 5 ? r.live_pulse_score : null,
      availableMenuCount: typeof r.available_menu_count === "number" && Number.isInteger(r.available_menu_count) && r.available_menu_count >= 0 ? r.available_menu_count : null,
    },
    isAvailable: r.available,
    campusDeliveryEligible: true,
    dataProvenance: 'fictional_demo',
    hasLivePulseDemo: r.live_pulse_score !== null,
    branch: {
      id: `${r.restaurant_id}_BRANCH`,
      restaurantId: r.restaurant_id,
      branchName: r.campus_zone_id,
      locality: 'Keesara',
      address: r.address,
      deliveryZoneId: r.campus_zone_id,
      latitude: r.coords[0],
      longitude: r.coords[1],
      distanceKm: 1.4,
      etaMinutesMin: etaMin,
      etaMinutesMax: etaMax,
      isOpen: r.available,
      supportsCampusPool: true,
    },
    isDemoData: true,
  };
}

export function mapBackendMenuItemToMobile(
  item: BackendMenuItem,
  restaurantName?: string,
): FoodItem {
  return {
    id: item.item_id,
    restaurantId: item.restaurant_id,
    restaurantName,
    categoryId: item.category.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    name: item.name,
    description: item.description,
    foodCategory: item.category,
    cuisine: item.category,
    price: Math.round(item.price_inr),
    dietaryType: item.dietary_type === 'VEG' ? 'veg' : 'non_veg',
    isAvailable: item.available,
    availabilityStatus: item.available ? 'available' : 'sold_out',
    imageUrl: item.image_url,
    preparationMinutes: Math.max(5, Math.round(item.estimated_kpt_mins)),
    freshnessProfile: {
      optimalWindowMinutes: Math.max(10, Math.round(item.freshness_limit_mins)),
      packagingStyle: 'Insulated campus pack',
    },
    customizationAvailable: false,
    addOnAvailable: false,
    dataSource: 'fictional_demo',
    isDemoData: true,
  };
}

export function mapBackendLocationToMobile(loc: BackendCampusLocation): CampusLocation {
  const cat =
    loc.location_type === 'HOSTEL'
      ? 'hostel_gate'
      : loc.location_type === 'ACADEMIC'
        ? 'academic_block'
        : 'main_gate';

  return {
    id: loc.location_id,
    label: loc.name,
    category: cat,
    categoryLabel: loc.location_type,
    campusId: loc.campus_zone_id,
    campusName: 'ZestFlow Keesara Campus (Backend)',
    buildingOrGate: loc.gate_name,
    landmark: loc.display_address,
    latitude: loc.coords[0],
    longitude: loc.coords[1],
    isDemoData: true,
  };
}

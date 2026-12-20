import { ImageAssetSource } from './food';

export type AvailabilitySlot = 'breakfast' | 'lunch' | 'dinner' | 'late_night';

export interface DeliveryZone {
  id: string;
  name: string;
  city: 'Hyderabad';
  localities: string[];
  estimatedServiceable: boolean;
  isDemoData: true;
}

export interface Offer {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  discountType: 'percentage' | 'flat' | 'free_delivery';
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  badgeText: string;
  isDemoData: true;
}

export interface Cuisine {
  id: string;
  name: string;
  slug: string;
  imageUrl: ImageAssetSource;
}

export interface RestaurantBranch {
  id: string;
  restaurantId: string;
  branchName: string;
  locality?: string;
  address: string;
  deliveryZoneId?: string;
  latitude?: number;
  longitude?: number;
  distanceKm: number;
  etaMinutesMin: number;
  etaMinutesMax: number;
  isOpen: boolean;
  supportsCampusPool: boolean;
}

export interface Restaurant {
  id: string;
  brandId?: string;
  name: string;
  description?: string;
  cuisines: string[];
  foodCategories?: string[];
  locality?: string;
  deliveryZoneId?: string;
  rating: number;
  ratingCount?: number;
  ratingCountLabel: string;
  etaMinutesMin: number;
  etaMinutesMax: number;
  distanceKm: number;
  costForTwo: number;
  minOrderAmount?: number;
  /** Server-backed facts; absent on offline catalogue entries. */
  connectedPresentation?: {
    startingPrice: number | null;
    prepMinutes: number;
    rating: number | null;
    availableMenuCount: number | null;
  };
  imageUrl: ImageAssetSource;
  galleryImages?: ImageAssetSource[];
  isVegOnly: boolean;
  isPromoted?: boolean;
  isAvailable?: boolean;
  operatingHours?: {
    opensAt: string;
    closesAt: string;
    slots: AvailabilitySlot[];
  };
  campusDeliveryEligible?: boolean;
  dataProvenance?: 'fictional_demo';
  tags?: ('top_rated' | 'campus_popular' | 'affordable' | 'quick_delivery' | 'late_night')[];
  hasLivePulseDemo?: boolean;
  offer?: Offer;
  branch: RestaurantBranch;
  isDemoData: true;
}

export interface PromotionBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  tag: string;
  imageSource: ImageAssetSource;
  targetCategorySlug?: string;
  targetCollectionId?: string;
  isDemoData: true;
}

export interface Review {
  id: string;
  restaurantId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAtIso: string;
  isLivePulse?: boolean;
  tags: string[];
  isDemoData: true;
}

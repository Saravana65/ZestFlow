import { Restaurant } from '@/models';
import { demoRepository } from './demoRepository';
import { DiscoveryFilterKey } from '@/components/home/DiscoveryFilterStrip';

export interface DeliveryBenefitInfo {
  kind: 'free_delivery' | 'campus_savings' | 'special_offer';
  label: string;
}

/**
 * Computes the true minimum available dish price for a restaurant from its local catalogue.
 * Excludes unavailable or sold-out items; returns null if none are available.
 */
export function getRestaurantStartingPrice(restaurantId: string): number | null {
  const items = demoRepository.getFoodItems(restaurantId);
  let minPrice: number | null = null;
  for (const item of items) {
    if (!item.isAvailable || item.availabilityStatus === 'sold_out') continue;
    if (minPrice === null || item.price < minPrice) {
      minPrice = item.price;
    }
  }
  return minPrice;
}

/**
 * Determines the authoritative benefit badge for a restaurant card.
 * Displays FREE DELIVERY only when an active free_delivery offer exists.
 */
export function getDeliveryBenefitInfo(restaurant: Restaurant): DeliveryBenefitInfo | null {
  if (restaurant.connectedPresentation) {
    return restaurant.branch.supportsCampusPool ? { kind: 'campus_savings', label: 'CAMPUS POOL' } : null;
  }
  if (restaurant.offer?.discountType === 'free_delivery') {
    return { kind: 'free_delivery', label: 'FREE DELIVERY' };
  }
  if (restaurant.branch.supportsCampusPool) {
    return { kind: 'campus_savings', label: 'CAMPUS SAVINGS' };
  }
  if (restaurant.offer) {
    return { kind: 'special_offer', label: 'SPECIAL OFFER' };
  }
  return null;
}

/**
 * Applies homepage discovery chip filters using actual local catalogue fields.
 */
export function filterRestaurantsByDiscoveryChip(
  restaurants: Restaurant[],
  chip: DiscoveryFilterKey,
  vegOnly: boolean,
): Restaurant[] {
  const list = vegOnly ? restaurants.filter((r) => r.isVegOnly) : restaurants;
  switch (chip) {
    case 'budget':
      return list.filter((r) => r.costForTwo <= 300);
    case 'offers':
      return list.filter((r) => Boolean(r.offer));
    case 'quick':
      return list.filter((r) => r.etaMinutesMax <= 25);
    case 'campus_picks':
      return list.filter(
        (r) => r.branch.supportsCampusPool || (r.tags?.includes('campus_popular') ?? false),
      );
    case 'premium':
      return list.filter((r) => r.rating >= 4.4 && r.costForTwo >= 350);
    case 'under_200':
      return list.filter((r) => {
        const starting = r.connectedPresentation ? r.connectedPresentation.startingPrice : getRestaurantStartingPrice(r.id);
        return starting !== null && starting <= 200;
      });
    case 'all':
    default:
      return list;
  }
}

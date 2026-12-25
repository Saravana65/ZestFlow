import { DEMO_COUPONS } from '@/data';
import { DemoCoupon } from '@/models';

import { fromPaise, toPaise } from './customizationPricing';

export interface CouponValidationResult {
  valid: boolean;
  discountPaise: number;
  discountRupees: number;
  reason?: string;
}

export function getAvailableDemoCoupons(): DemoCoupon[] {
  return DEMO_COUPONS.filter((c) => c.isAvailable);
}

export function getCouponByCode(code: string): DemoCoupon | undefined {
  const normalized = code.trim().toUpperCase();
  return DEMO_COUPONS.find((c) => c.code.toUpperCase() === normalized);
}

export function validateCouponForCart(
  coupon: DemoCoupon | null,
  subtotalRupees: number,
  restaurantId: string | null,
): CouponValidationResult {
  if (!coupon) {
    return { valid: false, discountPaise: 0, discountRupees: 0, reason: 'No coupon applied' };
  }
  if (!coupon.isAvailable) {
    return { valid: false, discountPaise: 0, discountRupees: 0, reason: 'Coupon is currently unavailable' };
  }
  if (
    coupon.eligibleRestaurantIds &&
    restaurantId &&
    !coupon.eligibleRestaurantIds.includes(restaurantId)
  ) {
    return { valid: false, discountPaise: 0, discountRupees: 0, reason: 'Not valid for this restaurant' };
  }

  const subtotalPaise = toPaise(subtotalRupees);
  const minOrderPaise = toPaise(coupon.minOrderAmount);

  if (subtotalPaise < minOrderPaise) {
    const needed = Math.ceil(fromPaise(minOrderPaise - subtotalPaise));
    return {
      valid: false,
      discountPaise: 0,
      discountRupees: 0,
      reason: `Add ₹${needed} more to unlock ${coupon.code}`,
    };
  }

  let discountPaise = 0;
  if (coupon.discountType === 'flat') {
    discountPaise = toPaise(coupon.discountValue);
  } else {
    discountPaise = Math.round((subtotalPaise * coupon.discountValue) / 100);
    if (coupon.maxDiscount !== undefined) {
      discountPaise = Math.min(discountPaise, toPaise(coupon.maxDiscount));
    }
  }

  discountPaise = Math.min(discountPaise, subtotalPaise);

  return {
    valid: true,
    discountPaise,
    discountRupees: fromPaise(discountPaise),
  };
}

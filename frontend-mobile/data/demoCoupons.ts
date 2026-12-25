import { DemoCoupon } from '@/models';

/**
 * DEMONSTRATION COUPONS
 * Fictional prototype coupons for cart bill testing only.
 * These are NOT redeemable commercial Swiggy codes.
 */
export const DEMO_COUPONS: DemoCoupon[] = [
  {
    id: 'coup-campus50',
    code: 'CAMPUS50',
    title: 'Flat ₹50 OFF (Demo)',
    description: 'Demonstration discount on orders of ₹199 or more.',
    discountType: 'flat',
    discountValue: 50,
    minOrderAmount: 199,
    isAvailable: true,
    isDemoData: true,
  },
  {
    id: 'coup-student10',
    code: 'STUDENT10',
    title: '10% OFF up to ₹60 (Demo)',
    description: '10% off on demonstration orders above ₹149.',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 149,
    maxDiscount: 60,
    isAvailable: true,
    isDemoData: true,
  },
  {
    id: 'coup-lunchdeal',
    code: 'LUNCHDEAL',
    title: 'Flat ₹35 OFF (Demo)',
    description: 'Midday student combo offer above ₹129.',
    discountType: 'flat',
    discountValue: 35,
    minOrderAmount: 129,
    isAvailable: true,
    isDemoData: true,
  },
  {
    id: 'coup-groupmeal',
    code: 'GROUPMEAL',
    title: '20% OFF up to ₹120 (Demo)',
    description: 'Large group order discount on orders above ₹499.',
    discountType: 'percentage',
    discountValue: 20,
    minOrderAmount: 499,
    maxDiscount: 120,
    isAvailable: true,
    isDemoData: true,
  },
];

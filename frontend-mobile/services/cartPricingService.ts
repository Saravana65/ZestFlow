import { CartBillBreakdown, CustomizedCartItem, DemoCoupon } from '@/models';

import { validateCouponForCart } from './couponService';
import { fromPaise, toPaise } from './customizationPricing';

const PACKAGING_FEE_PAISE = 1500; // ₹15 illustrative packaging charge
const DELIVERY_FEE_PAISE = 3500; // ₹35 illustrative delivery charge
const PLATFORM_FEE_PAISE = 500; // ₹5 illustrative platform fee
const TAX_RATE = 0.05; // 5% illustrative tax

export interface CalculateCartBillOptions {
  deliveryChargePaiseOverride?: number;
}

/**
 * Deterministic bill calculation engine using integer paise throughout.
 * Customization charges are tracked separately from base item subtotal and never double-counted.
 */
export function calculateCartBill(
  items: CustomizedCartItem[],
  coupon: DemoCoupon | null,
  restaurantId: string | null,
  options?: CalculateCartBillOptions,
): CartBillBreakdown {
  if (items.length === 0) {
    return {
      itemSubtotalPaise: 0,
      customizationTotalPaise: 0,
      packagingChargePaise: 0,
      deliveryChargePaise: 0,
      platformFeePaise: 0,
      illustrativeTaxPaise: 0,
      couponDiscountPaise: 0,
      totalPayablePaise: 0,
      itemSubtotal: 0,
      customizationTotal: 0,
      packagingCharge: 0,
      deliveryCharge: 0,
      platformFee: 0,
      illustrativeTax: 0,
      couponDiscount: 0,
      totalPayable: 0,
    };
  }

  const itemSubtotalPaise = items.reduce(
    (sum, line) => sum + toPaise(line.baseUnitPrice) * line.quantity,
    0,
  );
  const customizationTotalPaise = items.reduce(
    (sum, line) => sum + toPaise(line.customizationAdjustment) * line.quantity,
    0,
  );
  const foodAndCustomPaise = itemSubtotalPaise + customizationTotalPaise;

  const couponCheck = validateCouponForCart(
    coupon,
    fromPaise(foodAndCustomPaise),
    restaurantId,
  );
  const couponDiscountPaise = couponCheck.valid ? couponCheck.discountPaise : 0;

  const deliveryChargePaise =
    typeof options?.deliveryChargePaiseOverride === 'number'
      ? Math.max(0, Math.round(options.deliveryChargePaiseOverride))
      : DELIVERY_FEE_PAISE;

  const illustrativeTaxPaise = Math.round(foodAndCustomPaise * TAX_RATE);
  const totalPayablePaise = Math.max(
    0,
    foodAndCustomPaise +
      PACKAGING_FEE_PAISE +
      deliveryChargePaise +
      PLATFORM_FEE_PAISE +
      illustrativeTaxPaise -
      couponDiscountPaise,
  );

  return {
    itemSubtotalPaise,
    customizationTotalPaise,
    packagingChargePaise: PACKAGING_FEE_PAISE,
    deliveryChargePaise,
    platformFeePaise: PLATFORM_FEE_PAISE,
    illustrativeTaxPaise,
    couponDiscountPaise,
    totalPayablePaise,
    itemSubtotal: fromPaise(itemSubtotalPaise),
    customizationTotal: fromPaise(customizationTotalPaise),
    packagingCharge: fromPaise(PACKAGING_FEE_PAISE),
    deliveryCharge: fromPaise(deliveryChargePaise),
    platformFee: fromPaise(PLATFORM_FEE_PAISE),
    illustrativeTax: fromPaise(illustrativeTaxPaise),
    couponDiscount: fromPaise(couponDiscountPaise),
    totalPayable: fromPaise(totalPayablePaise),
  };
}

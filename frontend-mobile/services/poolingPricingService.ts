import { fromPaise } from './customizationPricing';

export const STANDARD_DELIVERY_FEE_PAISE = 3500; // ₹35 illustrative standard fee

export interface PoolingFeeBreakdown {
  standardDeliveryFeePaise: number;
  pooledDeliveryFeePaise: number;
  savingsPaise: number;
  standardDeliveryFee: number;
  pooledDeliveryFee: number;
  savings: number;
}

/**
 * Deterministic integer-paise delivery fee calculation for Campus Food Pooling.
 * Savings = Standard delivery fee - Pooled delivery fee (clamped >= 0).
 * Delivery-fee savings remain separate from food-item coupon discounts.
 */
export function calculatePoolingFeeBreakdown(params: {
  standardDeliveryFeePaise?: number;
  pooledDeliveryFeePaise: number;
  isEligible: boolean;
}): PoolingFeeBreakdown {
  const standardPaise = Math.max(
    0,
    Math.round(params.standardDeliveryFeePaise ?? STANDARD_DELIVERY_FEE_PAISE),
  );

  if (!params.isEligible) {
    return {
      standardDeliveryFeePaise: standardPaise,
      pooledDeliveryFeePaise: standardPaise,
      savingsPaise: 0,
      standardDeliveryFee: fromPaise(standardPaise),
      pooledDeliveryFee: fromPaise(standardPaise),
      savings: 0,
    };
  }

  const pooledPaise = Math.min(
    standardPaise,
    Math.max(0, Math.round(params.pooledDeliveryFeePaise)),
  );
  const savingsPaise = Math.max(0, standardPaise - pooledPaise);

  return {
    standardDeliveryFeePaise: standardPaise,
    pooledDeliveryFeePaise: pooledPaise,
    savingsPaise,
    standardDeliveryFee: fromPaise(standardPaise),
    pooledDeliveryFee: fromPaise(pooledPaise),
    savings: fromPaise(savingsPaise),
  };
}

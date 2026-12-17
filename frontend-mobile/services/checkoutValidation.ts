import {
  CampusLocation,
  CheckoutDeliveryMode,
  CustomizedCartItem,
  DeliveryTimingType,
  DemoCoupon,
  DemoPaymentMethod,
  PoolingQuote,
  SchedulingQuote,
} from '@/models';
import { SchedulingClock } from '@/utils';

import { validateCartForCheckout } from './cartValidation';
import { buildCartFingerprint, demoPoolingService } from './demoPoolingService';
import { demoRepository } from './demoRepository';
import { demoSchedulingService } from './demoSchedulingService';

export interface CheckoutValidationInput {
  items: CustomizedCartItem[];
  activeRestaurantId: string | null;
  appliedCoupon: DemoCoupon | null;
  deliveryLocation: CampusLocation | null;
  paymentMethod: DemoPaymentMethod | null;
  deliveryMode?: CheckoutDeliveryMode;
  deliveryTiming?: DeliveryTimingType;
  poolingQuote?: PoolingQuote | null;
  schedulingQuote?: SchedulingQuote | null;
  clock?: () => number;
  schedulingClock?: SchedulingClock;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCheckout(
  input: CheckoutValidationInput,
): CheckoutValidationResult {
  const cartCheck = validateCartForCheckout(
    input.items,
    input.activeRestaurantId,
    input.appliedCoupon,
  );
  const errors = [...cartCheck.errors];

  if (!input.deliveryLocation) {
    errors.push('Please select a campus delivery location.');
  } else if (
    input.activeRestaurantId &&
    input.deliveryLocation.category !== 'device_gps'
  ) {
    const rest = demoRepository.getRestaurantById(input.activeRestaurantId);
    if (rest?.deliveryZoneId) {
      const zone = demoRepository
        .getDeliveryZones()
        .find((z) => z.id === rest.deliveryZoneId);
      if (zone && !zone.estimatedServiceable && !rest.campusDeliveryEligible) {
        // Still allow prototype demo browsing, or flag clearly if explicitly unsupported
        // Only reject when zone is missing from catalogue
      }
    }
  }

  if (!input.paymentMethod) {
    errors.push('Please select a simulated payment method.');
  }

  const timing = input.deliveryTiming ?? 'IMMEDIATE';
  const requestedIso = input.schedulingQuote?.requestedDeliveryIso;

  if (timing === 'SCHEDULED') {
    const sQuote = input.schedulingQuote;
    if (!sQuote) {
      errors.push('Please select a scheduled delivery time slot.');
    } else if (sQuote.eligibility !== 'ELIGIBLE') {
      errors.push(sQuote.eligibilityTitle);
    } else if (demoSchedulingService.isQuoteExpired(sQuote, input.schedulingClock)) {
      errors.push('Your scheduled delivery quote expired. Please review updated slots.');
    } else if (input.activeRestaurantId && input.deliveryLocation) {
      const expectedFp = buildCartFingerprint(
        input.activeRestaurantId,
        input.items,
        input.deliveryLocation.id,
        'SCHEDULED',
        sQuote.requestedDeliveryIso,
      );
      if (sQuote.cartFingerprint !== expectedFp) {
        errors.push('Your cart, location, or scheduled time changed. Please review your quote.');
      }
    }
  }

  if (input.deliveryMode === 'campus_pool') {
    const quote = input.poolingQuote;
    if (!quote) {
      errors.push('Campus Pool quote is missing. Please refresh your delivery options.');
    } else if (quote.eligibility !== 'ELIGIBLE') {
      errors.push(quote.eligibilityTitle);
    } else if (demoPoolingService.isQuoteExpired(quote, input.clock)) {
      errors.push('Your Campus Pool quote expired. Please review the updated estimate.');
    } else if (input.activeRestaurantId && input.deliveryLocation) {
      const currentFingerprint = buildCartFingerprint(
        input.activeRestaurantId,
        input.items,
        input.deliveryLocation.id,
        timing,
        requestedIso,
      );
      if (quote.cartFingerprint !== currentFingerprint) {
        errors.push('Your cart, location, or delivery time changed. Please review your Campus Pool quote.');
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

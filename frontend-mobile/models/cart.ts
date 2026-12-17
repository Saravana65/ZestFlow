import { CustomizationSelection } from './customization';
import { FoodItem } from './food';

export interface CustomizedCartItem {
  id: string;
  restaurantId: string;
  foodItem: FoodItem;
  quantity: number;
  selections: CustomizationSelection[];
  canonicalCustomizationKey: string;
  baseUnitPrice: number;
  customizationAdjustment: number;
  unitPrice: number;
  lineTotal: number;
  specialInstructions?: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface CartDeliveryDraft {
  mode: 'immediate' | 'scheduled';
  requestedTimestampIso?: string;
  deliveryInstructions?: string;
  campusLocationId?: string;
}

export interface DemoCoupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'flat' | 'percentage';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  eligibleRestaurantIds?: string[];
  isAvailable: boolean;
  isDemoData: true;
}

export interface CartBillBreakdown {
  itemSubtotalPaise: number;
  customizationTotalPaise: number;
  packagingChargePaise: number;
  deliveryChargePaise: number;
  platformFeePaise: number;
  illustrativeTaxPaise: number;
  couponDiscountPaise: number;
  totalPayablePaise: number;
  itemSubtotal: number;
  customizationTotal: number;
  packagingCharge: number;
  deliveryCharge: number;
  platformFee: number;
  illustrativeTax: number;
  couponDiscount: number;
  totalPayable: number;
}

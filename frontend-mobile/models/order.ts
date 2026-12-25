import { CartBillBreakdown, DemoCoupon } from './cart';
import { CustomizationSelection } from './customization';
import { DietaryType } from './food';
import { CampusLocation, DeliveryPreference, ScheduledDelivery } from './location';
import { DemoPaymentMethod, PaymentStatus } from './payment';
import {
  DeliveryModeType,
  DeliveryTimingType,
  PoolingOrderStatus,
  PoolingQuote,
} from './pooling';
import {
  EstimatedArrivalWindow,
  SchedulingQuoteSnapshot,
  SchedulingScenarioId,
} from './scheduling';
import { TrackingScenarioId } from './tracking';

export type OrderStatus =
  | 'SCHEDULED_HOLD'
  | 'ORDER_PLACED'
  | 'ORDER_CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderItemSnapshot {
  lineId: string;
  foodItemId: string;
  name: string;
  dietaryType: DietaryType;
  quantity: number;
  baseUnitPrice: number;
  customizationAdjustment: number;
  unitPrice: number;
  lineTotal: number;
  selections: CustomizationSelection[];
  specialInstructions?: string;
}

export interface Order {
  id: string;
  submissionAttemptId: string;
  restaurantId: string;
  restaurantName: string;
  items: OrderItemSnapshot[];
  appliedCoupon: DemoCoupon | null;
  bill: CartBillBreakdown;
  deliveryLocation: CampusLocation;
  deliveryPreference: DeliveryPreference;
  deliveryInstructions?: string;
  cookingInstructions?: string;
  scheduledDelivery?: ScheduledDelivery;
  paymentMethod: DemoPaymentMethod;
  paymentStatus: PaymentStatus;
  paymentTransactionRef?: string;
  status: OrderStatus;
  deliveryMode?: DeliveryModeType;
  deliveryTiming?: DeliveryTimingType;
  poolingQuoteSnapshot?: PoolingQuote;
  standardDeliveryFeePaise?: number;
  finalDeliveryFeePaise?: number;
  poolingSavingsPaise?: number;
  poolingStatus?: PoolingOrderStatus;
  requestedDeliveryIso?: string;
  estimatedArrivalWindow?: EstimatedArrivalWindow;
  schedulingQuoteSnapshot?: SchedulingQuoteSnapshot;
  estimatedPrepStartIso?: string;
  estimatedFoodReadyIso?: string;
  estimatedRiderPickupIso?: string;
  estimatedDeliveryHandoverIso?: string;
  schedulingScenarioId?: SchedulingScenarioId;
  trackingScenarioId?: TrackingScenarioId;
  simulatedRouteId?: string;
  deliveredAtIso?: string;
  reviewSubmitted?: boolean;
  restaurantReviewSubmitted?: boolean;
  reviewedFoodItemIds?: string[];
  cancelledAtIso?: string;
  cancellationReason?: string;
  placedAtIso: string;
  estimatedEtaMinutes: number;
  orderSource: 'zestflow_mobile_prototype';
  isDemoData: true;
}

export type CheckoutStatus =
  | 'idle'
  | 'validating'
  | 'processing_payment'
  | 'creating_order'
  | 'completed'
  | 'failed';

export type CheckoutDeliveryMode = 'standard' | 'campus_pool' | 'scheduled';

export interface TimelyOrderingDraft {
  requestedDateIso?: string;
  requestedTimeLabel?: string;
  deliverySlotId?: string;
  schedulingAvailable: boolean;
}

export interface CampusPoolingMetadata {
  campusLocationId: string;
  restaurantId: string;
  itemCount: number;
  maxPrepMinutes: number;
  standardDeliveryFee: number;
  standardEtaMinutes: number;
}

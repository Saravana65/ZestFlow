export type PaymentMethodType =
  | 'demo_upi'
  | 'demo_card'
  | 'demo_wallet'
  | 'demo_cod';

export type PaymentStatus =
  | 'NOT_SELECTED'
  | 'PENDING'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED';

export type PaymentSimulationScenario = 'success' | 'failed' | 'cancelled';

export interface DemoPaymentMethod {
  id: string;
  type: PaymentMethodType;
  title: string;
  subtitle: string;
  iconName: string;
  isSimulated: true;
}

export interface PaymentAttemptResult {
  status: PaymentStatus;
  transactionRef?: string;
  message: string;
}

import {
  DemoPaymentMethod,
  PaymentAttemptResult,
  PaymentSimulationScenario,
} from '@/models';

export const DEMO_PAYMENT_METHODS: DemoPaymentMethod[] = [
  {
    id: 'pay-demo-upi',
    type: 'demo_upi',
    title: 'Demo UPI (Simulated)',
    subtitle: 'Instant local prototype UPI confirmation — no real UPI ID',
    iconName: 'qr-code-outline',
    isSimulated: true,
  },
  {
    id: 'pay-demo-card',
    type: 'demo_card',
    title: 'Demo Card (Simulated)',
    subtitle: 'Fictional prototype card ••42 — no card details collected',
    iconName: 'card-outline',
    isSimulated: true,
  },
  {
    id: 'pay-demo-wallet',
    type: 'demo_wallet',
    title: 'Demo Wallet (Simulated)',
    subtitle: 'Fictional student wallet balance — no credentials required',
    iconName: 'wallet-outline',
    isSimulated: true,
  },
  {
    id: 'pay-demo-cod',
    type: 'demo_cod',
    title: 'Cash on Delivery (Simulated)',
    subtitle: 'Simulated pay-on-arrival at campus drop zone',
    iconName: 'cash-outline',
    isSimulated: true,
  },
];

export function simulateDemoPayment(
  method: DemoPaymentMethod,
  amountPaise: number,
  scenario: PaymentSimulationScenario = 'success',
  attemptId = 'attempt',
): PaymentAttemptResult {
  if (amountPaise <= 0) {
    return {
      status: 'FAILED',
      message: 'Invalid payable amount for simulated transaction.',
    };
  }

  if (method.type === 'demo_cod' && scenario === 'success') {
    return {
      status: 'SUCCESS',
      transactionRef: `SIM-COD-${attemptId.slice(-6).toUpperCase()}`,
      message: 'Simulated Cash on Delivery confirmed.',
    };
  }

  if (scenario === 'failed') {
    return {
      status: 'FAILED',
      message: `Simulated ${method.title} payment declined (test scenario). Your cart is preserved.`,
    };
  }

  if (scenario === 'cancelled') {
    return {
      status: 'CANCELLED',
      message: `Simulated ${method.title} payment cancelled. Your cart is preserved.`,
    };
  }

  return {
    status: 'SUCCESS',
    transactionRef: `SIM-${method.type.replace('demo_', '').toUpperCase()}-${attemptId.slice(-6).toUpperCase()}`,
    message: `Simulated ${method.title} payment succeeded.`,
  };
}

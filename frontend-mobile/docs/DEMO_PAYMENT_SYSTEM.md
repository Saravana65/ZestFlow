# Demo Payment System

> **Strict Prototype Boundary:** No real UPI IDs, UPI PINs, QR codes, bank integrations, card numbers, CVVs, or payment gateways are used or collected.

## Supported Simulated Methods (`services/demoPaymentService.ts`)

1. `demo-upi` (`demo_upi`) — **Demo UPI (Simulated)**
2. `demo-card` (`demo_card`) — **Demo Card (Simulated)**
3. `demo-wallet` (`demo_wallet`) — **Demo Wallet (Simulated)**
4. `demo-cod` (`demo_cod`) — **Cash on Delivery (Demo)**

## Deterministic Simulation (`simulateDemoPayment`)

- **Payment States (`models/payment.ts`)**: `NOT_SELECTED`, `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`, `CANCELLED`.
- **Scenarios**:
  - `success`: Returns `SUCCESS` with a deterministic `SIM-...` reference derived from payment method and `submissionAttemptId`.
  - `failed`: Returns `FAILED` with a clear error message; checkout preserves the cart and allows retry or switching payment method.
  - `cancelled`: Returns `CANCELLED`; checkout preserves the cart and allows retry.

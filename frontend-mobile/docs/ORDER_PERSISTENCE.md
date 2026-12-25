# Order Persistence

- **Storage Engine**: Zustand `persist` middleware backed by `@react-native-async-storage/async-storage`.
- **Store Key**: `zestflow-orders-storage-v1` (`version: 1`) in `stores/useOrderStore.ts`.
- **Seed Data**: Initialized with `demoOrders` from `data/demoData.ts` (`ZF-DEMO-1001`).
- **Write-Before-Clear Guarantee**: `placeSimulatedOrder` awaits `persistOrder(order)` and only invokes `clearCartAfterOrder()` when persistence returns `true`. If storage fails, the cart remains intact and `lastStorageError` is surfaced.
- **Deduplication**: `addOrder` checks both `order.id` and `order.submissionAttemptId` to prevent duplicate entries.

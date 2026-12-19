import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { demoOrders } from '@/data/demoData';
import { Order, OrderStatus, TrackingScenarioId } from '@/models';

const ACTIVE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'ORDER_PLACED',
  'ORDER_CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
]);

export function migratePersistedOrderState(persisted: unknown): {
  orders: Order[];
} {
  if (!persisted || typeof persisted !== 'object') {
    return { orders: demoOrders };
  }
  const raw = persisted as Record<string, unknown>;
  const rawOrders = Array.isArray(raw.orders) ? raw.orders : demoOrders;

  const migratedOrders: Order[] = rawOrders
    .filter((entry): entry is Order => Boolean(entry && typeof entry === 'object' && (entry as Order).id))
    .map((order) => ({
      ...order,
      // Only the original delivered fixture was missing its completion timestamp.
      ...(order.id === 'ZF-DEMO-1001' && order.submissionAttemptId === 'seed-attempt-1001' &&
      order.isDemoData && order.status === 'DELIVERED' && !order.deliveredAtIso
        ? { deliveredAtIso: demoOrders.find((seed) => seed.id === order.id)?.deliveredAtIso }
        : {}),
      deliveryMode: order.deliveryMode ?? 'STANDARD',
      deliveryTiming: order.deliveryTiming ?? 'IMMEDIATE',
      poolingSavingsPaise: order.poolingSavingsPaise ?? 0,
      standardDeliveryFeePaise:
        order.standardDeliveryFeePaise ?? order.bill?.deliveryChargePaise ?? 3500,
      finalDeliveryFeePaise:
        order.finalDeliveryFeePaise ?? order.bill?.deliveryChargePaise ?? 3500,
    }));

  return { orders: migratedOrders };
}

export interface OrderState {
  orders: Order[];
  lastStorageError: string | null;
  simulateStorageFailure: boolean;

  addOrder: (order: Order) => Promise<boolean>;
  getOrderById: (orderId: string) => Order | undefined;
  hasOrderForAttempt: (attemptId: string) => Order | undefined;
  getActiveOrders: () => Order[];
  getCompletedOrders: () => Order[];
  getBookedSlotCount: (restaurantId: string, slotId: string) => number;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  setOrderTrackingScenario: (orderId: string, scenarioId: TrackingScenarioId) => void;
  markOrderDelivered: (orderId: string, deliveredAtIso?: string) => void;
  markOrderReviewed: (
    orderId: string,
    reviewedFoodItemIds: string[],
    restaurantReviewed: boolean,
  ) => void;
  cancelOrder: (
    orderId: string,
    reason?: string,
  ) => { ok: boolean; error?: string };
  isOrderEligibleForReview: (orderId: string) => boolean;
  setSimulateStorageFailure: (enabled: boolean) => void;
  clearStorageError: () => void;
  resetOrders: () => void;
}

export const useOrderStore = create<OrderState>()(
  persist(
    (set, get) => ({
      orders: demoOrders,
      lastStorageError: null,
      simulateStorageFailure: false,

      addOrder: async (order) => {
        if (get().simulateStorageFailure) {
          set({
            lastStorageError:
              'Local storage write failed (simulated). Your cart has been preserved.',
          });
          return false;
        }

        const existingByAttempt = get().orders.find(
          (o) => o.submissionAttemptId === order.submissionAttemptId || o.id === order.id,
        );
        if (existingByAttempt) {
          return true;
        }

        try {
          set((state) => ({
            orders: [order, ...state.orders],
            lastStorageError: null,
          }));
          return true;
        } catch (err) {
          set({
            lastStorageError:
              err instanceof Error ? err.message : 'Failed to save order locally.',
          });
          return false;
        }
      },

      getOrderById: (orderId) =>
        get().orders.find((order) => order.id === orderId),

      hasOrderForAttempt: (attemptId) =>
        get().orders.find((order) => order.submissionAttemptId === attemptId),

      getActiveOrders: () =>
        get().orders.filter((order) => ACTIVE_STATUSES.has(order.status)),

      getCompletedOrders: () =>
        get().orders.filter((order) => !ACTIVE_STATUSES.has(order.status)),

      getBookedSlotCount: (restaurantId, slotId) =>
        get().orders.filter(
          (order) =>
            order.restaurantId === restaurantId &&
            order.status !== 'CANCELLED' &&
            order.schedulingQuoteSnapshot?.slotId === slotId,
        ).length,

      updateOrderStatus: (orderId, status) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === orderId ? { ...order, status } : order,
          ),
        })),

      setOrderTrackingScenario: (orderId, scenarioId) =>
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === orderId
              ? { ...order, trackingScenarioId: scenarioId }
              : order,
          ),
        })),

      markOrderDelivered: (orderId, deliveredAtIso) =>
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) return order;
            if (order.status === 'DELIVERED' && order.deliveredAtIso) {
              return order;
            }
            return {
              ...order,
              status: 'DELIVERED',
              poolingStatus:
                order.deliveryMode === 'CAMPUS_POOL' ? 'DELIVERED' : order.poolingStatus,
              deliveredAtIso: order.deliveredAtIso ?? deliveredAtIso ?? new Date().toISOString(),
            };
          }),
        })),

      markOrderReviewed: (orderId, reviewedFoodItemIds, restaurantReviewed) =>
        set((state) => ({
          orders: state.orders.map((order) => {
            if (order.id !== orderId) return order;
            const prevDishes = new Set(order.reviewedFoodItemIds ?? []);
            for (const id of reviewedFoodItemIds) prevDishes.add(id);
            const nextRestReviewed =
              Boolean(order.restaurantReviewSubmitted) || restaurantReviewed;
            const allItemsReviewed = order.items.every((item) =>
              prevDishes.has(item.foodItemId),
            );
            return {
              ...order,
              restaurantReviewSubmitted: nextRestReviewed,
              reviewedFoodItemIds: Array.from(prevDishes),
              reviewSubmitted: nextRestReviewed && allItemsReviewed,
            };
          }),
        })),

      cancelOrder: (orderId, reason) => {
        const target = get().orders.find((o) => o.id === orderId);
        if (!target) {
          return { ok: false, error: 'Order not found.' };
        }
        const cancellable =
          target.status === 'SCHEDULED_HOLD' ||
          target.status === 'ORDER_PLACED' ||
          target.status === 'ORDER_CONFIRMED';
        if (!cancellable) {
          return {
            ok: false,
            error: `Orders in "${target.status}" state cannot be cancelled.`,
          };
        }
        set((state) => ({
          orders: state.orders.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  status: 'CANCELLED',
                  cancelledAtIso: new Date().toISOString(),
                  cancellationReason:
                    reason?.trim() || 'Cancelled by customer (Local Demo)',
                }
              : order,
          ),
        }));
        return { ok: true };
      },

      isOrderEligibleForReview: (orderId) => {
        const order = get().orders.find((o) => o.id === orderId);
        if (!order || order.status !== 'DELIVERED') return false;
        const restDone = Boolean(order.restaurantReviewSubmitted);
        const reviewedDishes = new Set(order.reviewedFoodItemIds ?? []);
        const anyDishPending = order.items.some(
          (item) => !reviewedDishes.has(item.foodItemId),
        );
        return !restDone || anyDishPending;
      },

      setSimulateStorageFailure: (enabled) =>
        set({ simulateStorageFailure: enabled }),

      clearStorageError: () => set({ lastStorageError: null }),

      resetOrders: () =>
        set({
          orders: demoOrders,
          lastStorageError: null,
          simulateStorageFailure: false,
        }),
    }),
    {
      name: 'zestflow-orders-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 4,
      migrate: (persisted) => migratePersistedOrderState(persisted),
      partialize: (state) => ({
        orders: state.orders,
      }),
    },
  ),
);

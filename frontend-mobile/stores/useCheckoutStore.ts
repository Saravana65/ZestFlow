import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  CheckoutDeliveryMode,
  CheckoutStatus,
  DeliveryTimingType,
  DemoPaymentMethod,
  PaymentSimulationScenario,
  PoolingQuote,
  PoolingScenarioId,
  SchedulingQuote,
  SchedulingScenarioId,
} from '@/models';
import { DEMO_PAYMENT_METHODS } from '@/services';

function createAttemptId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ATT-${ts}-${rand}`;
}

export interface CheckoutState {
  selectedPaymentMethod: DemoPaymentMethod | null;
  deliveryMode: CheckoutDeliveryMode;
  deliveryTiming: DeliveryTimingType;
  checkoutStatus: CheckoutStatus;
  submissionAttemptId: string | null;
  lastError: string | null;
  simulationScenario: PaymentSimulationScenario;
  poolingQuote: PoolingQuote | null;
  poolingScenarioOverride?: PoolingScenarioId;
  needsPoolingReview: boolean;
  lastReviewedQuoteId: string | null;
  selectedDateKey: string | null;
  selectedSlotId: string | null;
  requestedDeliveryIso: string | null;
  lunchBreakPresetId: string | null;
  schedulingQuote: SchedulingQuote | null;
  schedulingScenarioOverride?: SchedulingScenarioId;
  needsSchedulingReview: boolean;

  setPaymentMethod: (method: DemoPaymentMethod | null) => void;
  setDeliveryMode: (mode: CheckoutDeliveryMode) => void;
  setDeliveryTiming: (timing: DeliveryTimingType) => void;
  setScheduledSlot: (params: {
    dateKey: string;
    slotId: string | null;
    requestedDeliveryIso: string | null;
    lunchBreakPresetId?: string | null;
  }) => void;
  setCheckoutStatus: (status: CheckoutStatus) => void;
  setSimulationScenario: (scenario: PaymentSimulationScenario) => void;
  setLastError: (error: string | null) => void;
  setPoolingQuote: (quote: PoolingQuote | null, requireReview?: boolean) => void;
  setPoolingScenarioOverride: (scenario?: PoolingScenarioId) => void;
  setSchedulingQuote: (quote: SchedulingQuote | null, requireReview?: boolean) => void;
  setSchedulingScenarioOverride: (scenario?: SchedulingScenarioId) => void;
  confirmSchedulingReview: () => void;
  clearSchedulingQuote: () => void;
  invalidatePoolingQuote: (message?: string) => void;
  confirmPoolingReview: () => void;
  clearPoolingQuote: () => void;
  beginAttempt: () => string;
  startNewAttempt: () => string;
  resetAttempt: () => void;
}

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set, get) => ({
      selectedPaymentMethod: DEMO_PAYMENT_METHODS[0] ?? null,
      deliveryMode: 'standard',
      deliveryTiming: 'IMMEDIATE',
      checkoutStatus: 'idle',
      submissionAttemptId: null,
      lastError: null,
      simulationScenario: 'success',
      poolingQuote: null,
      poolingScenarioOverride: undefined,
      needsPoolingReview: false,
      lastReviewedQuoteId: null,
      selectedDateKey: null,
      selectedSlotId: null,
      requestedDeliveryIso: null,
      lunchBreakPresetId: null,
      schedulingQuote: null,
      schedulingScenarioOverride: undefined,
      needsSchedulingReview: false,

      setPaymentMethod: (method) =>
        set({
          selectedPaymentMethod: method,
          lastError: null,
        }),

      setDeliveryMode: (mode) => {
        // Phase 10/11 supports Standard and Campus Pool; Scheduled is controlled via deliveryTiming.
        if (mode === 'scheduled') return;
        set({ deliveryMode: mode, lastError: null });
      },

      setDeliveryTiming: (timing) =>
        set({
          deliveryTiming: timing,
          lastError: null,
          needsSchedulingReview: false,
        }),

      setScheduledSlot: ({
        dateKey,
        slotId,
        requestedDeliveryIso,
        lunchBreakPresetId = null,
      }) =>
        set({
          selectedDateKey: dateKey,
          selectedSlotId: slotId,
          requestedDeliveryIso,
          lunchBreakPresetId,
          needsSchedulingReview: false,
          lastError: null,
        }),

      setCheckoutStatus: (status) => set({ checkoutStatus: status }),

      setSimulationScenario: (scenario) => set({ simulationScenario: scenario }),

      setLastError: (error) => set({ lastError: error }),

      setPoolingQuote: (quote, requireReview = false) =>
        set({
          poolingQuote: quote,
          needsPoolingReview: requireReview,
          lastReviewedQuoteId: requireReview ? null : quote?.quoteId ?? null,
        }),

      setPoolingScenarioOverride: (scenario) =>
        set({ poolingScenarioOverride: scenario }),

      setSchedulingQuote: (quote, requireReview = false) =>
        set({
          schedulingQuote: quote,
          needsSchedulingReview: requireReview,
        }),

      setSchedulingScenarioOverride: (scenario) =>
        set({ schedulingScenarioOverride: scenario }),

      confirmSchedulingReview: () =>
        set({
          needsSchedulingReview: false,
          lastError: null,
        }),

      clearSchedulingQuote: () =>
        set({
          schedulingQuote: null,
          needsSchedulingReview: false,
        }),

      invalidatePoolingQuote: (message) =>
        set((state) => ({
          poolingQuote: null,
          needsPoolingReview: state.deliveryMode === 'campus_pool',
          lastError:
            state.deliveryMode === 'campus_pool' && message
              ? message
              : state.lastError,
        })),

      confirmPoolingReview: () =>
        set((state) => ({
          needsPoolingReview: false,
          lastReviewedQuoteId: state.poolingQuote?.quoteId ?? null,
          lastError: null,
        })),

      clearPoolingQuote: () =>
        set({
          poolingQuote: null,
          needsPoolingReview: false,
          lastReviewedQuoteId: null,
        }),

      beginAttempt: () => {
        const existing = get().submissionAttemptId;
        if (existing) {
          return existing;
        }
        const nextId = createAttemptId();
        set({ submissionAttemptId: nextId, lastError: null });
        return nextId;
      },

      startNewAttempt: () => {
        const nextId = createAttemptId();
        set({
          submissionAttemptId: nextId,
          checkoutStatus: 'idle',
          lastError: null,
        });
        return nextId;
      },

      resetAttempt: () =>
        set({
          checkoutStatus: 'idle',
          submissionAttemptId: null,
          lastError: null,
        }),
    }),
    {
      name: 'zestflow-checkout-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({
        selectedPaymentMethod: state.selectedPaymentMethod,
        deliveryMode: state.deliveryMode,
      }),
    },
  ),
);

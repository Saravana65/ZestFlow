import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { OrderReviewRecord } from '@/models';

export interface ReviewState {
  reviews: OrderReviewRecord[];
  fixtureReviews: OrderReviewRecord[];
  simulateStorageFailure: boolean;
  lastStorageError: string | null;

  addReviews: (records: OrderReviewRecord[]) => Promise<boolean>;
  getReviewsByRestaurant: (restaurantId: string) => OrderReviewRecord[];
  getReviewsByBranch: (branchId: string) => OrderReviewRecord[];
  getReviewsByFoodItem: (foodItemId: string) => OrderReviewRecord[];
  getReviewsByOrder: (orderId: string) => OrderReviewRecord[];
  hasRestaurantReviewForOrder: (orderId: string) => boolean;
  hasDishReviewForOrder: (orderId: string, foodItemId: string) => boolean;
  setFixtureReviews: (fixtures: OrderReviewRecord[]) => void;
  clearFixtureReviews: () => void;
  setSimulateStorageFailure: (enabled: boolean) => void;
  resetReviews: () => void;
}

export const useReviewStore = create<ReviewState>()(
  persist(
    (set, get) => ({
      reviews: [],
      fixtureReviews: [],
      simulateStorageFailure: false,
      lastStorageError: null,

      addReviews: async (records) => {
        if (get().simulateStorageFailure) {
          set({
            lastStorageError:
              'Simulated storage failure while saving reviews. Your feedback was preserved.',
          });
          return false;
        }

        const existingIds = new Set(get().reviews.map((r) => r.id));
        const unique = records.filter((r) => !existingIds.has(r.id));
        if (unique.length === 0) return true;

        try {
          set((state) => ({
            reviews: [...unique, ...state.reviews],
            lastStorageError: null,
          }));
          return true;
        } catch (err) {
          set({
            lastStorageError:
              err instanceof Error ? err.message : 'Failed to save reviews locally.',
          });
          return false;
        }
      },

      getReviewsByRestaurant: (restaurantId) =>
        get().reviews.filter((r) => r.restaurantId === restaurantId),

      getReviewsByBranch: (branchId) =>
        get().reviews.filter((r) => r.branchId === branchId),

      getReviewsByFoodItem: (foodItemId) =>
        get().reviews.filter(
          (r) => r.reviewType === 'FOOD_ITEM' && r.foodItemId === foodItemId,
        ),

      getReviewsByOrder: (orderId) =>
        get().reviews.filter((r) => r.orderId === orderId),

      hasRestaurantReviewForOrder: (orderId) =>
        get().reviews.some(
          (r) => r.orderId === orderId && r.reviewType === 'RESTAURANT',
        ),

      hasDishReviewForOrder: (orderId, foodItemId) =>
        get().reviews.some(
          (r) =>
            r.orderId === orderId &&
            r.reviewType === 'FOOD_ITEM' &&
            r.foodItemId === foodItemId,
        ),

      setFixtureReviews: (fixtures) => set({ fixtureReviews: fixtures }),

      clearFixtureReviews: () => set({ fixtureReviews: [] }),

      setSimulateStorageFailure: (enabled) =>
        set({ simulateStorageFailure: enabled }),

      resetReviews: () =>
        set({
          reviews: [],
          fixtureReviews: [],
          simulateStorageFailure: false,
          lastStorageError: null,
        }),
    }),
    {
      name: 'zestflow-reviews-storage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({
        reviews: state.reviews,
      }),
    },
  ),
);

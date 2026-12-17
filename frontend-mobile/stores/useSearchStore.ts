import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const MAX_RECENT_QUERIES = 10;
const MAX_RECENT_ENTITIES = 8;

interface SearchState {
  currentQuery: string;
  recentQueries: string[];
  recentRestaurantIds: string[];
  recentDishIds: string[];
  setCurrentQuery: (query: string) => void;
  addRecentQuery: (query: string) => void;
  removeRecentQuery: (query: string) => void;
  clearRecentQueries: () => void;
  addRecentRestaurant: (restaurantId: string) => void;
  addRecentDish: (dishId: string) => void;
  clearRecentlyViewed: () => void;
  resetSearchHistory: () => void;
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      currentQuery: '',
      recentQueries: [],
      recentRestaurantIds: [],
      recentDishIds: [],

      setCurrentQuery: (query) => set({ currentQuery: query }),

      addRecentQuery: (query) => {
        const trimmed = query.trim();
        if (!trimmed) return;
        set((state) => ({
          recentQueries: [
            trimmed,
            ...state.recentQueries.filter(
              (q) => q.toLowerCase() !== trimmed.toLowerCase(),
            ),
          ].slice(0, MAX_RECENT_QUERIES),
        }));
      },

      removeRecentQuery: (query) =>
        set((state) => ({
          recentQueries: state.recentQueries.filter(
            (q) => q.toLowerCase() !== query.toLowerCase(),
          ),
        })),

      clearRecentQueries: () => set({ recentQueries: [] }),

      addRecentRestaurant: (restaurantId) =>
        set((state) => ({
          recentRestaurantIds: [
            restaurantId,
            ...state.recentRestaurantIds.filter((id) => id !== restaurantId),
          ].slice(0, MAX_RECENT_ENTITIES),
        })),

      addRecentDish: (dishId) =>
        set((state) => ({
          recentDishIds: [
            dishId,
            ...state.recentDishIds.filter((id) => id !== dishId),
          ].slice(0, MAX_RECENT_ENTITIES),
        })),

      clearRecentlyViewed: () =>
        set({ recentRestaurantIds: [], recentDishIds: [] }),

      resetSearchHistory: () =>
        set({
          currentQuery: '',
          recentQueries: [],
          recentRestaurantIds: [],
          recentDishIds: [],
        }),
    }),
    {
      name: 'zestflow-search-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        recentQueries: state.recentQueries,
        recentRestaurantIds: state.recentRestaurantIds,
        recentDishIds: state.recentDishIds,
      }),
    },
  ),
);

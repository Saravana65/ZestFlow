import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface FavoritesState {
  favoriteRestaurantIds: string[];
  toggleFavorite: (restaurantId: string) => void;
  isFavorite: (restaurantId: string) => boolean;
  clearFavorites: () => void;
}

export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set, get) => ({
      favoriteRestaurantIds: [],

      toggleFavorite: (restaurantId) =>
        set((state) => {
          const exists = state.favoriteRestaurantIds.includes(restaurantId);
          return {
            favoriteRestaurantIds: exists
              ? state.favoriteRestaurantIds.filter((id) => id !== restaurantId)
              : [...state.favoriteRestaurantIds, restaurantId],
          };
        }),

      isFavorite: (restaurantId) => get().favoriteRestaurantIds.includes(restaurantId),

      clearFavorites: () => set({ favoriteRestaurantIds: [] }),
    }),
    {
      name: 'zestflow-favorites-state',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

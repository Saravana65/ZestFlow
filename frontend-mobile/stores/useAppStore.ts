import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { CampusLocation } from '@/models';

export type LaunchDestination = '/(tabs)/home' | '/location';

/**
 * Determines the post-splash route based on first-launch and saved-location state:
 * - First launch -> /location
 * - Returning user with saved location -> /(tabs)/home
 * - Returning user without saved location -> /location
 */
export function resolveLaunchDestination(
  hasCompletedFirstLaunch: boolean,
  selectedLocation: CampusLocation | null,
): LaunchDestination {
  if (!hasCompletedFirstLaunch) {
    return '/location';
  }
  return selectedLocation ? '/(tabs)/home' : '/location';
}

interface AppState {
  hasCompletedFirstLaunch: boolean;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  completeFirstLaunch: () => void;
  resetFirstLaunch: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      hasCompletedFirstLaunch: false,
      hasHydrated: false,
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      completeFirstLaunch: () => set({ hasCompletedFirstLaunch: true }),
      resetFirstLaunch: () => set({ hasCompletedFirstLaunch: false }),
    }),
    {
      name: 'zestflow-app-state',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        hasCompletedFirstLaunch: state.hasCompletedFirstLaunch,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

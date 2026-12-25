import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { demoDefaultDeliveryPreference } from '@/data';
import { CampusLocation, DeliveryPreference, LocationPermissionStatus } from '@/models';
import { demoRepository } from '@/services';

const MAX_RECENT_LOCATIONS = 5;
const MAX_RECENT_SEARCHES = 6;

interface LocationState {
  locations: CampusLocation[];
  selectedLocation: CampusLocation | null;
  savedLocations: CampusLocation[];
  recentLocations: CampusLocation[];
  recentSearches: string[];
  permissionStatus: LocationPermissionStatus;
  deliveryPreference: DeliveryPreference;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  selectLocation: (locationId: string) => void;
  confirmLocation: (location: CampusLocation) => void;
  toggleSavedLocation: (location: CampusLocation) => void;
  addOrUpdateSavedLocation: (location: CampusLocation, setAsDefault?: boolean) => void;
  removeSavedLocation: (locationId: string) => void;
  setDefaultSavedLocation: (locationId: string) => void;
  isLocationSaved: (locationId: string) => boolean;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setPermissionStatus: (status: LocationPermissionStatus) => void;
  updateDeliveryPreference: (patch: Partial<DeliveryPreference>) => void;
  resetLocationState: () => void;
}

const initialLocations = demoRepository.getCampusLocations();
const initialSavedLocations = initialLocations.slice(0, 2);

export const useLocationStore = create<LocationState>()(
  persist(
    (set, get) => ({
      locations: initialLocations,
      selectedLocation: null,
      savedLocations: initialSavedLocations,
      recentLocations: [],
      recentSearches: [],
      permissionStatus: 'undetermined',
      deliveryPreference: demoDefaultDeliveryPreference,
      hasHydrated: false,

      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),

      selectLocation: (locationId) => {
        const match =
          get().locations.find((loc) => loc.id === locationId) ??
          get().savedLocations.find((loc) => loc.id === locationId) ??
          get().recentLocations.find((loc) => loc.id === locationId);
        if (match) {
          get().confirmLocation(match);
        }
      },

      confirmLocation: (location) =>
        set((state) => {
          const dedupedRecent = [
            location,
            ...state.recentLocations.filter((item) => item.id !== location.id),
          ].slice(0, MAX_RECENT_LOCATIONS);

          return {
            selectedLocation: location,
            recentLocations: dedupedRecent,
            deliveryPreference: {
              ...state.deliveryPreference,
              campusLocationId: location.id,
            },
          };
        }),

      toggleSavedLocation: (location) =>
        set((state) => {
          const exists = state.savedLocations.some((item) => item.id === location.id);
          return {
            savedLocations: exists
              ? state.savedLocations.filter((item) => item.id !== location.id)
              : [location, ...state.savedLocations],
          };
        }),

      addOrUpdateSavedLocation: (location, setAsDefault = false) =>
        set((state) => {
          const exists = state.savedLocations.some((item) => item.id === location.id);
          const nextSaved = exists
            ? state.savedLocations.map((item) =>
                item.id === location.id ? location : item,
              )
            : [location, ...state.savedLocations];
          return {
            savedLocations: nextSaved.map((item) =>
              setAsDefault ? { ...item, isDefault: item.id === location.id } : item,
            ),
            selectedLocation: setAsDefault ? location : state.selectedLocation,
          };
        }),

      removeSavedLocation: (locationId) =>
        set((state) => {
          const nextSaved = state.savedLocations.filter((item) => item.id !== locationId);
          const wasSelected = state.selectedLocation?.id === locationId;
          return {
            savedLocations: nextSaved,
            selectedLocation: wasSelected ? nextSaved[0] ?? null : state.selectedLocation,
          };
        }),

      setDefaultSavedLocation: (locationId) =>
        set((state) => {
          const target =
            state.savedLocations.find((item) => item.id === locationId) ??
            state.locations.find((item) => item.id === locationId) ??
            null;
          return {
            savedLocations: state.savedLocations.map((item) => ({
              ...item,
              isDefault: item.id === locationId,
            })),
            selectedLocation: target ?? state.selectedLocation,
          };
        }),

      isLocationSaved: (locationId) =>
        get().savedLocations.some((item) => item.id === locationId),

      addRecentSearch: (query) => {
        const trimmed = query.trim();
        if (!trimmed) return;
        set((state) => ({
          recentSearches: [
            trimmed,
            ...state.recentSearches.filter(
              (item) => item.toLowerCase() !== trimmed.toLowerCase(),
            ),
          ].slice(0, MAX_RECENT_SEARCHES),
        }));
      },

      clearRecentSearches: () => set({ recentSearches: [] }),

      setPermissionStatus: (status) => set({ permissionStatus: status }),

      updateDeliveryPreference: (patch) =>
        set((state) => ({
          deliveryPreference: {
            ...state.deliveryPreference,
            ...patch,
          },
        })),

      resetLocationState: () =>
        set({
          selectedLocation: null,
          savedLocations: initialSavedLocations,
          recentLocations: [],
          recentSearches: [],
          permissionStatus: 'undetermined',
          deliveryPreference: demoDefaultDeliveryPreference,
        }),
    }),
    {
      name: 'zestflow-location-state',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        selectedLocation: state.selectedLocation,
        savedLocations: state.savedLocations,
        recentLocations: state.recentLocations,
        recentSearches: state.recentSearches,
        permissionStatus: state.permissionStatus,
        deliveryPreference: state.deliveryPreference,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

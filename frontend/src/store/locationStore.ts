import { create } from 'zustand';
import { fetchLocations } from '../services/apiClient';
import type { CampusLocation } from '../types/catalogue';

const STORAGE_KEY = 'zestflow_selected_location_id';

function readPersistedLocationId(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writePersistedLocationId(locationId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locationId);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface LocationStoreState {
  locations: CampusLocation[];
  selectedLocationId: string;
  loading: boolean;
  error: string | null;
  loadLocations: () => Promise<void>;
  setSelectedLocationId: (locationId: string) => void;
}

export const useLocationStore = create<LocationStoreState>((set, get) => ({
  locations: [],
  selectedLocationId: readPersistedLocationId(),
  loading: false,
  error: null,
  loadLocations: async () => {
    if (get().loading) {
      return;
    }
    set({ loading: true, error: null });
    try {
      const res = await fetchLocations();
      const currentSelected = get().selectedLocationId;
      const validExisting = res.locations.some((l) => l.location_id === currentSelected);
      const nextSelected = validExisting ? currentSelected : (res.locations[0]?.location_id ?? '');
      if (nextSelected) {
        writePersistedLocationId(nextSelected);
      }
      set({ locations: res.locations, selectedLocationId: nextSelected, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Unable to load campus locations',
      });
    }
  },
  setSelectedLocationId: (locationId) => {
    writePersistedLocationId(locationId);
    set({ selectedLocationId: locationId });
  },
}));

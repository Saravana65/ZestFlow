import { create } from 'zustand';
import { fetchLocations } from '../services/apiClient';
import type { CampusLocation } from '../types/catalogue';

const STORAGE_KEY = 'zestflow_selected_location_id';
const ACTIVE_ADDR_KEY = 'zestflow:active_address:v1';

export interface ActiveDeliveryAddress {
  id: string;
  label: string;
  display_address: string;
  lat: number;
  lon: number;
  campus_zone_id?: string;
  source: 'campus' | 'gps' | 'search' | 'map_pin' | 'saved';
}

function readPersistedLocationId(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writePersistedLocationId(locationId: string): void {
  try {
    if (locationId) {
      window.localStorage.setItem(STORAGE_KEY, locationId);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function readPersistedAddress(): ActiveDeliveryAddress | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_ADDR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveDeliveryAddress>;
    if (
      typeof parsed.label === 'string' &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lon === 'number'
    ) {
      return {
        id: parsed.id || 'custom',
        label: parsed.label,
        display_address: parsed.display_address || parsed.label,
        lat: parsed.lat,
        lon: parsed.lon,
        ...(parsed.campus_zone_id ? { campus_zone_id: parsed.campus_zone_id } : {}),
        source: parsed.source || 'campus',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writePersistedAddress(addr: ActiveDeliveryAddress | null): void {
  try {
    if (addr) {
      window.localStorage.setItem(ACTIVE_ADDR_KEY, JSON.stringify(addr));
    } else {
      window.localStorage.removeItem(ACTIVE_ADDR_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

interface LocationStoreState {
  locations: CampusLocation[];
  selectedLocationId: string;
  activeAddress: ActiveDeliveryAddress | null;
  selectorOpen: boolean;
  loading: boolean;
  error: string | null;
  loadLocations: () => Promise<void>;
  setSelectedLocationId: (locationId: string) => void;
  setActiveAddress: (addr: ActiveDeliveryAddress | null) => void;
  selectCampusLocation: (loc: CampusLocation) => void;
  setSelectorOpen: (open: boolean) => void;
}

export const useLocationStore = create<LocationStoreState>((set, get) => ({
  locations: [],
  selectedLocationId: readPersistedLocationId(),
  activeAddress: readPersistedAddress(),
  selectorOpen: false,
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
      // Do not silently auto-default to Hostel Gate 2 when the user has not chosen a location
      const nextSelected = validExisting ? currentSelected : '';
      if (!validExisting && currentSelected) {
        writePersistedLocationId('');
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
    const match = get().locations.find((l) => l.location_id === locationId);
    if (match) {
      const nextAddr: ActiveDeliveryAddress = {
        id: match.location_id,
        label: match.gate_name,
        display_address: match.display_address,
        lat: match.coords[0],
        lon: match.coords[1],
        campus_zone_id: match.campus_zone_id,
        source: 'campus',
      };
      writePersistedAddress(nextAddr);
      set({ selectedLocationId: locationId, activeAddress: nextAddr });
    } else {
      set({ selectedLocationId: locationId });
    }
  },
  setActiveAddress: (addr) => {
    writePersistedAddress(addr);
    if (addr?.source === 'campus') {
      writePersistedLocationId(addr.id);
      set({ activeAddress: addr, selectedLocationId: addr.id });
    } else {
      writePersistedLocationId('');
      set({ activeAddress: addr, selectedLocationId: '' });
    }
  },
  selectCampusLocation: (loc) => {
    const nextAddr: ActiveDeliveryAddress = {
      id: loc.location_id,
      label: loc.gate_name,
      display_address: loc.display_address,
      lat: loc.coords[0],
      lon: loc.coords[1],
      campus_zone_id: loc.campus_zone_id,
      source: 'campus',
    };
    writePersistedLocationId(loc.location_id);
    writePersistedAddress(nextAddr);
    set({ selectedLocationId: loc.location_id, activeAddress: nextAddr });
  },
  setSelectorOpen: (open) => set({ selectorOpen: open }),
}));

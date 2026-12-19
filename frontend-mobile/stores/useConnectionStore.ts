import { publicDemo } from '@/services/publicDemo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getBackendApiConfig } from '@/services/api/apiConfig';
import { ApiErrorCategory, BackendApiError } from '@/services/api/apiErrors';
import { AppOperatingMode, BackendHealthResponse } from '@/services/api/apiTypes';
import { checkBackendHealth } from '@/services/connectivity/backendHealthService';

export type BackendConnectionStatus = 'idle' | 'checking' | 'connected' | 'unavailable';

export interface ConnectionState {
  operatingMode: AppOperatingMode;
  status: BackendConnectionStatus;
  configValid: boolean;
  lastHealth: BackendHealthResponse | null;
  lastCheckedAtIso: string | null;
  lastErrorMessage: string | null;
  lastErrorCategory: ApiErrorCategory | null;
  setOperatingMode: (mode: AppOperatingMode) => void;
  verifyConnection: (signal?: AbortSignal) => Promise<boolean>;
  resetConnectionState: () => void;
}

const initialConfig = getBackendApiConfig();

export const useConnectionStore = create<ConnectionState>()(
  persist(
    (set) => ({
      operatingMode: initialConfig.defaultMode,
      status: 'idle',
      configValid: initialConfig.isValid,
      lastHealth: null,
      lastCheckedAtIso: null,
      lastErrorMessage: initialConfig.validationReason ?? null,
      lastErrorCategory: null,

      setOperatingMode: (mode) =>
        set({
          operatingMode: publicDemo ? 'demo' : mode,
        }),

      verifyConnection: async (signal) => {
        const cfg = getBackendApiConfig();
        if (!cfg.isValid) {
          set({
            status: 'unavailable',
            configValid: false,
            lastErrorMessage: cfg.validationReason ?? 'Invalid backend URL.',
            lastErrorCategory: 'INVALID_REQUEST',
          });
          return false;
        }

        set({
          status: 'checking',
          configValid: true,
          lastErrorMessage: null,
          lastErrorCategory: null,
        });

        try {
          const health = await checkBackendHealth(signal);
          set({
            status: 'connected',
            lastHealth: health,
            lastCheckedAtIso: new Date().toISOString(),
            lastErrorMessage: null,
            lastErrorCategory: null,
          });
          return true;
        } catch (err) {
          const apiErr =
            err instanceof BackendApiError
              ? err
              : new BackendApiError('BACKEND_UNAVAILABLE', 'Unable to verify ZestFlow backend.');
          set({
            status: 'unavailable',
            lastHealth: null,
            lastCheckedAtIso: new Date().toISOString(),
            lastErrorMessage: apiErr.userMessage,
            lastErrorCategory: apiErr.category,
          });
          return false;
        }
      },

      resetConnectionState: () =>
        set({
          operatingMode: getBackendApiConfig().defaultMode,
          status: 'idle',
          configValid: getBackendApiConfig().isValid,
          lastHealth: null,
          lastCheckedAtIso: null,
          lastErrorMessage: null,
          lastErrorCategory: null,
        }),
    }),
    {
      name: 'zestflow-connection-mode',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (saved, current) =>
        publicDemo ? current : { ...current, ...(saved as Partial<ConnectionState>) },
      partialize: (state) => ({
        operatingMode: state.operatingMode,
      }),
    },
  ),
);

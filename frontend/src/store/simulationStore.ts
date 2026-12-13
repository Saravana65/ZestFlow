import { create } from 'zustand';
import type { SimulationSnapshot } from '../types/simulation';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface SimulationStoreState {
  connectionStatus: ConnectionStatus;
  snapshot: SimulationSnapshot | null;
  lastSnapshotAt: number | null;
  isStale: boolean;
  lastError: string | null;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setSnapshot: (snapshot: SimulationSnapshot, receivedAt?: number) => void;
  setStale: (isStale: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useSimulationStore = create<SimulationStoreState>((set) => ({
  connectionStatus: 'disconnected',
  snapshot: null,
  lastSnapshotAt: null,
  isStale: false,
  lastError: null,
  setConnectionStatus: (connectionStatus) => {
    set({ connectionStatus });
  },
  setSnapshot: (snapshot, receivedAt = Date.now()) => {
    set({
      snapshot,
      lastSnapshotAt: receivedAt,
      isStale: false,
      lastError: null,
    });
  },
  setStale: (isStale) => {
    set({ isStale });
  },
  setError: (lastError) => {
    set((state) => ({
      lastError,
      connectionStatus: lastError ? 'error' : state.connectionStatus,
    }));
  },
  reset: () => {
    set({
      connectionStatus: 'disconnected',
      snapshot: null,
      lastSnapshotAt: null,
      isStale: false,
      lastError: null,
    });
  },
}));

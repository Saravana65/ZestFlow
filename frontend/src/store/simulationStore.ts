import { create } from 'zustand';
import type { SimulationSnapshot } from '../types/simulation';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface SimulationStoreState {
  connectionStatus: ConnectionStatus;
  snapshot: SimulationSnapshot | null;
  lastError: string | null;
  setConnectionStatus: (status: ConnectionStatus) => void;
  setSnapshot: (snapshot: SimulationSnapshot) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useSimulationStore = create<SimulationStoreState>((set) => ({
  connectionStatus: 'disconnected',
  snapshot: null,
  lastError: null,
  setConnectionStatus: (connectionStatus) => {
    set({ connectionStatus });
  },
  setSnapshot: (snapshot) => {
    set({ snapshot, lastError: null });
  },
  setError: (lastError) => {
    set({ lastError, connectionStatus: lastError ? 'error' : 'disconnected' });
  },
  reset: () => {
    set({ connectionStatus: 'disconnected', snapshot: null, lastError: null });
  },
}));

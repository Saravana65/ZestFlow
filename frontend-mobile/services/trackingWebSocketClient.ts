import { TrackingConnectionState, TrackingWebSocketEvent } from '@/models';

export type TrackingEventListener = (event: TrackingWebSocketEvent) => void;

export interface TrackingWebSocketClient {
  getState: () => TrackingConnectionState;
  connect: (orderId: string) => void;
  disconnect: () => void;
  retry: (orderId: string) => void;
  subscribe: (listener: TrackingEventListener) => () => void;
}

/**
 * Phase 17G-ready WebSocket tracking adapter.
 * Operates in explicit offline demonstration mode until backend WebSocket URL
 * is enabled in Phase 17G; never invents fake backend WebSocket events.
 */
export function createTrackingWebSocketClient(): TrackingWebSocketClient {
  let state: TrackingConnectionState = 'disconnected_demo';
  const listeners = new Set<TrackingEventListener>();

  const emit = (event: TrackingWebSocketEvent) => {
    for (const listener of listeners) {
      listener(event);
    }
  };

  return {
    getState: () => state,
    connect: () => {
      state = 'disconnected_demo';
      emit({
        type: 'connection_state',
        state,
        message: 'Offline local demonstration mode (backend WebSocket pending Phase 17G).',
      });
    },
    disconnect: () => {
      state = 'disconnected_demo';
    },
    retry: () => {
      state = 'disconnected_demo';
      emit({
        type: 'connection_state',
        state,
        message: 'Offline local demonstration mode active.',
      });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

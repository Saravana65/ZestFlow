import { ComponentRef, useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { create } from 'zustand';

export interface MeasuredRect {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: number;
}

export interface SpatialTransitionState {
  activeKey: string | null;
  sourceRect: MeasuredRect | null;
  destinationRect: MeasuredRect | null;
  label?: string;
  backgroundColor?: string;
  status: 'idle' | 'expanding' | 'settling' | 'cancelled';
  beginTransition: (
    key: string,
    sourceRect: MeasuredRect,
    meta?: { label?: string; backgroundColor?: string },
  ) => void;
  registerDestination: (key: string, rect: MeasuredRect) => void;
  completeTransition: (key?: string) => void;
  cancelTransition: () => void;
}

/**
 * Lightweight ephemeral store for measured element continuity transitions.
 * Never persisted; automatically resets on completion, cancellation, or unmount.
 */
export const useSpatialTransitionStore = create<SpatialTransitionState>((set, get) => ({
  activeKey: null,
  sourceRect: null,
  destinationRect: null,
  label: undefined,
  backgroundColor: undefined,
  status: 'idle',
  beginTransition: (key, sourceRect, meta) => {
    if (
      sourceRect.width <= 0 ||
      sourceRect.height <= 0 ||
      !Number.isFinite(sourceRect.x) ||
      !Number.isFinite(sourceRect.y)
    ) {
      // Missing or invalid geometry -> skip overlay immediately
      set({
        activeKey: null,
        sourceRect: null,
        destinationRect: null,
        status: 'idle',
      });
      return;
    }
    set({
      activeKey: key,
      sourceRect,
      destinationRect: null,
      label: meta?.label,
      backgroundColor: meta?.backgroundColor,
      status: 'expanding',
    });
  },
  registerDestination: (key, rect) => {
    const state = get();
    if (state.activeKey !== key || state.status === 'idle') return;
    if (rect.width <= 0 || rect.height <= 0) return;
    set({ destinationRect: rect, status: 'settling' });
  },
  completeTransition: (key) => {
    const state = get();
    if (key && state.activeKey !== key) return;
    set({
      activeKey: null,
      sourceRect: null,
      destinationRect: null,
      label: undefined,
      backgroundColor: undefined,
      status: 'idle',
    });
  },
  cancelTransition: () => {
    set({
      activeKey: null,
      sourceRect: null,
      destinationRect: null,
      label: undefined,
      backgroundColor: undefined,
      status: 'idle',
    });
  },
}));

/**
 * Measures a host View's screen coordinates safely with fallback when
 * measureInWindow is unavailable (e.g., Jest or unmounted views).
 */
export function useMeasuredElement(borderRadius = 12) {
  const ref = useRef<ComponentRef<typeof View>>(null);

  const measure = useCallback((): Promise<MeasuredRect | null> => {
    return new Promise((resolve) => {
      const node = ref.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        resolve(null);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 60);

      try {
        node.measureInWindow((x, y, width, height) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (width > 0 && height > 0) {
            resolve({ x, y, width, height, borderRadius });
          } else {
            resolve(null);
          }
        });
      } catch {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      }
    });
  }, [borderRadius]);

  return { ref, measure };
}

export function useTransitionCleanup(key?: string) {
  const completeTransition = useSpatialTransitionStore((s) => s.completeTransition);
  useEffect(() => {
    return () => {
      completeTransition(key);
    };
  }, [completeTransition, key]);
}

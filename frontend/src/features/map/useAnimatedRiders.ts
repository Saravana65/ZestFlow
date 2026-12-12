import { useEffect, useRef, useState } from 'react';
import type { Coordinate, RiderSnapshot } from '../../types/simulation';
import { interpolateCoordinate, shortestAngleLerp } from './mapUtils';

export interface AnimatedRiderPosition {
  riderId: string;
  coords: Coordinate;
  bearing: number;
}

interface RiderTween {
  routeVersion: number;
  fromCoords: Coordinate;
  toCoords: Coordinate;
  fromBearing: number;
  toBearing: number;
  startTimeMs: number;
}

const ANIMATION_DURATION_MS = 900;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function snapToAuthoritative(riders: RiderSnapshot[]): Record<string, AnimatedRiderPosition> {
  const next: Record<string, AnimatedRiderPosition> = {};
  for (const r of riders) {
    next[r.rider_id] = {
      riderId: r.rider_id,
      coords: [r.lat, r.lon],
      bearing: r.bearing,
    };
  }
  return next;
}

export function useAnimatedRiders(
  riders: RiderSnapshot[],
  isStale: boolean,
): Record<string, AnimatedRiderPosition> {
  const tweensRef = useRef<Map<string, RiderTween>>(new Map());
  const latestRenderedRef = useRef<Record<string, AnimatedRiderPosition>>({});
  const [positions, setPositions] = useState<Record<string, AnimatedRiderPosition>>(() =>
    snapToAuthoritative(riders),
  );

  const shouldSnap = isStale || prefersReducedMotion() || riders.length === 0;

  useEffect(() => {
    if (shouldSnap) {
      tweensRef.current.clear();
      latestRenderedRef.current = snapToAuthoritative(riders);
      return;
    }

    const now = performance.now();
    const activeIds = new Set(riders.map((r) => r.rider_id));
    for (const id of tweensRef.current.keys()) {
      if (!activeIds.has(id)) {
        tweensRef.current.delete(id);
      }
    }

    for (const rider of riders) {
      const prevTween = tweensRef.current.get(rider.rider_id);
      const rendered = latestRenderedRef.current[rider.rider_id];
      const routeChanged =
        prevTween !== undefined && prevTween.routeVersion !== rider.route_version;

      const fromCoords: Coordinate =
        routeChanged || !rendered ? [rider.lat, rider.lon] : rendered.coords;
      const fromBearing = routeChanged || !rendered ? rider.bearing : rendered.bearing;

      tweensRef.current.set(rider.rider_id, {
        routeVersion: rider.route_version,
        fromCoords,
        toCoords: [rider.lat, rider.lon],
        fromBearing,
        toBearing: rider.bearing,
        startTimeMs: now,
      });
    }

    let rafId = 0;
    const step = (frameTime: number): void => {
      const nextPositions: Record<string, AnimatedRiderPosition> = {};
      let allDone = true;

      for (const [riderId, tween] of tweensRef.current.entries()) {
        const t = Math.min(1, Math.max(0, (frameTime - tween.startTimeMs) / ANIMATION_DURATION_MS));
        if (t < 1) {
          allDone = false;
        }
        nextPositions[riderId] = {
          riderId,
          coords: interpolateCoordinate(tween.fromCoords, tween.toCoords, t),
          bearing: shortestAngleLerp(tween.fromBearing, tween.toBearing, t),
        };
      }

      latestRenderedRef.current = nextPositions;
      setPositions(nextPositions);

      if (!allDone) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [riders, shouldSnap]);

  return shouldSnap ? snapToAuthoritative(riders) : positions;
}

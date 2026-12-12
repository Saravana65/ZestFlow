import type { Coordinate, OrderSnapshot, RiderSnapshot } from '../../types/simulation';

export const DEFAULT_CAMPUS_CENTER: Coordinate = [17.5185, 78.6305];

export type TrafficLevel = 'normal' | 'moderate' | 'heavy';

export interface TrafficClassification {
  level: TrafficLevel;
  color: string;
  label: string;
}

export interface RouteSegment {
  key: string;
  riderId: string;
  routeVersion: number;
  segmentIndex: number;
  positions: [Coordinate, Coordinate];
  multiplier: number;
  classification: TrafficClassification;
}

export interface LocationPin {
  key: string;
  coords: Coordinate;
  label: string;
  orderIds: string[];
}

export function classifyTrafficMultiplier(multiplier: number): TrafficClassification {
  if (multiplier >= 3.0) {
    return { level: 'heavy', color: '#DC2626', label: 'Heavy traffic' };
  }
  if (multiplier >= 1.5) {
    return { level: 'moderate', color: '#F59E0B', label: 'Moderate traffic' };
  }
  return { level: 'normal', color: '#16A34A', label: 'Normal traffic' };
}

export function buildRouteSegments(rider: RiderSnapshot): RouteSegment[] {
  if (rider.state === 'IDLE' || rider.route_coords.length < 2) {
    return [];
  }

  const segments: RouteSegment[] = [];
  for (let i = 0; i < rider.route_coords.length - 1; i += 1) {
    const start = rider.route_coords[i];
    const end = rider.route_coords[i + 1];
    if (!start || !end) {
      continue;
    }
    const multiplier = rider.segment_traffic_multipliers[i] ?? 1.0;
    segments.push({
      key: `${rider.rider_id}-v${String(rider.route_version)}-seg${String(i)}`,
      riderId: rider.rider_id,
      routeVersion: rider.route_version,
      segmentIndex: i,
      positions: [start, end],
      multiplier,
      classification: classifyTrafficMultiplier(multiplier),
    });
  }
  return segments;
}

export function interpolateCoordinate(from: Coordinate, to: Coordinate, t: number): Coordinate {
  const clamped = Math.max(0, Math.min(1, t));
  return [from[0] + (to[0] - from[0]) * clamped, from[1] + (to[1] - from[1]) * clamped];
}

export function shortestAngleLerp(fromDeg: number, toDeg: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  const result = (((fromDeg + diff * clamped) % 360) + 360) % 360;
  return result >= 360 ? 0 : result;
}

function coordKey(coords: Coordinate): string {
  return `${coords[0].toFixed(5)},${coords[1].toFixed(5)}`;
}

export function deduplicateLocationMarkers(orders: OrderSnapshot[]): {
  restaurants: LocationPin[];
  destinations: LocationPin[];
} {
  const restaurantMap = new Map<string, LocationPin>();
  const destinationMap = new Map<string, LocationPin>();

  for (const order of orders) {
    const rKey = coordKey(order.restaurant_coords);
    const existingRest = restaurantMap.get(rKey);
    if (existingRest) {
      if (!existingRest.orderIds.includes(order.order_id)) {
        existingRest.orderIds.push(order.order_id);
      }
    } else {
      restaurantMap.set(rKey, {
        key: `rest-${rKey}`,
        coords: order.restaurant_coords,
        label: order.restaurant,
        orderIds: [order.order_id],
      });
    }

    const dKey = coordKey(order.drop_coords);
    const existingDest = destinationMap.get(dKey);
    if (existingDest) {
      if (!existingDest.orderIds.includes(order.order_id)) {
        existingDest.orderIds.push(order.order_id);
      }
    } else {
      destinationMap.set(dKey, {
        key: `dest-${dKey}`,
        coords: order.drop_coords,
        label: order.location,
        orderIds: [order.order_id],
      });
    }
  }

  return {
    restaurants: Array.from(restaurantMap.values()),
    destinations: Array.from(destinationMap.values()),
  };
}

export function collectRelevantCoordinates(
  riders: RiderSnapshot[],
  orders: OrderSnapshot[],
): Coordinate[] {
  const coords: Coordinate[] = [];

  for (const rider of riders) {
    coords.push([rider.lat, rider.lon]);
    for (const pt of rider.route_coords) {
      coords.push(pt);
    }
  }

  for (const order of orders) {
    coords.push(order.restaurant_coords);
    coords.push(order.drop_coords);
  }

  return coords;
}

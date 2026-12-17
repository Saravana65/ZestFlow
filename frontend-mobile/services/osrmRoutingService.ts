import {
  GeoCoordinate,
  GeographicRouteGeometry,
  GeographicRouteStop,
} from '@/models';

interface CachedOsrmRoute {
  coordinates: GeoCoordinate[];
  distanceMeters: number;
  fetchedAtMs: number;
}

const routeCache = new Map<string, CachedOsrmRoute>();
const inFlightRequests = new Map<string, Promise<CachedOsrmRoute | null>>();
let lastNetworkRequestMs = 0;

const MIN_REQUEST_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 10 * 60 * 1000;

function buildCacheKey(stops: GeographicRouteStop[]): string {
  return stops
    .map((s) => `${s.coordinate.latitude.toFixed(4)},${s.coordinate.longitude.toFixed(4)}`)
    .join(';');
}

function splitRouteByProgress(
  coordinates: GeoCoordinate[],
  progressRatio: number,
  stops: GeographicRouteStop[],
  distanceMeters: number,
  routeId: string,
): GeographicRouteGeometry {
  const clamped = Math.max(0, Math.min(1, progressRatio));
  const splitIndex = Math.max(
    1,
    Math.min(coordinates.length - 1, Math.floor(clamped * (coordinates.length - 1))),
  );
  const completedCoordinates = coordinates.slice(0, splitIndex + 1);
  const activeCoordinates = coordinates.slice(splitIndex);

  return {
    routeId,
    provider: 'osrm_public',
    activeCoordinates: activeCoordinates.length >= 2 ? activeCoordinates : coordinates,
    completedCoordinates: completedCoordinates.length >= 2 ? completedCoordinates : [],
    stops,
    totalDistanceMeters: Math.round(distanceMeters),
    remainingDistanceMeters: Math.round(distanceMeters * (1 - clamped)),
    isSimulatedOnRoads: true,
  };
}

/**
 * Fetches real road-route geometry from OSRM (router.project-osrm.org) with
 * in-memory caching, request deduplication, rate limiting, and timeout.
 * Never fabricates straight-line routes when OSRM is unavailable.
 */
export async function fetchOsrmRoadRoute(
  stops: GeographicRouteStop[],
  progressRatio: number,
  signal?: AbortSignal,
): Promise<GeographicRouteGeometry | null> {
  if (stops.length < 2) return null;

  const key = buildCacheKey(stops);
  const now = Date.now();
  const cached = routeCache.get(key);
  if (cached && now - cached.fetchedAtMs < CACHE_TTL_MS) {
    return splitRouteByProgress(
      cached.coordinates,
      progressRatio,
      stops,
      cached.distanceMeters,
      `osrm-${key}`,
    );
  }

  let pending = inFlightRequests.get(key);
  if (!pending) {
    if (now - lastNetworkRequestMs < MIN_REQUEST_INTERVAL_MS) {
      return null;
    }
    lastNetworkRequestMs = now;

    const coordPath = stops
      .map((s) => `${s.coordinate.longitude},${s.coordinate.latitude}`)
      .join(';');
    const baseUrl =
      process.env.EXPO_PUBLIC_OSRM_BASE_URL?.trim() || 'https://router.project-osrm.org';
    const url = `${baseUrl.replace(/\/$/, '')}/route/v1/driving/${coordPath}?overview=full&geometries=geojson`;

    pending = (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const onAbort = () => controller.abort();
      signal?.addEventListener('abort', onAbort);

      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        const json = (await res.json()) as {
          code?: string;
          routes?: Array<{
            distance?: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };
        const route = json.routes?.[0];
        const rawCoords = route?.geometry?.coordinates;
        if (!rawCoords || rawCoords.length < 2) return null;

        const coordinates: GeoCoordinate[] = rawCoords.map(([lng, lat]) => ({
          latitude: lat,
          longitude: lng,
        }));
        const entry: CachedOsrmRoute = {
          coordinates,
          distanceMeters: typeof route?.distance === 'number' ? route.distance : 0,
          fetchedAtMs: Date.now(),
        };
        routeCache.set(key, entry);
        return entry;
      } catch {
        return null;
      } finally {
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', onAbort);
        inFlightRequests.delete(key);
      }
    })();

    inFlightRequests.set(key, pending);
  }

  const resolved = await pending;
  if (!resolved) return null;

  return splitRouteByProgress(
    resolved.coordinates,
    progressRatio,
    stops,
    resolved.distanceMeters,
    `osrm-${key}`,
  );
}

export function clearOsrmRouteCache(): void {
  routeCache.clear();
  inFlightRequests.clear();
  lastNetworkRequestMs = 0;
}

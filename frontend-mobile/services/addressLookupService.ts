import { publicDemo } from '@/services/publicDemo';
import { GeoCoordinate } from '@/models';

export interface AddressCandidate {
  id: string;
  title: string;
  subtitle: string;
  coordinate?: GeoCoordinate;
  placeId?: string;
  source: 'google_places' | 'backend_proxy';
}

export interface AddressSearchResponse {
  provider: 'google_places' | 'backend_proxy' | 'unavailable';
  results: AddressCandidate[];
  reason?: string;
}

export interface ReverseGeocodeResponse {
  status: 'ok' | 'unavailable' | 'error';
  formattedAddress?: string;
  streetOrArea?: string;
  postalCode?: string;
  reason?: string;
}

export function isValidGeoCoordinate(coord: GeoCoordinate | null | undefined): coord is GeoCoordinate {
  if (!coord) return false;
  return (
    Number.isFinite(coord.latitude) &&
    Number.isFinite(coord.longitude) &&
    coord.latitude >= -90 &&
    coord.latitude <= 90 &&
    coord.longitude >= -180 &&
    coord.longitude <= 180
  );
}

export function createPlacesSessionToken(): string {
  return `zf-places-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Searches real addresses using approved Google Places JS SDK (web) or Phase 17G backend proxy.
 * Never fabricates results when external credentials/services are unavailable.
 */
export async function searchRealAddresses(
  query: string,
  sessionToken: string,
  signal?: AbortSignal,
): Promise<AddressSearchResponse> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { provider: 'unavailable', results: [] };
  }

  const backendUrl = publicDemo ? undefined : process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL?.trim();
  if (backendUrl) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetch(
        `${backendUrl.replace(/\/$/, '')}/api/locations/autocomplete?q=${encodeURIComponent(trimmed)}&session=${encodeURIComponent(sessionToken)}`,
        { signal: controller.signal },
      );
      if (!res.ok) {
        return {
          provider: 'unavailable',
          results: [],
          reason: `Backend address search returned HTTP ${res.status}.`,
        };
      }
      const data = (await res.json()) as { results?: AddressCandidate[] };
      return {
        provider: 'backend_proxy',
        results: Array.isArray(data.results) ? data.results : [],
      };
    } catch {
      return {
        provider: 'unavailable',
        results: [],
        reason: 'Backend address search timed out or was cancelled.',
      };
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  const win = typeof window !== 'undefined'
    ? (window as unknown as {
        google?: {
          maps?: {
            places?: {
              AutocompleteService?: new () => {
                getPlacePredictions: (
                  req: { input: string },
                  cb: (
                    predictions: Array<{
                      place_id: string;
                      description: string;
                      structured_formatting?: {
                        main_text?: string;
                        secondary_text?: string;
                      };
                    }> | null,
                    status: string,
                  ) => void,
                ) => void;
              };
            };
          };
        };
      })
    : undefined;

  const AutocompleteService = win?.google?.maps?.places?.AutocompleteService;
  if (AutocompleteService) {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve({ provider: 'unavailable', results: [], reason: 'Cancelled' });
        return;
      }
      const service = new AutocompleteService();
      service.getPlacePredictions({ input: trimmed }, (predictions, status) => {
        if (status !== 'OK' || !predictions) {
          resolve({
            provider: 'google_places',
            results: [],
            reason: status === 'ZERO_RESULTS' ? undefined : `Places status: ${status}`,
          });
          return;
        }
        resolve({
          provider: 'google_places',
          results: predictions.slice(0, 6).map((p) => ({
            id: p.place_id,
            placeId: p.place_id,
            title: p.structured_formatting?.main_text ?? p.description,
            subtitle: p.structured_formatting?.secondary_text ?? p.description,
            source: 'google_places',
          })),
        });
      });
    });
  }

  return {
    provider: 'unavailable',
    results: [],
    reason:
      'Live Places Autocomplete requires Google Maps credentials or Phase 17G backend proxy. Using manual campus directory.',
  };
}

/**
 * Reverse geocodes a coordinate via approved Google Maps Geocoder JS SDK or Phase 17G backend proxy.
 * Never invents street names when services are unconfigured.
 */
export async function reverseGeocodeCoordinate(
  coord: GeoCoordinate,
  signal?: AbortSignal,
): Promise<ReverseGeocodeResponse> {
  if (!isValidGeoCoordinate(coord)) {
    return { status: 'error', reason: 'Invalid geographic coordinates.' };
  }

  const backendUrl = publicDemo ? undefined : process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL?.trim();
  if (backendUrl) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const onAbort = () => controller.abort();
    signal?.addEventListener('abort', onAbort);
    try {
      const res = await fetch(
        `${backendUrl.replace(/\/$/, '')}/api/locations/reverse-geocode?lat=${coord.latitude}&lng=${coord.longitude}`,
        { signal: controller.signal },
      );
      if (!res.ok) {
        return {
          status: 'unavailable',
          reason: `Reverse geocoding returned HTTP ${res.status}.`,
        };
      }
      const data = (await res.json()) as ReverseGeocodeResponse;
      return { ...data, status: 'ok' };
    } catch {
      return {
        status: 'unavailable',
        reason: 'Reverse geocoding request failed or timed out.',
      };
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  const win = typeof window !== 'undefined'
    ? (window as unknown as {
        google?: {
          maps?: {
            Geocoder?: new () => {
              geocode: (
                req: { location: { lat: number; lng: number } },
                cb: (
                  results: Array<{
                    formatted_address?: string;
                    address_components?: Array<{
                      long_name: string;
                      types: string[];
                    }>;
                  }> | null,
                  status: string,
                ) => void,
              ) => void;
            };
          };
        };
      })
    : undefined;

  const Geocoder = win?.google?.maps?.Geocoder;
  if (Geocoder) {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve({ status: 'unavailable', reason: 'Cancelled' });
        return;
      }
      const geocoder = new Geocoder();
      geocoder.geocode(
        { location: { lat: coord.latitude, lng: coord.longitude } },
        (results, status) => {
          if (status !== 'OK' || !results?.[0]) {
            resolve({
              status: 'unavailable',
              reason: `Geocoding unavailable (${status}).`,
            });
            return;
          }
          const first = results[0];
          const postal = first.address_components?.find((c) =>
            c.types.includes('postal_code'),
          )?.long_name;
          resolve({
            status: 'ok',
            formattedAddress: first.formatted_address,
            postalCode: postal,
          });
        },
      );
    });
  }

  return {
    status: 'unavailable',
    reason: 'Reverse geocoding unavailable without Google Maps Geocoding/Places configuration.',
  };
}

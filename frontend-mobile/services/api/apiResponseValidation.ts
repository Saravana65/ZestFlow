import { BackendApiError } from './apiErrors';
import {
  BackendCampusLocationsResponse,
  BackendCategoriesListResponse,
  BackendHealthResponse,
  BackendRestaurantDetailResponse,
  BackendRestaurantMenuResponse,
  BackendRestaurantsListResponse,
  BackendSearchResponse,
} from './apiTypes';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateHealthResponse(data: unknown): BackendHealthResponse {
  if (
    !isRecord(data) ||
    typeof data.status !== 'string' ||
    typeof data.running !== 'boolean' ||
    typeof data.demo_mode !== 'boolean' ||
    typeof data.sim_time !== 'string' ||
    typeof data.active_algorithm !== 'string' ||
    typeof data.active_orders !== 'number' ||
    typeof data.riders !== 'number'
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Received an unexpected health response from the server.',
    );
  }
  return data as unknown as BackendHealthResponse;
}

export function validateRestaurantsListResponse(data: unknown): BackendRestaurantsListResponse {
  if (
    !isRecord(data) ||
    !Array.isArray(data.restaurants) ||
    typeof data.total !== 'number'
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid restaurant list received from the backend.',
    );
  }
  return data as unknown as BackendRestaurantsListResponse;
}

export function validateRestaurantDetailResponse(data: unknown): BackendRestaurantDetailResponse {
  if (
    !isRecord(data) ||
    !isRecord(data.restaurant) ||
    !Array.isArray(data.menu) ||
    !isRecord(data.pulse)
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid restaurant details received from the backend.',
    );
  }
  return data as unknown as BackendRestaurantDetailResponse;
}

export function validateRestaurantMenuResponse(data: unknown): BackendRestaurantMenuResponse {
  if (
    !isRecord(data) ||
    typeof data.restaurant_id !== 'string' ||
    !Array.isArray(data.items)
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid restaurant menu received from the backend.',
    );
  }
  return data as unknown as BackendRestaurantMenuResponse;
}

export function validateCampusLocationsResponse(data: unknown): BackendCampusLocationsResponse {
  if (
    !isRecord(data) ||
    !Array.isArray(data.locations) ||
    typeof data.total !== 'number'
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid campus locations received from the backend.',
    );
  }
  return data as unknown as BackendCampusLocationsResponse;
}

export function validateCategoriesListResponse(data: unknown): BackendCategoriesListResponse {
  if (!isRecord(data) || !Array.isArray(data.categories)) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid categories received from the backend.',
    );
  }
  return data as unknown as BackendCategoriesListResponse;
}

export function validateSearchResponse(data: unknown): BackendSearchResponse {
  if (
    !isRecord(data) ||
    !Array.isArray(data.restaurants) ||
    !Array.isArray(data.items)
  ) {
    throw new BackendApiError(
      'INVALID_RESPONSE',
      'Invalid search results received from the backend.',
    );
  }
  return data as unknown as BackendSearchResponse;
}

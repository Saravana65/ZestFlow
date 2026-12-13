import type { z } from 'zod';
import {
  CreateReviewResponseSchema,
  OrderReviewEligibilitySchema,
  ReviewListResponseSchema,
  ReviewSummaryResponseSchema,
  type CreateReviewRequest,
  type CreateReviewResponse,
  type OrderReviewEligibility,
  type ReviewListResponse,
  type ReviewSentimentFilter,
  type ReviewSort,
  type ReviewSummaryResponse,
} from '../schemas/reviews';
import { CUSTOMER_SESSION_HEADER, getCustomerSessionId } from '../utils/customerSession';
import {
  CampusLocationsResponseSchema,
  CategoriesListResponseSchema,
  EligiblePoolingResponseSchema,
  OrderDetailViewSchema,
  OrderListResponseSchema,
  RestaurantDetailResponseSchema,
  RestaurantMenuResponseSchema,
  RestaurantPulseResponseSchema,
  RestaurantsListResponseSchema,
  ScheduleEstimateResponseSchema,
  SearchResponseSchema,
} from '../schemas/catalogue';
import {
  EnvironmentStatusResponseSchema,
  HealthResponseSchema,
  SimulationControlResponseSchema,
  WeatherEndpointResponseSchema,
} from '../schemas/environment';
import {
  CancelOrderResponseSchema,
  ChaosResponseSchema,
  CreateOrderResponseSchema,
  SpawnPoolOrderResponseSchema,
} from '../schemas/simulation';
import type {
  EnvironmentStatusResponse,
  HealthResponse,
  SimulationControlResponse,
  WeatherEndpointResponse,
} from '../types/environment';
import type {
  CampusLocationsResponse,
  CategoriesListResponse,
  DietaryType,
  EligiblePoolingResponse,
  OrderDetailView,
  OrderListResponse,
  RestaurantDetailResponse,
  RestaurantMenuResponse,
  RestaurantPulseResponse,
  RestaurantsListResponse,
  ScheduleEstimateRequest,
  ScheduleEstimateResponse,
  SearchResponse,
} from '../types/catalogue';
import type {
  ChaosResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  KitchenDelayChaosRequest,
  OrderState,
  SpawnPoolOrderResponse,
  TrafficChaosRequest,
} from '../types/simulation';
import { env } from './env';

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_RESPONSE';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;

  public constructor(code: ApiErrorCode, status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  baseUrl?: string;
  headers?: Record<string, string>;
}

const DEFAULT_TIMEOUT_MS = 8000;

function extractErrorDetail(body: unknown, fallback: string): string {
  if (typeof body === 'object' && body !== null && 'detail' in body) {
    const detail = body.detail;
    if (typeof detail === 'string' && detail.length > 0) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: unknown } | undefined;
      if (first && typeof first.msg === 'string') {
        return first.msg;
      }
    }
  }
  return fallback;
}

function classifyHttpError(status: number): ApiErrorCode {
  if (status === 404) {
    return 'NOT_FOUND';
  }
  if (status === 409) {
    return 'CONFLICT';
  }
  if (status === 422) {
    return 'VALIDATION_ERROR';
  }
  return 'HTTP_ERROR';
}

async function requestJson<TResponse>(
  method: 'GET' | 'POST',
  path: string,
  responseSchema: z.ZodType<TResponse>,
  payload?: unknown,
  options: RequestOptions = {},
): Promise<TResponse> {
  const baseUrl = (options.baseUrl ?? env.VITE_API_BASE_URL).replace(/\/$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();

  const onExternalAbort = (): void => {
    controller.abort(options.signal?.reason ?? 'external-abort');
  };

  if (options.signal) {
    if (options.signal.aborted) {
      throw new ApiError('ABORTED', 0, 'Request was aborted');
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    controller.abort('timeout');
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
      ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted && controller.signal.reason === 'timeout') {
      throw new ApiError('TIMEOUT', 0, `Request to ${path} timed out after ${String(timeoutMs)}ms`);
    }
    if (controller.signal.aborted) {
      throw new ApiError('ABORTED', 0, `Request to ${path} was aborted`);
    }
    const reason = error instanceof Error ? error.message : 'Network request failed';
    throw new ApiError('NETWORK_ERROR', 0, reason);
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }

  let parsedBody: unknown;
  try {
    parsedBody = (await response.json()) as unknown;
  } catch {
    if (!response.ok) {
      throw new ApiError(
        classifyHttpError(response.status),
        response.status,
        `HTTP ${String(response.status)} from ${path}`,
      );
    }
    throw new ApiError('INVALID_RESPONSE', response.status, `Invalid JSON response from ${path}`);
  }

  if (!response.ok) {
    const detail = extractErrorDetail(parsedBody, `HTTP ${String(response.status)} from ${path}`);
    throw new ApiError(classifyHttpError(response.status), response.status, detail);
  }

  const validated = responseSchema.safeParse(parsedBody);
  if (!validated.success) {
    throw new ApiError(
      'INVALID_RESPONSE',
      response.status,
      validated.error.issues[0]?.message ?? `Response from ${path} failed schema validation`,
    );
  }

  return validated.data;
}

function buildQuery(params: Record<string, string | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function createOrder(
  payload: CreateOrderRequest,
  options?: RequestOptions,
): Promise<CreateOrderResponse> {
  return requestJson('POST', '/orders/create', CreateOrderResponseSchema, payload, {
    ...options,
    headers: {
      [CUSTOMER_SESSION_HEADER]: getCustomerSessionId(),
      ...(options?.headers ?? {}),
    },
  });
}

export function injectTraffic(
  payload: TrafficChaosRequest,
  options?: RequestOptions,
): Promise<ChaosResponse> {
  return requestJson('POST', '/chaos/traffic', ChaosResponseSchema, payload, options);
}

export function injectKitchenDelay(
  payload: KitchenDelayChaosRequest,
  options?: RequestOptions,
): Promise<ChaosResponse> {
  return requestJson('POST', '/chaos/kitchen-delay', ChaosResponseSchema, payload, options);
}

export function spawnPoolOrder(
  payload: CreateOrderRequest,
  options?: RequestOptions,
): Promise<SpawnPoolOrderResponse> {
  return requestJson(
    'POST',
    '/chaos/spawn-pool-order',
    SpawnPoolOrderResponseSchema,
    payload,
    options,
  );
}

export function fetchRestaurants(
  params: { cuisine?: string; availableOnly?: boolean; includeDemoPulse?: boolean } = {},
  options?: RequestOptions,
): Promise<RestaurantsListResponse> {
  const qs = buildQuery({
    cuisine: params.cuisine,
    available_only: params.availableOnly,
    include_demo_pulse: params.includeDemoPulse,
  });
  return requestJson('GET', `/restaurants${qs}`, RestaurantsListResponseSchema, undefined, options);
}

export function fetchRestaurantDetail(
  restaurantId: string,
  params: { includeDemoPulse?: boolean } = {},
  options?: RequestOptions,
): Promise<RestaurantDetailResponse> {
  const qs = buildQuery({ include_demo_pulse: params.includeDemoPulse });
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}${qs}`,
    RestaurantDetailResponseSchema,
    undefined,
    options,
  );
}

export function fetchRestaurantMenu(
  restaurantId: string,
  params: { category?: string; dietaryType?: DietaryType; availableOnly?: boolean } = {},
  options?: RequestOptions,
): Promise<RestaurantMenuResponse> {
  const qs = buildQuery({
    category: params.category,
    dietary_type: params.dietaryType,
    available_only: params.availableOnly,
  });
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/menu${qs}`,
    RestaurantMenuResponseSchema,
    undefined,
    options,
  );
}

export function fetchCategories(
  params: { availableOnly?: boolean } = {},
  options?: RequestOptions,
): Promise<CategoriesListResponse> {
  const qs = buildQuery({ available_only: params.availableOnly });
  return requestJson('GET', `/categories${qs}`, CategoriesListResponseSchema, undefined, options);
}

export function searchCatalogue(
  params: { q: string; cuisine?: string; category?: string; availableOnly?: boolean },
  options?: RequestOptions,
): Promise<SearchResponse> {
  const qs = buildQuery({
    q: params.q,
    cuisine: params.cuisine,
    category: params.category,
    available_only: params.availableOnly,
  });
  return requestJson('GET', `/search${qs}`, SearchResponseSchema, undefined, options);
}

export function fetchLocations(
  params: { zoneId?: string } = {},
  options?: RequestOptions,
): Promise<CampusLocationsResponse> {
  const qs = buildQuery({ zone_id: params.zoneId });
  return requestJson('GET', `/locations${qs}`, CampusLocationsResponseSchema, undefined, options);
}

export function fetchOrders(
  params: { statusGroup?: 'all' | 'active' | 'scheduled' | 'completed'; state?: OrderState } = {},
  options?: RequestOptions,
): Promise<OrderListResponse> {
  const qs = buildQuery({
    status_group: params.statusGroup,
    state: params.state,
  });
  return requestJson('GET', `/orders${qs}`, OrderListResponseSchema, undefined, options);
}

export function fetchOrderDetail(
  orderId: string,
  options?: RequestOptions,
): Promise<OrderDetailView> {
  return requestJson(
    'GET',
    `/orders/${encodeURIComponent(orderId)}`,
    OrderDetailViewSchema,
    undefined,
    options,
  );
}

export function fetchRestaurantPulse(
  restaurantId: string,
  params: { includeDemo?: boolean } = {},
  options?: RequestOptions,
): Promise<RestaurantPulseResponse> {
  const qs = buildQuery({ include_demo: params.includeDemo });
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/pulse${qs}`,
    RestaurantPulseResponseSchema,
    undefined,
    options,
  );
}

export function fetchPoolingEligible(
  params: { restaurantId?: string; locationId?: string } = {},
  options?: RequestOptions,
): Promise<EligiblePoolingResponse> {
  const qs = buildQuery({
    restaurant_id: params.restaurantId,
    location_id: params.locationId,
  });
  return requestJson(
    'GET',
    `/pooling/eligible${qs}`,
    EligiblePoolingResponseSchema,
    undefined,
    options,
  );
}

export function estimateSchedule(
  payload: ScheduleEstimateRequest,
  options?: RequestOptions,
): Promise<ScheduleEstimateResponse> {
  return requestJson(
    'POST',
    '/scheduling/estimate',
    ScheduleEstimateResponseSchema,
    payload,
    options,
  );
}

export function cancelOrder(
  orderId: string,
  options?: RequestOptions,
): Promise<z.infer<typeof CancelOrderResponseSchema>> {
  return requestJson(
    'POST',
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    CancelOrderResponseSchema,
    undefined,
    {
      ...options,
      headers: {
        ...(options?.headers ?? {}),
        [CUSTOMER_SESSION_HEADER]: getCustomerSessionId(),
      },
    },
  );
}

export function fetchHealth(options?: RequestOptions): Promise<HealthResponse> {
  return requestJson('GET', '/health', HealthResponseSchema, undefined, options);
}

export function startSimulation(options?: RequestOptions): Promise<SimulationControlResponse> {
  return requestJson('POST', '/simulation/start', SimulationControlResponseSchema, {}, options);
}

export function pauseSimulation(options?: RequestOptions): Promise<SimulationControlResponse> {
  return requestJson('POST', '/simulation/pause', SimulationControlResponseSchema, {}, options);
}

export function resetSimulation(options?: RequestOptions): Promise<SimulationControlResponse> {
  return requestJson('POST', '/simulation/reset', SimulationControlResponseSchema, {}, options);
}

export function fetchEnvironmentStatus(
  options?: RequestOptions,
): Promise<EnvironmentStatusResponse> {
  return requestJson(
    'GET',
    '/environment/status',
    EnvironmentStatusResponseSchema,
    undefined,
    options,
  );
}

export function fetchWeather(
  lat: number,
  lon: number,
  options?: RequestOptions,
): Promise<WeatherEndpointResponse> {
  const qs = buildQuery({ lat: String(lat), lon: String(lon) });
  return requestJson(
    'GET',
    `/environment/weather${qs}`,
    WeatherEndpointResponseSchema,
    undefined,
    options,
  );
}

export interface ReviewQueryParams {
  sort?: ReviewSort;
  rating?: number;
  sentiment?: ReviewSentimentFilter;
  window_hours?: number;
  review_scope?: 'RESTAURANT' | 'FOOD_ITEM';
  verified_only?: boolean;
  include_demo?: boolean;
  limit?: number;
  offset?: number;
}

function buildReviewQuery(params?: ReviewQueryParams): string {
  return buildQuery({
    sort: params?.sort ?? 'latest',
    rating: params?.rating !== undefined ? String(params.rating) : undefined,
    sentiment: params?.sentiment,
    window_hours: params?.window_hours !== undefined ? String(params.window_hours) : undefined,
    review_scope: params?.review_scope,
    verified_only: String(params?.verified_only ?? true),
    include_demo: String(params?.include_demo ?? false),
    limit: params?.limit !== undefined ? String(params.limit) : undefined,
    offset: params?.offset !== undefined ? String(params.offset) : undefined,
  });
}

export function fetchOrderReviewEligibility(
  orderId: string,
  options?: RequestOptions,
): Promise<OrderReviewEligibility> {
  return requestJson(
    'GET',
    `/orders/${encodeURIComponent(orderId)}/review-eligibility`,
    OrderReviewEligibilitySchema,
    undefined,
    {
      ...options,
      headers: {
        [CUSTOMER_SESSION_HEADER]: getCustomerSessionId(),
        ...(options?.headers ?? {}),
      },
    },
  );
}

export function submitOrderReview(
  orderId: string,
  payload: CreateReviewRequest,
  options?: RequestOptions,
): Promise<CreateReviewResponse> {
  return requestJson(
    'POST',
    `/orders/${encodeURIComponent(orderId)}/reviews`,
    CreateReviewResponseSchema,
    payload,
    {
      ...options,
      headers: {
        [CUSTOMER_SESSION_HEADER]: getCustomerSessionId(),
        ...(options?.headers ?? {}),
      },
    },
  );
}

export function fetchRestaurantReviews(
  restaurantId: string,
  params?: ReviewQueryParams,
  options?: RequestOptions,
): Promise<ReviewListResponse> {
  const qs = buildReviewQuery(params);
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/reviews${qs}`,
    ReviewListResponseSchema,
    undefined,
    options,
  );
}

export function fetchRestaurantReviewSummary(
  restaurantId: string,
  params?: Pick<ReviewQueryParams, 'include_demo' | 'verified_only' | 'window_hours'>,
  options?: RequestOptions,
): Promise<ReviewSummaryResponse> {
  const qs = buildQuery({
    include_demo: String(params?.include_demo ?? false),
    verified_only: String(params?.verified_only ?? true),
    window_hours: params?.window_hours !== undefined ? String(params.window_hours) : undefined,
  });
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/reviews/summary${qs}`,
    ReviewSummaryResponseSchema,
    undefined,
    options,
  );
}

export function fetchFoodItemReviews(
  restaurantId: string,
  menuItemId: string,
  params?: ReviewQueryParams,
  options?: RequestOptions,
): Promise<ReviewListResponse> {
  const qs = buildReviewQuery(params);
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/menu/${encodeURIComponent(menuItemId)}/reviews${qs}`,
    ReviewListResponseSchema,
    undefined,
    options,
  );
}

export function fetchFoodItemReviewSummary(
  restaurantId: string,
  menuItemId: string,
  params?: Pick<ReviewQueryParams, 'include_demo' | 'verified_only' | 'window_hours'>,
  options?: RequestOptions,
): Promise<ReviewSummaryResponse> {
  const qs = buildQuery({
    include_demo: String(params?.include_demo ?? false),
    verified_only: String(params?.verified_only ?? true),
    window_hours: params?.window_hours !== undefined ? String(params.window_hours) : undefined,
  });
  return requestJson(
    'GET',
    `/restaurants/${encodeURIComponent(restaurantId)}/menu/${encodeURIComponent(menuItemId)}/reviews/summary${qs}`,
    ReviewSummaryResponseSchema,
    undefined,
    options,
  );
}

import type { z } from 'zod';
import {
  ChaosResponseSchema,
  CreateOrderResponseSchema,
  SpawnPoolOrderResponseSchema,
} from '../schemas/simulation';
import type {
  ChaosResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  KitchenDelayChaosRequest,
  SpawnPoolOrderResponse,
  TrafficChaosRequest,
} from '../types/simulation';
import { env } from './env';

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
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
}

const DEFAULT_TIMEOUT_MS = 8000;

function extractErrorDetail(body: unknown, fallback: string): string {
  if (typeof body === 'object' && body !== null && 'detail' in body) {
    const detail = body.detail;
    if (typeof detail === 'string' && detail.length > 0) {
      return detail;
    }
  }
  return fallback;
}

function classifyHttpError(status: number): ApiErrorCode {
  if (status === 409) {
    return 'CONFLICT';
  }
  if (status === 422) {
    return 'VALIDATION_ERROR';
  }
  return 'HTTP_ERROR';
}

async function postJson<TResponse>(
  path: string,
  payload: unknown,
  responseSchema: z.ZodType<TResponse>,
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
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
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

export function createOrder(
  payload: CreateOrderRequest,
  options?: RequestOptions,
): Promise<CreateOrderResponse> {
  return postJson('/orders/create', payload, CreateOrderResponseSchema, options);
}

export function injectTraffic(
  payload: TrafficChaosRequest,
  options?: RequestOptions,
): Promise<ChaosResponse> {
  return postJson('/chaos/traffic', payload, ChaosResponseSchema, options);
}

export function injectKitchenDelay(
  payload: KitchenDelayChaosRequest,
  options?: RequestOptions,
): Promise<ChaosResponse> {
  return postJson('/chaos/kitchen-delay', payload, ChaosResponseSchema, options);
}

export function spawnPoolOrder(
  payload: CreateOrderRequest,
  options?: RequestOptions,
): Promise<SpawnPoolOrderResponse> {
  return postJson('/chaos/spawn-pool-order', payload, SpawnPoolOrderResponseSchema, options);
}

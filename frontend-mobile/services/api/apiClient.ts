import { hostedWeb } from '@/services/publicDemo';
import {
  CUSTOMER_SESSION_HEADER,
  getConnectedCustomerSessionId,
} from '@/services/session/customerSessionService';

import { getBackendApiConfig } from './apiConfig';
import {
  BackendApiError,
  normalizeHttpError,
  normalizeUnknownFetchError,
} from './apiErrors';
import { DEFAULT_REQUEST_TIMEOUT_MS, fetchWithTimeout } from './requestTimeout';

export interface ApiRequestOptions<T> {
  customer?: boolean;
  token?: string;
  key?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  maxRetries?: number;
  includeSessionHeader?: boolean;
  validate?: (data: unknown) => T;
  baseUrlOverride?: string;
}

const inFlightGetRequests = new Map<string, Promise<unknown>>();

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new BackendApiError('ABORTED', 'Request was cancelled.'));
      return;
    }
    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(id);
      reject(new BackendApiError('ABORTED', 'Request was cancelled.'));
    };
    signal?.addEventListener('abort', onAbort);
  });
}

async function executeJsonRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body: unknown,
  options: ApiRequestOptions<T> = {},
): Promise<T> {
  const cfg = getBackendApiConfig(
    options.baseUrlOverride ? { backendUrl: options.baseUrlOverride } : undefined,
  );
  if (!cfg.isValid) {
    throw new BackendApiError(
      'INVALID_REQUEST',
      cfg.validationReason ?? 'Invalid backend URL configuration.',
    );
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  // Keep the strict HttpOnly checkout cookie first-party through the Vercel rewrite.
  const url = hostedWeb && options.customer && normalizedPath.startsWith('/v1/customer/')
    ? normalizedPath : `${cfg.baseUrl}${normalizedPath}`;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  // Never retry non-idempotent POST mutations automatically
  const maxRetries = method === 'GET' ? Math.min(2, options.maxRetries ?? 1) : 0;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }
  if (options.includeSessionHeader !== false) {
    headers[CUSTOMER_SESSION_HEADER] = await getConnectedCustomerSessionId();
  }

  if(options.token) headers.Authorization = 'Bearer ' + options.token;
  if(options.key) headers['Idempotency-Key'] = options.key;
  let lastError: BackendApiError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchWithTimeout(
        url,
        {
          credentials: options.customer ? 'include' : 'omit',
          method,
          headers,
          body: method === 'POST' && body !== undefined ? JSON.stringify(body) : undefined,
        },
        timeoutMs,
        options.signal,
      );

      if (!response.ok) {
        const httpErr = normalizeHttpError(
          response.status,
          response.headers.get('retry-after'),
        );
        if (method === 'GET' && attempt < maxRetries && httpErr.isRetryableRead) {
          lastError = httpErr;
          const backoffMs =
            httpErr.retryAfterSeconds !== undefined
              ? httpErr.retryAfterSeconds * 1000
              : 500 * Math.pow(2, attempt);
          await sleep(Math.min(4000, backoffMs), options.signal);
          continue;
        }
        throw httpErr;
      }

      let parsed: unknown;
      try {
        parsed = await response.json();
      } catch {
        throw new BackendApiError(
          'INVALID_RESPONSE',
          'Backend returned malformed JSON.',
        );
      }

      return options.validate ? options.validate(parsed) : (parsed as T);
    } catch (err) {
      const normalized = normalizeUnknownFetchError(err, false);
      if (normalized.category === 'ABORTED') {
        throw normalized;
      }
      lastError = normalized;
      if (method === 'GET' && attempt < maxRetries && normalized.isRetryableRead) {
        await sleep(500 * Math.pow(2, attempt), options.signal);
        continue;
      }
      throw normalized;
    }
  }

  throw (
    lastError ??
    new BackendApiError('BACKEND_UNAVAILABLE', 'Backend request failed.')
  );
}

export const apiClient = {
  get<T>(path: string, options: ApiRequestOptions<T> = {}): Promise<T> {
    const key = `${options.baseUrlOverride ?? ''}:${path}`;
    const existing = inFlightGetRequests.get(key);
    if (existing && !options.signal && !options.customer) {
      return existing as Promise<T>;
    }
    const promise = executeJsonRequest<T>('GET', path, undefined, options).finally(
      () => {
        inFlightGetRequests.delete(key);
      },
    );
    if (!options.signal && !options.customer) {
      inFlightGetRequests.set(key, promise);
    }
    return promise;
  },

  post<T>(
    path: string,
    body: unknown,
    options: ApiRequestOptions<T> = {},
  ): Promise<T> {
    return executeJsonRequest<T>('POST', path, body, {
      ...options,
      maxRetries: 0,
    });
  },
};

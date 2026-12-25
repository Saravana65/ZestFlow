export type ApiErrorCategory =
  | 'OFFLINE'
  | 'TIMEOUT'
  | 'BACKEND_UNAVAILABLE'
  | 'INVALID_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_RESPONSE'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'UNEXPECTED_SERVER_ERROR'
  | 'ABORTED';

export class BackendApiError extends Error {
  public readonly category: ApiErrorCategory;
  public readonly statusCode?: number;
  public readonly retryAfterSeconds?: number;
  public readonly userMessage: string;

  public constructor(
    category: ApiErrorCategory,
    userMessage: string,
    options?: {
      statusCode?: number;
      retryAfterSeconds?: number;
      technicalDetail?: string;
    },
  ) {
    super(options?.technicalDetail ?? userMessage);
    this.name = 'BackendApiError';
    this.category = category;
    this.statusCode = options?.statusCode;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.userMessage = userMessage;
  }

  public get isRetryableRead(): boolean {
    return (
      this.category === 'TIMEOUT' ||
      this.category === 'BACKEND_UNAVAILABLE' ||
      this.category === 'RATE_LIMITED' ||
      this.category === 'UNEXPECTED_SERVER_ERROR'
    );
  }
}

export function parseRetryAfterHeader(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(60, Math.ceil(seconds));
  }
  return undefined;
}

export function normalizeHttpError(
  statusCode: number,
  retryAfterHeader?: string | null,
): BackendApiError {
  const retryAfterSeconds = parseRetryAfterHeader(retryAfterHeader ?? null);

  if (statusCode === 400 || statusCode === 422) {
    return new BackendApiError(
      'INVALID_REQUEST',
      'The request could not be processed by the logistics server.',
      { statusCode },
    );
  }
  if (statusCode === 401) {
    return new BackendApiError(
      'UNAUTHORIZED',
      'Your customer session could not be verified. Please retry.',
      { statusCode },
    );
  }
  if (statusCode === 403) {
    return new BackendApiError(
      'FORBIDDEN',
      'You do not have permission to access this resource.',
      { statusCode },
    );
  }
  if (statusCode === 404) {
    return new BackendApiError(
      'NOT_FOUND',
      'The requested restaurant, menu, or order was not found.',
      { statusCode },
    );
  }
  if (statusCode === 409) {
    return new BackendApiError(
      'CONFLICT',
      'This action conflicts with the current order or route state.',
      { statusCode },
    );
  }
  if (statusCode === 429) {
    return new BackendApiError(
      'RATE_LIMITED',
      'Too many requests right now. Please wait a moment and try again.',
      { statusCode, retryAfterSeconds },
    );
  }
  if (statusCode === 502 || statusCode === 503 || statusCode === 504) {
    return new BackendApiError(
      'BACKEND_UNAVAILABLE',
      'The ZestFlow logistics backend is waking up or temporarily unavailable.',
      { statusCode, retryAfterSeconds },
    );
  }
  return new BackendApiError(
    'UNEXPECTED_SERVER_ERROR',
    'An unexpected server error occurred. Please try again shortly.',
    { statusCode },
  );
}

export function normalizeUnknownFetchError(error: unknown, didTimeout = false): BackendApiError {
  if (error instanceof BackendApiError) {
    return error;
  }
  if (didTimeout) {
    return new BackendApiError(
      'TIMEOUT',
      'The ZestFlow backend took too long to respond (it may be waking up).',
    );
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  ) {
    return new BackendApiError('ABORTED', 'Request was cancelled.');
  }
  const isBrowserOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isBrowserOffline) {
    return new BackendApiError(
      'OFFLINE',
      'You appear to be offline. Check your internet connection or use Demo Mode.',
    );
  }
  return new BackendApiError(
    'BACKEND_UNAVAILABLE',
    'Unable to reach the ZestFlow logistics backend right now.',
  );
}

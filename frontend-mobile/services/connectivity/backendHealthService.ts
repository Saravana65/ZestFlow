import { hostedWeb } from '@/services/publicDemo';
import { apiClient } from '@/services/api/apiClient';
import { validateHealthResponse } from '@/services/api/apiResponseValidation';
import { BackendHealthResponse } from '@/services/api/apiTypes';
import { COLD_START_HEALTH_TIMEOUT_MS } from '@/services/api/requestTimeout';

export async function checkBackendHealth(
  signal?: AbortSignal,
  baseUrlOverride?: string,
): Promise<BackendHealthResponse> {
  const health = await apiClient.get<BackendHealthResponse>('/health', {
    timeoutMs: hostedWeb ? 70000 : COLD_START_HEALTH_TIMEOUT_MS,
    maxRetries: 1,
    signal,
    includeSessionHeader: false,
    validate: validateHealthResponse,
    baseUrlOverride,
  });

  if (health.status !== 'ok') {
    throw new Error('ZestFlow backend reported non-ok health status.');
  }
  return health;
}

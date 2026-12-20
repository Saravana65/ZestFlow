import { hostedWeb, publicDemo } from '@/services/publicDemo';
import { AppOperatingMode } from './apiTypes';

export const PRODUCTION_BACKEND_URL = 'https://zestflow-backend-cz6m.onrender.com';

const HOSTED_CUSTOMER_BACKENDS = new Set([
  'https://zestflow-customer-18d.onrender.com',
  'https://zestflow-final-connected-staging.onrender.com',
]);

export interface BackendApiConfig {
  baseUrl: string;
  websocketUrl: string;
  defaultMode: AppOperatingMode;
  isValid: boolean;
  validationReason?: string;
}

export function deriveWebSocketUrl(httpUrl: string): string {
  const trimmed = httpUrl.trim().replace(/\/+$/, '');
  if (trimmed.startsWith('https://')) {
    return `wss://${trimmed.slice('https://'.length)}/ws/simulation`;
  }
  if (trimmed.startsWith('http://')) {
    return `ws://${trimmed.slice('http://'.length)}/ws/simulation`;
  }
  return '';
}

export function isValidBackendHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return false;
    const local = ['localhost', '127.0.0.1', '[::1]', '10.0.2.2'].includes(parsed.hostname);
    return parsed.protocol === 'https:' || (local && parsed.protocol === 'http:');
  } catch {
    return false;
  }
}

export function getBackendApiConfig(override?: {
  backendUrl?: string;
  defaultMode?: string;
}): BackendApiConfig {
  if (publicDemo) {
    return { baseUrl: '', websocketUrl: '', defaultMode: 'demo', isValid: false,
      validationReason: 'Connected Mode is unavailable in this public demo.' };
  }
  const rawUrl =
    override?.backendUrl?.trim() ??
    process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL?.trim() ??
    PRODUCTION_BACKEND_URL;

  const rawMode =
    (override?.defaultMode ?? process.env.EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE)?.trim().toLowerCase();

  const defaultMode: AppOperatingMode = rawMode === 'connected' ? 'connected' : 'demo';

  if (!isValidBackendHttpUrl(rawUrl) ||
      (hostedWeb && !HOSTED_CUSTOMER_BACKENDS.has(rawUrl.replace(/\/+$/, '')))) {
    return {
      baseUrl: '',
      websocketUrl: '',
      defaultMode,
      isValid: false,
      validationReason: 'EXPO_PUBLIC_ZESTFLOW_BACKEND_URL requires HTTPS or a local development URL without credentials, query or fragment.',
    };
  }

  const normalized = rawUrl.replace(/\/+$/, '');
  return {
    baseUrl: normalized,
    websocketUrl: deriveWebSocketUrl(normalized),
    defaultMode,
    isValid: true,
  };
}

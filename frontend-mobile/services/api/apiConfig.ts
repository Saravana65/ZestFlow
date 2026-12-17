import { AppOperatingMode } from './apiTypes';

export const PRODUCTION_BACKEND_URL = 'https://zestflow-backend-cz6m.onrender.com';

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
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getBackendApiConfig(override?: {
  backendUrl?: string;
  defaultMode?: string;
}): BackendApiConfig {
  const rawUrl =
    override?.backendUrl?.trim() ??
    process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL?.trim() ??
    PRODUCTION_BACKEND_URL;

  const rawMode =
    (override?.defaultMode ?? process.env.EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE)?.trim().toLowerCase();

  const defaultMode: AppOperatingMode = rawMode === 'connected' ? 'connected' : 'demo';

  if (!isValidBackendHttpUrl(rawUrl)) {
    return {
      baseUrl: '',
      websocketUrl: '',
      defaultMode,
      isValid: false,
      validationReason: 'EXPO_PUBLIC_ZESTFLOW_BACKEND_URL must be a valid http(s) URL.',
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

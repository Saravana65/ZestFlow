import { z } from 'zod';

const isSameOriginContainer =
  typeof window !== 'undefined' &&
  Boolean(window.location?.origin) &&
  window.location.origin.startsWith('http') &&
  window.location.port !== '5173' &&
  !import.meta.env.VITEST;

const defaultApiUrl = isSameOriginContainer ? `${window.location.origin}/api` : 'http://localhost:8000';
const defaultWsUrl = isSameOriginContainer
  ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/simulation`
  : 'ws://localhost:8000/ws/simulation';

const EnvSchema = z.object({
  VITE_API_BASE_URL: z.url().default(defaultApiUrl),
  VITE_WS_URL: z
    .url()
    .refine((value) => value.startsWith('ws://') || value.startsWith('wss://'), {
      error: 'VITE_WS_URL must use ws:// or wss://',
    })
    .default(defaultWsUrl),
});

export const env = EnvSchema.parse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || undefined,
  VITE_WS_URL: import.meta.env.VITE_WS_URL || undefined,
});

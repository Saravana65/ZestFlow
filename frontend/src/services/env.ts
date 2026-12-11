import { z } from 'zod';

const EnvSchema = z.object({
  VITE_API_BASE_URL: z.url().default('http://localhost:8000'),
  VITE_WS_URL: z
    .url()
    .refine((value) => value.startsWith('ws://') || value.startsWith('wss://'), {
      error: 'VITE_WS_URL must use ws:// or wss://',
    })
    .default('ws://localhost:8000/ws/simulation'),
});

export const env = EnvSchema.parse({
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || undefined,
  VITE_WS_URL: import.meta.env.VITE_WS_URL || undefined,
});

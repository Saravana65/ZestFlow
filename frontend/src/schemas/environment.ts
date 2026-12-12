import { z } from 'zod';

export const SimulationControlResponseSchema = z.object({
  success: z.boolean(),
  running: z.boolean(),
  sim_time: z.string(),
});

export const HealthResponseSchema = z.object({
  status: z.string(),
  running: z.boolean(),
  sim_time: z.string().optional(),
  active_algorithm: z.string().optional(),
  active_orders: z.number().int().optional(),
  riders: z.number().int().optional(),
});

export const EnvironmentStatusResponseSchema = z.object({
  tomtom_enabled: z.boolean(),
  tomtom_key_configured: z.boolean(),
  weather_enabled: z.boolean(),
  rerouting_enabled: z.boolean(),
  requests_today: z.number().int(),
  max_requests_per_day: z.number().int(),
  requests_month: z.number().int(),
  max_requests_per_month: z.number().int(),
  circuit_open: z.boolean(),
  last_fallback_reason: z.string().nullable().optional(),
  active_observations: z.number().int().default(0),
  cache_stats: z.record(z.string(), z.unknown()).default({}),
});

export const WeatherObservationSchema = z.object({
  lat: z.number(),
  lon: z.number(),
  temperature_c: z.number().nullable().optional(),
  apparent_temperature_c: z.number().nullable().optional(),
  precipitation_mm: z.number().default(0),
  rain_mm: z.number().default(0),
  weather_code: z.number().int().nullable().optional(),
  wind_speed_kmh: z.number().default(0),
  wind_gusts_kmh: z.number().default(0),
  observation_time: z.string(),
  retrieved_at: z.string(),
  is_forecast: z.boolean().default(false),
  data_source: z.string().default('WEATHER_MODEL'),
  cache_status: z.string().default('MISS'),
  attribution: z.string().default('Weather data by Open-Meteo.com (CC BY 4.0)'),
});

export const WeatherAdjustmentResultSchema = z.object({
  severity: z.string().default('UNKNOWN'),
  weather_multiplier: z.number().default(1.0),
  uncertainty_factor: z.number().default(0),
  unsafe_conditions: z.boolean().default(false),
  temperature_sensitivity_impact: z.string().default('NONE'),
});

export const WeatherEndpointResponseSchema = z.object({
  observation: WeatherObservationSchema.nullable().optional(),
  adjustment: WeatherAdjustmentResultSchema,
  note: z.string().nullable().optional(),
});

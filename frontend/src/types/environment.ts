import type { z } from 'zod';
import type {
  EnvironmentStatusResponseSchema,
  HealthResponseSchema,
  SimulationControlResponseSchema,
  WeatherEndpointResponseSchema,
} from '../schemas/environment';

export type SimulationControlResponse = z.infer<typeof SimulationControlResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type EnvironmentStatusResponse = z.infer<typeof EnvironmentStatusResponseSchema>;
export type WeatherEndpointResponse = z.infer<typeof WeatherEndpointResponseSchema>;

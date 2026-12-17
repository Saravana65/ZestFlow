import type { z } from 'zod';
import type {
  AlgorithmModeSchema,
  ChaosResponseSchema,
  CoordinateSchema,
  CreateOrderRequestSchema,
  CreateOrderResponseSchema,
  KitchenDelayChaosRequestSchema,
  OrderSnapshotSchema,
  OrderStateSchema,
  RiderSnapshotSchema,
  RiderStateSchema,
  SimulationSnapshotSchema,
  SpawnPoolOrderResponseSchema,
  TrafficChaosRequestSchema,
} from '../schemas/simulation';

export type Coordinate = z.infer<typeof CoordinateSchema>;
export type AlgorithmMode = z.infer<typeof AlgorithmModeSchema>;
export type OrderState = z.infer<typeof OrderStateSchema>;
export type RiderState = z.infer<typeof RiderStateSchema>;
export type RiderSnapshot = z.infer<typeof RiderSnapshotSchema>;
export type OrderSnapshot = z.infer<typeof OrderSnapshotSchema>;
export type SimulationSnapshot = z.infer<typeof SimulationSnapshotSchema>;
export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;
export type CreateOrderResponse = z.infer<typeof CreateOrderResponseSchema>;
export type TrafficChaosRequest = z.infer<typeof TrafficChaosRequestSchema>;
export type KitchenDelayChaosRequest = z.infer<typeof KitchenDelayChaosRequestSchema>;
export type SpawnPoolOrderResponse = z.infer<typeof SpawnPoolOrderResponseSchema>;
export type ChaosResponse = z.infer<typeof ChaosResponseSchema>;

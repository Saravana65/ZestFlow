import { OrderStatus } from './order';
import { PoolingOrderStatus } from './pooling';

export type TrafficLevel = 'normal' | 'moderate' | 'heavy' | 'recovered';

export type KitchenDelayLevel = 'none' | 'delay_5' | 'delay_10' | 'recovered';

export type ScheduledDeliveryRisk =
  | 'on_track'
  | 'possible_delay'
  | 'expected_late'
  | 'delivered';

export type TrackingScenarioId =
  | 'normal_immediate'
  | 'standard_scheduled'
  | 'immediate_campus_pool'
  | 'scheduled_campus_pool'
  | 'moderate_traffic'
  | 'heavy_traffic'
  | 'kitchen_delay'
  | 'rider_waiting_pickup'
  | 'scheduled_within_window'
  | 'scheduled_exceeding_window'
  | 'freshness_risk'
  | 'background_resume'
  | 'multiple_active_orders'
  | 'delivery_completed';

/**
 * Normalized [0..1] schematic campus map coordinate.
 * Explicitly represents a local prototype diagram, not real GPS coordinates.
 */
export interface SchematicPoint {
  x: number;
  y: number;
  label?: string;
}

export interface RouteSegment {
  id: string;
  from: SchematicPoint;
  to: SchematicPoint;
  distanceMeters: number;
  baseDurationSeconds: number;
  trafficMultiplier: number;
}

export interface DemonstrationRoute {
  routeId: string;
  restaurantId: string;
  campusLocationId: string;
  points: SchematicPoint[];
  segments: RouteSegment[];
  totalDistanceMeters: number;
  baseTotalDurationSeconds: number;
  routeType: 'schematic_campus';
  provenance: 'fictional_schematic_demo';
  isDemoData: true;
}

export interface RouteProgressState {
  totalDistanceMeters: number;
  remainingDistanceMeters: number;
  currentSegmentIndex: number;
  segmentProgress: number;
  riderPosition: SchematicPoint;
  riderHeadingDeg: number;
  completionRatio: number;
  isCompleted: boolean;
}

export interface OrderTrackingEvent {
  id: string;
  status: string;
  title: string;
  description: string;
  timestampIso?: string;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface TrackingSnapshot {
  orderId: string;
  status: OrderStatus;
  poolingStatus?: PoolingOrderStatus;
  etaMinutes: number;
  arrivalWindowLabel: string;
  bannerMessage: string;
  scheduledRisk?: ScheduledDeliveryRisk;
  freshnessExposureMinutes: number;
  freshnessLimitMinutes: number;
  freshnessAtRisk: boolean;
  route: DemonstrationRoute;
  routeProgress: RouteProgressState;
  timelineEvents: OrderTrackingEvent[];
  isCompleted: boolean;
  deliveredAtIso?: string;
  reviewEligible: boolean;
  scenarioId: TrackingScenarioId;
  simulatedRiderLabel: string;
  isDemoData: true;
}

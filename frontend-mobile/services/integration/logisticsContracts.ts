import { AppOperatingMode } from '@/services/api/apiTypes';

/**
 * Typed Phase 17D–17G backend integration contracts matching ZestFlow/backend/main.py.
 * These interfaces prepare upcoming phases without fabricating backend responses in Phase 17B.
 */

export interface BackendPoolingOpportunity {
  pool_group_id: string;
  restaurant_id: string;
  campus_zone_id: string;
  rider_id: string;
  seats_used: number;
  max_capacity: number;
  estimated_savings_inr: number;
  freshness_ok: boolean;
}

export interface Phase17DPoolingClient {
  mode: AppOperatingMode;
  getEligiblePooling(restaurantId: string, locationId: string): Promise<BackendPoolingOpportunity[]>;
}

export interface BackendScheduleSlot {
  slot_id: string;
  label: string;
  target_time_iso: string;
  available: boolean;
  kitchen_load_ratio: number;
}

export interface Phase17ESchedulingClient {
  getAvailableSlots(restaurantId: string): Promise<BackendScheduleSlot[]>;
}

export interface Phase17FLivePulseClient {
  getRestaurantPulse(restaurantId: string): Promise<{
    live_pulse_score: number | null;
    eligible_count: number;
    confidence: string;
    review_tags: string[];
  }>;
}

export interface Phase17GSimulationStreamConfig {
  websocketUrl: string;
  reconnectBackoffMs: number;
  redactOtherCustomerAddresses: true;
}

import type { Coordinate, OrderSnapshot, RiderSnapshot } from '../src/types/simulation';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const DEFAULT_SIM_START_MS = Date.parse('2026-12-11T13:00:00+05:30');

export const DEMO_RESTAURANT_COORDS: Coordinate = [17.519, 78.63];
export const DEMO_PICKUP_ROUTE_COORDS: Coordinate[] = [
  [17.5175, 78.6285],
  [17.5182, 78.6292],
  [17.519, 78.63],
];
export const DEMO_DELIVERY_ROUTE_COORDS: Coordinate[] = [
  [17.519, 78.63],
  [17.5198, 78.6307],
  [17.5204, 78.6313],
  [17.521, 78.632],
];

export function formatKolkataIso(epochMs: number): string {
  const istDate = new Date(epochMs + IST_OFFSET_MS);
  return `${istDate.toISOString().slice(0, 19)}+05:30`;
}

export function createInitialRiders(): RiderSnapshot[] {
  return [
    {
      rider_id: 'R1',
      lat: 17.5192,
      lon: 78.630175,
      bearing: 40.5,
      speed_kmh: 24.0,
      state: 'OUT_FOR_DELIVERY',
      route_version: 1,
      route_coords: DEMO_DELIVERY_ROUTE_COORDS.map(([lat, lon]) => [lat, lon]),
      segment_traffic_multipliers: [1.0, 1.0, 1.0],
      current_segment_idx: 0,
      segment_progress: 0.25,
      pooled_order_ids: ['ORD_100'],
      live_eta_mins: 8.5,
      // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
      g_cost: 2.1,
      h_cost: 6.4,
    },
    {
      rider_id: 'R2',
      lat: 17.5175,
      lon: 78.6285,
      bearing: 0.0,
      speed_kmh: 0.0,
      state: 'IDLE',
      route_version: 0,
      route_coords: [],
      segment_traffic_multipliers: [],
      current_segment_idx: 0,
      segment_progress: 0.0,
      pooled_order_ids: [],
      live_eta_mins: 0.0,
      // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
      g_cost: 0.0,
      h_cost: 0.0,
    },
  ];
}

export function createInitialOrders(simStartMs: number): OrderSnapshot[] {
  const createdAtIso = formatKolkataIso(simStartMs - 10 * 60 * 1000);
  const kotIso = formatKolkataIso(simStartMs - 10 * 60 * 1000);

  return [
    {
      order_id: 'ORD_100',
      rider_id: 'R1',
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      restaurant_coords: [...DEMO_RESTAURANT_COORDS],
      drop_coords: [17.521, 78.632],
      state: 'OUT_FOR_DELIVERY',
      created_at: createdAtIso,
      target_time: null,
      kot_trigger_time: kotIso,
      kot_fired: true,
      kpt_remaining_mins: 0.0,
      live_eta_mins: 8.5,
      freshness_limit_mins: 25.0,
      freshness_remaining_mins: 20.0,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    },
    {
      order_id: 'ORD_101',
      rider_id: null,
      restaurant: 'Campus Zaika',
      food_item: 'Paneer Tikka Roll',
      location: 'Academic Block C',
      restaurant_coords: [...DEMO_RESTAURANT_COORDS],
      drop_coords: [17.521, 78.632],
      state: 'KOT_FIRED_PREPARING',
      created_at: formatKolkataIso(simStartMs - 2 * 60 * 1000),
      target_time: null,
      kot_trigger_time: formatKolkataIso(simStartMs - 2 * 60 * 1000),
      kot_fired: true,
      kpt_remaining_mins: 8.0,
      live_eta_mins: 14.0,
      freshness_limit_mins: 30.0,
      freshness_remaining_mins: 28.0,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    },
  ];
}

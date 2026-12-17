import type { Coordinate, OrderSnapshot, RiderSnapshot } from '../src/types/simulation';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const DEFAULT_SIM_START_MS = Date.parse('2026-12-11T13:00:00+05:30');

export const DEMO_RESTAURANT_COORDS: Coordinate = [17.516483, 78.627252];

/**
 * Offline road-following test fixtures for the development mock server
 * (captured from Keesara / Cheeryal street geometry; NOT live OSRM execution).
 */
export const DEMO_PICKUP_ROUTE_COORDS: Coordinate[] = [
  [17.518933, 78.629478],
  [17.519128, 78.628814],
  [17.519174, 78.62878],
  [17.519432, 78.628199],
  [17.519514, 78.628021],
  [17.519558, 78.627927],
  [17.51968, 78.627665],
  [17.519284, 78.627539],
  [17.519059, 78.627467],
  [17.518448, 78.627256],
  [17.518138, 78.627139],
  [17.517842, 78.62703],
  [17.51751, 78.626897],
  [17.517448, 78.62708],
  [17.517411, 78.627179],
  [17.517389, 78.627242],
  [17.517312, 78.627214],
  [17.517229, 78.627209],
  [17.51716, 78.627237],
  [17.517097, 78.627294],
  [17.517074, 78.627305],
  [17.516807, 78.627263],
  [17.516595, 78.627259],
  [17.516492, 78.627255],
  [17.516483, 78.627252],
];

export const DEMO_DELIVERY_ROUTE_COORDS: Coordinate[] = [
  [17.516483, 78.627252],
  [17.516492, 78.627255],
  [17.516595, 78.627259],
  [17.516807, 78.627263],
  [17.517074, 78.627305],
  [17.517097, 78.627294],
  [17.51716, 78.627237],
  [17.517229, 78.627209],
  [17.517312, 78.627214],
  [17.517389, 78.627242],
  [17.517411, 78.627179],
  [17.517448, 78.62708],
  [17.51751, 78.626897],
  [17.517842, 78.62703],
  [17.518138, 78.627139],
  [17.518448, 78.627256],
  [17.519059, 78.627467],
  [17.519284, 78.627539],
  [17.51968, 78.627665],
  [17.519863, 78.627721],
  [17.520058, 78.62778],
  [17.520591, 78.627921],
  [17.521564, 78.628253],
  [17.521862, 78.628347],
  [17.522215, 78.628455],
  [17.522543, 78.628559],
  [17.522852, 78.628658],
  [17.523433, 78.628843],
  [17.523884, 78.628989],
  [17.524732, 78.629262],
  [17.525118, 78.629386],
  [17.525263, 78.629433],
  [17.525327, 78.629454],
  [17.524704, 78.632294],
  [17.524462, 78.633413],
  [17.524303, 78.634121],
];

export function formatKolkataIso(epochMs: number): string {
  const istDate = new Date(epochMs + IST_OFFSET_MS);
  return `${istDate.toISOString().slice(0, 19)}+05:30`;
}

export function createInitialRiders(): RiderSnapshot[] {
  const startCoord = DEMO_DELIVERY_ROUTE_COORDS[0] ?? [17.516483, 78.627252];
  return [
    {
      rider_id: 'R1',
      lat: startCoord[0],
      lon: startCoord[1],
      bearing: 20.0,
      speed_kmh: 24.0,
      state: 'OUT_FOR_DELIVERY',
      route_version: 1,
      route_coords: DEMO_DELIVERY_ROUTE_COORDS.map(([lat, lon]) => [lat, lon]),
      segment_traffic_multipliers: DEMO_DELIVERY_ROUTE_COORDS.slice(1).map(() => 1.0),
      current_segment_idx: 0,
      segment_progress: 0.25,
      pooled_order_ids: ['ORD_100'],
      live_eta_mins: 8.69,
      // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
      g_cost: 2.1,
      h_cost: 4.1,
    },
    {
      rider_id: 'R2',
      lat: 17.518933,
      lon: 78.629478,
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
  const dropCoord = DEMO_DELIVERY_ROUTE_COORDS[DEMO_DELIVERY_ROUTE_COORDS.length - 1] ?? [
    17.524303, 78.634121,
  ];

  return [
    {
      order_id: 'ORD_100',
      rider_id: 'R1',
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      restaurant_coords: [...DEMO_RESTAURANT_COORDS],
      drop_coords: [...dropCoord],
      state: 'OUT_FOR_DELIVERY',
      created_at: createdAtIso,
      target_time: null,
      kot_trigger_time: kotIso,
      kot_fired: true,
      kpt_remaining_mins: 0.0,
      live_eta_mins: 6.2,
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
      drop_coords: [...dropCoord],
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

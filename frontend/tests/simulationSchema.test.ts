import { describe, expect, it } from 'vitest';
import { SimulationSnapshotSchema } from '../src/schemas/simulation';

const contractExampleSnapshot = {
  sim_time: '2026-12-11T13:05:12+05:30',
  active_algorithm: 'A_STAR',
  riders: [
    {
      rider_id: 'R1',
      lat: 17.5204,
      lon: 78.6311,
      bearing: 45.0,
      speed_kmh: 24.0,
      state: 'OUT_FOR_DELIVERY',
      route_version: 1,
      route_coords: [
        [17.519, 78.63],
        [17.521, 78.632],
      ],
      segment_traffic_multipliers: [1.0],
      current_segment_idx: 0,
      segment_progress: 0.7,
      pooled_order_ids: ['ORD_101'],
      live_eta_mins: 9.4,
      g_cost: 4.2,
      h_cost: 5.2,
    },
  ],
  orders: [
    {
      order_id: 'ORD_101',
      rider_id: 'R1',
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      restaurant_coords: [17.519, 78.63],
      drop_coords: [17.521, 78.632],
      state: 'OUT_FOR_DELIVERY',
      created_at: '2026-12-11T12:45:00+05:30',
      target_time: null,
      kot_trigger_time: '2026-12-11T12:45:00+05:30',
      kot_fired: true,
      kpt_remaining_mins: 0.0,
      live_eta_mins: 9.4,
      freshness_limit_mins: 25.0,
      freshness_remaining_mins: 22.0,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    },
  ],
};

describe('SimulationSnapshotSchema', () => {
  it('accepts the authoritative API_CONTRACT.md snapshot payload', () => {
    const parsed = SimulationSnapshotSchema.safeParse(contractExampleSnapshot);
    expect(parsed.success).toBe(true);
  });

  it('rejects naive timestamps without timezone offset', () => {
    const invalid = {
      ...contractExampleSnapshot,
      sim_time: '2026-12-11T13:05:12',
    };
    const parsed = SimulationSnapshotSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it('rejects out-of-bounds current_segment_idx', () => {
    const invalid = {
      ...contractExampleSnapshot,
      riders: [
        {
          ...contractExampleSnapshot.riders[0],
          current_segment_idx: 1,
        },
      ],
    };
    const parsed = SimulationSnapshotSchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_START_MS, formatKolkataIso } from '../mock-server/fixtures';
import { MockApiError, MockSimulationEngine } from '../mock-server/simulationEngine';
import { SimulationSnapshotSchema } from '../src/schemas/simulation';

function createDeterministicEngine(simSecondsPerTick = 30): MockSimulationEngine {
  return new MockSimulationEngine({
    clock: () => DEFAULT_SIM_START_MS,
    simSecondsPerTick,
  });
}

describe('MockSimulationEngine', () => {
  it('produces a contract-valid initial snapshot', () => {
    const engine = createDeterministicEngine();
    const snapshot = engine.getSnapshot();

    expect(SimulationSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(snapshot.active_algorithm).toBe('A_STAR');
    expect(snapshot.riders).toHaveLength(2);
    expect(snapshot.orders).toHaveLength(2);
  });

  it('advances simulation deterministically across repeated ticks', () => {
    const engine = createDeterministicEngine(30);
    const first = engine.getSnapshot();
    const second = engine.tick();

    expect(SimulationSnapshotSchema.safeParse(second).success).toBe(true);
    expect(second.sim_time).not.toBe(first.sim_time);

    const r1First = first.riders.find((r) => r.rider_id === 'R1');
    const r1Second = second.riders.find((r) => r.rider_id === 'R1');
    expect(r1First).toBeDefined();
    expect(r1Second).toBeDefined();
    const firstProgress = (r1First?.current_segment_idx ?? 0) + (r1First?.segment_progress ?? 0);
    const secondProgress = (r1Second?.current_segment_idx ?? 0) + (r1Second?.segment_progress ?? 0);
    expect(secondProgress).toBeGreaterThan(firstProgress);
  });

  it('creates immediate orders in KOT_FIRED_PREPARING state', () => {
    const engine = createDeterministicEngine();
    const res = engine.createOrder({
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      target_time: null,
    });

    expect(res.success).toBe(true);
    expect(res.order_id).toBe('ORD_102');
    expect(res.state).toBe('KOT_FIRED_PREPARING');
  });

  it('creates scheduled orders in SCHEDULED_HOLD and fires KOT when trigger time arrives', () => {
    const engine = createDeterministicEngine(60);
    const targetIso = formatKolkataIso(DEFAULT_SIM_START_MS + 30 * 60 * 1000);

    const res = engine.createOrder({
      restaurant: 'Mehfil Biryani',
      food_item: 'Veg Biryani',
      location: 'Hostel Gate 3',
      target_time: targetIso,
    });

    expect(res.state).toBe('SCHEDULED_HOLD');

    let current = engine.getSnapshot();
    for (let i = 0; i < 20; i += 1) {
      current = engine.tick();
    }

    const scheduledOrder = current.orders.find((o) => o.order_id === res.order_id);
    expect(scheduledOrder?.kot_fired).toBe(true);
    expect(scheduledOrder?.state).not.toBe('SCHEDULED_HOLD');
  });

  it('demonstrates full rider lifecycle transitions and order delivery completion', () => {
    const engine = createDeterministicEngine(60);
    const seenRiderStates = new Set<string>();

    for (let i = 0; i < 30; i += 1) {
      const snap = engine.tick();
      const r2 = snap.riders.find((r) => r.rider_id === 'R2');
      if (r2) {
        seenRiderStates.add(r2.state);
      }
    }

    expect(seenRiderStates.has('EN_ROUTE_TO_PICKUP')).toBe(true);
    expect(seenRiderStates.has('RIDER_WAITING_AT_RESTAURANT')).toBe(true);
    expect(seenRiderStates.has('OUT_FOR_DELIVERY')).toBe(true);
    expect(seenRiderStates.has('IDLE')).toBe(true);

    const finalSnap = engine.getSnapshot();
    const ord101 = finalSnap.orders.find((o) => o.order_id === 'ORD_101');
    expect(ord101?.state).toBe('DELIVERED');
  });

  it('applies kitchen delay to eligible orders and rejects non-kitchen orders with 409', () => {
    const engine = createDeterministicEngine();
    const before = engine.getSnapshot().orders.find((o) => o.order_id === 'ORD_101');
    const delayRes = engine.applyKitchenDelay({ order_id: 'ORD_101', delay_minutes: 12 });

    expect(delayRes.success).toBe(true);
    const after = engine.getSnapshot().orders.find((o) => o.order_id === 'ORD_101');
    expect(after?.kpt_remaining_mins).toBe((before?.kpt_remaining_mins ?? 0) + 12);
    expect(after?.live_eta_mins).toBeGreaterThan(before?.live_eta_mins ?? 0);

    expect(() => engine.applyKitchenDelay({ order_id: 'ORD_100', delay_minutes: 5 })).toThrow(
      MockApiError,
    );
  });

  it('applies valid traffic injection without changing route_version and rejects invalid index or stale version', () => {
    const engine = createDeterministicEngine();
    const beforeR1 = engine.getSnapshot().riders.find((r) => r.rider_id === 'R1');
    expect(beforeR1).toBeDefined();

    const ok = engine.applyTraffic({
      rider_id: 'R1',
      route_version: beforeR1?.route_version ?? 1,
      segment_index: 1,
      traffic_multiplier: 3.0,
    });
    expect(ok.success).toBe(true);

    const afterR1 = engine.getSnapshot().riders.find((r) => r.rider_id === 'R1');
    expect(afterR1?.route_version).toBe(beforeR1?.route_version);
    expect(afterR1?.segment_traffic_multipliers[1]).toBe(3.0);
    expect(afterR1?.live_eta_mins).toBeGreaterThan(beforeR1?.live_eta_mins ?? 0);

    try {
      engine.applyTraffic({
        rider_id: 'R1',
        route_version: 99,
        segment_index: 0,
        traffic_multiplier: 2.0,
      });
      expect.unreachable('Expected 409 for stale route_version');
    } catch (error) {
      expect(error).toBeInstanceOf(MockApiError);
      expect((error as MockApiError).statusCode).toBe(409);
    }

    try {
      engine.applyTraffic({
        rider_id: 'R1',
        route_version: beforeR1?.route_version ?? 1,
        segment_index: 99,
        traffic_multiplier: 2.0,
      });
      expect.unreachable('Expected 422 for invalid segment_index');
    } catch (error) {
      expect(error).toBeInstanceOf(MockApiError);
      expect((error as MockApiError).statusCode).toBe(422);
    }
  });

  it('maintains pooling state consistency and algorithm mode threshold', () => {
    const engine = createDeterministicEngine();
    const poolRes = engine.spawnPoolOrder({
      restaurant: 'Mehfil',
      food_item: 'Biryani',
      location: 'Hostel Gate 2',
      target_time: null,
    });

    expect(poolRes.success).toBe(true);
    expect(poolRes.is_pooled).toBe(true);
    expect(poolRes.rider_id).toBe('R1');

    const snap = engine.getSnapshot();
    const r1 = snap.riders.find((r) => r.rider_id === 'R1');
    expect(r1?.pooled_order_ids).toContain(poolRes.order_id);

    engine.createOrder({
      restaurant: 'Campus Zaika',
      food_item: 'Samosa',
      location: 'Library',
      target_time: null,
    });
    expect(engine.getSnapshot().active_algorithm).toBe('GREEDY_BEST_FIRST');

    engine.reset();
    const resetSnap = engine.getSnapshot();
    expect(resetSnap.orders).toHaveLength(2);
    expect(resetSnap.active_algorithm).toBe('A_STAR');
  });
});

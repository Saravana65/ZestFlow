import {
  CreateOrderRequestSchema,
  KitchenDelayChaosRequestSchema,
  SimulationSnapshotSchema,
  TrafficChaosRequestSchema,
} from '../src/schemas/simulation';
import type {
  AlgorithmMode,
  ChaosResponse,
  Coordinate,
  CreateOrderRequest,
  CreateOrderResponse,
  KitchenDelayChaosRequest,
  OrderSnapshot,
  RiderSnapshot,
  SimulationSnapshot,
  SpawnPoolOrderResponse,
  TrafficChaosRequest,
} from '../src/types/simulation';
import {
  createInitialOrders,
  createInitialRiders,
  DEFAULT_SIM_START_MS,
  DEMO_DELIVERY_ROUTE_COORDS,
  DEMO_PICKUP_ROUTE_COORDS,
  DEMO_RESTAURANT_COORDS,
  formatKolkataIso,
} from './fixtures';

export class MockApiError extends Error {
  public readonly statusCode: number;

  public constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'MockApiError';
    this.statusCode = statusCode;
  }
}

export interface MockEngineOptions {
  clock?: () => number;
  simSecondsPerTick?: number;
}

const BASE_SEGMENT_ETA_MINS = 3.0;
const DEFAULT_PICKUP_TRANSIT_MINS = 4.0;
const DEFAULT_DELIVERY_TRANSIT_MINS = 8.0;
const DEFAULT_KOT_BUFFER_MINS = 2.0;

function computeBearing(from: Coordinate, to: Coordinate): number {
  const lat1 = (from[0] * Math.PI) / 180;
  const lat2 = (to[0] * Math.PI) / 180;
  const dLon = ((to[1] - from[1]) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  const normalized = ((deg % 360) + 360) % 360;
  return normalized >= 360 ? 0 : Number(normalized.toFixed(2));
}

function interpolateCoord(from: Coordinate, to: Coordinate, progress: number): Coordinate {
  return [
    Number((from[0] + (to[0] - from[0]) * progress).toFixed(6)),
    Number((from[1] + (to[1] - from[1]) * progress).toFixed(6)),
  ];
}

function computeRemainingRouteEta(rider: RiderSnapshot): number {
  if (rider.state === 'IDLE' || rider.segment_traffic_multipliers.length === 0) {
    return 0;
  }
  const currentMult = rider.segment_traffic_multipliers[rider.current_segment_idx] ?? 1.0;
  let total = (1 - rider.segment_progress) * BASE_SEGMENT_ETA_MINS * currentMult;
  for (
    let i = rider.current_segment_idx + 1;
    i < rider.segment_traffic_multipliers.length;
    i += 1
  ) {
    total += BASE_SEGMENT_ETA_MINS * (rider.segment_traffic_multipliers[i] ?? 1.0);
  }
  return Number(Math.max(0, total).toFixed(2));
}

export class MockSimulationEngine {
  private readonly clock: () => number;
  private readonly simSecondsPerTick: number;
  private simTimeMs = DEFAULT_SIM_START_MS;
  private running = true;
  private nextOrderSeq = 102;
  private riders: RiderSnapshot[] = [];
  private orders: OrderSnapshot[] = [];

  public constructor(options: MockEngineOptions = {}) {
    this.clock = options.clock ?? (() => Date.now());
    this.simSecondsPerTick = options.simSecondsPerTick ?? 10;
    this.reset();
  }

  public isRunning(): boolean {
    return this.running;
  }

  public start(): void {
    this.running = true;
  }

  public pause(): void {
    this.running = false;
  }

  public getSimTimeIso(): string {
    return formatKolkataIso(this.simTimeMs);
  }

  public reset(): void {
    const baseMs = this.clock();
    this.simTimeMs = Number.isFinite(baseMs) ? baseMs : DEFAULT_SIM_START_MS;
    this.nextOrderSeq = 102;
    this.riders = createInitialRiders();
    this.orders = createInitialOrders(this.simTimeMs);
    this.running = true;
  }

  public tick(): SimulationSnapshot {
    if (!this.running) {
      return this.getSnapshot();
    }

    const deltaMs = this.simSecondsPerTick * 1000;
    const deltaMins = this.simSecondsPerTick / 60;
    this.simTimeMs += deltaMs;

    this.advanceOrders(deltaMins);
    this.assignIdleRiders();
    this.advanceRiders(deltaMins);
    this.recomputeEtas();

    return this.getSnapshot();
  }

  public getSnapshot(): SimulationSnapshot {
    const activeOrdersCount = this.orders.filter((o) => o.state !== 'DELIVERED').length;
    const activeAlgorithm: AlgorithmMode = activeOrdersCount >= 4 ? 'GREEDY_BEST_FIRST' : 'A_STAR';

    const rawSnapshot: SimulationSnapshot = {
      sim_time: formatKolkataIso(this.simTimeMs),
      active_algorithm: activeAlgorithm,
      riders: this.riders.map((r) => ({
        ...r,
        route_coords: r.route_coords.map(([lat, lon]) => [lat, lon]),
        segment_traffic_multipliers: [...r.segment_traffic_multipliers],
        pooled_order_ids: [...r.pooled_order_ids],
      })),
      orders: this.orders.map((o) => ({
        ...o,
        restaurant_coords: [...o.restaurant_coords],
        drop_coords: [...o.drop_coords],
        review_tags: [...o.review_tags],
      })),
    };

    return SimulationSnapshotSchema.parse(rawSnapshot);
  }

  public createOrder(rawInput: unknown): CreateOrderResponse {
    const parsed = CreateOrderRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new MockApiError(422, parsed.error.issues[0]?.message ?? 'Invalid order payload');
    }

    const input: CreateOrderRequest = parsed.data;
    const orderId = `ORD_${String(this.nextOrderSeq)}`;
    this.nextOrderSeq += 1;

    const kptMins = input.kpt_mins ?? 6.0;
    const freshnessLimit = input.freshness_limit_mins ?? 25.0;
    const restaurantCoords: Coordinate = input.restaurant_coords
      ? [...input.restaurant_coords]
      : [...DEMO_RESTAURANT_COORDS];
    const dropCoords: Coordinate = input.drop_coords ? [...input.drop_coords] : [17.521, 78.632];

    let kotTriggerMs = this.simTimeMs;
    let state: OrderSnapshot['state'] = 'KOT_FIRED_PREPARING';
    let kotFired = true;

    if (input.target_time !== null) {
      const targetMs = Date.parse(input.target_time);
      if (Number.isNaN(targetMs)) {
        throw new MockApiError(422, 'Invalid target_time timestamp');
      }
      const leadMs =
        (kptMins + DEFAULT_DELIVERY_TRANSIT_MINS + DEFAULT_KOT_BUFFER_MINS) * 60 * 1000;
      kotTriggerMs = targetMs - leadMs;
      if (kotTriggerMs > this.simTimeMs) {
        state = 'SCHEDULED_HOLD';
        kotFired = false;
      }
    }

    const order: OrderSnapshot = {
      order_id: orderId,
      rider_id: null,
      restaurant: input.restaurant,
      food_item: input.food_item,
      location: input.location,
      restaurant_coords: restaurantCoords,
      drop_coords: dropCoords,
      state,
      created_at: formatKolkataIso(this.simTimeMs),
      target_time: input.target_time,
      kot_trigger_time: formatKolkataIso(kotTriggerMs),
      kot_fired: kotFired,
      kpt_remaining_mins: kptMins,
      live_eta_mins: Number((kptMins + DEFAULT_DELIVERY_TRANSIT_MINS).toFixed(2)),
      freshness_limit_mins: freshnessLimit,
      freshness_remaining_mins: freshnessLimit,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    };

    this.orders.push(order);

    return {
      success: true,
      order_id: orderId,
      state,
    };
  }

  public applyTraffic(rawInput: unknown): ChaosResponse {
    const parsed = TrafficChaosRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new MockApiError(422, parsed.error.issues[0]?.message ?? 'Invalid traffic payload');
    }

    const input: TrafficChaosRequest = parsed.data;
    const rider = this.riders.find((r) => r.rider_id === input.rider_id);
    if (!rider) {
      throw new MockApiError(404, `Rider ${input.rider_id} not found`);
    }

    if (rider.state === 'IDLE') {
      throw new MockApiError(409, `Rider ${input.rider_id} is IDLE`);
    }

    if (rider.route_version !== input.route_version) {
      throw new MockApiError(
        409,
        `Stale route_version ${String(input.route_version)} for ${input.rider_id} (current ${String(rider.route_version)})`,
      );
    }

    if (
      input.segment_index < 0 ||
      input.segment_index >= rider.segment_traffic_multipliers.length
    ) {
      throw new MockApiError(422, `segment_index ${String(input.segment_index)} out of bounds`);
    }

    rider.segment_traffic_multipliers[input.segment_index] = input.traffic_multiplier;
    this.recomputeEtas();

    return {
      success: true,
      message: `Applied ${input.traffic_multiplier.toFixed(1)}x traffic multiplier to ${rider.rider_id} segment ${String(input.segment_index)} (route_version ${String(rider.route_version)})`,
    };
  }

  public applyKitchenDelay(rawInput: unknown): ChaosResponse {
    const parsed = KitchenDelayChaosRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new MockApiError(
        422,
        parsed.error.issues[0]?.message ?? 'Invalid kitchen delay payload',
      );
    }

    const input: KitchenDelayChaosRequest = parsed.data;
    const order = this.orders.find((o) => o.order_id === input.order_id);
    if (!order) {
      throw new MockApiError(404, `Order ${input.order_id} not found`);
    }

    if (order.state !== 'KOT_FIRED_PREPARING' && order.state !== 'RIDER_WAITING_AT_RESTAURANT') {
      throw new MockApiError(
        409,
        `Order ${input.order_id} is in state ${order.state} and cannot receive kitchen delay`,
      );
    }

    order.kpt_remaining_mins = Number((order.kpt_remaining_mins + input.delay_minutes).toFixed(2));
    this.recomputeEtas();

    return {
      success: true,
      message: `Added ${input.delay_minutes.toFixed(1)}m kitchen delay to ${order.order_id} (kpt_remaining=${order.kpt_remaining_mins.toFixed(1)}m)`,
    };
  }

  public spawnPoolOrder(rawInput: unknown): SpawnPoolOrderResponse {
    const parsed = CreateOrderRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new MockApiError(422, parsed.error.issues[0]?.message ?? 'Invalid pool order payload');
    }

    const input: CreateOrderRequest = parsed.data;
    const orderId = `ORD_${String(this.nextOrderSeq)}`;
    this.nextOrderSeq += 1;

    const candidateRider =
      this.riders.find((r) => r.state !== 'IDLE') ?? this.riders.find((r) => r.state === 'IDLE');

    const assignedRiderId = candidateRider ? candidateRider.rider_id : null;
    if (candidateRider) {
      if (candidateRider.state === 'IDLE') {
        this.assignPickupRoute(candidateRider);
      }
      if (!candidateRider.pooled_order_ids.includes(orderId)) {
        candidateRider.pooled_order_ids.push(orderId);
      }
      for (const existing of this.orders) {
        if (existing.rider_id === candidateRider.rider_id && existing.state !== 'DELIVERED') {
          existing.is_pooled = true;
        }
      }
    }

    const freshnessLimit = Math.max(20.0, input.freshness_limit_mins ?? 25.0);
    const kptMins = input.kpt_mins ?? 5.0;
    const isPooled = candidateRider !== undefined && candidateRider.pooled_order_ids.length >= 2;

    const order: OrderSnapshot = {
      order_id: orderId,
      rider_id: assignedRiderId,
      restaurant: input.restaurant,
      food_item: input.food_item,
      location: input.location,
      restaurant_coords: input.restaurant_coords
        ? [...input.restaurant_coords]
        : [...DEMO_RESTAURANT_COORDS],
      drop_coords: input.drop_coords ? [...input.drop_coords] : [17.521, 78.632],
      state: 'KOT_FIRED_PREPARING',
      created_at: formatKolkataIso(this.simTimeMs),
      target_time: input.target_time,
      kot_trigger_time: formatKolkataIso(this.simTimeMs),
      kot_fired: true,
      kpt_remaining_mins: kptMins,
      live_eta_mins: Number((kptMins + DEFAULT_DELIVERY_TRANSIT_MINS).toFixed(2)),
      freshness_limit_mins: freshnessLimit,
      freshness_remaining_mins: freshnessLimit,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: isPooled || candidateRider !== undefined,
    };

    this.orders.push(order);
    this.recomputeEtas();

    return {
      success: true,
      order_id: orderId,
      state: order.state,
      rider_id: assignedRiderId,
      is_pooled: order.is_pooled,
    };
  }

  private advanceOrders(deltaMins: number): void {
    for (const order of this.orders) {
      if (order.state === 'DELIVERED') {
        continue;
      }

      if (order.state === 'SCHEDULED_HOLD') {
        const triggerMs = Date.parse(order.kot_trigger_time);
        if (this.simTimeMs >= triggerMs) {
          order.state = 'KOT_FIRED_PREPARING';
          order.kot_fired = true;
        }
        continue;
      }

      order.freshness_remaining_mins = Number(
        Math.max(0, order.freshness_remaining_mins - deltaMins).toFixed(2),
      );

      if (order.state === 'KOT_FIRED_PREPARING' || order.state === 'RIDER_WAITING_AT_RESTAURANT') {
        order.kpt_remaining_mins = Number(
          Math.max(0, order.kpt_remaining_mins - deltaMins).toFixed(2),
        );
      }
    }
  }

  private assignIdleRiders(): void {
    for (const rider of this.riders) {
      if (rider.state !== 'IDLE') {
        continue;
      }
      const nextOrder = this.orders.find(
        (o) => o.rider_id === null && o.state === 'KOT_FIRED_PREPARING',
      );
      if (!nextOrder) {
        continue;
      }
      nextOrder.rider_id = rider.rider_id;
      rider.pooled_order_ids = [nextOrder.order_id];
      this.assignPickupRoute(rider);
    }
  }

  private assignPickupRoute(rider: RiderSnapshot): void {
    rider.state = 'EN_ROUTE_TO_PICKUP';
    rider.route_version += 1;
    rider.route_coords = DEMO_PICKUP_ROUTE_COORDS.map(([lat, lon]) => [lat, lon]);
    rider.segment_traffic_multipliers = rider.route_coords.slice(1).map(() => 1.0);
    rider.current_segment_idx = 0;
    rider.segment_progress = 0.0;
    rider.speed_kmh = 22.0;
    const first = rider.route_coords[0];
    const second = rider.route_coords[1];
    if (first && second) {
      rider.lat = first[0];
      rider.lon = first[1];
      rider.bearing = computeBearing(first, second);
    }
    rider.live_eta_mins = DEFAULT_PICKUP_TRANSIT_MINS;
    // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
    rider.g_cost = 1.0;
    rider.h_cost = 3.0;
  }

  private assignDeliveryRoute(rider: RiderSnapshot): void {
    rider.state = 'OUT_FOR_DELIVERY';
    rider.route_version += 1;
    rider.route_coords = DEMO_DELIVERY_ROUTE_COORDS.map(([lat, lon]) => [lat, lon]);
    rider.segment_traffic_multipliers = rider.route_coords.slice(1).map(() => 1.0);
    rider.current_segment_idx = 0;
    rider.segment_progress = 0.0;
    rider.speed_kmh = 24.0;
    const first = rider.route_coords[0];
    const second = rider.route_coords[1];
    if (first && second) {
      rider.lat = first[0];
      rider.lon = first[1];
      rider.bearing = computeBearing(first, second);
    }
    // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
    rider.g_cost = 1.5;
    rider.h_cost = 7.0;
  }

  private advanceRiders(deltaMins: number): void {
    for (const rider of this.riders) {
      if (rider.state === 'IDLE') {
        continue;
      }

      if (rider.state === 'RIDER_WAITING_AT_RESTAURANT') {
        const assignedOrders = this.orders.filter(
          (o) => o.rider_id === rider.rider_id && o.state !== 'DELIVERED',
        );
        const allPrepared =
          assignedOrders.length > 0 && assignedOrders.every((o) => o.kpt_remaining_mins <= 0);
        if (allPrepared) {
          for (const order of assignedOrders) {
            order.state = 'OUT_FOR_DELIVERY';
          }
          this.assignDeliveryRoute(rider);
        }
        continue;
      }

      if (rider.route_coords.length < 2) {
        continue;
      }

      const mult = rider.segment_traffic_multipliers[rider.current_segment_idx] ?? 1.0;
      const progressStep = deltaMins / (BASE_SEGMENT_ETA_MINS * mult);
      let nextProgress = rider.segment_progress + progressStep;

      while (
        nextProgress >= 1.0 &&
        rider.current_segment_idx < rider.segment_traffic_multipliers.length - 1
      ) {
        nextProgress -= 1.0;
        rider.current_segment_idx += 1;
      }

      if (
        nextProgress >= 1.0 &&
        rider.current_segment_idx >= rider.segment_traffic_multipliers.length - 1
      ) {
        const lastCoord = rider.route_coords[rider.route_coords.length - 1];
        if (lastCoord) {
          rider.lat = lastCoord[0];
          rider.lon = lastCoord[1];
        }
        rider.segment_progress = 1.0;
        this.handleRouteCompletion(rider);
        continue;
      }

      rider.segment_progress = Number(nextProgress.toFixed(4));
      const segStart = rider.route_coords[rider.current_segment_idx];
      const segEnd = rider.route_coords[rider.current_segment_idx + 1];
      if (segStart && segEnd) {
        const [lat, lon] = interpolateCoord(segStart, segEnd, rider.segment_progress);
        rider.lat = lat;
        rider.lon = lon;
        rider.bearing = computeBearing(segStart, segEnd);
      }
      // Simulated Phase 2 mock telemetry fixtures (not real A* / GBFS graph search costs)
      rider.g_cost = Number((rider.g_cost + deltaMins).toFixed(2));
      rider.h_cost = Number(Math.max(0, computeRemainingRouteEta(rider)).toFixed(2));
    }
  }

  private handleRouteCompletion(rider: RiderSnapshot): void {
    const assignedOrders = this.orders.filter(
      (o) => o.rider_id === rider.rider_id && o.state !== 'DELIVERED',
    );

    if (rider.state === 'EN_ROUTE_TO_PICKUP') {
      const stillPreparing = assignedOrders.some((o) => o.kpt_remaining_mins > 0);
      if (stillPreparing) {
        rider.state = 'RIDER_WAITING_AT_RESTAURANT';
        rider.speed_kmh = 0.0;
        for (const order of assignedOrders) {
          if (order.kpt_remaining_mins > 0) {
            order.state = 'RIDER_WAITING_AT_RESTAURANT';
          }
        }
      } else {
        for (const order of assignedOrders) {
          order.state = 'OUT_FOR_DELIVERY';
        }
        this.assignDeliveryRoute(rider);
      }
      return;
    }

    if (rider.state === 'OUT_FOR_DELIVERY') {
      for (const order of assignedOrders) {
        order.state = 'DELIVERED';
        order.live_eta_mins = 0.0;
      }
      rider.state = 'IDLE';
      rider.speed_kmh = 0.0;
      rider.route_coords = [];
      rider.segment_traffic_multipliers = [];
      rider.current_segment_idx = 0;
      rider.segment_progress = 0.0;
      rider.pooled_order_ids = [];
      rider.live_eta_mins = 0.0;
      rider.g_cost = 0.0;
      rider.h_cost = 0.0;
    }
  }

  private recomputeEtas(): void {
    for (const rider of this.riders) {
      if (rider.state === 'IDLE') {
        rider.live_eta_mins = 0.0;
        continue;
      }

      const routeEta = computeRemainingRouteEta(rider);
      const assignedOrders = this.orders.filter(
        (o) => o.rider_id === rider.rider_id && o.state !== 'DELIVERED',
      );
      const maxKpt = assignedOrders.reduce((max, o) => Math.max(max, o.kpt_remaining_mins), 0);

      rider.live_eta_mins = Number(
        (rider.state === 'OUT_FOR_DELIVERY'
          ? routeEta
          : routeEta + maxKpt + DEFAULT_DELIVERY_TRANSIT_MINS
        ).toFixed(2),
      );

      for (const order of assignedOrders) {
        order.live_eta_mins = rider.live_eta_mins;
      }
    }

    for (const order of this.orders) {
      if (order.rider_id === null && order.state !== 'DELIVERED') {
        order.live_eta_mins = Number(
          (order.kpt_remaining_mins + DEFAULT_DELIVERY_TRANSIT_MINS).toFixed(2),
        );
      }
    }
  }
}

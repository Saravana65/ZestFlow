import {
  CreateOrderRequestSchema,
  KitchenDelayChaosRequestSchema,
  OrderStateSchema,
  SimulationSnapshotSchema,
  TrafficChaosRequestSchema,
} from '../src/schemas/simulation';
import type {
  CampusLocationsResponse,
  CategoriesListResponse,
  DietaryType,
  EligiblePoolingResponse,
  OrderDetailView,
  OrderListResponse,
  RestaurantDetailResponse,
  RestaurantMenuResponse,
  RestaurantPulseResponse,
  RestaurantsListResponse,
  ScheduleEstimateResponse,
  SearchResponse,
} from '../src/types/catalogue';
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
  buildMockCategories,
  MOCK_CAMPUS_LOCATIONS,
  MOCK_MENU_ITEMS,
  MOCK_RESTAURANTS,
} from './catalogueFixtures';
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

const BASE_SEGMENT_ETA_MINS = 0.25;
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

interface OrderCatalogueMeta {
  restaurant_id: string | null;
  menu_item_id: string | null;
  location_id: string | null;
  campus_zone_id: string | null;
  price_inr: number | null;
  dietary_type: DietaryType | null;
  kpt_total_mins: number;
}

export class MockSimulationEngine {
  private readonly clock: () => number;
  private readonly simSecondsPerTick: number;
  private simTimeMs = DEFAULT_SIM_START_MS;
  private running = true;
  private nextOrderSeq = 102;
  private riders: RiderSnapshot[] = [];
  private orders: OrderSnapshot[] = [];
  private orderMeta = new Map<string, OrderCatalogueMeta>();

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
    this.orderMeta.clear();
    this.orderMeta.set('ORD_100', {
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      campus_zone_id: 'ZONE_NORTH_HOSTELS',
      price_inr: 249.0,
      dietary_type: 'NON_VEG',
      kpt_total_mins: 14.0,
    });
    this.orderMeta.set('ORD_101', {
      restaurant_id: 'REST_ZAIKA',
      menu_item_id: 'ITEM_ZAIKA_PANEER_ROLL',
      location_id: 'LOC_ACADEMIC_MAIN',
      campus_zone_id: 'ZONE_ACADEMIC_CORE',
      price_inr: 129.0,
      dietary_type: 'VEG',
      kpt_total_mins: 8.0,
    });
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

  private resolveOrderInputs(input: CreateOrderRequest): {
    restaurant: string;
    foodItem: string;
    location: string;
    restaurantCoords: Coordinate;
    dropCoords: Coordinate;
    kptMins: number;
    freshnessLimit: number;
    meta: OrderCatalogueMeta;
  } {
    const restObj = input.restaurant_id
      ? MOCK_RESTAURANTS.find((r) => r.restaurant_id === input.restaurant_id)
      : MOCK_RESTAURANTS.find((r) => r.name.toLowerCase() === input.restaurant?.toLowerCase());

    if (input.restaurant_id && !restObj) {
      throw new MockApiError(404, `Unknown restaurant_id: ${input.restaurant_id}`);
    }
    if (restObj && !restObj.available) {
      throw new MockApiError(409, `Restaurant '${restObj.restaurant_id}' is currently unavailable`);
    }

    const itemObj = input.menu_item_id
      ? MOCK_MENU_ITEMS.find((i) => i.item_id === input.menu_item_id)
      : MOCK_MENU_ITEMS.find((i) => i.name.toLowerCase() === input.food_item?.toLowerCase());

    if (input.menu_item_id && !itemObj) {
      throw new MockApiError(404, `Unknown menu_item_id: ${input.menu_item_id}`);
    }
    if (itemObj && restObj && itemObj.restaurant_id !== restObj.restaurant_id) {
      throw new MockApiError(
        422,
        `menu_item_id '${itemObj.item_id}' does not belong to restaurant_id '${restObj.restaurant_id}'`,
      );
    }
    if (itemObj && !itemObj.available) {
      throw new MockApiError(409, `Menu item '${itemObj.item_id}' is currently unavailable`);
    }

    const locObj = input.location_id
      ? MOCK_CAMPUS_LOCATIONS.find((l) => l.location_id === input.location_id)
      : MOCK_CAMPUS_LOCATIONS.find(
          (l) =>
            l.name.toLowerCase() === input.location?.toLowerCase() ||
            l.gate_name.toLowerCase() === input.location?.toLowerCase(),
        );

    if (input.location_id && !locObj) {
      throw new MockApiError(404, `Unknown location_id: ${input.location_id}`);
    }

    const kptMins =
      input.kpt_mins ?? itemObj?.estimated_kpt_mins ?? restObj?.estimated_kpt_mins ?? 6.0;
    const freshnessLimit = input.freshness_limit_mins ?? itemObj?.freshness_limit_mins ?? 25.0;

    return {
      restaurant: input.restaurant ?? restObj?.name ?? 'Mehfil Biryani',
      foodItem: input.food_item ?? itemObj?.name ?? 'Chicken Dum Biryani',
      location: input.location ?? locObj?.gate_name ?? 'Hostel Gate 2',
      restaurantCoords: input.restaurant_coords
        ? [...input.restaurant_coords]
        : restObj
          ? [...restObj.coords]
          : [...DEMO_RESTAURANT_COORDS],
      dropCoords: input.drop_coords
        ? [...input.drop_coords]
        : locObj
          ? [...locObj.coords]
          : [17.521, 78.632],
      kptMins,
      freshnessLimit,
      meta: {
        restaurant_id: restObj?.restaurant_id ?? null,
        menu_item_id: itemObj?.item_id ?? null,
        location_id: locObj?.location_id ?? null,
        campus_zone_id: locObj?.campus_zone_id ?? null,
        price_inr: itemObj?.price_inr ?? null,
        dietary_type: itemObj?.dietary_type ?? null,
        kpt_total_mins: kptMins,
      },
    };
  }

  public createOrder(rawInput: unknown): CreateOrderResponse {
    const parsed = CreateOrderRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new MockApiError(422, parsed.error.issues[0]?.message ?? 'Invalid order payload');
    }

    const input: CreateOrderRequest = parsed.data;
    const resolved = this.resolveOrderInputs(input);
    const orderId = `ORD_${String(this.nextOrderSeq)}`;
    this.nextOrderSeq += 1;

    let kotTriggerMs = this.simTimeMs;
    let state: OrderSnapshot['state'] = 'KOT_FIRED_PREPARING';
    let kotFired = true;

    if (input.target_time !== null) {
      const targetMs = Date.parse(input.target_time);
      if (Number.isNaN(targetMs)) {
        throw new MockApiError(422, 'Invalid target_time timestamp');
      }
      const leadMs =
        (resolved.kptMins + DEFAULT_DELIVERY_TRANSIT_MINS + DEFAULT_KOT_BUFFER_MINS) * 60 * 1000;
      kotTriggerMs = targetMs - leadMs;
      if (kotTriggerMs > this.simTimeMs) {
        state = 'SCHEDULED_HOLD';
        kotFired = false;
      }
    }

    const order: OrderSnapshot = {
      order_id: orderId,
      rider_id: null,
      restaurant: resolved.restaurant,
      food_item: resolved.foodItem,
      location: resolved.location,
      restaurant_coords: resolved.restaurantCoords,
      drop_coords: resolved.dropCoords,
      state,
      created_at: formatKolkataIso(this.simTimeMs),
      target_time: input.target_time,
      kot_trigger_time: formatKolkataIso(kotTriggerMs),
      kot_fired: kotFired,
      kpt_remaining_mins: resolved.kptMins,
      live_eta_mins: Number((resolved.kptMins + DEFAULT_DELIVERY_TRANSIT_MINS).toFixed(2)),
      freshness_limit_mins: resolved.freshnessLimit,
      freshness_remaining_mins: resolved.freshnessLimit,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    };

    this.orders.push(order);
    this.orderMeta.set(orderId, resolved.meta);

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
    const resolved = this.resolveOrderInputs(input);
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

    const freshnessLimit = Math.max(20.0, resolved.freshnessLimit);
    const kptMins = input.kpt_mins ?? 5.0;
    const isPooled = candidateRider !== undefined && candidateRider.pooled_order_ids.length >= 2;

    const order: OrderSnapshot = {
      order_id: orderId,
      rider_id: assignedRiderId,
      restaurant: resolved.restaurant,
      food_item: resolved.foodItem,
      location: resolved.location,
      restaurant_coords: resolved.restaurantCoords,
      drop_coords: resolved.dropCoords,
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
    this.orderMeta.set(orderId, resolved.meta);
    this.recomputeEtas();

    return {
      success: true,
      order_id: orderId,
      state: order.state,
      rider_id: assignedRiderId,
      is_pooled: order.is_pooled,
    };
  }

  public getRestaurants(params: {
    cuisine?: string;
    availableOnly?: boolean;
  }): RestaurantsListResponse {
    const availableOnly = params.availableOnly ?? true;
    const cuisineLower = params.cuisine?.trim().toLowerCase();
    const filtered = MOCK_RESTAURANTS.filter((r) => {
      if (availableOnly && !r.available) {
        return false;
      }
      if (
        cuisineLower &&
        !r.cuisine_categories.some((c) => c.toLowerCase().includes(cuisineLower))
      ) {
        return false;
      }
      return true;
    });
    return { restaurants: filtered.map((r) => ({ ...r })), total: filtered.length };
  }

  public getRestaurantDetail(restaurantId: string): RestaurantDetailResponse {
    const restaurant = MOCK_RESTAURANTS.find((r) => r.restaurant_id === restaurantId);
    if (!restaurant) {
      throw new MockApiError(404, `Unknown restaurant_id: ${restaurantId}`);
    }
    const menu = MOCK_MENU_ITEMS.filter((i) => i.restaurant_id === restaurantId).map((i) => ({
      ...i,
    }));
    const pulse = this.getRestaurantPulse(restaurantId);
    return { restaurant: { ...restaurant }, menu, pulse };
  }

  public getRestaurantMenu(
    restaurantId: string,
    params: { category?: string; dietaryType?: string; availableOnly?: boolean },
  ): RestaurantMenuResponse {
    const restaurant = MOCK_RESTAURANTS.find((r) => r.restaurant_id === restaurantId);
    if (!restaurant) {
      throw new MockApiError(404, `Unknown restaurant_id: ${restaurantId}`);
    }
    if (params.dietaryType && params.dietaryType !== 'VEG' && params.dietaryType !== 'NON_VEG') {
      throw new MockApiError(422, `Invalid dietary_type: ${params.dietaryType}`);
    }
    const availableOnly = params.availableOnly ?? true;
    const categoryLower = params.category?.trim().toLowerCase();
    const items = MOCK_MENU_ITEMS.filter((i) => {
      if (i.restaurant_id !== restaurantId) {
        return false;
      }
      if (availableOnly && !i.available) {
        return false;
      }
      if (categoryLower && i.category.toLowerCase() !== categoryLower) {
        return false;
      }
      if (params.dietaryType && i.dietary_type !== params.dietaryType) {
        return false;
      }
      return true;
    }).map((i) => ({ ...i }));

    return {
      restaurant_id: restaurant.restaurant_id,
      restaurant_name: restaurant.name,
      items,
      total: items.length,
    };
  }

  public getCategories(): CategoriesListResponse {
    const categories = buildMockCategories();
    return { categories, total: categories.length };
  }

  public searchCatalogue(params: {
    q: string;
    cuisine?: string;
    category?: string;
    availableOnly?: boolean;
  }): SearchResponse {
    const qLower = params.q.trim().toLowerCase();
    const cuisineLower = params.cuisine?.trim().toLowerCase();
    const categoryLower = params.category?.trim().toLowerCase();
    const availableOnly = params.availableOnly ?? true;

    const restaurants = MOCK_RESTAURANTS.filter((r) => {
      if (availableOnly && !r.available) {
        return false;
      }
      if (
        cuisineLower &&
        !r.cuisine_categories.some((c) => c.toLowerCase().includes(cuisineLower))
      ) {
        return false;
      }
      if (!qLower) {
        return true;
      }
      return (
        r.name.toLowerCase().includes(qLower) ||
        r.cuisine_categories.some((c) => c.toLowerCase().includes(qLower))
      );
    }).map((r) => ({ ...r }));

    const items = MOCK_MENU_ITEMS.filter((i) => {
      if (availableOnly && !i.available) {
        return false;
      }
      if (categoryLower && i.category.toLowerCase() !== categoryLower) {
        return false;
      }
      if (!qLower) {
        return true;
      }
      return (
        i.name.toLowerCase().includes(qLower) ||
        i.description.toLowerCase().includes(qLower) ||
        i.category.toLowerCase().includes(qLower)
      );
    }).map((i) => ({ ...i }));

    return {
      query: params.q,
      restaurants,
      items,
      total_restaurants: restaurants.length,
      total_items: items.length,
    };
  }

  public getLocations(params: { zoneId?: string }): CampusLocationsResponse {
    const locations = MOCK_CAMPUS_LOCATIONS.filter(
      (l) => !params.zoneId || l.campus_zone_id === params.zoneId,
    ).map((l) => ({ ...l, coords: [...l.coords] as Coordinate, aliases: [...l.aliases] }));
    return { locations, total: locations.length };
  }

  public getOrders(params: { statusGroup?: string; state?: string }): OrderListResponse {
    if (params.state && !OrderStateSchema.safeParse(params.state).success) {
      throw new MockApiError(422, `Invalid order state filter: ${params.state}`);
    }

    const activeOrdersCount = this.orders.filter((o) => o.state !== 'DELIVERED').length;
    const activeAlgo: AlgorithmMode = activeOrdersCount >= 4 ? 'GREEDY_BEST_FIRST' : 'A_STAR';

    const detailed: OrderDetailView[] = this.orders.map((o) => {
      const meta = this.orderMeta.get(o.order_id);
      const rider = o.rider_id ? this.riders.find((r) => r.rider_id === o.rider_id) : undefined;
      return {
        ...o,
        restaurant_coords: [...o.restaurant_coords],
        drop_coords: [...o.drop_coords],
        review_tags: [...o.review_tags],
        kpt_total_mins: meta?.kpt_total_mins ?? Math.max(o.kpt_remaining_mins, 8.0),
        freshness_violated: o.freshness_remaining_mins <= 0,
        pool_id: o.is_pooled && o.rider_id ? `POOL_${o.rider_id}` : null,
        executed_algorithm: activeAlgo,
        rider_coords: rider ? [rider.lat, rider.lon] : null,
        route_coords: rider ? rider.route_coords.map(([lat, lon]) => [lat, lon]) : [],
        restaurant_id: meta?.restaurant_id ?? null,
        menu_item_id: meta?.menu_item_id ?? null,
        location_id: meta?.location_id ?? null,
        campus_zone_id: meta?.campus_zone_id ?? null,
        price_inr: meta?.price_inr ?? null,
        dietary_type: meta?.dietary_type ?? null,
      };
    });

    const filtered = detailed.filter((o) => {
      if (params.state && o.state !== params.state) {
        return false;
      }
      if (params.statusGroup === 'active') {
        return o.state !== 'DELIVERED' && o.state !== 'SCHEDULED_HOLD';
      }
      if (params.statusGroup === 'scheduled') {
        return o.state === 'SCHEDULED_HOLD';
      }
      if (params.statusGroup === 'completed') {
        return o.state === 'DELIVERED';
      }
      return true;
    });

    const counts = {
      total: detailed.length,
      active: detailed.filter((o) => o.state !== 'DELIVERED' && o.state !== 'SCHEDULED_HOLD')
        .length,
      scheduled: detailed.filter((o) => o.state === 'SCHEDULED_HOLD').length,
      completed: detailed.filter((o) => o.state === 'DELIVERED').length,
    };

    return { orders: filtered, total: filtered.length, counts };
  }

  public getOrderDetail(orderId: string): OrderDetailView {
    const all = this.getOrders({});
    const found = all.orders.find((o) => o.order_id === orderId);
    if (!found) {
      throw new MockApiError(404, `Unknown order_id: ${orderId}`);
    }
    return found;
  }

  public getRestaurantPulse(restaurantId: string): RestaurantPulseResponse {
    const restaurant = MOCK_RESTAURANTS.find((r) => r.restaurant_id === restaurantId);
    if (!restaurant) {
      throw new MockApiError(404, `Unknown restaurant_id: ${restaurantId}`);
    }
    return {
      restaurant_id: restaurant.restaurant_id,
      restaurant_name: restaurant.name,
      live_pulse_score: null,
      lifetime_avg_rating: null,
      review_tags: [],
      eligible_count: 0,
      confidence: 'INSUFFICIENT_DATA',
      preparation_performance: {
        avg_kpt_mins: null,
        sample_size: 0,
      },
      contains_demo_data: false,
    };
  }

  public getPoolingEligible(params: {
    restaurantId?: string;
    locationId?: string;
  }): EligiblePoolingResponse {
    if (
      params.restaurantId &&
      !MOCK_RESTAURANTS.some((r) => r.restaurant_id === params.restaurantId)
    ) {
      throw new MockApiError(404, `Unknown restaurant_id: ${params.restaurantId}`);
    }
    if (
      params.locationId &&
      !MOCK_CAMPUS_LOCATIONS.some((l) => l.location_id === params.locationId)
    ) {
      throw new MockApiError(404, `Unknown location_id: ${params.locationId}`);
    }

    const activeOrdersCount = this.orders.filter((o) => o.state !== 'DELIVERED').length;
    const activeAlgorithm: AlgorithmMode = activeOrdersCount >= 4 ? 'GREEDY_BEST_FIRST' : 'A_STAR';

    const opportunities = this.riders
      .filter((r) => r.state !== 'IDLE')
      .map((r) => {
        const riderOrders = this.orders.filter(
          (o) => o.rider_id === r.rider_id && o.state !== 'DELIVERED',
        );
        const remainingCapacity = Math.max(0, 3 - riderOrders.length);
        const minFreshness =
          riderOrders.length > 0
            ? Math.min(...riderOrders.map((o) => o.freshness_remaining_mins))
            : 0;
        const eligible = remainingCapacity >= 1 && minFreshness >= 10.0;
        const zoneIds = Array.from(
          new Set(
            riderOrders
              .map((o) => this.orderMeta.get(o.order_id)?.campus_zone_id)
              .filter((z): z is string => Boolean(z)),
          ),
        );

        return {
          rider_id: r.rider_id,
          pool_id: r.pooled_order_ids.length > 1 ? `POOL_${r.rider_id}` : null,
          rider_state: r.state,
          current_order_ids: [...r.pooled_order_ids],
          restaurants: Array.from(new Set(riderOrders.map((o) => o.restaurant))),
          drop_locations: Array.from(new Set(riderOrders.map((o) => o.location))),
          campus_zone_ids: zoneIds,
          remaining_capacity: remainingCapacity,
          min_freshness_remaining_mins: Number(minFreshness.toFixed(1)),
          eligible_for_pooling: eligible,
          reason: eligible
            ? `${String(remainingCapacity)} slot(s) open with min freshness ${minFreshness.toFixed(1)}m`
            : 'Insufficient capacity or freshness headroom (<10m)',
        };
      });

    return {
      active_algorithm: activeAlgorithm,
      opportunities,
      total_eligible_riders: opportunities.filter((o) => o.eligible_for_pooling).length,
    };
  }

  public estimateSchedule(rawInput: unknown): ScheduleEstimateResponse {
    if (typeof rawInput !== 'object' || rawInput === null) {
      throw new MockApiError(422, 'Invalid schedule estimate payload');
    }
    const body = rawInput as {
      restaurant?: string;
      food_item?: string;
      target_time?: string | null;
      kpt_mins?: number;
      transit_mins?: number;
    };
    const restaurant = body.restaurant ?? 'Mehfil Biryani';
    const foodItem = body.food_item ?? 'Chicken Dum Biryani';
    const kpt = body.kpt_mins ?? 12.0;
    const transit = body.transit_mins ?? 6.0;
    const opBuffer = 2.0;
    const handoverBuffer = 1.0;

    const targetMs = body.target_time ? Date.parse(body.target_time) : this.simTimeMs + 30 * 60_000;
    if (Number.isNaN(targetMs)) {
      throw new MockApiError(422, 'target_time must be valid timezone-aware ISO 8601');
    }
    const leadMs = (kpt + transit + opBuffer) * 60_000;
    const kotMs = targetMs - leadMs;
    const feasible = kotMs >= this.simTimeMs;

    return {
      feasible,
      restaurant,
      food_item: foodItem,
      target_time: body.target_time ?? null,
      kot_trigger_time: formatKolkataIso(Math.max(this.simTimeMs, kotMs)),
      estimated_food_ready_time: formatKolkataIso(Math.max(this.simTimeMs, kotMs) + kpt * 60_000),
      planned_rider_dispatch_time: formatKolkataIso(
        Math.max(this.simTimeMs, kotMs) + (kpt - 2) * 60_000,
      ),
      predicted_delivery_time: formatKolkataIso(feasible ? targetMs : this.simTimeMs + leadMs),
      estimated_kpt_mins: kpt,
      min_kpt_mins: Math.max(2, kpt - 2),
      max_kpt_mins: kpt + 4,
      estimated_transit_mins: transit,
      operational_buffer_mins: opBuffer,
      handover_buffer_mins: handoverBuffer,
      freshness_limit_mins: 25.0,
      kitchen_slot_available: true,
      delivery_slot_available: true,
      alternative_slots: feasible ? [] : [formatKolkataIso(this.simTimeMs + leadMs + 10 * 60_000)],
      reason: feasible
        ? null
        : 'Requested time is earlier than minimum preparation + transit lead time',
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

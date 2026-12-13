import type { AlgorithmMode, Coordinate, SimulationSnapshot } from '../../types/simulation';

export interface DisruptionBaseline {
  eventLabel: string;
  capturedAtSimTime: string;
  activeAlgorithm: AlgorithmMode;
  activeOrders: number;
  activeRiders: number;
  pooledOrders: number;
  riderId: string | null;
  segmentIndex: number | null;
  riderEtaMins: number | null;
  riderSpeedKmh: number | null;
  trafficMultiplier: number | null;
  routeVersion: number | null;
  remainingDistanceKm: number | null;
  orderId: string | null;
  kptRemainingMins: number | null;
  orderEtaMins: number | null;
  freshnessRemainingMins: number | null;
  isPooled: boolean | null;
  orderRiderId: string | null;
}

export interface ComparisonMetricRow {
  label: string;
  before: string;
  after: string;
  source: 'backend' | 'derived';
}

export interface MetricsSample {
  simTime: string;
  label: string;
  activeOrders: number;
  activeRiders: number;
  pooledOrders: number;
  avgEtaMins: number | null;
  maxTrafficMult: number;
  minFreshnessMins: number | null;
  avgKptMins: number | null;
}

export const MAX_METRICS_HISTORY = 60;

function haversineKm(a: Coordinate, b: Coordinate): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const r = 6371.0;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * sinLon * sinLon;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeRemainingRouteDistanceKm(
  routeCoords: Coordinate[],
  currentSegIdx: number,
  segmentProgress: number,
): number | null {
  if (routeCoords.length < 2) {
    return null;
  }
  const idx = Math.max(0, Math.min(routeCoords.length - 2, currentSegIdx));
  const curA = routeCoords[idx];
  const curB = routeCoords[idx + 1];
  if (!curA || !curB) {
    return null;
  }
  let totalKm = haversineKm(curA, curB) * Math.max(0, 1 - segmentProgress);
  for (let i = idx + 1; i < routeCoords.length - 1; i += 1) {
    const p1 = routeCoords[i];
    const p2 = routeCoords[i + 1];
    if (p1 && p2) {
      totalKm += haversineKm(p1, p2);
    }
  }
  return Number(totalKm.toFixed(2));
}

export function captureDisruptionBaseline(
  snapshot: SimulationSnapshot,
  opts: { eventLabel: string; riderId?: string; segmentIndex?: number; orderId?: string },
): DisruptionBaseline {
  const rider = opts.riderId ? snapshot.riders.find((r) => r.rider_id === opts.riderId) : undefined;
  const order = opts.orderId ? snapshot.orders.find((o) => o.order_id === opts.orderId) : undefined;
  const segIdx = opts.segmentIndex ?? rider?.current_segment_idx ?? null;
  const mult =
    rider && segIdx !== null ? (rider.segment_traffic_multipliers[segIdx] ?? null) : null;

  return {
    eventLabel: opts.eventLabel,
    capturedAtSimTime: snapshot.sim_time,
    activeAlgorithm: snapshot.active_algorithm,
    activeOrders: snapshot.orders.filter((o) => o.state !== 'DELIVERED').length,
    activeRiders: snapshot.riders.filter((r) => r.state !== 'IDLE').length,
    pooledOrders: snapshot.orders.filter((o) => o.is_pooled && o.state !== 'DELIVERED').length,
    riderId: rider?.rider_id ?? null,
    segmentIndex: segIdx,
    riderEtaMins: rider ? rider.live_eta_mins : null,
    riderSpeedKmh: rider ? rider.speed_kmh : null,
    trafficMultiplier: mult,
    routeVersion: rider ? rider.route_version : null,
    remainingDistanceKm: rider
      ? computeRemainingRouteDistanceKm(
          rider.route_coords,
          rider.current_segment_idx,
          rider.segment_progress,
        )
      : null,
    orderId: order?.order_id ?? null,
    kptRemainingMins: order ? order.kpt_remaining_mins : null,
    orderEtaMins: order ? order.live_eta_mins : null,
    freshnessRemainingMins: order ? order.freshness_remaining_mins : null,
    isPooled: order ? order.is_pooled : null,
    orderRiderId: order ? order.rider_id : null,
  };
}

function fmtNum(val: number | null, suffix: string): string {
  return val === null ? 'Unavailable' : `${val.toFixed(1)}${suffix}`;
}

export function computeDisruptionComparison(
  baseline: DisruptionBaseline,
  current: SimulationSnapshot,
): ComparisonMetricRow[] {
  const rows: ComparisonMetricRow[] = [];

  const curActiveOrders = current.orders.filter((o) => o.state !== 'DELIVERED').length;
  const curPooled = current.orders.filter((o) => o.is_pooled && o.state !== 'DELIVERED').length;

  rows.push({
    label: 'Routing Algorithm',
    before: baseline.activeAlgorithm,
    after: current.active_algorithm,
    source: 'backend',
  });
  rows.push({
    label: 'Active / Pooled Orders',
    before: `${String(baseline.activeOrders)} / ${String(baseline.pooledOrders)}`,
    after: `${String(curActiveOrders)} / ${String(curPooled)}`,
    source: 'backend',
  });

  if (baseline.riderId) {
    const curRider = current.riders.find((r) => r.rider_id === baseline.riderId);
    const curMult =
      curRider && baseline.segmentIndex !== null
        ? (curRider.segment_traffic_multipliers[baseline.segmentIndex] ?? null)
        : null;
    const curDist = curRider
      ? computeRemainingRouteDistanceKm(
          curRider.route_coords,
          curRider.current_segment_idx,
          curRider.segment_progress,
        )
      : null;

    rows.push({
      label: `Rider ${baseline.riderId} ETA`,
      before: fmtNum(baseline.riderEtaMins, ' min'),
      after: fmtNum(curRider ? curRider.live_eta_mins : null, ' min'),
      source: 'backend',
    });
    rows.push({
      label: `Rider ${baseline.riderId} Speed`,
      before: fmtNum(baseline.riderSpeedKmh, ' km/h'),
      after: fmtNum(curRider ? curRider.speed_kmh : null, ' km/h'),
      source: 'backend',
    });
    rows.push({
      label: `Segment ${String(baseline.segmentIndex ?? 0)} Multiplier`,
      before: fmtNum(baseline.trafficMultiplier, 'x'),
      after: fmtNum(curMult, 'x'),
      source: 'backend',
    });
    rows.push({
      label: `Route Version`,
      before: baseline.routeVersion !== null ? `v${String(baseline.routeVersion)}` : 'Unavailable',
      after: curRider ? `v${String(curRider.route_version)}` : 'Unavailable',
      source: 'backend',
    });
    rows.push({
      label: `Remaining Route Dist.`,
      before:
        baseline.remainingDistanceKm !== null
          ? `${baseline.remainingDistanceKm.toFixed(2)} km`
          : 'Unavailable',
      after: curDist !== null ? `${curDist.toFixed(2)} km` : 'Unavailable',
      source: 'derived',
    });
  }

  if (baseline.orderId) {
    const curOrder = current.orders.find((o) => o.order_id === baseline.orderId);
    rows.push({
      label: `${baseline.orderId} Kitchen Prep`,
      before: fmtNum(baseline.kptRemainingMins, ' min'),
      after: fmtNum(curOrder ? curOrder.kpt_remaining_mins : null, ' min'),
      source: 'backend',
    });
    rows.push({
      label: `${baseline.orderId} Live ETA`,
      before: fmtNum(baseline.orderEtaMins, ' min'),
      after: fmtNum(curOrder ? curOrder.live_eta_mins : null, ' min'),
      source: 'backend',
    });
    rows.push({
      label: `${baseline.orderId} Freshness`,
      before: fmtNum(baseline.freshnessRemainingMins, ' min'),
      after: fmtNum(curOrder ? curOrder.freshness_remaining_mins : null, ' min'),
      source: 'backend',
    });
    rows.push({
      label: `${baseline.orderId} Rider / Pool`,
      before: `${baseline.orderRiderId ?? 'None'} (${baseline.isPooled ? 'Pooled' : 'Single'})`,
      after: curOrder
        ? `${curOrder.rider_id ?? 'None'} (${curOrder.is_pooled ? 'Pooled' : 'Single'})`
        : 'Unavailable',
      source: 'backend',
    });
  }

  return rows;
}

export function appendBoundedMetricsSample(
  history: MetricsSample[],
  snapshot: SimulationSnapshot,
  maxSamples = MAX_METRICS_HISTORY,
): MetricsSample[] {
  const last = history[history.length - 1];
  if (last && last.simTime === snapshot.sim_time) {
    return history;
  }

  const active = snapshot.orders.filter((o) => o.state !== 'DELIVERED');
  const activeRiders = snapshot.riders.filter((r) => r.state !== 'IDLE');
  const pooled = active.filter((o) => o.is_pooled);
  const allMults = snapshot.riders.flatMap((r) => r.segment_traffic_multipliers);
  const maxTrafficMult = allMults.length > 0 ? Math.max(...allMults) : 1.0;

  const avgEtaMins =
    active.length > 0
      ? Number((active.reduce((s, o) => s + o.live_eta_mins, 0) / active.length).toFixed(2))
      : null;
  const minFreshnessMins =
    active.length > 0
      ? Number(Math.min(...active.map((o) => o.freshness_remaining_mins)).toFixed(2))
      : null;
  const avgKptMins =
    active.length > 0
      ? Number((active.reduce((s, o) => s + o.kpt_remaining_mins, 0) / active.length).toFixed(2))
      : null;

  const timePart = snapshot.sim_time.split('T')[1]?.slice(0, 8) ?? snapshot.sim_time;
  const sample: MetricsSample = {
    simTime: snapshot.sim_time,
    label: timePart,
    activeOrders: active.length,
    activeRiders: activeRiders.length,
    pooledOrders: pooled.length,
    avgEtaMins,
    maxTrafficMult,
    minFreshnessMins,
    avgKptMins,
  };

  const next = [...history, sample];
  return next.length > maxSamples ? next.slice(next.length - maxSamples) : next;
}

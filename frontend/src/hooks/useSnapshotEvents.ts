import { useState } from 'react';
import type { SimulationSnapshot } from '../types/simulation';

export interface SnapshotEvent {
  id: string;
  simTime: string;
  message: string;
  source?: 'BACKEND' | 'REQUEST';
}

const MAX_EVENTS = 40;

export function deriveSnapshotTransitions(
  prev: SimulationSnapshot | null,
  next: SimulationSnapshot,
): SnapshotEvent[] {
  if (!prev || prev.sim_time === next.sim_time) {
    return [];
  }

  // Detect simulation reset (all orders cleared)
  if (prev.orders.length > 0 && next.orders.length === 0) {
    return [
      {
        id: `${next.sim_time}-sim-reset`,
        simTime: next.sim_time,
        message: 'Simulation reset (orders cleared)',
        source: 'BACKEND',
      },
    ];
  }

  const events: SnapshotEvent[] = [];

  if (prev.active_algorithm !== next.active_algorithm) {
    events.push({
      id: `${next.sim_time}-algo-${next.active_algorithm}`,
      simTime: next.sim_time,
      message: `Algorithm switched: ${prev.active_algorithm} → ${next.active_algorithm}`,
      source: 'BACKEND',
    });
  }

  const prevOrders = new Map(prev.orders.map((o) => [o.order_id, o]));
  for (const order of next.orders) {
    const oldOrder = prevOrders.get(order.order_id);
    if (!oldOrder) {
      events.push({
        id: `${next.sim_time}-ord-new-${order.order_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} created (${order.state})`,
        source: 'BACKEND',
      });
      continue;
    }
    if (oldOrder.state !== order.state) {
      events.push({
        id: `${next.sim_time}-ord-state-${order.order_id}-${order.state}`,
        simTime: next.sim_time,
        message: `${order.order_id}: ${oldOrder.state} → ${order.state}`,
        source: 'BACKEND',
      });
    }
    if (oldOrder.rider_id !== order.rider_id && order.rider_id !== null) {
      events.push({
        id: `${next.sim_time}-ord-rider-${order.order_id}-${order.rider_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} assigned to ${order.rider_id}`,
        source: 'BACKEND',
      });
    }
    if (oldOrder.is_pooled !== order.is_pooled) {
      events.push({
        id: `${next.sim_time}-ord-pool-${order.order_id}-${String(order.is_pooled)}`,
        simTime: next.sim_time,
        message: `${order.order_id} ${order.is_pooled ? 'added to rider pool' : 'unpooled'}`,
        source: 'BACKEND',
      });
    }
    if (Math.abs(oldOrder.live_eta_mins - order.live_eta_mins) >= 0.5) {
      events.push({
        id: `${next.sim_time}-ord-eta-${order.order_id}-${order.live_eta_mins.toFixed(1)}`,
        simTime: next.sim_time,
        message: `${order.order_id} ETA: ${oldOrder.live_eta_mins.toFixed(1)}m → ${order.live_eta_mins.toFixed(1)}m`,
        source: 'BACKEND',
      });
    }
    if (!oldOrder.kot_fired && order.kot_fired) {
      events.push({
        id: `${next.sim_time}-ord-kot-${order.order_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} KOT triggered`,
      });
    }
    if (oldOrder.rider_id === null && order.rider_id !== null) {
      events.push({
        id: `${next.sim_time}-ord-rider-${order.order_id}-${order.rider_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} assigned to ${order.rider_id}`,
      });
    }
    if (!oldOrder.is_pooled && order.is_pooled) {
      events.push({
        id: `${next.sim_time}-ord-pool-${order.order_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} pooled`,
      });
    }
    if (
      order.state !== 'DELIVERED' &&
      oldOrder.freshness_remaining_mins >= 5 &&
      order.freshness_remaining_mins < 5
    ) {
      events.push({
        id: `${next.sim_time}-ord-fresh-${order.order_id}`,
        simTime: next.sim_time,
        message: `${order.order_id} freshness risk (<5m remaining)`,
      });
    }
  }

  const prevRiders = new Map(prev.riders.map((r) => [r.rider_id, r]));
  for (const rider of next.riders) {
    const oldRider = prevRiders.get(rider.rider_id);
    if (!oldRider) {
      continue;
    }
    if (oldRider.state !== rider.state) {
      events.push({
        id: `${next.sim_time}-rider-state-${rider.rider_id}-${rider.state}`,
        simTime: next.sim_time,
        message: `${rider.rider_id}: ${oldRider.state} → ${rider.state}`,
        source: 'BACKEND',
      });
    }
    if (oldRider.route_version !== rider.route_version) {
      events.push({
        id: `${next.sim_time}-rider-rv-${rider.rider_id}-${String(rider.route_version)}`,
        simTime: next.sim_time,
        message: `${rider.rider_id} route_version → v${String(rider.route_version)}`,
        source: 'BACKEND',
      });
    }
    const maxOldMult =
      oldRider.segment_traffic_multipliers.length > 0
        ? Math.max(...oldRider.segment_traffic_multipliers)
        : 1;
    const maxNewMult =
      rider.segment_traffic_multipliers.length > 0
        ? Math.max(...rider.segment_traffic_multipliers)
        : 1;
    if (Math.abs(maxOldMult - maxNewMult) >= 0.1) {
      events.push({
        id: `${next.sim_time}-rider-traffic-${rider.rider_id}-${maxNewMult.toFixed(1)}`,
        simTime: next.sim_time,
        message: `${rider.rider_id} traffic multiplier updated (${maxOldMult.toFixed(1)}x → ${maxNewMult.toFixed(1)}x)`,
        source: 'BACKEND',
      });
    } else if (
      oldRider.segment_traffic_multipliers.length === rider.segment_traffic_multipliers.length
    ) {
      for (let i = 0; i < rider.segment_traffic_multipliers.length; i += 1) {
        if (oldRider.segment_traffic_multipliers[i] !== rider.segment_traffic_multipliers[i]) {
          events.push({
            id: `${next.sim_time}-rider-traffic-${rider.rider_id}-${String(i)}`,
            simTime: next.sim_time,
            message: `${rider.rider_id} seg ${String(i)} traffic → ${String(rider.segment_traffic_multipliers[i])}x`,
          });
          break;
        }
      }
    }
  }

  return events;
}

export function mergeBoundedEvents(
  existing: SnapshotEvent[],
  incoming: SnapshotEvent[],
  maxEvents = MAX_EVENTS,
): SnapshotEvent[] {
  const seen = new Set<string>();
  const merged: SnapshotEvent[] = [];
  for (const evt of [...incoming, ...existing]) {
    if (seen.has(evt.id)) continue;
    seen.add(evt.id);
    merged.push(evt);
    if (merged.length >= maxEvents) break;
  }
  return merged;
}

export function useSnapshotEvents(snapshot: SimulationSnapshot | null): SnapshotEvent[] {
  const [state, setState] = useState<{
    prev: SimulationSnapshot | null;
    events: SnapshotEvent[];
  }>({
    prev: snapshot,
    events: [],
  });

  if (snapshot !== state.prev) {
    const isReset =
      !snapshot ||
      (state.prev !== null && Date.parse(snapshot.sim_time) < Date.parse(state.prev.sim_time)) ||
      (state.prev !== null &&
        snapshot !== null &&
        state.prev.orders.length > 0 &&
        snapshot.orders.length === 0);
    const transitions = snapshot && !isReset ? deriveSnapshotTransitions(state.prev, snapshot) : [];
    setState({
      prev: snapshot,
      events: !snapshot
        ? []
        : isReset
          ? transitions
          : mergeBoundedEvents(state.events, transitions),
    });
  }

  return state.events;
}

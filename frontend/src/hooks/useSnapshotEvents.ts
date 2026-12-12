import { useState } from 'react';
import type { SimulationSnapshot } from '../types/simulation';

export interface SnapshotEvent {
  id: string;
  simTime: string;
  message: string;
}

const MAX_EVENTS = 15;

export function deriveSnapshotTransitions(
  prev: SimulationSnapshot | null,
  next: SimulationSnapshot,
): SnapshotEvent[] {
  if (!prev || prev.sim_time === next.sim_time) {
    return [];
  }

  const events: SnapshotEvent[] = [];

  if (prev.active_algorithm !== next.active_algorithm) {
    events.push({
      id: `${next.sim_time}-algo`,
      simTime: next.sim_time,
      message: `Algorithm switched: ${prev.active_algorithm} → ${next.active_algorithm}`,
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
      });
    } else if (oldOrder.state !== order.state) {
      events.push({
        id: `${next.sim_time}-ord-state-${order.order_id}-${order.state}`,
        simTime: next.sim_time,
        message: `${order.order_id}: ${oldOrder.state} → ${order.state}`,
      });
    }
  }

  const prevRiders = new Map(prev.riders.map((r) => [r.rider_id, r]));
  for (const rider of next.riders) {
    const oldRider = prevRiders.get(rider.rider_id);
    if (oldRider && oldRider.state !== rider.state) {
      events.push({
        id: `${next.sim_time}-rider-state-${rider.rider_id}-${rider.state}`,
        simTime: next.sim_time,
        message: `${rider.rider_id}: ${oldRider.state} → ${rider.state}`,
      });
    } else if (oldRider && oldRider.route_version !== rider.route_version) {
      events.push({
        id: `${next.sim_time}-rider-rv-${rider.rider_id}-${String(rider.route_version)}`,
        simTime: next.sim_time,
        message: `${rider.rider_id} route_version → ${String(rider.route_version)}`,
      });
    }
  }

  return events;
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
    const transitions = snapshot ? deriveSnapshotTransitions(state.prev, snapshot) : [];
    setState({
      prev: snapshot,
      events: snapshot ? [...transitions, ...state.events].slice(0, MAX_EVENTS) : [],
    });
  }

  return state.events;
}

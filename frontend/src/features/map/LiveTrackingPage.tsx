import { useMemo, useState } from 'react';
import { Bike, MapPin, MapPinned } from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchOrderDetail, fetchOrders } from '../../services/apiClient';
import type { ConnectionStatus } from '../../store/simulationStore';
import type { SimulationSnapshot } from '../../types/simulation';
import {
  formatMinutes,
  formatOrderStateLabel,
  formatRiderStateLabel,
} from '../../utils/formatters';
import { MapViewportPanel } from './MapViewportPanel';

interface LiveTrackingPageProps {
  initialOrderId?: string;
  snapshot: SimulationSnapshot | null;
  connectionStatus: ConnectionStatus;
  isLiveDataInterrupted: boolean;
}

export function LiveTrackingPage({
  initialOrderId,
  snapshot,
  connectionStatus,
  isLiveDataInterrupted,
}: LiveTrackingPageProps) {
  const [prevInitial, setPrevInitial] = useState(initialOrderId);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialOrderId ?? '');
  if (initialOrderId !== prevInitial) {
    setPrevInitial(initialOrderId);
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
    }
  }

  const orderCountKey = snapshot ? String(snapshot.orders.length) : 'none';
  const ordersQuery = useAsyncData(`tracking-orders:${orderCountKey}`, (signal) =>
    fetchOrders({}, { signal }),
  );
  const orders = useMemo(() => ordersQuery.data?.orders ?? [], [ordersQuery.data]);

  const activeOrderId = useMemo(() => {
    if (selectedOrderId && orders.some((o) => o.order_id === selectedOrderId)) {
      return selectedOrderId;
    }
    const fallback = orders.find((o) => o.state !== 'DELIVERED') ?? orders[0];
    return fallback?.order_id ?? '';
  }, [orders, selectedOrderId]);

  const detailQuery = useAsyncData(
    activeOrderId ? `tracking-detail:${activeOrderId}` : null,
    (signal) => fetchOrderDetail(activeOrderId, { signal }),
  );

  const liveSnapshotOrder = useMemo(
    () => snapshot?.orders.find((o) => o.order_id === activeOrderId),
    [snapshot, activeOrderId],
  );

  const resolvedOrder = useMemo(() => {
    const detail = detailQuery.data;
    if (!detail) {
      return null;
    }
    if (!liveSnapshotOrder) {
      return detail;
    }
    return {
      ...detail,
      rider_id: liveSnapshotOrder.rider_id,
      state: liveSnapshotOrder.state,
      live_eta_mins: liveSnapshotOrder.live_eta_mins,
      kpt_remaining_mins: liveSnapshotOrder.kpt_remaining_mins,
      freshness_remaining_mins: liveSnapshotOrder.freshness_remaining_mins,
    };
  }, [detailQuery.data, liveSnapshotOrder]);

  const assignedRider = useMemo(() => {
    if (!snapshot || !resolvedOrder?.rider_id) {
      return null;
    }
    return snapshot.riders.find((r) => r.rider_id === resolvedOrder.rider_id) ?? null;
  }, [snapshot, resolvedOrder]);

  const error = ordersQuery.error ?? detailQuery.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPinned className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#171717]">Live Order Tracking</h1>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="tracking-order-select" className="text-xs font-medium text-neutral-600">
            Order:
          </label>
          <select
            id="tracking-order-select"
            value={activeOrderId}
            disabled={orders.length === 0}
            onChange={(e) => {
              setSelectedOrderId(e.target.value);
            }}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] focus:border-[#FC8019] focus:outline-none"
          >
            {orders.length === 0 ? (
              <option value="">No active orders</option>
            ) : (
              orders.map((o) => (
                <option key={o.order_id} value={o.order_id}>
                  {o.order_id} — {o.food_item}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px] items-start">
        <MapViewportPanel
          snapshot={snapshot}
          connectionStatus={connectionStatus}
          isLiveDataInterrupted={isLiveDataInterrupted}
        />

        <aside className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#171717] border-b border-[#F5F5F5] pb-3">
            Tracking Details
          </h2>

          {!resolvedOrder ? (
            <p className="text-xs text-neutral-500">
              Select an order to view live pickup, drop-off, and rider telemetry.
            </p>
          ) : (
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-neutral-500">Order &amp; Status</dt>
                <dd className="mt-0.5 flex items-center justify-between font-semibold text-[#171717]">
                  <span>{resolvedOrder.order_id}</span>
                  <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-[#FC8019]">
                    {formatOrderStateLabel(resolvedOrder.state)}
                  </span>
                </dd>
              </div>

              <div>
                <dt className="text-neutral-500">Item</dt>
                <dd className="mt-0.5 font-medium text-[#171717]">
                  {resolvedOrder.food_item} · {resolvedOrder.restaurant}
                </dd>
              </div>

              <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-medium text-[#171717]">
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                  <span>Pickup &rarr; Destination</span>
                </div>
                <p className="font-mono text-[11px] text-neutral-600">
                  Pickup: [{resolvedOrder.restaurant_coords[0].toFixed(4)},{' '}
                  {resolvedOrder.restaurant_coords[1].toFixed(4)}]
                </p>
                <p className="font-mono text-[11px] text-neutral-600">
                  Drop ({resolvedOrder.location}): [{resolvedOrder.drop_coords[0].toFixed(4)},{' '}
                  {resolvedOrder.drop_coords[1].toFixed(4)}]
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-2.5">
                  <dt className="text-neutral-500">Live ETA</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#171717]">
                    {resolvedOrder.state === 'DELIVERED'
                      ? 'Delivered'
                      : formatMinutes(resolvedOrder.live_eta_mins)}
                  </dd>
                </div>

                <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-2.5">
                  <dt className="text-neutral-500">Assigned Rider</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 font-mono font-semibold text-[#171717]">
                    <Bike className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                    {assignedRider
                      ? `${assignedRider.rider_id} (${formatRiderStateLabel(assignedRider.state)})`
                      : (resolvedOrder.rider_id ?? 'Unassigned')}
                  </dd>
                </div>
              </div>

              {assignedRider && assignedRider.route_coords.length >= 2 && (
                <p className="text-[11px] text-neutral-500">
                  Live route active ({String(assignedRider.route_coords.length)} waypoints, segment{' '}
                  {String(assignedRider.current_segment_idx + 1)} of{' '}
                  {String(assignedRider.segment_traffic_multipliers.length)}).
                </p>
              )}
            </dl>
          )}
        </aside>
      </div>
    </div>
  );
}

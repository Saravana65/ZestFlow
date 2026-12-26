import { useMemo, useState } from 'react';
import { AlertTriangle, Bike, Clock, Layers, MapPin, MapPinned } from 'lucide-react';
import { FreshnessIndicator } from '../../components/FreshnessIndicator';
import { PunctualityBadge } from '../../components/PunctualityBadge';
import { ScheduledDeliveryTimeline } from '../../components/ScheduledDeliveryTimeline';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchOrderDetail, fetchOrders } from '../../services/apiClient';
import type { ConnectionStatus } from '../../store/simulationStore';
import type { OrderSnapshot, SimulationSnapshot } from '../../types/simulation';
import {
  formatMinutes,
  formatOrderStateLabel,
  formatRiderStateLabel,
  formatSimClock,
} from '../../utils/formatters';
import { evaluatePunctuality } from '../../utils/scheduling';
import { ReverseKotTimeline } from '../orders/ReverseKotTimeline';
import { DeliveryMap } from './DeliveryMap';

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
    const fallback =
      orders.find((o) => o.state !== 'DELIVERED' && o.state !== 'CANCELLED') ?? orders[0];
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
    if (
      !snapshot ||
      !resolvedOrder?.rider_id ||
      resolvedOrder.state === 'DELIVERED' ||
      resolvedOrder.state === 'CANCELLED'
    ) {
      return null;
    }
    return snapshot.riders.find((r) => r.rider_id === resolvedOrder.rider_id) ?? null;
  }, [snapshot, resolvedOrder]);

  const mapOrders: OrderSnapshot[] = useMemo(() => {
    if (!resolvedOrder) {
      return [];
    }
    return [
      {
        order_id: resolvedOrder.order_id,
        rider_id: resolvedOrder.rider_id,
        restaurant: resolvedOrder.restaurant,
        food_item: resolvedOrder.food_item,
        location: resolvedOrder.location,
        restaurant_coords: resolvedOrder.restaurant_coords,
        drop_coords: resolvedOrder.drop_coords,
        state: resolvedOrder.state,
        created_at: resolvedOrder.created_at,
        target_time: resolvedOrder.target_time,
        kot_trigger_time: resolvedOrder.kot_trigger_time,
        kot_fired: resolvedOrder.kot_fired,
        kpt_remaining_mins: resolvedOrder.kpt_remaining_mins,
        live_eta_mins: resolvedOrder.live_eta_mins,
        freshness_limit_mins: resolvedOrder.freshness_limit_mins,
        freshness_remaining_mins: resolvedOrder.freshness_remaining_mins,
        live_pulse_score: resolvedOrder.live_pulse_score,
        review_tags: resolvedOrder.review_tags,
        is_pooled: resolvedOrder.is_pooled,
      },
    ];
  }, [resolvedOrder]);

  const mapRiders = useMemo(() => (assignedRider ? [assignedRider] : []), [assignedRider]);

  const disruptionNotice = useMemo(() => {
    if (!resolvedOrder) {
      return null;
    }
    if (resolvedOrder.kpt_remaining_mins > resolvedOrder.kpt_total_mins) {
      return 'Kitchen preparation is taking longer than expected.';
    }
    if (
      assignedRider &&
      assignedRider.segment_traffic_multipliers.some((multiplier) => multiplier >= 1.5)
    ) {
      return 'Traffic congestion may affect your arrival time.';
    }
    return null;
  }, [resolvedOrder, assignedRider]);

  const error = ordersQuery.error ?? detailQuery.error;
  const punctuality = resolvedOrder ? evaluatePunctuality(resolvedOrder, snapshot?.sim_time) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPinned className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold text-[#171717]">Live Order Tracking</h1>
            <p className="text-[11px] text-neutral-500">
              Simulated rider movement along computed road-network route
            </p>
          </div>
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

      {disruptionNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{disruptionNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px] items-start">
        <DeliveryMap
          riders={mapRiders}
          orders={mapOrders}
          isStale={isLiveDataInterrupted}
          loading={snapshot === null && connectionStatus === 'connecting'}
          unavailable={
            snapshot === null && connectionStatus !== 'connecting' && isLiveDataInterrupted
          }
          {...(assignedRider ? { selectedRiderId: assignedRider.rider_id } : {})}
          {...(resolvedOrder &&
          !assignedRider &&
          resolvedOrder.state !== 'DELIVERED' &&
          resolvedOrder.state !== 'CANCELLED'
            ? { infoBanner: 'Live rider tracking will begin after rider assignment.' }
            : {})}
          title="Live Delivery Map"
        />

        <aside className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#171717] border-b border-[#F5F5F5] pb-3">
            Order Status
          </h2>

          {!resolvedOrder ? (
            <p className="text-xs text-neutral-500">
              Select an order to track its live delivery progress.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-neutral-600">
                  {resolvedOrder.order_id}
                </span>
                <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 font-semibold text-[#FC8019]">
                  {formatOrderStateLabel(resolvedOrder.state)}
                </span>
              </div>

              <div>
                <p className="text-sm font-bold text-[#171717]">{resolvedOrder.food_item}</p>
                <p className="text-xs text-neutral-600">{resolvedOrder.restaurant}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {resolvedOrder.target_time &&
                  resolvedOrder.state !== 'SCHEDULED_HOLD' &&
                  resolvedOrder.state !== 'CANCELLED' &&
                  punctuality && <PunctualityBadge punctuality={punctuality} />}
                {resolvedOrder.is_pooled && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-[#FFF3E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#FC8019]">
                    <Layers className="h-3 w-3" aria-hidden="true" />
                    Pooled delivery (shared batch)
                  </span>
                )}
              </div>

              {resolvedOrder.state !== 'DELIVERED' &&
                resolvedOrder.state !== 'CANCELLED' && (
                  <FreshnessIndicator
                    remainingMins={resolvedOrder.freshness_remaining_mins}
                    limitMins={resolvedOrder.freshness_limit_mins}
                  />
                )}

              <ScheduledDeliveryTimeline
                state={resolvedOrder.state}
                createdAt={resolvedOrder.created_at}
                targetTime={resolvedOrder.target_time}
                kotTriggerTime={resolvedOrder.kot_trigger_time}
                kotFired={resolvedOrder.kot_fired}
                kptRemainingMins={resolvedOrder.kpt_remaining_mins}
                simTimeIso={snapshot?.sim_time}
              />

              <dl className="space-y-2.5 border-t border-[#F5F5F5] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="inline-flex items-center gap-1.5 text-neutral-500">
                    <MapPin className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                    Delivery Location
                  </dt>
                  <dd className="font-medium text-[#171717]">{resolvedOrder.location}</dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="inline-flex items-center gap-1.5 text-neutral-500">
                    <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                    Live ETA
                  </dt>
                  <dd className="font-mono font-semibold text-[#171717]">
                    {resolvedOrder.state === 'DELIVERED'
                      ? 'Delivered'
                      : resolvedOrder.state === 'CANCELLED'
                        ? 'Cancelled'
                        : formatMinutes(resolvedOrder.live_eta_mins)}
                  </dd>
                </div>

                {assignedRider && resolvedOrder.state !== 'DELIVERED' && resolvedOrder.state !== 'CANCELLED' && (
                  <div className="flex items-center justify-between">
                    <dt className="text-neutral-500">Remaining Distance</dt>
                    <dd className="font-mono text-[#171717]">
                      {(() => {
                        const target =
                          assignedRider.state === 'EN_ROUTE_TO_PICKUP'
                            ? resolvedOrder.restaurant_coords
                            : resolvedOrder.drop_coords;
                        const dLat = ((target[0] - assignedRider.lat) * Math.PI) / 180;
                        const dLon = ((target[1] - assignedRider.lon) * Math.PI) / 180;
                        const a =
                          Math.sin(dLat / 2) ** 2 +
                          Math.cos((assignedRider.lat * Math.PI) / 180) *
                            Math.cos((target[0] * Math.PI) / 180) *
                            Math.sin(dLon / 2) ** 2;
                        const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
                        return `${km.toFixed(2)} km`;
                      })()}
                    </dd>
                  </div>
                )}

                {resolvedOrder.target_time && (
                  <div className="flex items-center justify-between">
                    <dt className="text-neutral-500">Requested Delivery</dt>
                    <dd className="font-mono text-[#171717]">
                      {formatSimClock(resolvedOrder.target_time)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <dt className="inline-flex items-center gap-1.5 text-neutral-500">
                    <Bike className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                    Assigned Rider
                  </dt>
                  <dd className="font-medium text-[#171717]">
                    {resolvedOrder.state === 'CANCELLED'
                      ? 'Not Applicable'
                      : assignedRider
                        ? `${assignedRider.rider_id} (${formatRiderStateLabel(assignedRider.state)})`
                        : (resolvedOrder.rider_id ?? 'Awaiting assignment')}
                  </dd>
                </div>
                {resolvedOrder.state === 'CANCELLED' && resolvedOrder.cancelled_at && (
                  <div className="flex items-center justify-between">
                    <dt className="text-neutral-500">Cancelled At</dt>
                    <dd className="font-mono text-[#171717]">
                      {formatSimClock(resolvedOrder.cancelled_at)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </aside>
      </div>

      {resolvedOrder && (
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-5">
          {resolvedOrder.state === 'CANCELLED' ? (
            <div className="space-y-2 text-xs">
              <h3 className="text-sm font-bold text-red-700">Order Cancelled</h3>
              <p className="text-neutral-700">
                Your order has been cancelled and will not be delivered.
              </p>
              {resolvedOrder.cancelled_at && (
                <p className="font-mono text-neutral-600">
                  Cancelled at: {formatSimClock(resolvedOrder.cancelled_at)}
                </p>
              )}
              {resolvedOrder.target_time && (
                <p className="font-mono text-neutral-500">
                  Original requested delivery: {formatSimClock(resolvedOrder.target_time)}
                </p>
              )}
            </div>
          ) : resolvedOrder.state === 'DELIVERED' ? (
            <div className="space-y-2 text-xs">
              <h3 className="text-sm font-bold text-emerald-700">Order Delivered</h3>
              <p className="text-neutral-700">
                Your order from {resolvedOrder.restaurant} has been delivered to{' '}
                {resolvedOrder.location}.
              </p>
            </div>
          ) : (
            <ReverseKotTimeline
              order={resolvedOrder}
              simTime={snapshot?.sim_time}
              isStale={isLiveDataInterrupted}
            />
          )}
        </section>
      )}
    </div>
  );
}

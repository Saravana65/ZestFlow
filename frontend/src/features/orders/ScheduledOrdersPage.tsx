import { useMemo, useState } from 'react';
import { CalendarClock, MapPinned, RefreshCw } from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  isOrderCancellationEligible,
  useOrderCancellation,
} from '../../hooks/useOrderCancellation';
import { fetchOrders } from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatInr, formatSimClock } from '../../utils/formatters';
import { formatKotCountdown } from '../../utils/scheduling';
import { formatCustomerLifecycleLabel, formatIstDateTime } from '../../utils/timelyOrdering';
import { CancelOrderDialog } from './CancelOrderDialog';
import { ReverseKotTimeline } from './ReverseKotTimeline';

interface ScheduledOrdersPageProps {
  snapshot: SimulationSnapshot | null;
  isStale: boolean;
  onNavigate: (path: string) => void;
}

export function ScheduledOrdersPage({ snapshot, isStale, onNavigate }: ScheduledOrdersPageProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const {
    cancelTargetId,
    cancelling,
    cancelFeedback,
    requestCancel,
    dismissCancel,
    confirmCancel,
  } = useOrderCancellation(() => {
    setRefreshTick((t) => t + 1);
  });
  const orderCountKey = snapshot ? String(snapshot.orders.length) : 'none';

  const { data, loading, error } = useAsyncData(
    `scheduled-orders:${orderCountKey}:${String(refreshTick)}`,
    (signal) => fetchOrders({ statusGroup: 'scheduled' }, { signal }),
  );

  const scheduledOrders = useMemo(() => {
    const orders = data?.orders ?? [];
    const liveById = new Map((snapshot?.orders ?? []).map((o) => [o.order_id, o]));
    const liveIds = snapshot ? new Set(snapshot.orders.map((o) => o.order_id)) : null;

    return orders
      .filter((o) => !liveIds || liveIds.has(o.order_id))
      .map((o) => {
        const live = liveById.get(o.order_id);
        if (!live) {
          return o;
        }
        return {
          ...o,
          rider_id: live.rider_id,
          state: live.state,
          kot_fired: live.kot_fired,
          kot_trigger_time: live.kot_trigger_time,
          kpt_remaining_mins: live.kpt_remaining_mins,
          live_eta_mins: live.live_eta_mins,
          freshness_remaining_mins: live.freshness_remaining_mins,
          is_pooled: live.is_pooled,
        };
      })
      .filter((o) => o.target_time !== null);
  }, [data, snapshot]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#171717]">Scheduled Orders</h1>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Reverse KOT scheduling holds kitchen tickets until the optimal preparation trigger time
            on the simulation clock ({formatSimClock(snapshot?.sim_time)} IST).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setRefreshTick((t) => t + 1);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && scheduledOrders.length === 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center space-y-3">
          <CalendarClock className="mx-auto h-8 w-8 text-neutral-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#171717]">No upcoming scheduled orders</p>
          <p className="text-xs text-neutral-500">
            Choose “Schedule delivery” at checkout to reserve a future campus delivery time.
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate('/restaurants');
            }}
            className="rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e57112]"
          >
            Schedule an Order
          </button>
        </div>
      )}

      {!loading && !error && scheduledOrders.length > 0 && (
        <div className="space-y-4">
          {scheduledOrders.map((order) => (
            <article
              key={order.order_id}
              className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F5F5F5] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-neutral-500">
                      {order.order_id}
                    </span>
                    <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-xs font-semibold text-[#FC8019]">
                      {formatCustomerLifecycleLabel(order.state)}
                    </span>
                    {order.rider_id && (
                      <span className="rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#171717]">
                        Rider {order.rider_id}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#171717]">
                    {order.food_item} · {order.restaurant}
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Deliver to {order.location} · Requested {formatIstDateTime(order.target_time)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {order.price_inr !== null && (
                    <span className="font-mono text-sm font-semibold text-[#171717]">
                      {formatInr(order.price_inr)}
                    </span>
                  )}
                  {isOrderCancellationEligible(order, snapshot?.sim_time) && (
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={() => {
                        requestCancel(order.order_id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Cancel Order
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(`/tracking/${order.order_id}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC8019] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#e57112]"
                  >
                    <MapPinned className="h-3.5 w-3.5" aria-hidden="true" />
                    Track Order
                  </button>
                </div>
              </div>

              {order.state === 'SCHEDULED_HOLD' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${
                      isOrderCancellationEligible(order, snapshot?.sim_time)
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {isOrderCancellationEligible(order, snapshot?.sim_time)
                      ? 'Cancellation available'
                      : 'Cancellation closed'}
                  </span>
                  <span className="font-mono text-neutral-600">
                    Cancel before{' '}
                    {formatSimClock(order.cancellation_deadline ?? order.kot_trigger_time)} (
                    {formatKotCountdown(
                      order.cancellation_deadline ?? order.kot_trigger_time,
                      snapshot?.sim_time,
                      order.kot_fired,
                    )}
                    )
                  </span>
                </div>
              )}

              <ReverseKotTimeline
                order={order}
                simTime={snapshot?.sim_time}
                isStale={isStale}
                compact
              />
            </article>
          ))}
        </div>
      )}

      {cancelFeedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            cancelFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {cancelFeedback.message}
        </div>
      )}

      <CancelOrderDialog
        open={cancelTargetId !== null}
        cancelling={cancelling}
        onKeep={dismissCancel}
        onConfirm={() => {
          void confirmCancel();
        }}
      />
    </div>
  );
}

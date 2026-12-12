import { useMemo, useState } from 'react';
import { CalendarClock, Clock, MapPinned, ReceiptText, RefreshCw } from 'lucide-react';
import { PunctualityBadge } from '../../components/PunctualityBadge';
import { ScheduledDeliveryTimeline } from '../../components/ScheduledDeliveryTimeline';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchOrders } from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';
import {
  formatInr,
  formatMinutes,
  formatOrderStateLabel,
  formatSimClock,
} from '../../utils/formatters';
import { evaluatePunctuality, formatKotCountdown } from '../../utils/scheduling';

interface OrdersPageProps {
  snapshot: SimulationSnapshot | null;
  initialTab?: 'all' | 'active' | 'scheduled' | 'completed';
  onNavigate: (path: string) => void;
}

export function OrdersPage({ snapshot, initialTab = 'all', onNavigate }: OrdersPageProps) {
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [statusGroup, setStatusGroup] = useState<'all' | 'active' | 'scheduled' | 'completed'>(
    initialTab,
  );
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setStatusGroup(initialTab);
  }

  const [refreshTick, setRefreshTick] = useState(0);
  const orderCountKey = snapshot ? String(snapshot.orders.length) : 'none';

  const { data, loading, error } = useAsyncData(
    `orders:${orderCountKey}:${String(refreshTick)}`,
    (signal) => fetchOrders({}, { signal }),
  );

  const mergedOrders = useMemo(() => {
    const orders = data?.orders ?? [];
    const liveById = new Map((snapshot?.orders ?? []).map((o) => [o.order_id, o]));
    const liveIds = snapshot ? new Set(snapshot.orders.map((o) => o.order_id)) : null;

    const synced = orders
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
          kpt_remaining_mins: live.kpt_remaining_mins,
          live_eta_mins: live.live_eta_mins,
          freshness_remaining_mins: live.freshness_remaining_mins,
          is_pooled: live.is_pooled,
        };
      });

    return synced.filter((o) => {
      if (statusGroup === 'active') {
        return o.state !== 'DELIVERED' && o.state !== 'SCHEDULED_HOLD';
      }
      if (statusGroup === 'scheduled') {
        return o.target_time !== null || o.state === 'SCHEDULED_HOLD';
      }
      if (statusGroup === 'completed') {
        return o.state === 'DELIVERED';
      }
      return true;
    });
  }, [data, snapshot, statusGroup]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {initialTab === 'scheduled' ? (
            <CalendarClock className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          ) : (
            <ReceiptText className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          )}
          <h1 className="text-xl font-bold text-[#171717]">
            {initialTab === 'scheduled' ? 'Scheduled Orders' : 'My Orders'}
          </h1>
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

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'active', label: 'Active' },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'completed', label: 'Completed' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setStatusGroup(tab.key);
            }}
            aria-pressed={statusGroup === tab.key}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
              statusGroup === tab.key
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]"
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

      {!loading && !error && mergedOrders.length === 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center space-y-3">
          <p className="text-sm text-neutral-600">
            No orders in this category for the current session.
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate('/restaurants');
            }}
            className="rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e57112]"
          >
            Browse Restaurants
          </button>
        </div>
      )}

      {!loading && !error && mergedOrders.length > 0 && (
        <div className="space-y-4">
          {mergedOrders.map((order) => {
            const punctuality = evaluatePunctuality(order, snapshot?.sim_time);
            const kotCountdown = formatKotCountdown(
              order.kot_trigger_time,
              snapshot?.sim_time,
              order.kot_fired,
            );
            const isScheduled = order.target_time !== null || order.state === 'SCHEDULED_HOLD';

            return (
              <article
                key={order.order_id}
                className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-neutral-500">
                        {order.order_id}
                      </span>
                      <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-xs font-semibold text-[#FC8019]">
                        {formatOrderStateLabel(order.state)}
                      </span>
                      {isScheduled && <PunctualityBadge punctuality={punctuality} />}
                      {order.is_pooled && (
                        <span className="rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-neutral-700">
                          Pooled
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-sm font-bold text-[#171717]">
                      {order.food_item} · {order.restaurant}
                    </h2>
                    <p className="text-xs text-neutral-500">Deliver to: {order.location}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    {order.price_inr !== null && (
                      <span className="font-mono text-sm font-semibold text-[#171717]">
                        {formatInr(order.price_inr)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(`/tracking/${order.order_id}`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019]"
                    >
                      <MapPinned className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                      Track Order
                    </button>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 border-t border-[#F5F5F5] pt-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-neutral-500">Live ETA</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#171717]">
                      {order.state === 'DELIVERED'
                        ? 'Delivered'
                        : formatMinutes(order.live_eta_mins)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">KOT Trigger</dt>
                    <dd className="mt-0.5 font-mono text-[#171717]">
                      {formatSimClock(order.kot_trigger_time)} ({kotCountdown})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Target Time</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-mono text-[#171717]">
                      <Clock className="h-3 w-3 text-[#FC8019]" aria-hidden="true" />
                      {order.target_time ? formatSimClock(order.target_time) : 'Immediate'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-neutral-500">Assigned Rider</dt>
                    <dd className="mt-0.5 font-mono text-[#171717]">
                      {order.rider_id ?? 'Unassigned'}
                    </dd>
                  </div>
                </dl>

                {isScheduled && (
                  <div className="border-t border-[#F5F5F5] pt-3">
                    <ScheduledDeliveryTimeline
                      state={order.state}
                      createdAt={order.created_at}
                      targetTime={order.target_time}
                      kotTriggerTime={order.kot_trigger_time}
                      kotFired={order.kot_fired}
                      kptRemainingMins={order.kpt_remaining_mins}
                      simTimeIso={snapshot?.sim_time}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

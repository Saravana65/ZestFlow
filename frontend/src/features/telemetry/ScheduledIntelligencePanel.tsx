import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { PunctualityBadge } from '../../components/PunctualityBadge';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatMinutes, formatSimClock } from '../../utils/formatters';
import { evaluatePunctuality, formatKotCountdown } from '../../utils/scheduling';

interface ScheduledIntelligencePanelProps {
  snapshot: SimulationSnapshot | null;
}

export function ScheduledIntelligencePanel({ snapshot }: ScheduledIntelligencePanelProps) {
  const scheduledOrders =
    snapshot?.orders.filter((o) => o.target_time !== null || o.state === 'SCHEDULED_HOLD') ?? [];

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const selectedOrder =
    scheduledOrders.find((o) => o.order_id === selectedOrderId) ?? scheduledOrders[0];

  const kotCountdown = selectedOrder
    ? formatKotCountdown(
        selectedOrder.kot_trigger_time,
        snapshot?.sim_time,
        selectedOrder.kot_fired,
      )
    : '—';
  const punctuality = selectedOrder ? evaluatePunctuality(selectedOrder, snapshot?.sim_time) : null;

  return (
    <section
      aria-label="Scheduled Delivery Intelligence"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Scheduled Delivery</h2>
        </div>
        {punctuality && <PunctualityBadge punctuality={punctuality} />}
      </div>

      <div className="rounded-lg border border-orange-200 bg-[#FFF3E8] px-2.5 py-1.5 text-[11px] text-orange-950">
        <span className="font-mono font-semibold">
          T_trigger = T_target - (KPT + Transit + Buffer)
        </span>
      </div>

      {scheduledOrders.length === 0 ? (
        <p className="text-xs text-neutral-500">
          No scheduled orders in the current simulation snapshot.
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="sim-scheduled-order-select"
              className="block text-xs font-medium text-neutral-600"
            >
              Scheduled Order
            </label>
            <select
              id="sim-scheduled-order-select"
              value={selectedOrder?.order_id ?? ''}
              onChange={(e) => {
                setSelectedOrderId(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 focus:border-[#FC8019] focus:outline-none"
            >
              {scheduledOrders.map((o) => (
                <option key={o.order_id} value={o.order_id}>
                  {o.order_id} — {o.food_item} ({o.state})
                </option>
              ))}
            </select>
          </div>

          {selectedOrder && (
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Target Time</dt>
                <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
                  {selectedOrder.target_time ? formatSimClock(selectedOrder.target_time) : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Sim Clock</dt>
                <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
                  {formatSimClock(snapshot?.sim_time)}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">KOT Trigger</dt>
                <dd className="mt-0.5 font-mono text-neutral-900">
                  {formatSimClock(selectedOrder.kot_trigger_time)}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Time Until KOT</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#FC8019]">{kotCountdown}</dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">KPT Left</dt>
                <dd className="mt-0.5 font-mono text-neutral-900">
                  {formatMinutes(selectedOrder.kpt_remaining_mins)}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Delivery ETA</dt>
                <dd className="mt-0.5 font-mono text-neutral-900">
                  {formatMinutes(selectedOrder.live_eta_mins)}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Freshness Left</dt>
                <dd className="mt-0.5 font-mono text-neutral-900">
                  {formatMinutes(selectedOrder.freshness_remaining_mins)}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
                <dt className="text-[11px] text-neutral-500">Rider / State</dt>
                <dd className="mt-0.5 font-mono text-neutral-900 truncate">
                  {selectedOrder.rider_id ?? 'Unassigned'} · {selectedOrder.state}
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}
    </section>
  );
}

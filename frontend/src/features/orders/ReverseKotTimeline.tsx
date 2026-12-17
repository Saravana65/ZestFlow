import { CheckCircle2, Clock, Flame, Info } from 'lucide-react';
import type { OrderState } from '../../types/simulation';
import { formatMinutes } from '../../utils/formatters';
import {
  computeScheduledCountdowns,
  evaluatePredictedAccuracy,
  formatCountdownSeconds,
  formatCustomerLifecycleLabel,
  formatIstDateTime,
  getFreshnessStatus,
} from '../../utils/timelyOrdering';

interface ReverseKotTimelineProps {
  order: {
    order_id: string;
    state: OrderState;
    created_at: string;
    target_time: string | null;
    kot_trigger_time: string;
    kot_fired: boolean;
    kpt_remaining_mins: number;
    live_eta_mins: number;
    freshness_limit_mins: number;
    freshness_remaining_mins: number;
  };
  simTime: string | undefined;
  isStale?: boolean;
  compact?: boolean;
}

const LIFECYCLE_STAGES: readonly OrderState[] = [
  'SCHEDULED_HOLD',
  'KOT_FIRED_PREPARING',
  'RIDER_WAITING_AT_RESTAURANT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

const ACCURACY_STYLES: Record<string, string> = {
  early: 'border-sky-200 bg-sky-50 text-sky-800',
  on_time: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  late: 'border-amber-200 bg-amber-50 text-amber-800',
  unavailable: 'border-[#E5E5E5] bg-[#F5F5F5] text-neutral-600',
};

export function ReverseKotTimeline({
  order,
  simTime,
  isStale = false,
  compact = false,
}: ReverseKotTimelineProps) {
  if (order.state === 'CANCELLED') {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-900">
        <p className="font-semibold">Order Cancelled</p>
        <p className="mt-0.5 text-red-800">
          Your order has been cancelled and will not be delivered.
        </p>
        {order.target_time && (
          <p className="mt-1 font-mono text-[11px] text-red-700">
            Original requested delivery: {formatIstDateTime(order.target_time)}
          </p>
        )}
      </div>
    );
  }

  const countdowns = computeScheduledCountdowns(order.target_time, order.kot_trigger_time, simTime);
  const accuracy = evaluatePredictedAccuracy({
    state: order.state,
    targetTime: order.target_time,
    liveEtaMins: order.live_eta_mins,
    simTime,
  });
  const freshness = getFreshnessStatus(order.freshness_remaining_mins, order.freshness_limit_mins);
  const activeStageIdx = LIFECYCLE_STAGES.indexOf(order.state);

  return (
    <div className="space-y-3">
      {/* Customer-friendly 5-stage lifecycle progress */}
      <ol
        aria-label="Order lifecycle timeline"
        className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-1 sm:grid-cols-5'}`}
      >
        {LIFECYCLE_STAGES.map((stage, idx) => {
          const isCompleted =
            activeStageIdx > idx || (stage === 'DELIVERED' && order.state === 'DELIVERED');
          const isCurrent = activeStageIdx === idx && order.state !== 'DELIVERED';
          return (
            <li
              key={stage}
              className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                isCurrent
                  ? 'border-[#FC8019] bg-[#FFF3E8] text-[#171717] font-semibold'
                  : isCompleted
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-[#E5E5E5] bg-[#F5F5F5] text-neutral-500'
              }`}
            >
              <div className="flex items-center gap-1.5">
                {isCompleted ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isCurrent ? 'bg-[#FC8019]' : 'bg-neutral-300'
                    }`}
                  />
                )}
                <span className="leading-tight">{formatCustomerLifecycleLabel(stage)}</span>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Reverse KOT & Freshness Schedule Details */}
      <div className="rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]/70 p-3.5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
            <Flame className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Reverse KOT Schedule</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${ACCURACY_STYLES[accuracy.status] ?? ''}`}
            >
              {accuracy.label}
              {accuracy.deltaMinutes !== null && accuracy.deltaMinutes !== 0
                ? ` (${accuracy.deltaMinutes > 0 ? '+' : ''}${String(accuracy.deltaMinutes)}m)`
                : ''}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${freshness.toneClass}`}
            >
              {freshness.label}: {formatMinutes(order.freshness_remaining_mins)} /{' '}
              {formatMinutes(order.freshness_limit_mins)}
            </span>
          </div>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] text-neutral-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FC8019]" aria-hidden="true" />
          <span>
            <strong>KOT (Kitchen Order Ticket):</strong> The backend holds your order until the
            calculated kitchen trigger time so food is prepared fresh for your requested arrival.
          </span>
        </p>

        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-[11px]">
          <div className="rounded-lg border border-[#E5E5E5] bg-white p-2.5">
            <dt className="text-neutral-500">Order Placed</dt>
            <dd className="mt-0.5 font-mono font-medium text-[#171717]">
              {formatIstDateTime(order.created_at)}
            </dd>
          </div>

          <div className="rounded-lg border border-[#E5E5E5] bg-white p-2.5">
            <dt className="text-neutral-500">KOT Activation</dt>
            <dd className="mt-0.5 font-mono font-medium text-[#171717]">
              {order.kot_fired
                ? `Fired (${formatIstDateTime(order.kot_trigger_time)})`
                : formatIstDateTime(order.kot_trigger_time)}
            </dd>
            {order.state === 'SCHEDULED_HOLD' && (
              <dd className="mt-1 text-[10px] font-semibold text-[#FC8019]">
                {isStale
                  ? 'Countdown paused (stale stream)'
                  : `Starts in ${formatCountdownSeconds(countdowns.kotRemainingSeconds)}`}
              </dd>
            )}
          </div>

          <div className="rounded-lg border border-[#E5E5E5] bg-white p-2.5">
            <dt className="text-neutral-500">Requested Delivery</dt>
            <dd className="mt-0.5 font-mono font-medium text-[#171717]">
              {order.target_time ? formatIstDateTime(order.target_time) : 'Immediate'}
            </dd>
            {order.target_time && order.state !== 'DELIVERED' && (
              <dd className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-700">
                <Clock className="h-3 w-3 text-[#FC8019]" aria-hidden="true" />
                {isStale
                  ? 'Countdown paused'
                  : `${formatCountdownSeconds(countdowns.deliveryRemainingSeconds)} remaining`}
              </dd>
            )}
          </div>

          <div className="rounded-lg border border-[#E5E5E5] bg-white p-2.5">
            <dt className="text-neutral-500">Kitchen Prep &amp; ETA</dt>
            <dd className="mt-0.5 font-mono font-medium text-[#171717]">
              Prep: {formatMinutes(order.kpt_remaining_mins)} · ETA:{' '}
              {order.state === 'DELIVERED' ? 'Delivered' : formatMinutes(order.live_eta_mins)}
            </dd>
            <dd className="mt-1 text-[10px] text-neutral-500">
              Quality estimate only (not a guarantee)
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { OrderState } from '../types/simulation';
import { formatMinutes, formatSimClock } from '../utils/formatters';
import { formatKotCountdown } from '../utils/scheduling';

interface ScheduledDeliveryTimelineProps {
  state: OrderState;
  createdAt: string;
  targetTime: string | null;
  kotTriggerTime: string;
  kotFired: boolean;
  kptRemainingMins: number;
  simTimeIso: string | undefined;
}

interface StageDef {
  key: string;
  label: string;
  detail?: string;
}

function getCompletedStageIndex(state: OrderState, kotFired: boolean): number {
  switch (state) {
    case 'SCHEDULED_HOLD':
      return 1;
    case 'KOT_FIRED_PREPARING':
      return kotFired ? 3 : 2;
    case 'RIDER_WAITING_AT_RESTAURANT':
      return 4;
    case 'OUT_FOR_DELIVERY':
      return 5;
    case 'DELIVERED':
      return 6;
    case 'CANCELLED':
      return -1;
  }
}

export function ScheduledDeliveryTimeline({
  state,
  createdAt,
  targetTime,
  kotTriggerTime,
  kotFired,
  kptRemainingMins,
  simTimeIso,
}: ScheduledDeliveryTimelineProps) {
  const prefersReduced = useReducedMotion();
  const activeIdx = getCompletedStageIndex(state, kotFired);
  const kotCountdown = formatKotCountdown(kotTriggerTime, simTimeIso, kotFired);

  const stages: readonly StageDef[] = [
    { key: 'placed', label: 'Order placed', detail: formatSimClock(createdAt) },
    {
      key: 'hold',
      label: 'Scheduled hold',
      detail: targetTime ? `Target ${formatSimClock(targetTime)}` : 'Immediate',
    },
    {
      key: 'kot',
      label: 'Kitchen preparation triggered',
      detail: kotFired ? `Fired (${formatSimClock(kotTriggerTime)})` : `In ${kotCountdown}`,
    },
    {
      key: 'prep',
      label: 'Food preparation',
      detail: kptRemainingMins > 0 ? `${formatMinutes(kptRemainingMins)} left` : 'Ready',
    },
    { key: 'pickup', label: 'Rider waiting or pickup' },
    { key: 'transit', label: 'Out for delivery' },
    { key: 'delivered', label: 'Delivered' },
  ];

  return (
    <div className="space-y-2.5">
      {!kotFired && state === 'SCHEDULED_HOLD' && (
        <div className="flex items-center justify-between rounded-lg border border-orange-200 bg-[#FFF3E8] px-3 py-2 text-xs text-orange-950">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            Countdown until kitchen prep
          </span>
          <span className="font-mono font-bold text-[#FC8019]">{kotCountdown}</span>
        </div>
      )}

      <ol aria-label="Scheduled delivery timeline" className="space-y-2">
        {stages.map((stage, idx) => {
          const completed = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <motion.li
              key={stage.key}
              initial={prefersReduced ? false : { opacity: 0.7 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="flex items-center gap-2 min-w-0">
                {completed ? (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isCurrent ? 'text-[#FC8019]' : 'text-emerald-600'
                    }`}
                    aria-hidden="true"
                  />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-neutral-300" aria-hidden="true" />
                )}
                <span
                  className={`truncate ${
                    completed ? 'font-semibold text-[#171717]' : 'text-neutral-400'
                  }`}
                >
                  {stage.label}
                </span>
              </span>
              {stage.detail && (
                <span className="shrink-0 font-mono text-[11px] text-neutral-500">
                  {stage.detail}
                </span>
              )}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

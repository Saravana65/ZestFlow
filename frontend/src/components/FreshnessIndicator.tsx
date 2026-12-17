import { classifyFreshness } from '../utils/freshness';

interface FreshnessIndicatorProps {
  remainingMins: number;
  limitMins: number;
  compact?: boolean;
}

export function FreshnessIndicator({
  remainingMins,
  limitMins,
  compact = false,
}: FreshnessIndicatorProps) {
  const info = classifyFreshness(remainingMins, limitMins);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${info.badgeClass}`}
        >
          {info.label}
        </span>
        <span className="font-mono text-[11px] text-neutral-700">
          {remainingMins.toFixed(1)} / {limitMins.toFixed(0)} min
        </span>
      </div>
      {!compact && (
        <div
          role="progressbar"
          aria-label="Food freshness remaining"
          aria-valuenow={info.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200"
        >
          <div
            className={`h-full transition-all ${info.barColor}`}
            style={{ width: `${String(info.percent)}%` }}
          />
        </div>
      )}
    </div>
  );
}

interface FreshnessIndicatorProps {
  remainingMins: number;
  limitMins: number;
  compact?: boolean;
}

export type FreshnessStatus = 'healthy' | 'approaching' | 'risk';

/**
 * Frontend-only presentation thresholds for freshness progress bars.
 * Authoritative pooling freshness rules (>= 10m headroom) remain in the backend.
 */
export function classifyFreshness(
  remainingMins: number,
  limitMins: number,
): {
  status: FreshnessStatus;
  label: string;
  barColor: string;
  badgeClass: string;
  percent: number;
} {
  const safeLimit = limitMins > 0 ? limitMins : 1;
  const percent = Math.max(0, Math.min(100, Math.round((remainingMins / safeLimit) * 100)));

  if (remainingMins < 5 || percent < 25) {
    return {
      status: 'risk',
      label: 'Freshness risk',
      barColor: 'bg-red-500',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      percent,
    };
  }
  if (remainingMins < 10 || percent < 50) {
    return {
      status: 'approaching',
      label: 'Approaching freshness limit',
      barColor: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      percent,
    };
  }
  return {
    status: 'healthy',
    label: 'Healthy',
    barColor: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    percent,
  };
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

import { BarChart3 } from 'lucide-react';
import type { MetricsSample } from './disruptionAnalytics';

interface LiveImpactChartsProps {
  samples: MetricsSample[];
}

interface SparklineProps {
  title: string;
  values: (number | null)[];
  color: string;
  unit: string;
}

function SparklineCard({ title, values, color, unit }: SparklineProps) {
  const numeric = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const latest = numeric[numeric.length - 1];

  const width = 200;
  const height = 44;
  let pathD = '';

  if (numeric.length >= 2) {
    const minVal = Math.min(...numeric);
    const maxVal = Math.max(...numeric);
    const range = maxVal - minVal || 1;
    pathD = numeric
      .map((val, idx) => {
        const x = (idx / (numeric.length - 1)) * (width - 8) + 4;
        const y = height - 6 - ((val - minVal) / range) * (height - 12);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  return (
    <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5]/60 p-3 space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-neutral-600">{title}</span>
        <span className="font-mono font-semibold text-[#171717]">
          {latest !== undefined ? `${latest.toFixed(1)}${unit}` : 'N/A'}
        </span>
      </div>
      {numeric.length < 2 ? (
        <div className="flex h-11 items-center justify-center text-[10px] text-neutral-400">
          Observing snapshots...
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${String(width)} ${String(height)}`}
          className="h-11 w-full overflow-visible"
          aria-label={`${title} trend`}
        >
          <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

export function LiveImpactCharts({ samples }: LiveImpactChartsProps) {
  return (
    <section
      aria-label="Live Impact Charts"
      className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-[#F5F5F5] pb-2.5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#171717]">Live Impact Trends</h2>
        </div>
        <span className="font-mono text-[11px] text-neutral-500">
          {String(samples.length)} ticks
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <SparklineCard
          title="Avg Live ETA"
          values={samples.map((s) => s.avgEtaMins)}
          color="#FC8019"
          unit="m"
        />
        <SparklineCard
          title="Active Orders"
          values={samples.map((s) => s.activeOrders)}
          color="#171717"
          unit=""
        />
        <SparklineCard
          title="Max Traffic Multiplier"
          values={samples.map((s) => s.maxTrafficMult)}
          color="#DC2626"
          unit="x"
        />
        <SparklineCard
          title="Min Freshness Headroom"
          values={samples.map((s) => s.minFreshnessMins)}
          color="#059669"
          unit="m"
        />
      </div>
    </section>
  );
}

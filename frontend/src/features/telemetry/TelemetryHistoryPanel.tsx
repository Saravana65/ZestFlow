import { useState } from 'react';
import { LineChart } from 'lucide-react';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatSimClock } from '../../utils/formatters';

interface TelemetrySample {
  simTime: string;
  etaMins: number;
  gCost: number;
  hCost: number;
}

interface TelemetryHistoryPanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId: string;
}

const MAX_SAMPLES = 30;

function buildSparklinePoints(values: number[], width: number, height: number): string {
  if (values.length < 2) {
    return '';
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function TelemetryHistoryPanel({ snapshot, selectedRiderId }: TelemetryHistoryPanelProps) {
  const rider = snapshot?.riders.find((r) => r.rider_id === selectedRiderId) ?? snapshot?.riders[0];

  const [state, setState] = useState<{
    riderId: string;
    lastSimTime: string | null;
    samples: TelemetrySample[];
  }>({
    riderId: rider?.rider_id ?? '',
    lastSimTime: null,
    samples: [],
  });

  if (!snapshot || !rider) {
    if (state.samples.length > 0) {
      setState({ riderId: '', lastSimTime: null, samples: [] });
    }
  } else {
    const isReset =
      state.lastSimTime !== null && Date.parse(snapshot.sim_time) < Date.parse(state.lastSimTime);
    const riderChanged = rider.rider_id !== state.riderId;

    if (isReset || riderChanged) {
      setState({
        riderId: rider.rider_id,
        lastSimTime: snapshot.sim_time,
        samples: [
          {
            simTime: snapshot.sim_time,
            etaMins: rider.live_eta_mins,
            gCost: rider.g_cost,
            hCost: rider.h_cost,
          },
        ],
      });
    } else if (snapshot.sim_time !== state.lastSimTime) {
      setState({
        riderId: rider.rider_id,
        lastSimTime: snapshot.sim_time,
        samples: [
          ...state.samples,
          {
            simTime: snapshot.sim_time,
            etaMins: rider.live_eta_mins,
            gCost: rider.g_cost,
            hCost: rider.h_cost,
          },
        ].slice(-MAX_SAMPLES),
      });
    }
  }

  const etaPoints = buildSparklinePoints(
    state.samples.map((s) => s.etaMins),
    240,
    48,
  );
  const latest = state.samples[state.samples.length - 1];

  return (
    <section
      aria-label="Live Telemetry History"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <LineChart className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Telemetry History</h2>
        </div>
        <span className="font-mono text-[11px] text-neutral-500">
          {String(state.samples.length)} / {String(MAX_SAMPLES)}
        </span>
      </div>

      {state.samples.length < 2 ? (
        <p className="text-xs text-neutral-500">
          Collecting live WebSocket telemetry samples for {rider?.rider_id ?? 'rider'}...
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-neutral-600">
            <span>Live ETA trend ({rider?.rider_id})</span>
            <span className="font-mono">
              {latest ? `${latest.etaMins.toFixed(1)}m @ ${formatSimClock(latest.simTime)}` : ''}
            </span>
          </div>
          <svg
            viewBox="0 0 240 48"
            className="h-12 w-full rounded-lg border border-neutral-200 bg-neutral-50"
            role="img"
            aria-label="Live ETA sparkline"
          >
            <polyline
              fill="none"
              stroke="#FC8019"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={etaPoints}
            />
          </svg>
        </div>
      )}
    </section>
  );
}

import { useState } from 'react';
import { Compass } from 'lucide-react';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatAlgorithmLabel, formatMinutes, formatRiderStateLabel } from '../../utils/formatters';
import { AlgorithmCostVisualization } from './AlgorithmCostVisualization';

interface RoutingIntelligencePanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId?: string;
  onSelectRider?: (riderId: string) => void;
}

export function RoutingIntelligencePanel({
  snapshot,
  selectedRiderId: controlledRiderId,
  onSelectRider,
}: RoutingIntelligencePanelProps) {
  const [internalRiderId, setInternalRiderId] = useState<string>('');

  const effectiveRiderId = controlledRiderId ?? internalRiderId;
  const riders = snapshot?.riders ?? [];
  const selectedRider = riders.find((r) => r.rider_id === effectiveRiderId) ?? riders[0];

  const assignedOrders =
    snapshot && selectedRider
      ? snapshot.orders.filter(
          (o) =>
            o.rider_id === selectedRider.rider_id &&
            o.state !== 'DELIVERED' &&
            o.state !== 'CANCELLED',
        )
      : [];

  const minFreshnessRemaining =
    assignedOrders.length > 0
      ? Math.min(...assignedOrders.map((o) => o.freshness_remaining_mins))
      : null;

  const currentTrafficMult =
    selectedRider && selectedRider.segment_traffic_multipliers.length > 0
      ? (selectedRider.segment_traffic_multipliers[selectedRider.current_segment_idx] ?? 1.0)
      : null;

  const poolingStatus = !selectedRider
    ? '—'
    : selectedRider.state === 'IDLE'
      ? 'Idle'
      : selectedRider.pooled_order_ids.length > 1
        ? `Pooled (${String(selectedRider.pooled_order_ids.length)} orders)`
        : 'Single order';

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3.5">
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Routing Intelligence</h2>
        </div>
        {selectedRider && (
          <span className="font-mono text-[11px] text-neutral-500">
            v{String(selectedRider.route_version)}
          </span>
        )}
      </div>

      <div>
        <label
          htmlFor="routing-rider-select"
          className="block text-xs font-medium text-neutral-600"
        >
          Selected Rider
        </label>
        <select
          id="routing-rider-select"
          value={selectedRider?.rider_id ?? ''}
          disabled={riders.length === 0}
          onChange={(e) => {
            setInternalRiderId(e.target.value);
            onSelectRider?.(e.target.value);
          }}
          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 focus:border-[#FC8019] focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-400"
        >
          {riders.length === 0 ? (
            <option value="">No riders available</option>
          ) : (
            riders.map((rider) => (
              <option key={rider.rider_id} value={rider.rider_id}>
                {rider.rider_id} — {formatRiderStateLabel(rider.state)}
              </option>
            ))
          )}
        </select>
      </div>

      <AlgorithmCostVisualization
        algorithm={snapshot?.active_algorithm}
        gCost={selectedRider?.g_cost}
        hCost={selectedRider?.h_cost}
      />

      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Algorithm</dt>
          <dd className="mt-0.5 font-semibold text-[#FC8019] truncate">
            {snapshot ? formatAlgorithmLabel(snapshot.active_algorithm) : '—'}
          </dd>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Live ETA</dt>
          <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
            {selectedRider ? formatMinutes(selectedRider.live_eta_mins) : '—'}
          </dd>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Segment / Progress</dt>
          <dd className="mt-0.5 font-mono text-neutral-900">
            {selectedRider && selectedRider.route_coords.length >= 2
              ? `#${String(selectedRider.current_segment_idx)} (${String(Math.round(selectedRider.segment_progress * 100))}%)`
              : '—'}
          </dd>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Traffic Multiplier</dt>
          <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
            {currentTrafficMult !== null ? `${currentTrafficMult.toFixed(1)}x` : '—'}
          </dd>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Freshness Left</dt>
          <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
            {minFreshnessRemaining !== null ? formatMinutes(minFreshnessRemaining) : '—'}
          </dd>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
          <dt className="text-[11px] text-neutral-500">Pooling Status</dt>
          <dd className="mt-0.5 font-medium text-neutral-900 truncate">{poolingStatus}</dd>
        </div>
      </dl>
    </section>
  );
}

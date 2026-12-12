import { useState } from 'react';
import { Activity, Compass, ListTree } from 'lucide-react';
import {
  mergeBoundedEvents,
  useSnapshotEvents,
  type SnapshotEvent,
} from '../../hooks/useSnapshotEvents';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatAlgorithmLabel, formatMinutes, formatSimClock } from '../../utils/formatters';

interface RoutingIntelligencePanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId?: string;
  onSelectRider?: (riderId: string) => void;
  extraEvents?: SnapshotEvent[];
}

export function RoutingIntelligencePanel({
  snapshot,
  selectedRiderId: controlledRiderId,
  onSelectRider,
  extraEvents = [],
}: RoutingIntelligencePanelProps) {
  const [internalRiderId, setInternalRiderId] = useState<string>('');
  const snapshotEvents = useSnapshotEvents(snapshot);
  const events = mergeBoundedEvents(snapshotEvents, extraEvents);

  const effectiveRiderId = controlledRiderId ?? internalRiderId;
  const riders = snapshot?.riders ?? [];
  const selectedRider = riders.find((r) => r.rider_id === effectiveRiderId) ?? riders[0];

  const assignedOrders =
    snapshot && selectedRider
      ? snapshot.orders.filter(
          (o) => o.rider_id === selectedRider.rider_id && o.state !== 'DELIVERED',
        )
      : [];

  const minFreshnessRemaining =
    assignedOrders.length > 0
      ? Math.min(...assignedOrders.map((o) => o.freshness_remaining_mins))
      : null;

  const isAStar = snapshot?.active_algorithm === 'A_STAR';
  const showTotalCostF =
    isAStar &&
    selectedRider !== undefined &&
    Number.isFinite(selectedRider.g_cost) &&
    Number.isFinite(selectedRider.h_cost);

  const poolingStatus = !selectedRider
    ? '—'
    : selectedRider.state === 'IDLE'
      ? 'Idle'
      : selectedRider.pooled_order_ids.length > 1
        ? `Pooled (${String(selectedRider.pooled_order_ids.length)} orders)`
        : 'Single order';

  return (
    <aside className="flex flex-col gap-4">
      <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-neutral-900">Routing Intelligence</h2>
          </div>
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
                  {rider.rider_id} — {rider.state}
                </option>
              ))
            )}
          </select>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="col-span-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <dt className="text-[11px] text-neutral-500">Current Algorithm</dt>
            <dd className="mt-0.5 font-semibold text-[#FC8019]">
              {snapshot ? formatAlgorithmLabel(snapshot.active_algorithm) : '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <dt className="text-[11px] text-neutral-500">Live ETA</dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {selectedRider ? formatMinutes(selectedRider.live_eta_mins) : '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <dt className="text-[11px] text-neutral-500">Freshness Left</dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {minFreshnessRemaining !== null ? formatMinutes(minFreshnessRemaining) : '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <dt className="text-[11px] text-neutral-500">Actual Cost (g)</dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {selectedRider ? selectedRider.g_cost.toFixed(2) : '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
            <dt className="text-[11px] text-neutral-500">Heuristic Cost (h)</dt>
            <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
              {selectedRider ? selectedRider.h_cost.toFixed(2) : '—'}
            </dd>
          </div>

          {showTotalCostF && (
            <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2">
              <dt className="text-[11px] text-orange-800">Total Cost (f = g + h)</dt>
              <dd className="mt-0.5 font-mono font-semibold text-orange-950">
                {(selectedRider.g_cost + selectedRider.h_cost).toFixed(2)}
              </dd>
            </div>
          )}

          <div
            className={`${showTotalCostF ? '' : 'col-span-2 '}rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2`}
          >
            <dt className="text-[11px] text-neutral-500">Pooling Status</dt>
            <dd className="mt-0.5 font-medium text-neutral-900">{poolingStatus}</dd>
          </div>
        </dl>
      </section>

      <section className="flex-1 rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <ListTree className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-neutral-900">Simulation Events</h2>
          </div>
          <Activity className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
        </div>

        {events.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-500">
            Waiting for state transitions from live snapshots.
          </p>
        ) : (
          <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
            {events.map((event) => (
              <li
                key={event.id}
                className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-neutral-500">
                    {formatSimClock(event.simTime)}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                      event.source === 'REQUEST'
                        ? 'bg-[#FFF3E8] text-[#FC8019]'
                        : 'bg-white text-neutral-600 border border-[#E5E5E5]'
                    }`}
                  >
                    {event.source === 'REQUEST' ? 'OPERATOR' : 'BACKEND'}
                  </span>
                </div>
                <p className="mt-0.5 text-neutral-800">{event.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}

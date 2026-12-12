import { Layers } from 'lucide-react';
import { FreshnessIndicator } from '../../components/FreshnessIndicator';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchPoolingEligible } from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatMinutes } from '../../utils/formatters';

interface PoolingIntelligencePanelProps {
  snapshot: SimulationSnapshot | null;
  selectedRiderId: string;
}

const MAX_RIDER_CAPACITY = 3;

export function PoolingIntelligencePanel({
  snapshot,
  selectedRiderId,
}: PoolingIntelligencePanelProps) {
  const rider = snapshot?.riders.find((r) => r.rider_id === selectedRiderId) ?? snapshot?.riders[0];

  const orderCountKey = snapshot ? String(snapshot.orders.length) : 'none';
  const poolingQuery = useAsyncData(
    snapshot ? `sim-pooling:${orderCountKey}:${rider?.rider_id ?? ''}` : null,
    (signal) => fetchPoolingEligible({}, { signal }),
  );

  const riderOpp = poolingQuery.data?.opportunities.find((o) => o.rider_id === rider?.rider_id);

  const assignedOrders =
    snapshot && rider
      ? snapshot.orders.filter(
          (o) =>
            o.rider_id === rider.rider_id && o.state !== 'DELIVERED' && o.state !== 'CANCELLED',
        )
      : [];

  const minFreshness =
    assignedOrders.length > 0
      ? Math.min(...assignedOrders.map((o) => o.freshness_remaining_mins))
      : null;
  const minLimit =
    assignedOrders.length > 0 ? Math.min(...assignedOrders.map((o) => o.freshness_limit_mins)) : 25;

  const assignedCount = rider?.pooled_order_ids.length ?? 0;
  const remainingCapacity = Math.max(0, MAX_RIDER_CAPACITY - assignedCount);

  return (
    <section
      aria-label="Pooling Intelligence"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Pooling Intelligence</h2>
        </div>
        {riderOpp && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              riderOpp.eligible_for_pooling
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-neutral-100 text-neutral-600'
            }`}
          >
            {riderOpp.eligible_for_pooling ? 'Eligible' : 'Ineligible'}
          </span>
        )}
      </div>

      {!rider ? (
        <p className="text-xs text-neutral-500">No rider selected.</p>
      ) : (
        <div className="space-y-3 text-xs">
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
              <dt className="text-[11px] text-neutral-500">Rider / Version</dt>
              <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
                {rider.rider_id} (v{String(rider.route_version)})
              </dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
              <dt className="text-[11px] text-neutral-500">Capacity</dt>
              <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
                {String(assignedCount)} / {String(MAX_RIDER_CAPACITY)} ({String(remainingCapacity)}{' '}
                open)
              </dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
              <dt className="text-[11px] text-neutral-500">Pooled Orders</dt>
              <dd className="mt-0.5 font-mono text-neutral-900 truncate">
                {rider.pooled_order_ids.join(', ') || 'None'}
              </dd>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2">
              <dt className="text-[11px] text-neutral-500">Live ETA</dt>
              <dd className="mt-0.5 font-mono font-semibold text-neutral-900">
                {formatMinutes(rider.live_eta_mins)}
              </dd>
            </div>
          </dl>

          {minFreshness !== null && (
            <FreshnessIndicator remainingMins={minFreshness} limitMins={minLimit} />
          )}

          {riderOpp && (
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-2 text-[11px] text-neutral-600">
              {riderOpp.reason}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

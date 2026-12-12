import { BarChart3 } from 'lucide-react';
import type { SimulationSnapshot } from '../../types/simulation';

interface PoolingComparisonPanelProps {
  snapshot: SimulationSnapshot | null;
}

export function PoolingComparisonPanel({ snapshot }: PoolingComparisonPanelProps) {
  const activeOrders = snapshot
    ? snapshot.orders.filter((o) => o.state !== 'DELIVERED' && o.state !== 'CANCELLED')
    : [];
  const activeRiders = snapshot ? snapshot.riders.filter((r) => r.state !== 'IDLE') : [];
  const pooledCount = activeOrders.filter((o) => o.is_pooled).length;
  const individualCount = activeOrders.length - pooledCount;
  const avgOrdersPerRider =
    activeRiders.length > 0 ? (activeOrders.length / activeRiders.length).toFixed(2) : '0.00';

  return (
    <section
      aria-label="Pooling Efficiency Metrics"
      className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
    >
      <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
        <BarChart3 className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-neutral-900">Pooling Efficiency</h2>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
          <dt className="text-[11px] text-neutral-500">Pooled Orders</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-[#FC8019]">
            {String(pooledCount)}
          </dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
          <dt className="text-[11px] text-neutral-500">Individual Orders</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-neutral-900">
            {String(individualCount)}
          </dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
          <dt className="text-[11px] text-neutral-500">Active Riders</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-neutral-900">
            {String(activeRiders.length)}
          </dd>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
          <dt className="text-[11px] text-neutral-500">Orders / Active Rider</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-neutral-900">
            {avgOrdersPerRider}
          </dd>
        </div>
      </dl>
    </section>
  );
}

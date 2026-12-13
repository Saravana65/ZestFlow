import { Bike, Compass, Layers, ShoppingBag } from 'lucide-react';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatAlgorithmLabel } from '../../utils/formatters';

interface OverviewMetricsProps {
  snapshot: SimulationSnapshot | null;
}

export function OverviewMetrics({ snapshot }: OverviewMetricsProps) {
  const activeRiders = snapshot
    ? snapshot.riders.filter((rider) => rider.state !== 'IDLE').length
    : 0;
  const totalRiders = snapshot ? snapshot.riders.length : 0;

  const activeOrders = snapshot
    ? snapshot.orders.filter((order) => order.state !== 'DELIVERED' && order.state !== 'CANCELLED')
        .length
    : 0;

  const pooledOrders = snapshot
    ? snapshot.orders.filter(
        (order) => order.is_pooled && order.state !== 'DELIVERED' && order.state !== 'CANCELLED',
      ).length
    : 0;

  const algorithmLabel = snapshot ? formatAlgorithmLabel(snapshot.active_algorithm) : '—';

  return (
    <section aria-label="Overview metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Active Riders
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-neutral-900">
            {String(activeRiders)}
            <span className="ml-1 text-xs font-normal text-neutral-400">
              / {String(totalRiders)}
            </span>
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#FC8019]">
          <Bike className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Active Orders
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-neutral-900">
            {String(activeOrders)}
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#FC8019]">
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Pooled Orders
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-neutral-900">
            {String(pooledOrders)}
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#FC8019]">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Routing Algorithm
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-[#FC8019]">{algorithmLabel}</p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[#FC8019]">
          <Compass className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

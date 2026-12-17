import { useState } from 'react';
import { CheckCircle2, Info, Layers, RefreshCw } from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchPoolingEligible, fetchRestaurants } from '../../services/apiClient';
import { useLocationStore } from '../../store/locationStore';
import { useSimulationStore } from '../../store/simulationStore';
import { formatMinutes, formatRiderStateLabel } from '../../utils/formatters';

export function FoodPoolingPage() {
  const locations = useLocationStore((state) => state.locations);
  const selectedLocationId = useLocationStore((state) => state.selectedLocationId);
  const setSelectedLocationId = useLocationStore((state) => state.setSelectedLocationId);
  const isStale = useSimulationStore((state) => state.isStale);

  const [selectedRestaurantId, setSelectedRestaurantId] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const restaurantsQuery = useAsyncData('pooling-restaurants', (signal) =>
    fetchRestaurants({ availableOnly: true }, { signal }),
  );
  const restaurants = restaurantsQuery.data?.restaurants ?? [];

  const { data, loading, error } = useAsyncData(
    `pooling:${selectedRestaurantId}:${selectedLocationId}:${String(refreshTick)}`,
    (signal) =>
      fetchPoolingEligible(
        {
          ...(selectedRestaurantId ? { restaurantId: selectedRestaurantId } : {}),
          ...(selectedLocationId ? { locationId: selectedLocationId } : {}),
        },
        { signal },
      ),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#171717]">Better deliveries, together.</h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setRefreshTick((t) => t + 1);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E5E5] bg-white p-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="pooling-restaurant-select"
            className="block text-xs font-medium text-neutral-600"
          >
            Restaurant (optional filter)
          </label>
          <select
            id="pooling-restaurant-select"
            value={selectedRestaurantId}
            onChange={(e) => {
              setSelectedRestaurantId(e.target.value);
            }}
            className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
          >
            <option value="">All campus restaurants</option>
            {restaurants.map((r) => (
              <option key={r.restaurant_id} value={r.restaurant_id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="pooling-location-select"
            className="block text-xs font-medium text-neutral-600"
          >
            Campus Delivery Location
          </label>
          <select
            id="pooling-location-select"
            value={selectedLocationId}
            onChange={(e) => {
              setSelectedLocationId(e.target.value);
            }}
            className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
          >
            {locations.length === 0 ? (
              <option value="">All campus locations</option>
            ) : (
              locations.map((loc) => (
                <option key={loc.location_id} value={loc.location_id}>
                  {loc.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 text-xs text-neutral-600 flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-[#FC8019] mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-[#171717]">
            Advisory Pooling Eligibility (Backend-Authoritative)
          </p>
          <p>
            The backend evaluates pooling eligibility using active rider carrying capacity (at least
            1 open slot), minimum 10-minute freshness headroom across batched orders, and campus
            drop-off zone clustering. Final assignment is decided by the backend{' '}
            <code className="font-mono">SimulationEngine</code> when an order is placed.
          </p>
        </div>
      </div>

      {isStale && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
        >
          Live simulation stream is stale; pooling availability may have changed.
        </div>
      )}

      {loading && (
        <div className="h-40 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]" />
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 text-xs">
            <span className="font-medium text-neutral-600">
              {data.total_eligible_riders > 0
                ? 'Pooling available'
                : 'Pooling currently unavailable'}
            </span>
            <span className="font-mono font-semibold text-[#FC8019]">
              {String(data.total_eligible_riders)} eligible{' '}
              {data.total_eligible_riders === 1 ? 'rider' : 'riders'}
            </span>
          </div>

          {data.opportunities.length === 0 ? (
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-sm text-neutral-500">
              No active riders are currently on a route.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.opportunities.map((opp) => (
                <article
                  key={opp.rider_id}
                  className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-[#171717]">
                      {opp.rider_id}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                        opp.eligible_for_pooling
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {opp.eligible_for_pooling && (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      )}
                      {opp.eligible_for_pooling
                        ? 'Pooling available'
                        : 'Pooling currently unavailable'}
                    </span>
                  </div>

                  <p className="text-neutral-700">{opp.reason}</p>

                  <dl className="grid grid-cols-2 gap-2 border-t border-[#F5F5F5] pt-2.5">
                    <div>
                      <dt className="text-neutral-500">Rider State</dt>
                      <dd className="font-medium text-[#171717]">
                        {formatRiderStateLabel(opp.rider_state as never)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Open Slots</dt>
                      <dd className="font-mono font-semibold text-[#171717]">
                        {String(opp.remaining_capacity)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Min Freshness</dt>
                      <dd className="font-mono font-semibold text-[#171717]">
                        {formatMinutes(opp.min_freshness_remaining_mins)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Active Orders</dt>
                      <dd className="font-mono text-[#171717]">
                        {opp.current_order_ids.join(', ') || 'None'}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

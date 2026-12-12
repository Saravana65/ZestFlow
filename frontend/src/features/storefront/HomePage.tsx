import { useState } from 'react';
import { ArrowRight, CalendarClock, Info, Layers, MapPinned } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchCategories, fetchRestaurants } from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatOrderStateLabel } from '../../utils/formatters';
import { RestaurantCard } from './RestaurantCard';

interface HomePageProps {
  snapshot: SimulationSnapshot | null;
  onNavigate: (path: string) => void;
}

export function HomePage({ snapshot, onNavigate }: HomePageProps) {
  const [selectedCuisine, setSelectedCuisine] = useState<string>('');

  const { data, loading, error } = useAsyncData(`home:${selectedCuisine}`, (signal) =>
    Promise.all([
      fetchCategories({}, { signal }),
      fetchRestaurants(selectedCuisine ? { cuisine: selectedCuisine } : {}, { signal }),
    ]).then(([catRes, restRes]) => ({
      categories: catRes.categories,
      restaurants: restRes.restaurants,
    })),
  );

  const categories = data?.categories ?? [];
  const restaurants = data?.restaurants ?? [];
  const activeOrders = snapshot?.orders.filter((o) => o.state !== 'DELIVERED') ?? [];
  const latestActiveOrder = activeOrders[0];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717]">
            Discover campus dining
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
            <Info className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>
              Campus Demo Catalogue (Hyderabad / Keesara) — orders execute on the live simulation
              engine.
            </span>
          </p>
        </div>

        {latestActiveOrder && (
          <button
            type="button"
            onClick={() => {
              onNavigate(`/tracking/${latestActiveOrder.order_id}`);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#FC8019] bg-[#FFF3E8] px-4 py-2 text-xs font-semibold text-[#FC8019] hover:bg-orange-100"
          >
            <MapPinned className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Track {latestActiveOrder.order_id}: {formatOrderStateLabel(latestActiveOrder.state)}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </section>

      <section aria-label="Food categories">
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCuisine('');
            }}
            aria-pressed={selectedCuisine === ''}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              selectedCuisine === ''
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
            }`}
          >
            All Categories
          </button>

          {categories.map((cat) => {
            const active = selectedCuisine === cat.name;
            return (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => {
                  setSelectedCuisine(active ? '' : cat.name);
                }}
                aria-pressed={active}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                    : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
                }`}
              >
                <SafeImage src={cat.image_url} alt={cat.name} className="h-6 w-6 rounded-full" />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Restaurant discovery">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#171717]">
            {selectedCuisine ? `${selectedCuisine} near campus` : 'Popular on campus'}
          </h2>
          <button
            type="button"
            onClick={() => {
              onNavigate('/restaurants');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FC8019] hover:underline"
          >
            <span>See all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {loading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        {!loading && !error && restaurants.length === 0 && (
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-sm text-neutral-500">
            No restaurants match the selected filter.
          </div>
        )}

        {!loading && !error && restaurants.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.restaurant_id}
                restaurant={restaurant}
                onSelect={(id) => {
                  onNavigate(`/restaurants/${id}`);
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-[#E5E5E5] bg-white p-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FC8019]">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              <span>Scheduled Delivery</span>
            </div>
            <h3 className="text-sm font-bold text-[#171717]">
              Plan meals around your class timetable
            </h3>
            <p className="text-xs text-neutral-500">
              Reverse KOT scheduling fires kitchen prep just in time for your target slot.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('/scheduled');
            }}
            className="shrink-0 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019]"
          >
            View Scheduled
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#E5E5E5] bg-white p-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FC8019]">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Food Pooling</span>
            </div>
            <h3 className="text-sm font-bold text-[#171717]">Freshness-safe campus batching</h3>
            <p className="text-xs text-neutral-500">
              Inspect live rider capacity and 10-minute freshness headroom across campus zones.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('/pooling');
            }}
            className="shrink-0 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-2 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019]"
          >
            Check Pooling
          </button>
        </div>
      </section>
    </div>
  );
}

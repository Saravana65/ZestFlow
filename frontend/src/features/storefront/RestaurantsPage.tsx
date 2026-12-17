import { useMemo, useState } from 'react';
import { Store } from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchRestaurants } from '../../services/apiClient';
import { RestaurantCard } from './RestaurantCard';

interface RestaurantsPageProps {
  onNavigate: (path: string) => void;
}

export function RestaurantsPage({ onNavigate }: RestaurantsPageProps) {
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [availableOnly, setAvailableOnly] = useState(true);

  const { data, loading, error } = useAsyncData(`restaurants:${String(availableOnly)}`, (signal) =>
    fetchRestaurants({ availableOnly }, { signal }),
  );

  const cuisines = useMemo(() => {
    const restaurants = data?.restaurants ?? [];
    const set = new Set<string>();
    for (const r of restaurants) {
      for (const c of r.cuisine_categories) {
        set.add(c);
      }
    }
    return Array.from(set).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const restaurants = data?.restaurants ?? [];
    const q = searchTerm.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (selectedCuisine && !r.cuisine_categories.includes(selectedCuisine)) {
        return false;
      }
      if (q) {
        const hay = `${r.name} ${r.cuisine_categories.join(' ')} ${r.address}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [data, selectedCuisine, searchTerm]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#171717]">Campus Restaurants</h1>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => {
              setAvailableOnly(e.target.checked);
            }}
            className="rounded border-[#E5E5E5] accent-[#FC8019]"
          />
          Available only
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
          }}
          placeholder="Filter restaurants or cuisines..."
          aria-label="Filter restaurants"
          className="w-full max-w-xs rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs text-[#171717] placeholder:text-neutral-400 focus:border-[#FC8019] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            setSelectedCuisine('');
          }}
          aria-pressed={selectedCuisine === ''}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
            selectedCuisine === ''
              ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
              : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
          }`}
        >
          All Cuisines
        </button>
        {cuisines.map((cuisine) => (
          <button
            key={cuisine}
            type="button"
            onClick={() => {
              setSelectedCuisine(cuisine === selectedCuisine ? '' : cuisine);
            }}
            aria-pressed={selectedCuisine === cuisine}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
              selectedCuisine === cuisine
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5]'
            }`}
          >
            {cuisine}
          </button>
        ))}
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

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-sm text-neutral-500">
          No restaurants found for the selected filter.
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((restaurant) => (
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
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AlertTriangle, Clock, Heart, MapPin, RefreshCw, Search, Sparkles, Star } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import {
  CommerceApiError,
  fetchCommerceCategories,
  fetchCommerceRestaurants,
  fetchCustomerFavorites,
  toggleCustomerFavorite,
  type CommerceRestaurant,
} from '../../services/commerceApi';
import { useCustomerAuthStore } from '../../store/customerAuthStore';
import { useLocationStore } from '../../store/locationStore';

interface CustomerHomePageProps {
  initialMode?: 'home' | 'restaurants' | 'search';
  onNavigate: (path: string) => void;
}

type HomeErrorState = {
  kind: 'backend_unavailable' | 'version_mismatch' | 'api_error';
  title: string;
  message: string;
};

function classifyHomeError(e: unknown): HomeErrorState {
  if (e instanceof CommerceApiError) {
    if (e.isNetworkError || e.status === 502 || e.status === 503 || e.status === 504) {
      return {
        kind: 'backend_unavailable',
        title: 'Backend unavailable',
        message:
          'Unable to reach the ZestFlow 3.0 backend API. Ensure the backend server is running and click Retry.',
      };
    }
    if (e.status === 404) {
      return {
        kind: 'version_mismatch',
        title: 'Backend version mismatch',
        message:
          'The running backend returned HTTP 404 for /commerce/restaurants. A stale backend version may be running on port 8000 — restart it with the latest ZestFlow 3.0 backend.',
      };
    }
    return {
      kind: 'api_error',
      title: `API error (HTTP ${e.status || 500})`,
      message: e.message || 'Failed to load restaurant catalogue.',
    };
  }
  return {
    kind: 'api_error',
    title: 'API error',
    message: e instanceof Error ? e.message : 'Unable to load restaurants',
  };
}

export function CustomerHomePage({ initialMode = 'home', onNavigate }: CustomerHomePageProps) {
  const { token } = useCustomerAuthStore();
  const activeAddress = useLocationStore((s) => s.activeAddress);
  const setSelectorOpen = useLocationStore((s) => s.setSelectorOpen);

  const [restaurants, setRestaurants] = useState<CommerceRestaurant[]>([]);
  const [categories, setCategories] = useState<Array<{ name: string; item_count: number }>>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [dietary, setDietary] = useState<'ALL' | 'VEG' | 'VEGAN' | 'NON_VEG'>('ALL');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<HomeErrorState | null>(null);
  const [categoryErr, setCategoryErr] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setCategoryErr(null);
    void fetchCommerceCategories()
      .then((r) => {
        if (!cancelled) setCategories(r.categories);
      })
      .catch((e) => {
        if (!cancelled) {
          setCategoryErr(e instanceof Error ? e.message : 'Failed to load categories');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [retryToken]);

  useEffect(() => {
    if (token) {
      void fetchCustomerFavorites(token).then((r) => setFavorites(r.favorites)).catch(() => {});
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchCommerceRestaurants({
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(cuisine ? { cuisine } : {}),
      ...(dietary !== 'ALL' ? { dietary } : {}),
      ...(activeAddress ? { lat: activeAddress.lat, lon: activeAddress.lon } : {}),
    })
      .then((r) => {
        if (!cancelled) {
          setRestaurants(r.restaurants);
          setErr(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setRestaurants([]);
          setErr(classifyHomeError(e));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, cuisine, dietary, retryToken, activeAddress]);

  const handleFav = async (e: React.MouseEvent, rid: string) => {
    e.stopPropagation();
    if (!token) {
      onNavigate('/profile');
      return;
    }
    const res = await toggleCustomerFavorite(token, rid);
    setFavorites(res.favorites);
  };

  return (
    <div className="space-y-6">
      {/* Hero + Search + Location Bar */}
      <section className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-orange-950 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-[11px] font-semibold text-orange-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Discover campus dining</span>
              <span aria-hidden="true">•</span>
              <span>Synthetic 30 Restaurants &amp; 300 Dishes</span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {initialMode === 'restaurants'
                ? 'All Campus Restaurants'
                : initialMode === 'search'
                  ? 'Search Dishes & Kitchens'
                  : 'Craving something fresh on campus?'}
            </h1>
            <p className="text-xs text-slate-300">
              Order multiple dishes, customize variants, schedule for class breaks, or pool with nearby students.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectorOpen(true)}
            className="flex items-center gap-2 rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/25 transition"
          >
            <MapPin className="h-4 w-4 text-[#FC8019]" />
            <span>{activeAddress ? activeAddress.label : 'Select delivery location'}</span>
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for biryani, dosa, pizza, bowls, or restaurant..."
              className="w-full rounded-2xl bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl bg-white/10 p-1">
            {(['ALL', 'VEG', 'VEGAN', 'NON_VEG'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDietary(d)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  dietary === d ? 'bg-[#FC8019] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {d === 'ALL' ? 'All' : d === 'NON_VEG' ? 'Non-Veg' : d === 'VEG' ? 'Veg' : 'Vegan'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Simulated Promotional Offers */}
      {initialMode === 'home' && (
        <section className="grid gap-3 sm:grid-cols-3">
          {[
            { code: 'ZEST20', title: '20% OFF up to ₹80', sub: 'Orders above ₹199 (Simulated Promo)' },
            { code: 'CAMPUS50', title: 'Flat ₹50 OFF', sub: 'Orders above ₹249 (Simulated Promo)' },
            { code: 'POOLED', title: 'Campus Food Pooling', sub: 'Save ₹15 + lower delivery fee' },
          ].map((o) => (
            <div
              key={o.code}
              className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4"
            >
              <span className="rounded-md bg-[#FC8019] px-2 py-0.5 text-[10px] font-bold text-white">
                {o.code}
              </span>
              <p className="mt-2 text-sm font-bold text-slate-900">{o.title}</p>
              <p className="text-xs text-slate-500">{o.sub}</p>
            </div>
          ))}
        </section>
      )}

      {/* Categories Strip */}
      <section className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCuisine('')}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold border ${
            cuisine === ''
              ? 'border-[#FC8019] bg-orange-50 text-[#FC8019]'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          {loading || err ? 'All Cuisines' : `All Cuisines (${restaurants.length})`}
        </button>
        {categories.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setCuisine(c.name === cuisine ? '' : c.name)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold border ${
              cuisine === c.name
                ? 'border-[#FC8019] bg-orange-50 text-[#FC8019]'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            {c.name}
          </button>
        ))}
      </section>

      {categoryErr && !err && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>Unable to load cuisine categories: {categoryErr}</span>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-800 hover:bg-amber-100"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {/* Restaurant Grid */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : err ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-red-900">{err.title}</h2>
          <p className="mx-auto max-w-lg text-xs text-red-700">{err.message}</p>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : restaurants.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {search.trim() || cuisine || dietary !== 'ALL'
            ? 'No restaurants matched your filters. Try clearing your search or dietary filter.'
            : 'The restaurant catalogue is currently empty.'}
        </div>
      ) : (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => {
            const isFav = favorites.includes(r.restaurant_id);
            return (
              <div
                key={r.restaurant_id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigate(`/restaurants/${encodeURIComponent(r.restaurant_id)}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onNavigate(`/restaurants/${encodeURIComponent(r.restaurant_id)}`);
                }}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                  <SafeImage
                    src={r.image_url}
                    alt={r.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3">
                    <span className="text-xs font-bold text-white">{r.promo_badge}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Favorite ${r.name}`}
                    onClick={(e) => void handleFav(e, r.restaurant_id)}
                    className="absolute right-3 top-3 rounded-full bg-white/90 p-1.5 shadow-sm hover:bg-white"
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : 'text-slate-600'}`} />
                  </button>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate text-base font-bold text-slate-900">{r.name}</h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">
                      <Star className="h-3 w-3 fill-white" />
                      {r.rating_demo.toFixed(1)}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500">{r.cuisine_categories.join(' • ')}</p>
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {r.estimated_delivery_mins} mins • {r.delivery_distance_km} km
                    </span>
                    <span className="font-semibold">
                      {r.serviceable === false ? (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
                          Out of range
                        </span>
                      ) : typeof r.delivery_fee_inr === 'number' ? (
                        `₹${r.delivery_fee_inr} fee • ₹${r.price_for_two_inr} for two`
                      ) : (
                        `₹${r.price_for_two_inr} for two`
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

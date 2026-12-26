import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Loader2,
  MapPin,
  Menu,
  Route,
  Search,
  ShoppingCart,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { searchCatalogue } from '../services/apiClient';
import { useCartStore } from '../store/cartStore';
import { useLocationStore } from '../store/locationStore';
import type { SearchResponse } from '../types/catalogue';
import { formatInr, formatSimClock } from '../utils/formatters';

interface AppHeaderProps {
  simTime: string | undefined;
  onNavigate: (path: string) => void;
  onToggleMobileMenu: () => void;
  onOpenDevTools: () => void;
}

export function AppHeader({
  simTime,
  onNavigate,
  onToggleMobileMenu,
  onOpenDevTools,
}: AppHeaderProps) {
  const locations = useLocationStore((state) => state.locations);
  const selectedLocationId = useLocationStore((state) => state.selectedLocationId);
  const setSelectedLocationId = useLocationStore((state) => state.setSelectedLocationId);
  const cartCount = useCartStore((state) =>
    state.items.reduce((acc, item) => acc + item.quantity, 0),
  );

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const requestSeqRef = useRef(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;

    const timer = setTimeout(() => {
      setSearching(true);
      setSearchError(null);
      void searchCatalogue({ q: trimmed }, { signal: controller.signal })
        .then((res) => {
          if (requestSeqRef.current !== requestId) {
            return;
          }
          setResults(res);
          setSearching(false);
          setDropdownOpen(true);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || requestSeqRef.current !== requestId) {
            return;
          }
          setSearching(false);
          setSearchError(err instanceof Error ? err.message : 'Search failed');
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent): void => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSelectRestaurant = (restaurantId: string): void => {
    setDropdownOpen(false);
    setQuery('');
    onNavigate(`/restaurants/${restaurantId}`);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-1.5 text-[#171717] hover:bg-[#F5F5F5] lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FC8019] text-white">
              <Route className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#171717]">ZestFlow</span>
          </button>
        </div>

        <div ref={searchContainerRef} className="relative flex-1 max-w-md">
          <label htmlFor="header-search" className="sr-only">
            Search restaurants or dishes
          </label>
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-neutral-400"
              aria-hidden="true"
            />
            <input
              id="header-search"
              type="search"
              value={query}
              onFocus={() => {
                if (results || searchError) {
                  setDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (!next.trim()) {
                  setResults(null);
                  setSearching(false);
                  setSearchError(null);
                  setDropdownOpen(false);
                } else {
                  setDropdownOpen(true);
                }
              }}
              placeholder="Search restaurants & food"
              className="w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] py-2 pl-9 pr-8 text-xs sm:text-sm text-[#171717] placeholder:text-neutral-500 focus:border-[#FC8019] focus:bg-white focus:outline-none"
            />
            {searching ? (
              <Loader2
                className="absolute right-3 h-4 w-4 animate-spin text-[#FC8019]"
                aria-hidden="true"
              />
            ) : (
              query.length > 0 && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    setResults(null);
                    setDropdownOpen(false);
                  }}
                  className="absolute right-3 text-neutral-400 hover:text-neutral-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            )}
          </div>

          {dropdownOpen && query.trim().length > 0 && (
            <div
              role="region"
              aria-label="Search results"
              className="absolute left-0 right-0 mt-2 max-h-96 overflow-y-auto rounded-xl border border-[#E5E5E5] bg-white p-3 shadow-lg"
            >
              {searching && (
                <p className="py-3 text-center text-xs text-neutral-500">Searching catalogue...</p>
              )}

              {!searching && searchError && (
                <p className="py-2 text-xs text-red-600">{searchError}</p>
              )}

              {!searching && !searchError && results && (
                <>
                  {results.total_restaurants === 0 && results.total_items === 0 ? (
                    <p className="py-3 text-center text-xs text-neutral-500">
                      No restaurants or dishes matched &ldquo;{results.query}&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {results.restaurants.length > 0 && (
                        <div>
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                            Restaurants
                          </p>
                          <ul className="mt-1 space-y-1">
                            {results.restaurants.map((rest) => (
                              <li key={rest.restaurant_id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectRestaurant(rest.restaurant_id);
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#FFF3E8]"
                                >
                                  <span className="font-medium text-[#171717]">{rest.name}</span>
                                  <span className="text-neutral-500">
                                    {rest.cuisine_categories.slice(0, 2).join(', ')}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {results.items.length > 0 && (
                        <div>
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                            Dishes
                          </p>
                          <ul className="mt-1 space-y-1">
                            {results.items.map((item) => (
                              <li key={item.item_id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectRestaurant(item.restaurant_id);
                                  }}
                                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#FFF3E8]"
                                >
                                  <span className="font-medium text-[#171717]">{item.name}</span>
                                  <span className="font-mono text-neutral-700">
                                    {formatInr(item.price_inr)}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#FC8019] shrink-0" aria-hidden="true" />
            <label htmlFor="header-location-select" className="sr-only">
              Campus delivery location
            </label>
            <select
              id="header-location-select"
              value={selectedLocationId}
              onChange={(e) => {
                setSelectedLocationId(e.target.value);
              }}
              className="max-w-[170px] bg-transparent text-xs font-medium text-[#171717] focus:outline-none"
            >
              {locations.length === 0 ? (
                <option value="">Select campus gate</option>
              ) : (
                locations.map((loc) => (
                  <option key={loc.location_id} value={loc.location_id}>
                    {loc.gate_name}
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              onNavigate('/cart');
            }}
            aria-label="Open Cart"
            data-testid="header-cart-button"
            className="relative inline-flex items-center gap-1.5 rounded-full bg-[#FC8019] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#e57112]"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cart</span>
            {cartCount > 0 && (
              <span
                data-testid="header-cart-badge"
                className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#FC8019]"
              >
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate('/profile');
            }}
            aria-label="Account and Addresses"
            className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
          >
            <User className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Profile</span>
          </button>

          <div
            aria-label="Simulation clock"
            className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-3 py-1.5 text-xs font-medium text-[#171717]"
          >
            <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span className="font-mono tabular-nums">{formatSimClock(simTime)}</span>
          </div>

          {import.meta.env.DEV && (
            <button
              type="button"
              onClick={onOpenDevTools}
              aria-label="Open Developer Tools"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-[#F5F5F5]"
            >
              <Wrench className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
              <span className="hidden sm:inline">Dev</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

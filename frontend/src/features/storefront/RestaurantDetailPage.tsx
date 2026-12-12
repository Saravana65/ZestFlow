import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  ShoppingBag,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  ApiError,
  createOrder,
  fetchPoolingEligible,
  fetchRestaurantDetail,
} from '../../services/apiClient';
import { useLocationStore } from '../../store/locationStore';
import type { DietaryType, MenuItem } from '../../types/catalogue';
import type { CreateOrderResponse } from '../../types/simulation';
import { formatInr, formatMinutes, formatOrderStateLabel } from '../../utils/formatters';

interface RestaurantDetailPageProps {
  restaurantId: string;
  onNavigate: (path: string) => void;
}

export function RestaurantDetailPage({ restaurantId, onNavigate }: RestaurantDetailPageProps) {
  const locations = useLocationStore((state) => state.locations);
  const selectedLocationId = useLocationStore((state) => state.selectedLocationId);
  const setSelectedLocationId = useLocationStore((state) => state.setSelectedLocationId);

  const detailQuery = useAsyncData(`restaurant:${restaurantId}`, (signal) =>
    fetchRestaurantDetail(restaurantId, {}, { signal }),
  );
  const detail = detailQuery.data;

  const [prevRestId, setPrevRestId] = useState(restaurantId);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'ALL' | DietaryType>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [deliveryMode, setDeliveryMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [targetTimeLocal, setTargetTimeLocal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CreateOrderResponse | null>(null);

  if (restaurantId !== prevRestId) {
    setPrevRestId(restaurantId);
    setCategoryFilter('');
    setDietaryFilter('ALL');
    setSelectedItemId('');
    setCreatedOrder(null);
    setOrderError(null);
  }

  const poolingQuery = useAsyncData(
    detail && selectedLocationId
      ? `pooling-check:${detail.restaurant.restaurant_id}:${selectedLocationId}`
      : null,
    (signal) =>
      fetchPoolingEligible(
        {
          restaurantId: detail?.restaurant.restaurant_id ?? restaurantId,
          locationId: selectedLocationId,
        },
        { signal },
      ),
  );

  const selectedItem: MenuItem | null = useMemo(() => {
    if (!detail) {
      return null;
    }
    const explicit = detail.menu.find((i) => i.item_id === selectedItemId && i.available);
    if (explicit) {
      return explicit;
    }
    return detail.menu.find((i) => i.available) ?? null;
  }, [detail, selectedItemId]);

  const categories = useMemo(() => {
    if (!detail) {
      return [];
    }
    return Array.from(new Set(detail.menu.map((m) => m.category)));
  }, [detail]);

  const filteredMenu = useMemo(() => {
    if (!detail) {
      return [];
    }
    return detail.menu.filter((item) => {
      if (categoryFilter && item.category !== categoryFilter) {
        return false;
      }
      if (dietaryFilter !== 'ALL' && item.dietary_type !== dietaryFilter) {
        return false;
      }
      return true;
    });
  }, [detail, categoryFilter, dietaryFilter]);

  const handlePlaceOrder = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!detail || !selectedItem || submitting) {
      return;
    }
    setOrderError(null);
    setCreatedOrder(null);

    if (!selectedLocationId) {
      setOrderError('Select a campus delivery location.');
      return;
    }

    let targetTimeIso: string | null = null;
    if (deliveryMode === 'scheduled') {
      if (!targetTimeLocal) {
        setOrderError('Select a target delivery time for scheduled delivery.');
        return;
      }
      const parsedMs = Date.parse(targetTimeLocal);
      if (Number.isNaN(parsedMs)) {
        setOrderError('Invalid target delivery time.');
        return;
      }
      targetTimeIso = new Date(parsedMs).toISOString();
    }

    setSubmitting(true);
    try {
      const res = await createOrder({
        restaurant_id: detail.restaurant.restaurant_id,
        menu_item_id: selectedItem.item_id,
        location_id: selectedLocationId,
        target_time: targetTimeIso,
      });
      setCreatedOrder(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setOrderError(err.message);
      } else {
        setOrderError(err instanceof Error ? err.message : 'Failed to create order');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (detailQuery.loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]" />
        <div className="h-64 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]" />
      </div>
    );
  }

  if (detailQuery.error || !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            onNavigate('/restaurants');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FC8019] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to restaurants
        </button>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          {detailQuery.error ?? 'Restaurant not found.'}
        </div>
      </div>
    );
  }

  const { restaurant, pulse } = detail;
  const hasPulse = pulse.live_pulse_score !== null && pulse.confidence !== 'INSUFFICIENT_DATA';
  const eligibleOpp = poolingQuery.data?.opportunities.find((o) => o.eligible_for_pooling);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => {
          onNavigate('/restaurants');
        }}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FC8019] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to restaurants
      </button>

      <section className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr]">
          <div className="aspect-[16/10] md:aspect-auto md:h-full bg-[#F5F5F5]">
            <SafeImage src={restaurant.image_url} alt={restaurant.name} className="h-full w-full" />
          </div>
          <div className="p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold text-[#171717]">{restaurant.name}</h1>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {restaurant.cuisine_categories.join(' · ')}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  restaurant.available
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-neutral-100 text-neutral-600'
                }`}
              >
                {restaurant.available ? 'Open for Campus Delivery' : 'Currently Unavailable'}
              </span>
            </div>

            <p className="text-xs text-neutral-600">{restaurant.address}</p>

            <div className="flex flex-wrap items-center gap-4 border-t border-[#F5F5F5] pt-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-neutral-700">
                <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                Est. KPT {formatMinutes(restaurant.estimated_kpt_mins)}
              </span>

              <span className="inline-flex items-center gap-1.5 text-neutral-700">
                <Activity className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                {hasPulse && pulse.live_pulse_score !== null
                  ? `Live Pulse: ${pulse.live_pulse_score.toFixed(1)}/5`
                  : 'Not enough recent review data.'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px] items-start">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#171717]">Menu</h2>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'VEG', 'NON_VEG'] as const).map((diet) => (
                <button
                  key={diet}
                  type="button"
                  onClick={() => {
                    setDietaryFilter(diet);
                  }}
                  aria-pressed={dietaryFilter === diet}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    dietaryFilter === diet
                      ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                      : 'border-[#E5E5E5] bg-white text-neutral-700 hover:bg-[#F5F5F5]'
                  }`}
                >
                  {diet === 'ALL' ? 'All' : diet === 'VEG' ? 'Veg' : 'Non-Veg'}
                </button>
              ))}
            </div>
          </div>

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('');
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  categoryFilter === ''
                    ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                    : 'border-[#E5E5E5] bg-white text-neutral-600'
                }`}
              >
                All Items
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat === categoryFilter ? '' : cat);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    categoryFilter === cat
                      ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                      : 'border-[#E5E5E5] bg-white text-neutral-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {filteredMenu.length === 0 ? (
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-sm text-neutral-500">
              No menu items match the selected filters.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMenu.map((item) => {
                const isSelected = selectedItem?.item_id === item.item_id;
                return (
                  <div
                    key={item.item_id}
                    className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border p-4 bg-white ${
                      isSelected ? 'border-[#FC8019]' : 'border-[#E5E5E5]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <SafeImage
                        src={item.image_url}
                        alt={item.name}
                        className="h-20 w-24 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block h-2.5 w-2.5 rounded-full ${
                              item.dietary_type === 'VEG' ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                            title={item.dietary_type}
                          />
                          <h3 className="text-sm font-semibold text-[#171717]">{item.name}</h3>
                        </div>
                        <p className="text-xs text-neutral-500 line-clamp-2">{item.description}</p>
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-neutral-700">
                          <span className="font-mono font-semibold text-[#171717]">
                            {formatInr(item.price_inr)}
                          </span>
                          <span>Prep: {formatMinutes(item.estimated_kpt_mins)}</span>
                          <span>Freshness: {formatMinutes(item.freshness_limit_mins)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!item.available || !restaurant.available}
                      onClick={() => {
                        setSelectedItemId(item.item_id);
                        setCreatedOrder(null);
                        setOrderError(null);
                      }}
                      className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                        !item.available || !restaurant.available
                          ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#FFF3E8] text-[#FC8019] border border-[#FC8019]'
                            : 'bg-[#FC8019] text-white hover:bg-[#e57112]'
                      }`}
                    >
                      {!item.available ? 'Unavailable' : isSelected ? 'Selected' : 'Select'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#F5F5F5] pb-3">
            <ShoppingBag className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#171717]">Order Summary</h2>
          </div>

          <form
            onSubmit={(e) => {
              void handlePlaceOrder(e);
            }}
            className="space-y-4"
          >
            {selectedItem ? (
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between font-semibold text-[#171717]">
                  <span>{selectedItem.name}</span>
                  <span className="font-mono">{formatInr(selectedItem.price_inr)}</span>
                </div>
                <p className="text-neutral-500">{restaurant.name}</p>
              </div>
            ) : (
              <p className="text-xs text-neutral-500">Select an available dish to order.</p>
            )}

            <div>
              <label
                htmlFor="checkout-location"
                className="flex items-center gap-1.5 text-xs font-medium text-neutral-700"
              >
                <MapPin className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                Campus Delivery Location
              </label>
              <select
                id="checkout-location"
                value={selectedLocationId}
                onChange={(e) => {
                  setSelectedLocationId(e.target.value);
                }}
                className="mt-1.5 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
              >
                {locations.length === 0 ? (
                  <option value="">Loading locations...</option>
                ) : (
                  locations.map((loc) => (
                    <option key={loc.location_id} value={loc.location_id}>
                      {loc.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                <Layers className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                <span>
                  {poolingQuery.loading
                    ? 'Checking pooling availability'
                    : eligibleOpp
                      ? 'Pooling available'
                      : 'Pooling currently unavailable'}
                </span>
              </div>
              <p className="text-[11px] text-neutral-600">
                {poolingQuery.error
                  ? poolingQuery.error
                  : eligibleOpp
                    ? `${eligibleOpp.reason} (advisory; assigned at order creation)`
                    : 'No compatible active batch right now; order will dispatch independently.'}
              </p>
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-neutral-700">Delivery Timing</legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMode('immediate');
                  }}
                  aria-pressed={deliveryMode === 'immediate'}
                  className={`rounded-lg border py-2 text-xs font-medium ${
                    deliveryMode === 'immediate'
                      ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                      : 'border-[#E5E5E5] bg-white text-neutral-700'
                  }`}
                >
                  Immediate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMode('scheduled');
                  }}
                  aria-pressed={deliveryMode === 'scheduled'}
                  className={`rounded-lg border py-2 text-xs font-medium ${
                    deliveryMode === 'scheduled'
                      ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                      : 'border-[#E5E5E5] bg-white text-neutral-700'
                  }`}
                >
                  Scheduled
                </button>
              </div>
            </fieldset>

            {deliveryMode === 'scheduled' && (
              <div>
                <label
                  htmlFor="checkout-target-time"
                  className="block text-xs font-medium text-neutral-700"
                >
                  Target Delivery Time
                </label>
                <input
                  id="checkout-target-time"
                  type="datetime-local"
                  value={targetTimeLocal}
                  onChange={(e) => {
                    setTargetTimeLocal(e.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedItem || !restaurant.available || submitting || !selectedLocationId}
              className="w-full rounded-lg bg-[#FC8019] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#e57112] disabled:bg-neutral-200 disabled:text-neutral-500"
            >
              {submitting ? 'Placing Order...' : 'Place Order'}
            </button>

            {orderError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                {orderError}
              </p>
            )}

            {createdOrder && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-2"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>
                    Order {createdOrder.order_id} ({formatOrderStateLabel(createdOrder.state)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(`/tracking/${createdOrder.order_id}`);
                  }}
                  className="w-full rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Track Live Order
                </button>
              </div>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}

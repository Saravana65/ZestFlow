import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { FoodItemReviewsDialog } from '../reviews/FoodItemReviewsDialog';
import { PreOrderQualityCard } from '../reviews/PreOrderQualityCard';
import { RestaurantReviewsSection } from '../reviews/RestaurantReviewsSection';
import { StarRating } from '../reviews/StarRating';
import { useAsyncData } from '../../hooks/useAsyncData';
import {
  ApiError,
  createOrder,
  estimateSchedule,
  fetchOrderDetail,
  fetchPoolingEligible,
  fetchRestaurantDetail,
} from '../../services/apiClient';
import { useLocationStore } from '../../store/locationStore';
import { useSimulationStore } from '../../store/simulationStore';
import type { DietaryType, MenuItem, OrderDetailView } from '../../types/catalogue';
import type { SimulationSnapshot } from '../../types/simulation';
import type { CreateOrderResponse } from '../../types/simulation';
import {
  formatInr,
  formatMinutes,
  formatOrderStateLabel,
  formatSimClock,
} from '../../utils/formatters';
import {
  buildScheduledTargetIso,
  getAuthoritativeNowMs,
  getKolkataDateStr,
  type ScheduleDayMode,
} from '../../utils/scheduling';

interface RestaurantDetailPageProps {
  restaurantId: string;
  snapshot?: SimulationSnapshot | null;
  onNavigate: (path: string) => void;
}

function defaultScheduleTimeHHmm(simTimeIso: string | undefined): string {
  const futureMs = getAuthoritativeNowMs(simTimeIso) + 45 * 60 * 1000;
  const ist = new Date(futureMs + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(11, 16);
}

export function RestaurantDetailPage({
  restaurantId,
  snapshot,
  onNavigate,
}: RestaurantDetailPageProps) {
  const locations = useLocationStore((state) => state.locations);
  const selectedLocationId = useLocationStore((state) => state.selectedLocationId);
  const setSelectedLocationId = useLocationStore((state) => state.setSelectedLocationId);
  const storeSimTimeIso = useSimulationStore((state) => state.snapshot?.sim_time);
  const simTimeIso = snapshot?.sim_time ?? storeSimTimeIso;

  const detailQuery = useAsyncData(`restaurant:${restaurantId}`, (signal) =>
    fetchRestaurantDetail(restaurantId, {}, { signal }),
  );
  const detail = detailQuery.data;

  const [prevRestId, setPrevRestId] = useState(restaurantId);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'ALL' | DietaryType>('ALL');
  const [activeSection, setActiveSection] = useState<'menu' | 'reviews'>('menu');
  const [reviewItemModal, setReviewItemModal] = useState<{ itemId: string; name: string } | null>(
    null,
  );
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [deliveryMode, setDeliveryMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [dayMode, setDayMode] = useState<ScheduleDayMode>('today');
  const [customDate, setCustomDate] = useState(() =>
    getKolkataDateStr(getAuthoritativeNowMs(simTimeIso)),
  );
  const [timeHHmm, setTimeHHmm] = useState(() => defaultScheduleTimeHHmm(simTimeIso));
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CreateOrderResponse | null>(null);
  const [confirmedDetail, setConfirmedDetail] = useState<OrderDetailView | null>(null);

  if (restaurantId !== prevRestId) {
    setPrevRestId(restaurantId);
    setCategoryFilter('');
    setDietaryFilter('ALL');
    setSelectedItemId('');
    setCreatedOrder(null);
    setConfirmedDetail(null);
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

  const scheduleTarget = useMemo(() => {
    if (deliveryMode !== 'scheduled') {
      return { iso: null, error: null };
    }
    const res = buildScheduledTargetIso(dayMode, customDate, timeHHmm, simTimeIso);
    return { iso: res.error ? null : res.iso, error: res.error };
  }, [deliveryMode, dayMode, customDate, timeHHmm, simTimeIso]);

  const selectedLocationObj = locations.find((l) => l.location_id === selectedLocationId);

  const estimateQuery = useAsyncData(
    deliveryMode === 'scheduled' &&
      detail &&
      selectedItem &&
      selectedLocationObj &&
      scheduleTarget.iso
      ? `sched-est:${detail.restaurant.restaurant_id}:${selectedItem.item_id}:${selectedLocationObj.location_id}:${scheduleTarget.iso}`
      : null,
    (signal) =>
      estimateSchedule(
        {
          restaurant_id: detail?.restaurant.restaurant_id,
          menu_item_id: selectedItem?.item_id,
          location_id: selectedLocationObj?.location_id,
          restaurant: detail?.restaurant.name,
          food_item: selectedItem?.name,
          location: selectedLocationObj?.gate_name,
          target_time: scheduleTarget.iso,
          kpt_mins: selectedItem?.estimated_kpt_mins,
        },
        { signal },
      ),
  );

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
    setConfirmedDetail(null);

    if (!selectedLocationId) {
      setOrderError('Select a campus delivery location.');
      return;
    }

    if (deliveryMode === 'scheduled' && (scheduleTarget.error || !scheduleTarget.iso)) {
      setOrderError(scheduleTarget.error ?? 'Select a valid future delivery time.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createOrder({
        restaurant_id: detail.restaurant.restaurant_id,
        menu_item_id: selectedItem.item_id,
        location_id: selectedLocationId,
        target_time: deliveryMode === 'scheduled' ? scheduleTarget.iso : null,
      });
      setCreatedOrder(res);
      try {
        const orderDetail = await fetchOrderDetail(res.order_id);
        setConfirmedDetail(orderDetail);
      } catch {
        // Order detail may lag briefly; confirmation still displays createOrder response
      }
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] items-start">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={activeSection === 'menu'}
                onClick={() => {
                  setActiveSection('menu');
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${
                  activeSection === 'menu'
                    ? 'bg-[#FFF3E8] text-[#FC8019]'
                    : 'text-[#171717] hover:bg-[#F5F5F5]'
                }`}
              >
                Menu
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'reviews'}
                onClick={() => {
                  setActiveSection('reviews');
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${
                  activeSection === 'reviews'
                    ? 'bg-[#FFF3E8] text-[#FC8019]'
                    : 'text-[#171717] hover:bg-[#F5F5F5]'
                }`}
              >
                Reviews
              </button>
            </div>

            {activeSection === 'menu' && (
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
            )}
          </div>

          {activeSection === 'reviews' ? (
            <RestaurantReviewsSection restaurantId={restaurantId} />
          ) : (
            <>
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
                            <p className="text-xs text-neutral-500 line-clamp-2">
                              {item.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-neutral-700">
                              <span className="font-mono font-semibold text-[#171717]">
                                {formatInr(item.price_inr)}
                              </span>
                              <span>Prep: {formatMinutes(item.estimated_kpt_mins)}</span>
                              <span>Freshness: {formatMinutes(item.freshness_limit_mins)}</span>
                              {item.review_summary &&
                                item.review_summary.average_rating !== null &&
                                item.review_summary.average_rating !== undefined &&
                                item.review_summary.total_review_count > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <StarRating
                                      rating={item.review_summary.average_rating}
                                      showValue
                                    />
                                    <span>({String(item.review_summary.total_review_count)})</span>
                                  </span>
                                )}
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewItemModal({ itemId: item.item_id, name: item.name });
                                }}
                                className="font-medium text-[#FC8019] hover:underline"
                              >
                                View Reviews
                              </button>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!item.available || !restaurant.available}
                          onClick={() => {
                            setSelectedItemId(item.item_id);
                            setCreatedOrder(null);
                            setConfirmedDetail(null);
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
            </>
          )}
        </section>

        <aside className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#F5F5F5] pb-3">
            <ShoppingBag className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#171717]">
              {createdOrder ? 'Order Confirmation' : 'Order Summary'}
            </h2>
          </div>

          {!createdOrder && selectedItem && (
            <PreOrderQualityCard
              foodItemName={selectedItem.name}
              itemSummary={selectedItem.review_summary}
              restaurantPulseScore={restaurant.live_pulse_score}
              onViewLatestReviews={() => {
                setReviewItemModal({ itemId: selectedItem.item_id, name: selectedItem.name });
              }}
            />
          )}

          {createdOrder ? (
            <div role="status" className="space-y-4 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="font-bold">Order {createdOrder.order_id} Confirmed</p>
                  <p>{formatOrderStateLabel(confirmedDetail?.state ?? createdOrder.state)}</p>
                </div>
              </div>

              {selectedItem && (
                <div className="flex items-center gap-3 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <SafeImage
                    src={selectedItem.image_url}
                    alt={selectedItem.name}
                    className="h-12 w-12 shrink-0 rounded-md"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#171717] truncate">{selectedItem.name}</p>
                    <p className="text-neutral-500 truncate">{restaurant.name}</p>
                  </div>
                </div>
              )}

              <dl className="space-y-2 border-t border-[#F5F5F5] pt-3">
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Delivery Location</dt>
                  <dd className="font-medium text-[#171717]">
                    {confirmedDetail?.location ?? selectedLocationObj?.gate_name ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Requested Time</dt>
                  <dd className="font-mono text-[#171717]">
                    {confirmedDetail?.target_time
                      ? formatSimClock(confirmedDetail.target_time)
                      : scheduleTarget.iso
                        ? formatSimClock(scheduleTarget.iso)
                        : 'Deliver Now'}
                  </dd>
                </div>
                {confirmedDetail?.kot_trigger_time && (
                  <div className="flex justify-between">
                    <dt className="text-neutral-500">KOT Trigger Time</dt>
                    <dd className="font-mono text-[#171717]">
                      {formatSimClock(confirmedDetail.kot_trigger_time)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-neutral-500">Est. Kitchen Prep</dt>
                  <dd className="font-mono text-[#171717]">
                    {formatMinutes(
                      confirmedDetail?.kpt_remaining_mins ?? selectedItem?.estimated_kpt_mins ?? 0,
                    )}
                  </dd>
                </div>
                {confirmedDetail && (
                  <div className="flex justify-between">
                    <dt className="text-neutral-500">Live ETA</dt>
                    <dd className="font-mono text-[#171717]">
                      {formatMinutes(confirmedDetail.live_eta_mins)}
                    </dd>
                  </div>
                )}
                {confirmedDetail?.rider_id && (
                  <div className="flex justify-between">
                    <dt className="text-neutral-500">Assigned Rider</dt>
                    <dd className="font-mono font-semibold text-[#171717]">
                      {confirmedDetail.rider_id}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(`/tracking/${createdOrder.order_id}`);
                  }}
                  className="w-full rounded-lg bg-[#FC8019] px-3 py-2 font-semibold text-white hover:bg-[#e57112]"
                >
                  Track Order
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('/scheduled');
                  }}
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-semibold text-[#171717] hover:bg-[#F5F5F5]"
                >
                  View Scheduled Orders
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('/restaurants');
                  }}
                  className="w-full rounded-lg border border-transparent px-3 py-1.5 font-medium text-neutral-600 hover:text-[#171717]"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          ) : (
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

              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-neutral-700">Delivery Mode</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMode('immediate');
                    }}
                    aria-pressed={deliveryMode === 'immediate'}
                    className={`flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left text-xs ${
                      deliveryMode === 'immediate'
                        ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                        : 'border-[#E5E5E5] bg-white text-neutral-700'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      Deliver Now
                    </span>
                    <span className="text-[10px] text-neutral-500">Immediate dispatch</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryMode('scheduled');
                    }}
                    aria-pressed={deliveryMode === 'scheduled'}
                    className={`flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left text-xs ${
                      deliveryMode === 'scheduled'
                        ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                        : 'border-[#E5E5E5] bg-white text-neutral-700'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      Schedule Delivery
                    </span>
                    <span className="text-[10px] text-neutral-500">Reverse KOT timing</span>
                  </button>
                </div>
              </fieldset>

              {deliveryMode === 'scheduled' && (
                <div className="space-y-3 rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-3">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { key: 'today', label: 'Today' },
                        { key: 'tomorrow', label: 'Tomorrow' },
                        { key: 'custom', label: 'Custom' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setDayMode(opt.key);
                        }}
                        aria-pressed={dayMode === opt.key}
                        className={`rounded-md border py-1.5 text-[11px] font-semibold ${
                          dayMode === opt.key
                            ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                            : 'border-[#E5E5E5] bg-white text-neutral-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const baseMs = simTimeIso ? Date.parse(simTimeIso) : Date.now();
                        const targetIst = new Date(baseMs + 2 * 3600 * 1000 + 5.5 * 3600 * 1000);
                        const hh = String(targetIst.getUTCHours()).padStart(2, '0');
                        const mm = String(targetIst.getUTCMinutes()).padStart(2, '0');
                        const baseIst = new Date(baseMs + 5.5 * 3600 * 1000);
                        const rolledOver = targetIst.getUTCDate() !== baseIst.getUTCDate();
                        setDayMode(rolledOver ? 'tomorrow' : 'today');
                        setTimeHHmm(`${hh}:${mm}`);
                      }}
                      className="rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 hover:border-[#FC8019] hover:text-[#FC8019]"
                    >
                      In 2 hours
                    </button>
                  </div>

                  {dayMode === 'custom' && (
                    <div>
                      <label
                        htmlFor="checkout-custom-date"
                        className="block text-[11px] font-medium text-neutral-700"
                      >
                        Delivery Date
                      </label>
                      <input
                        id="checkout-custom-date"
                        type="date"
                        value={customDate}
                        onChange={(e) => {
                          setCustomDate(e.target.value);
                        }}
                        className="mt-1 w-full rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="checkout-target-time"
                      className="block text-[11px] font-medium text-neutral-700"
                    >
                      Requested Delivery Time (IST)
                    </label>
                    <input
                      id="checkout-target-time"
                      type="time"
                      value={timeHHmm}
                      onChange={(e) => {
                        setTimeHHmm(e.target.value);
                      }}
                      className="mt-1 w-full rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                    />
                  </div>

                  {scheduleTarget.error && (
                    <p className="text-[11px] text-red-600">{scheduleTarget.error}</p>
                  )}

                  {estimateQuery.loading && (
                    <p className="text-[11px] text-neutral-500">
                      Checking scheduling feasibility...
                    </p>
                  )}

                  {estimateQuery.data && (
                    <div className="rounded-md border border-[#E5E5E5] bg-white p-2.5 text-[11px] space-y-1">
                      <p
                        className={`font-semibold ${
                          estimateQuery.data.feasible ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {estimateQuery.data.feasible
                          ? 'Schedule feasible (estimate)'
                          : (estimateQuery.data.reason ?? 'Schedule outside lead time')}
                      </p>
                      <p className="text-neutral-600">
                        Est. KOT trigger:{' '}
                        <span className="font-mono">
                          {formatSimClock(estimateQuery.data.kot_trigger_time)}
                        </span>
                      </p>
                      <p className="text-neutral-600">
                        Est. prep {formatMinutes(estimateQuery.data.estimated_kpt_mins)} · transit{' '}
                        {formatMinutes(estimateQuery.data.estimated_transit_mins)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={
                  !selectedItem ||
                  !restaurant.available ||
                  submitting ||
                  !selectedLocationId ||
                  (deliveryMode === 'scheduled' && Boolean(scheduleTarget.error))
                }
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
            </form>
          )}
        </aside>
      </div>
      <FoodItemReviewsDialog
        open={reviewItemModal !== null}
        restaurantId={restaurantId}
        menuItemId={reviewItemModal?.itemId ?? ''}
        foodItemName={reviewItemModal?.name ?? ''}
        onClose={() => {
          setReviewItemModal(null);
        }}
      />
    </div>
  );
}

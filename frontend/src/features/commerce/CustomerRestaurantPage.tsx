import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Clock, Minus, Plus, Search, ShoppingBag, Star } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import {
  fetchCommerceRestaurantDetail,
  type CommerceMenuItem,
  type CommerceRestaurant,
} from '../../services/commerceApi';
import { useCartStore } from '../../store/cartStore';
import { useLocationStore } from '../../store/locationStore';

interface CustomerRestaurantPageProps {
  restaurantId: string;
  onNavigate: (path: string) => void;
}

export function CustomerRestaurantPage({ restaurantId, onNavigate }: CustomerRestaurantPageProps) {
  const [restaurant, setRestaurant] = useState<CommerceRestaurant | null>(null);
  const [menu, setMenu] = useState<CommerceMenuItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCat, setActiveCat] = useState('');
  const [dietFilter, setDietFilter] = useState<'ALL' | 'VEG' | 'VEGAN' | 'NON_VEG'>('ALL');
  const [dishSearch, setDishSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [customizing, setCustomizing] = useState<CommerceMenuItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [instructions, setInstructions] = useState('');

  const { restaurantId: cartRestId, items: cartItems, addItem, updateQuantity } = useCartStore();
  const activeAddress = useLocationStore((s) => s.activeAddress);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchCommerceRestaurantDetail(
      restaurantId,
      activeAddress ? { lat: activeAddress.lat, lon: activeAddress.lon } : undefined,
    )
      .then((res) => {
        if (!cancelled) {
          setRestaurant(res.restaurant);
          setMenu(res.menu);
          setCategories(res.categories);
          setErr(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Unable to load menu');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [restaurantId, activeAddress]);

  const filteredMenu = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return menu.filter((m) => {
      if (activeCat && m.category !== activeCat) return false;
      if (dietFilter !== 'ALL' && m.dietary_type !== dietFilter) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu, activeCat, dietFilter, dishSearch]);

  const totalCartCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const totalCartInr =
    cartItems.reduce(
      (s, i) =>
        s +
        (i.base_price_paise +
          i.variant_delta_paise +
          i.addons.reduce((a, x) => a + x.price_paise, 0)) *
          i.quantity,
      0,
    ) / 100;

  const quickAdd = (item: CommerceMenuItem) => {
    if (!restaurant) return;
    addItem(restaurant.restaurant_id, restaurant.name, {
      item_id: item.item_id,
      name: item.name,
      image_url: item.image_url,
      dietary_type: item.dietary_type,
      base_price_paise: item.price_paise,
      ...(item.variants[0]?.variant_id ? { variant_id: item.variants[0].variant_id } : {}),
      variant_name: item.variants[0]?.name || 'Regular',
      variant_delta_paise: item.variants[0]?.price_delta_paise || 0,
      addons: [],
      special_instructions: '',
      quantity: 1,
    });
  };

  const openCustomize = (item: CommerceMenuItem) => {
    setCustomizing(item);
    setSelectedVariantId(item.variants[0]?.variant_id || '');
    setSelectedAddonIds([]);
    setInstructions('');
  };

  const confirmCustomAdd = () => {
    if (!customizing || !restaurant) return;
    const v = customizing.variants.find((x) => x.variant_id === selectedVariantId) || customizing.variants[0];
    const chosenAddons = customizing.addons.filter((a) => selectedAddonIds.includes(a.addon_id));
    addItem(restaurant.restaurant_id, restaurant.name, {
      item_id: customizing.item_id,
      name: customizing.name,
      image_url: customizing.image_url,
      dietary_type: customizing.dietary_type,
      base_price_paise: customizing.price_paise,
      ...(v?.variant_id ? { variant_id: v.variant_id } : {}),
      variant_name: v?.name || 'Regular',
      variant_delta_paise: v?.price_delta_paise || 0,
      addons: chosenAddons.map((a) => ({ addon_id: a.addon_id, name: a.name, price_paise: a.price_paise })),
      special_instructions: instructions.trim(),
      quantity: 1,
    });
    setCustomizing(null);
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />;
  }
  if (err || !restaurant) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {err || 'Restaurant not found'}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl pb-24 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate('/restaurants')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Restaurants
      </button>

      {/* Restaurant Header */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">{restaurant.name}</h1>
            <p className="text-sm text-slate-500">{restaurant.cuisine_categories.join(', ')}</p>
            <p className="text-xs text-slate-400">
              {restaurant.address} • Hours: {restaurant.operating_hours}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-center">
            <div className="inline-flex items-center gap-1 text-base font-bold text-emerald-600">
              <Star className="h-4 w-4 fill-emerald-600" />
              {restaurant.rating_demo.toFixed(1)}
            </div>
            <p className="text-[10px] text-slate-500">Synthetic Rating</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
            {restaurant.estimated_delivery_mins} mins ({restaurant.delivery_distance_km} km)
          </span>
          <span>₹{restaurant.price_for_two_inr} for two</span>
          <span className="rounded-md bg-orange-50 px-2 py-0.5 font-semibold text-[#FC8019]">
            {restaurant.promo_badge}
          </span>
        </div>
      </div>

      {/* Menu Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={dishSearch}
            onChange={(e) => setDishSearch(e.target.value)}
            placeholder="Search in menu..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <div className="flex gap-1.5">
          {(['ALL', 'VEG', 'VEGAN', 'NON_VEG'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDietFilter(d)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                dietFilter === d
                  ? 'border-[#FC8019] bg-orange-50 text-[#FC8019]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {d === 'ALL' ? 'All' : d === 'NON_VEG' ? 'Non-Veg' : d === 'VEG' ? 'Veg' : 'Vegan'}
            </button>
          ))}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveCat('')}
          className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
            activeCat === '' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          All ({menu.length})
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setActiveCat(c)}
            className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
              activeCat === c ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Menu Items */}
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {filteredMenu.map((item) => {
          const matchingLines =
            cartRestId === restaurant.restaurant_id
              ? cartItems.filter((ci) => ci.item_id === item.item_id)
              : [];
          const qtyInCart = matchingLines.reduce((s, x) => s + x.quantity, 0);
          return (
            <div key={item.item_id} className="flex items-start justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block h-3 w-3 rounded-sm border p-0.5 ${
                      item.dietary_type === 'NON_VEG' ? 'border-red-600' : 'border-emerald-600'
                    }`}
                  >
                    <span
                      className={`block h-full w-full rounded-full ${
                        item.dietary_type === 'NON_VEG' ? 'bg-red-600' : 'bg-emerald-600'
                      }`}
                    />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">{item.dietary_type}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.name}</h3>
                <p className="text-sm font-semibold text-slate-800">₹{item.price_inr.toFixed(2)}</p>
                <p className="text-xs text-slate-500">{item.description}</p>
                <p className="text-[11px] text-slate-400">
                  Prep ~{item.estimated_kpt_mins}m • Freshness window {item.freshness_limit_mins}m
                </p>
              </div>

              <div className="flex flex-col items-center gap-2 shrink-0">
                <SafeImage
                  src={item.image_url}
                  alt={item.name}
                  className="h-24 w-28 rounded-xl object-cover"
                />
                {qtyInCart === 0 ? (
                  <button
                    type="button"
                    onClick={() => quickAdd(item)}
                    className="w-24 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-extrabold text-emerald-600 shadow-sm hover:bg-emerald-50"
                  >
                    ADD
                  </button>
                ) : (
                  <div className="inline-flex w-24 items-center justify-between rounded-xl border border-emerald-500 bg-emerald-50 px-2 py-1 text-emerald-700">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => {
                        const last = matchingLines[matchingLines.length - 1];
                        if (last) updateQuantity(last.lineKey, -1);
                      }}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-bold">{qtyInCart}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => {
                        const last = matchingLines[matchingLines.length - 1];
                        if (last) updateQuantity(last.lineKey, 1);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openCustomize(item)}
                  className="text-[11px] font-medium text-slate-500 hover:text-[#FC8019]"
                >
                  Customize
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Customize Modal */}
      {customizing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Customize ${customizing.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
            <h2 className="text-base font-bold text-slate-900">Customize {customizing.name}</h2>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-400">Variant</p>
              {customizing.variants.map((v) => (
                <label key={v.variant_id} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="variant"
                      checked={selectedVariantId === v.variant_id}
                      onChange={() => setSelectedVariantId(v.variant_id)}
                    />
                    {v.name}
                  </span>
                  <span>+₹{v.price_delta_inr.toFixed(0)}</span>
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-400">Add-ons</p>
              {customizing.addons.map((a) => (
                <label key={a.addon_id} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedAddonIds.includes(a.addon_id)}
                      onChange={(e) =>
                        setSelectedAddonIds((prev) =>
                          e.target.checked ? [...prev, a.addon_id] : prev.filter((x) => x !== a.addon_id),
                        )
                      }
                    />
                    {a.name}
                  </span>
                  <span>+₹{a.price_inr.toFixed(0)}</span>
                </label>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Cooking Instructions</p>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Less spicy, extra cutlery"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomizing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmCustomAdd}
                className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Cart Bar */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-16 left-4 right-4 z-40 mx-auto max-w-3xl md:bottom-4">
          <div className="flex items-center justify-between rounded-2xl bg-emerald-600 px-5 py-3 text-white shadow-lg">
            <div className="flex items-center gap-2.5 text-sm font-bold">
              <ShoppingBag className="h-5 w-5" />
              <span>
                {totalCartCount} {totalCartCount === 1 ? 'item' : 'items'} | ₹{totalCartInr.toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/cart')}
              className="rounded-xl bg-white px-4 py-1.5 text-xs font-extrabold text-emerald-700 hover:bg-emerald-50"
            >
              View Cart &amp; Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

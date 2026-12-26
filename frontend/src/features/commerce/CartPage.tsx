import { useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { quoteCommerceCart, type CartQuotePricing } from '../../services/commerceApi';
import { useCartStore } from '../../store/cartStore';
import { useLocationStore } from '../../store/locationStore';

interface CartPageProps {
  onNavigate: (path: string) => void;
}

export function CartPage({ onNavigate }: CartPageProps) {
  const {
    restaurantId,
    restaurantName,
    items,
    deliveryMode,
    promoCode,
    updateQuantity,
    removeItem,
    clearCart,
    setPromoCode,
  } = useCartStore();
  const activeAddress = useLocationStore((s) => s.activeAddress);

  const [pricing, setPricing] = useState<CartQuotePricing | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState(promoCode);

  useEffect(() => {
    if (!restaurantId || items.length === 0) {
      setPricing(null);
      return;
    }
    let cancelled = false;
    void quoteCommerceCart({
      restaurant_id: restaurantId,
      items: items.map((i) => ({
        item_id: i.item_id,
        quantity: i.quantity,
        ...(i.variant_id ? { variant_id: i.variant_id } : {}),
        addon_ids: i.addons.map((a) => a.addon_id),
        special_instructions: i.special_instructions,
      })),
      delivery_mode: deliveryMode,
      ...(promoCode ? { promo_code: promoCode } : {}),
      ...(activeAddress ? { destination_lat: activeAddress.lat, destination_lon: activeAddress.lon } : {}),
    })
      .then((res) => {
        if (!cancelled) {
          setPricing(res.pricing);
          setQuoteErr(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setQuoteErr(err instanceof Error ? err.message : 'Quote failed');
      });
    return () => {
      cancelled = true;
    };
  }, [restaurantId, items, deliveryMode, promoCode, activeAddress]);

  if (!restaurantId || items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-[#FC8019]">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="text-sm text-slate-500">
          Explore 30 synthetic campus restaurants and add multiple dishes to build your order.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/restaurants')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e56e0b]"
        >
          Browse Restaurants
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ordering From</p>
            <h1 className="text-lg font-bold text-slate-900">{restaurantName}</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate(`/restaurants/${encodeURIComponent(restaurantId)}`)}
              className="text-xs font-semibold text-[#FC8019] hover:underline"
            >
              + Add more items
            </button>
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Cart
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {items.map((item) => {
            const unitInr =
              (item.base_price_paise +
                item.variant_delta_paise +
                item.addons.reduce((s, a) => s + a.price_paise, 0)) /
              100;
            return (
              <div key={item.lineKey} className="flex items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={item.image_url}
                    alt={item.name}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-full ${
                          item.dietary_type === 'NON_VEG' ? 'bg-red-600' : 'bg-emerald-600'
                        }`}
                      />
                      <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                    </div>
                    <p className="text-xs text-slate-500">
                      {item.variant_name || 'Regular'}
                      {item.addons.length > 0 && ` • +${item.addons.map((a) => a.name).join(', ')}`}
                    </p>
                    {item.special_instructions && (
                      <p className="text-xs italic text-slate-400">"{item.special_instructions}"</p>
                    )}
                    <p className="mt-0.5 text-xs font-medium text-slate-700">₹{unitInr.toFixed(2)} each</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQuantity(item.lineKey, -1)}
                      className="p-2 text-slate-700 hover:text-[#FC8019]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[24px] text-center text-sm font-bold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQuantity(item.lineKey, 1)}
                      className="p-2 text-slate-700 hover:text-[#FC8019]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="w-20 text-right text-sm font-bold text-slate-900">
                    ₹{(unitInr * item.quantity).toFixed(2)}
                  </p>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.lineKey)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Bill Details (Server-Validated)</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder="Promo: ZEST20 or CAMPUS50"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#FC8019] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setPromoCode(promoInput.trim().toUpperCase())}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Apply
            </button>
          </div>
          {quoteErr && <p className="text-xs text-red-600">{quoteErr}</p>}
          {pricing && (
            <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Item Subtotal</span>
                <span>₹{pricing.subtotal_inr.toFixed(2)}</span>
              </div>
              {pricing.discount_paise > 0 && (
                <div className="flex justify-between font-medium text-emerald-600">
                  <span>Demo Promo Discount</span>
                  <span>-₹{pricing.discount_inr.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{pricing.delivery_fee_paise === 0 ? 'FREE' : `₹${pricing.delivery_fee_inr.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Platform Fee (Demo)</span>
                <span>₹{pricing.platform_fee_inr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxes (5% GST Demo)</span>
                <span>₹{pricing.tax_inr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
                <span>To Pay</span>
                <span>₹{pricing.total_inr.toFixed(2)}</span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/checkout')}
            className="w-full rounded-xl bg-[#FC8019] py-3 text-sm font-bold text-white hover:bg-[#e56e0b]"
          >
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
}

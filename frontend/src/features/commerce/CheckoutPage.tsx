import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, CreditCard, MapPin, ShieldCheck, Users, Zap } from 'lucide-react';
import {
  createUnifiedOrder,
  customerLogin,
  fetchCustomerAddresses,
  quoteCommerceCart,
  type CartQuotePricing,
} from '../../services/commerceApi';
import { useCartStore } from '../../store/cartStore';
import { useCustomerAuthStore } from '../../store/customerAuthStore';
import { useLocationStore } from '../../store/locationStore';

interface CheckoutPageProps {
  onNavigate: (path: string) => void;
}

export function CheckoutPage({ onNavigate }: CheckoutPageProps) {
  const { restaurantId, restaurantName, items, deliveryMode, promoCode, setDeliveryMode, clearCart } =
    useCartStore();
  const { token, email, setSession } = useCustomerAuthStore();
  const activeAddress = useLocationStore((s) => s.activeAddress);
  const setActiveAddress = useLocationStore((s) => s.setActiveAddress);
  const setSelectorOpen = useLocationStore((s) => s.setSelectorOpen);

  const [addresses, setAddresses] = useState<
    Array<{ address_id: string; label: string; display_address: string; lat: number; lon: number }>
  >([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD_SIMULATED' | 'DIGITAL_SIMULATED'>(
    'DIGITAL_SIMULATED',
  );
  const [scheduledMinutesAhead, setScheduledMinutesAhead] = useState(60);
  const [pricing, setPricing] = useState<CartQuotePricing | null>(null);
  const [placing, setPlacing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!token) return;
    void fetchCustomerAddresses(token)
      .then((res) => {
        setAddresses(res.addresses);
        if (!activeAddress && res.addresses[0]) {
          setSelectedAddressId(res.addresses[0].address_id);
        }
      })
      .catch(() => {});
  }, [token, activeAddress]);

  const effectiveAddr = activeAddress
    ? {
        address_id: activeAddress.id,
        label: activeAddress.label,
        display_address: activeAddress.display_address,
        lat: activeAddress.lat,
        lon: activeAddress.lon,
      }
    : addresses.find((a) => a.address_id === selectedAddressId) || null;

  useEffect(() => {
    if (!restaurantId || items.length === 0) return;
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
      ...(effectiveAddr ? { destination_lat: effectiveAddr.lat, destination_lon: effectiveAddr.lon } : {}),
    })
      .then((r) => {
        setPricing(r.pricing);
        setErr(null);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : 'Unable to quote order'));
  }, [restaurantId, items, deliveryMode, promoCode, effectiveAddr?.lat, effectiveAddr?.lon]);

  if (!restaurantId || items.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <h1 className="text-lg font-bold text-slate-900">Nothing to checkout</h1>
        <p className="text-sm text-slate-500">Add items to your cart before checking out.</p>
        <button
          type="button"
          onClick={() => onNavigate('/restaurants')}
          className="rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Restaurants
        </button>
      </div>
    );
  }

  const handleDemoSignIn = async () => {
    setErr(null);
    try {
      const res = await customerLogin('customer@zestflow.local', 'CustDev#2026');
      setSession({
        token: res.access_token,
        customerId: res.entity_id || res.user_id,
        email: 'customer@zestflow.local',
        fullName: 'Demo Campus Customer',
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Sign-in failed');
    }
  };

  const handlePlaceOrder = async () => {
    if (!token) {
      setErr('Please sign in first (you can use One-Click Demo Customer Sign-In below).');
      return;
    }
    const addr = effectiveAddr;
    if (!addr) {
      setErr('Please select a delivery location before placing your order.');
      setSelectorOpen(true);
      return;
    }
    setPlacing(true);
    setErr(null);
    try {
      const scheduledIso =
        deliveryMode === 'SCHEDULED'
          ? new Date(Date.now() + scheduledMinutesAhead * 60_000).toISOString()
          : undefined;
      const order = await createUnifiedOrder(token, {
        restaurant_id: restaurantId,
        items: items.map((i) => ({
          item_id: i.item_id,
          quantity: i.quantity,
          ...(i.variant_id ? { variant_id: i.variant_id } : {}),
          addon_ids: i.addons.map((a) => a.addon_id),
          special_instructions: i.special_instructions,
        })),
        destination_lat: addr.lat,
        destination_lon: addr.lon,
        destination_label: addr.label,
        delivery_mode: deliveryMode,
        payment_method: paymentMethod,
        ...(promoCode ? { promo_code: promoCode } : {}),
        ...(scheduledIso ? { scheduled_target_iso: scheduledIso } : {}),
        idempotency_key: idempotencyKey,
      });
      clearCart();
      onNavigate(`/tracking/${encodeURIComponent(order.order_id)}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Order creation failed');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-5">
        {!token ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sign in to complete checkout</h2>
              <p className="text-xs text-slate-600">
                Uses JWT customer authentication (or sign in with the synthetic demo customer).
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDemoSignIn}
                className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white hover:bg-[#e56e0b]"
              >
                Demo Customer Sign-In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/profile')}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Login / Register
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Signed in as <span className="font-semibold">{email}</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-[#FC8019]" />
              1. Delivery Location
            </h2>
            <button
              type="button"
              onClick={() => setSelectorOpen(true)}
              className="text-xs font-semibold text-[#FC8019] hover:underline"
            >
              {effectiveAddr ? 'Change Location' : 'Select Location'}
            </button>
          </div>
          {effectiveAddr ? (
            <div className="rounded-xl border border-[#FC8019] bg-orange-50/60 p-3">
              <p className="text-sm font-semibold text-slate-900">{effectiveAddr.label}</p>
              <p className="mt-0.5 text-xs text-slate-600">{effectiveAddr.display_address}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSelectorOpen(true)}
              className="w-full rounded-xl border border-dashed border-[#FC8019] bg-orange-50/40 p-4 text-left text-xs font-semibold text-[#B85400] hover:bg-orange-50"
            >
              No delivery location selected yet. Click to search, detect GPS, or pin on map.
            </button>
          )}
          {addresses.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {addresses.map((a) => (
                <button
                  key={a.address_id}
                  type="button"
                  onClick={() => {
                    setSelectedAddressId(a.address_id);
                    setActiveAddress({
                      id: a.address_id,
                      label: a.label,
                      display_address: a.display_address,
                      lat: a.lat,
                      lon: a.lon,
                      source: 'saved',
                    });
                  }}
                  className={`rounded-xl border p-3 text-left transition ${
                    effectiveAddr?.address_id === a.address_id
                      ? 'border-[#FC8019] bg-orange-50/60'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">{a.label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{a.display_address}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Zap className="h-4 w-4 text-[#FC8019]" />
            2. Delivery Mode
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { id: 'IMMEDIATE', title: 'Immediate', sub: 'Standard priority', icon: Zap },
              { id: 'POOLED', title: 'Campus Pool', sub: '₹15 off + shared trip', icon: Users },
              { id: 'SCHEDULED', title: 'Scheduled (KOT)', sub: 'Timed class break', icon: CalendarClock },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDeliveryMode(m.id as 'IMMEDIATE' | 'POOLED' | 'SCHEDULED')}
                  className={`rounded-xl border p-3 text-left transition ${
                    deliveryMode === m.id
                      ? 'border-[#FC8019] bg-orange-50/60'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4 text-[#FC8019]" />
                  <p className="mt-1.5 text-sm font-semibold text-slate-900">{m.title}</p>
                  <p className="text-xs text-slate-500">{m.sub}</p>
                </button>
              );
            })}
          </div>
          {deliveryMode === 'SCHEDULED' && (
            <div className="pt-2 flex items-center gap-3 text-xs">
              <label className="font-medium text-slate-700" htmlFor="sched-mins">
                Deliver in:
              </label>
              <select
                id="sched-mins"
                value={scheduledMinutesAhead}
                onChange={(e) => setScheduledMinutesAhead(Number(e.target.value))}
                className="rounded-lg border border-slate-200 px-3 py-1.5"
              >
                <option value={45}>45 minutes (Reverse KOT)</option>
                <option value={60}>60 minutes (Reverse KOT)</option>
                <option value={90}>90 minutes (Reverse KOT)</option>
              </select>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <CreditCard className="h-4 w-4 text-[#FC8019]" />
            3. Simulated Payment (No Real Charges)
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { id: 'DIGITAL_SIMULATED', label: 'Simulated UPI / Digital Pay', note: 'Instant demo confirmation' },
              { id: 'COD_SIMULATED', label: 'Cash on Delivery (Simulated)', note: 'Pay at hostel gate' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPaymentMethod(p.id as 'COD_SIMULATED' | 'DIGITAL_SIMULATED')}
                className={`rounded-xl border p-3 text-left ${
                  paymentMethod === p.id
                    ? 'border-[#FC8019] bg-orange-50/60'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{p.label}</p>
                <p className="text-xs text-slate-500">{p.note}</p>
              </button>
            ))}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Simulated payment only. Never enter real bank or card credentials.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <p className="text-xs text-slate-400">Order Summary</p>
            <h2 className="text-base font-bold text-slate-900">{restaurantName}</h2>
          </div>
          <div className="space-y-1.5 border-b border-slate-100 pb-3 text-xs">
            {items.map((i) => (
              <div key={i.lineKey} className="flex justify-between text-slate-700">
                <span>
                  {i.quantity}x {i.name}
                </span>
                <span>
                  ₹
                  {(
                    ((i.base_price_paise +
                      i.variant_delta_paise +
                      i.addons.reduce((s, a) => s + a.price_paise, 0)) *
                      i.quantity) /
                    100
                  ).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
          {pricing && (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>₹{pricing.subtotal_inr.toFixed(2)}</span>
              </div>
              {pricing.discount_paise > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Discount</span>
                  <span>-₹{pricing.discount_inr.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery + Platform Fee</span>
                <span>₹{(pricing.delivery_fee_inr + pricing.platform_fee_inr).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxes (5% Demo GST)</span>
                <span>₹{pricing.tax_inr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                <span>Total Payable</span>
                <span>₹{pricing.total_inr.toFixed(2)}</span>
              </div>
            </div>
          )}
          {err && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-700">{err}</p>}
          <button
            type="button"
            disabled={placing}
            onClick={handlePlaceOrder}
            className="w-full rounded-xl bg-[#FC8019] py-3 text-sm font-bold text-white hover:bg-[#e56e0b] disabled:opacity-60"
          >
            {placing ? 'Confirming & Optimizing Route...' : 'Place Order'}
          </button>
        </div>
      </div>
    </div>
  );
}

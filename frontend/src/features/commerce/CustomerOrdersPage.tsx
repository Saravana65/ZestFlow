import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Navigation, RefreshCw, RotateCcw, ShieldAlert, Truck } from 'lucide-react';
import {
  advanceUnifiedOrder,
  cancelUnifiedOrder,
  customerLogin,
  fetchUnifiedOrder,
  fetchUnifiedOrders,
  type UnifiedOrderDoc,
} from '../../services/commerceApi';
import { useCartStore } from '../../store/cartStore';
import { useCustomerAuthStore } from '../../store/customerAuthStore';

interface CustomerOrdersPageProps {
  selectedOrderId?: string;
  onNavigate: (path: string) => void;
}

const NEXT_STATUS: Record<string, string | null> = {
  CONFIRMED: 'PREPARING',
  PREPARING: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
  DELIVERED: null,
  CANCELLED: null,
};

export function CustomerOrdersPage({ selectedOrderId, onNavigate }: CustomerOrdersPageProps) {
  const { token, setSession } = useCustomerAuthStore();
  const { clearCart, addItem } = useCartStore();

  const [orders, setOrders] = useState<UnifiedOrderDoc[]>([]);
  const [activeOrder, setActiveOrder] = useState<UnifiedOrderDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErr(null);
    try {
      const list = await fetchUnifiedOrders(token);
      setOrders(list.orders);
      if (selectedOrderId) {
        const single = await fetchUnifiedOrder(token, selectedOrderId);
        setActiveOrder(single);
      } else if (list.orders.length > 0) {
        setActiveOrder(list.orders[0] ?? null);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [token, selectedOrderId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDemoSignIn = async () => {
    const res = await customerLogin('customer@zestflow.local', 'CustDev#2026');
    setSession({
      token: res.access_token,
      customerId: res.entity_id || res.user_id,
      email: 'customer@zestflow.local',
      fullName: 'Demo Campus Customer',
    });
  };

  const handleAdvance = async (orderId: string, status: string) => {
    if (!token) return;
    const updated = await advanceUnifiedOrder(token, orderId, status);
    setActiveOrder(updated);
    setOrders((prev) => prev.map((o) => (o.order_id === updated.order_id ? updated : o)));
  };

  const handleCancel = async (orderId: string) => {
    if (!token) return;
    const updated = await cancelUnifiedOrder(token, orderId);
    setActiveOrder(updated);
    setOrders((prev) => prev.map((o) => (o.order_id === updated.order_id ? updated : o)));
  };

  const handleReorder = (doc: UnifiedOrderDoc) => {
    clearCart();
    for (const line of doc.items) {
      addItem(doc.restaurant_id, doc.restaurant_name, {
        item_id: line.item_id,
        name: line.item_name,
        image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
        dietary_type: 'VEG',
        base_price_paise: line.unit_price_paise,
        variant_name: line.variant_name,
        variant_delta_paise: 0,
        addons: line.addons,
        special_instructions: line.special_instructions || '',
        quantity: line.quantity,
      });
    }
    onNavigate('/cart');
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-bold text-slate-900">Sign in to view orders &amp; live tracking</h1>
        <button
          type="button"
          onClick={() => void handleDemoSignIn()}
          className="rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white"
        >
          Demo Customer Sign-In
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl grid gap-6 lg:grid-cols-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">Order History ({orders.length})</h1>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
        {loading && orders.length === 0 ? (
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            No orders yet. Add dishes to your cart to place a simulated order.
          </div>
        ) : (
          orders.map((o) => (
            <div
              key={o.order_id}
              role="button"
              tabIndex={0}
              onClick={() => setActiveOrder(o)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setActiveOrder(o);
              }}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                activeOrder?.order_id === o.order_id
                  ? 'border-[#FC8019] bg-orange-50/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-slate-900">{o.order_id}</span>
                <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {o.status}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">{o.restaurant_name}</p>
              <p className="text-xs text-slate-500">
                {o.items.length} item(s) • ₹{o.pricing.total_inr.toFixed(2)} • {o.delivery_mode}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="lg:col-span-2">
        {err && <p className="mb-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{err}</p>}
        {activeOrder ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-400">{activeOrder.order_id}</p>
                <h2 className="text-xl font-bold text-slate-900">{activeOrder.restaurant_name}</h2>
                <p className="text-xs text-slate-500">
                  Delivering to: {activeOrder.destination.label} • Payment: {activeOrder.payment.status}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {NEXT_STATUS[activeOrder.status] && (
                  <button
                    type="button"
                    onClick={() => void handleAdvance(activeOrder.order_id, NEXT_STATUS[activeOrder.status]!)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Simulate -&gt; {NEXT_STATUS[activeOrder.status]}
                  </button>
                )}
                {activeOrder.status !== 'DELIVERED' && activeOrder.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => void handleCancel(activeOrder.order_id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleReorder(activeOrder)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reorder
                </button>
              </div>
            </div>

            {/* Simulated Logistics & Optimization Telemetry */}
            <div className="grid gap-3 rounded-2xl bg-slate-900 p-4 text-white sm:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase text-slate-400">Assigned Rider (Sim)</p>
                <p className="text-sm font-bold text-emerald-400">
                  {activeOrder.logistics.assigned_rider_id || 'Pending'}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">ML ETA / Prep</p>
                <p className="flex items-center gap-1 text-sm font-bold">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" />
                  {activeOrder.logistics.predicted_eta_mins}m ({activeOrder.logistics.predicted_prep_mins}m)
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Strategy &amp; Route</p>
                <p className="flex items-center gap-1 text-xs font-semibold text-amber-300">
                  <Navigation className="h-3.5 w-3.5" />
                  {activeOrder.logistics.strategy_selected} ({activeOrder.logistics.route_distance_km} km)
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Freshness Score</p>
                <p className="text-sm font-bold text-emerald-300">
                  {(activeOrder.logistics.freshness_score * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            {activeOrder.logistics.kitchen_release_iso && (
              <div className="rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-900">
                Reverse KOT Kitchen Release: <span className="font-mono font-semibold">{activeOrder.logistics.kitchen_release_iso}</span>
              </div>
            )}

            {/* Line Items */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Order Items</h3>
              {activeOrder.items.map((item) => (
                <div key={item.line_id} className="flex justify-between text-sm">
                  <span className="text-slate-800">
                    {item.quantity}x {item.item_name} ({item.variant_name})
                  </span>
                  <span className="font-semibold text-slate-900">₹{item.line_total_inr.toFixed(2)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900">
                <span>Total Paid ({activeOrder.payment.method})</span>
                <span>₹{activeOrder.pricing.total_inr.toFixed(2)}</span>
              </div>
            </div>

            {/* Timeline */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">Tracking Timeline</h3>
              {activeOrder.timeline.map((t, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-slate-900">{t.status}</span>
                  <span>— {t.note}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Select an order on the left to inspect live tracking and logistics details.
          </div>
        )}
      </div>
    </div>
  );
}

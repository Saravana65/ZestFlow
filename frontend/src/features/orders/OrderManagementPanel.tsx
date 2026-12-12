import { useState, type SyntheticEvent } from 'react';
import { Clock, Flame, Plus, UtensilsCrossed } from 'lucide-react';
import { ApiError, createOrder } from '../../services/apiClient';
import type { SimulationSnapshot } from '../../types/simulation';
import { formatMinutes, formatSimClock } from '../../utils/formatters';

interface OrderManagementPanelProps {
  snapshot: SimulationSnapshot | null;
}

type DeliveryMode = 'immediate' | 'scheduled';

export function OrderManagementPanel({ snapshot }: OrderManagementPanelProps) {
  const [restaurant, setRestaurant] = useState('Mehfil Biryani');
  const [foodItem, setFoodItem] = useState('Chicken Dum Biryani');
  const [location, setLocation] = useState('Hostel Gate 2');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('immediate');
  const [targetTimeLocal, setTargetTimeLocal] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setFeedback(null);

    if (!restaurant.trim() || !foodItem.trim() || !location.trim()) {
      setFeedback({ type: 'error', text: 'Restaurant, food item, and location are required.' });
      return;
    }

    let targetTimeIso: string | null = null;
    if (deliveryMode === 'scheduled') {
      if (!targetTimeLocal) {
        setFeedback({ type: 'error', text: 'Select a target delivery time for scheduled orders.' });
        return;
      }
      const parsedMs = Date.parse(targetTimeLocal);
      if (Number.isNaN(parsedMs)) {
        setFeedback({ type: 'error', text: 'Invalid target delivery time.' });
        return;
      }
      targetTimeIso = new Date(parsedMs).toISOString();
    }

    setSubmitting(true);
    try {
      const response = await createOrder({
        restaurant: restaurant.trim(),
        food_item: foodItem.trim(),
        location: location.trim(),
        target_time: targetTimeIso,
      });
      setFeedback({
        type: 'success',
        text: `Created ${response.order_id} (${response.state})`,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setFeedback({ type: 'error', text: error.message });
      } else {
        setFeedback({
          type: 'error',
          text: error instanceof Error ? error.message : 'Failed to create order',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const orders = snapshot?.orders ?? [];

  return (
    <aside className="flex flex-col gap-4">
      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <UtensilsCrossed className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-neutral-900">Order Management</h2>
        </div>

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="mt-3 space-y-3"
        >
          <div>
            <label
              htmlFor="order-restaurant"
              className="block text-xs font-medium text-neutral-600"
            >
              Restaurant
            </label>
            <input
              id="order-restaurant"
              type="text"
              value={restaurant}
              onChange={(e) => {
                setRestaurant(e.target.value);
              }}
              placeholder="e.g. Mehfil Biryani"
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 focus:border-[#FC8019] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="order-food-item" className="block text-xs font-medium text-neutral-600">
              Food Item
            </label>
            <input
              id="order-food-item"
              type="text"
              value={foodItem}
              onChange={(e) => {
                setFoodItem(e.target.value);
              }}
              placeholder="e.g. Chicken Dum Biryani"
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 focus:border-[#FC8019] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="order-location" className="block text-xs font-medium text-neutral-600">
              Delivery Location
            </label>
            <input
              id="order-location"
              type="text"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
              }}
              placeholder="e.g. Hostel Gate 2"
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900 focus:border-[#FC8019] focus:outline-none"
            />
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-neutral-600">Delivery Timing</legend>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeliveryMode('immediate');
                }}
                aria-pressed={deliveryMode === 'immediate'}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  deliveryMode === 'immediate'
                    ? 'border-[#FC8019] bg-orange-50 text-[#FC8019]'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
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
                className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  deliveryMode === 'scheduled'
                    ? 'border-[#FC8019] bg-orange-50 text-[#FC8019]'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                Scheduled
              </button>
            </div>
          </fieldset>

          {deliveryMode === 'scheduled' && (
            <div>
              <label
                htmlFor="order-target-time"
                className="block text-xs font-medium text-neutral-600"
              >
                Target Delivery Time
              </label>
              <input
                id="order-target-time"
                type="datetime-local"
                value={targetTimeLocal}
                onChange={(e) => {
                  setTargetTimeLocal(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-[#FC8019] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#FC8019] px-3 py-2 text-xs font-semibold text-white hover:bg-[#e57112] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {submitting ? 'Creating Order...' : 'Create Order'}
          </button>

          {feedback && (
            <p
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg px-3 py-2 text-xs ${
                feedback.type === 'success'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </form>
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#FC8019]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-neutral-900">Kitchen Live-Pulse</h2>
          </div>
          <span className="font-mono text-xs text-neutral-500">{String(orders.length)}</span>
        </div>

        {orders.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-500">No orders in current snapshot.</p>
        ) : (
          <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
            {orders.map((order) => (
              <li
                key={order.order_id}
                className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-neutral-900">{order.order_id}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-700 border border-neutral-200">
                    {order.state}
                  </span>
                </div>
                <p className="mt-1 font-medium text-neutral-800 truncate">
                  {order.food_item} · {order.restaurant}
                </p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-500">
                  <span>KPT: {formatMinutes(order.kpt_remaining_mins)}</span>
                  <span>ETA: {formatMinutes(order.live_eta_mins)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-500">
                  <span>
                    Target: {order.target_time ? formatSimClock(order.target_time) : 'Immediate'}
                  </span>
                  <span>KOT: {formatSimClock(order.kot_trigger_time)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-neutral-500">
                  <span>
                    Fresh: {formatMinutes(order.freshness_remaining_mins)} /{' '}
                    {formatMinutes(order.freshness_limit_mins)}
                  </span>
                  <span>
                    Pulse:{' '}
                    {order.live_pulse_score !== null
                      ? `${order.live_pulse_score.toFixed(1)}/5`
                      : 'Unavailable'}
                  </span>
                </div>
                {order.review_tags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {order.review_tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] text-orange-800"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}

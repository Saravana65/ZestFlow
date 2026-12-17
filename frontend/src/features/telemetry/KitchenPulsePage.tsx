import { useState } from 'react';
import { Activity, Clock, Tag } from 'lucide-react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchRestaurantPulse, fetchRestaurants } from '../../services/apiClient';
import { formatMinutes } from '../../utils/formatters';

export function KitchenPulsePage() {
  const [selectedId, setSelectedId] = useState('');

  const restaurantsQuery = useAsyncData('pulse-restaurants', (signal) =>
    fetchRestaurants({ availableOnly: false }, { signal }),
  );
  const restaurants = restaurantsQuery.data?.restaurants ?? [];
  const activeId = selectedId || restaurants[0]?.restaurant_id || '';

  const pulseQuery = useAsyncData(activeId ? `pulse:${activeId}` : null, (signal) =>
    fetchRestaurantPulse(activeId, { includeDemo: false }, { signal }),
  );

  const loading = restaurantsQuery.loading || pulseQuery.loading;
  const error = restaurantsQuery.error ?? pulseQuery.error;
  const pulse = pulseQuery.data;

  const insufficientData =
    pulse !== null && (pulse.live_pulse_score === null || pulse.confidence === 'INSUFFICIENT_DATA');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-[#FC8019]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-[#171717]">Know before you order.</h1>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="pulse-restaurant-select" className="text-xs font-medium text-neutral-600">
            Restaurant:
          </label>
          <select
            id="pulse-restaurant-select"
            value={activeId}
            disabled={restaurants.length === 0}
            onChange={(e) => {
              setSelectedId(e.target.value);
            }}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] focus:border-[#FC8019] focus:outline-none"
          >
            {restaurants.map((r) => (
              <option key={r.restaurant_id} value={r.restaurant_id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <div className="h-44 animate-pulse rounded-xl border border-[#E5E5E5] bg-[#F5F5F5]" />
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && pulse && (
        <section className="rounded-xl border border-[#E5E5E5] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F5F5] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#171717]">{pulse.restaurant_name}</h2>
              <p className="text-xs text-neutral-500">
                Confidence:{' '}
                <span className="font-medium">
                  {pulse.confidence === 'INSUFFICIENT_DATA'
                    ? 'Not enough recent feedback'
                    : pulse.confidence === 'LOW'
                      ? 'Low confidence'
                      : pulse.confidence === 'MEDIUM'
                        ? 'Moderate confidence'
                        : 'High confidence'}
                </span>{' '}
                · Eligible reviews: {String(pulse.eligible_count)}
              </p>
            </div>
          </div>

          {insufficientData ? (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] p-6 text-center space-y-1">
              <p className="text-sm font-semibold text-[#171717]">Not enough recent review data.</p>
              <p className="text-xs text-neutral-500">
                Live-Pulse scores appear once verified 48-hour delivery reviews are recorded.
              </p>
            </div>
          ) : (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                <dt className="text-neutral-500">48h Live-Pulse Score</dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-[#FC8019]">
                  {pulse.live_pulse_score !== null
                    ? `${pulse.live_pulse_score.toFixed(2)} / 5`
                    : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                <dt className="text-neutral-500">Lifetime Avg Rating</dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-[#171717]">
                  {pulse.lifetime_avg_rating !== null
                    ? `${pulse.lifetime_avg_rating.toFixed(2)} / 5`
                    : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F5F5F5] p-4">
                <dt className="inline-flex items-center gap-1 text-neutral-500">
                  <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                  Avg Observed KPT
                </dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-[#171717]">
                  {pulse.preparation_performance.avg_kpt_mins !== null &&
                  pulse.preparation_performance.avg_kpt_mins !== undefined
                    ? formatMinutes(pulse.preparation_performance.avg_kpt_mins)
                    : '—'}
                </dd>
              </div>
            </dl>
          )}

          {pulse.review_tags.length > 0 && (
            <div className="space-y-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600">
                <Tag className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
                Review Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {pulse.review_tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#FFF3E8] px-3 py-1 text-xs font-medium text-[#FC8019]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

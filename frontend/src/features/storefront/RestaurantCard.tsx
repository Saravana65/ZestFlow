import { Clock } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import type { RestaurantSummary } from '../../types/catalogue';
import { formatMinutes } from '../../utils/formatters';
import { StarRating } from '../reviews/StarRating';

interface RestaurantCardProps {
  restaurant: RestaurantSummary;
  onSelect: (restaurantId: string) => void;
}

export function RestaurantCard({ restaurant, onSelect }: RestaurantCardProps) {
  return (
    <button
      type="button"
      onClick={() => {
        onSelect(restaurant.restaurant_id);
      }}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E5E5] bg-white text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FC8019] hover:shadow-sm"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F5F5F5]">
        <SafeImage
          src={restaurant.image_url}
          alt={restaurant.name}
          className="h-full w-full transition-transform duration-200 group-hover:scale-[1.02]"
        />
        {!restaurant.available && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-neutral-900/80 px-2.5 py-0.5 text-[11px] font-medium text-white">
            Unavailable
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-sm text-[#171717] line-clamp-1">{restaurant.name}</h3>
            {restaurant.live_pulse_score !== null && (
              <span className="shrink-0 rounded bg-[#FFF3E8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#FC8019]">
                Pulse {restaurant.live_pulse_score.toFixed(1)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-neutral-500 line-clamp-1">
            {restaurant.cuisine_categories.join(' · ')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-neutral-600">
            {restaurant.review_summary &&
            restaurant.review_summary.average_rating !== null &&
            restaurant.review_summary.average_rating !== undefined &&
            restaurant.review_summary.total_review_count > 0 ? (
              <span className="inline-flex items-center gap-1">
                <StarRating rating={restaurant.review_summary.average_rating} showValue />
                <span>({String(restaurant.review_summary.total_review_count)})</span>
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            {restaurant.review_summary && restaurant.review_summary.recent_review_count === 0 && (
              <span className="text-neutral-400">· Not enough recent feedback</span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#F5F5F5] pt-2.5 text-xs text-neutral-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            <span>Est. prep {formatMinutes(restaurant.estimated_kpt_mins)}</span>
          </span>
          <span className="text-[11px] text-[#FC8019] font-medium">View menu &rarr;</span>
        </div>
      </div>
    </button>
  );
}

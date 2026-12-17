import { Activity } from 'lucide-react';
import type { ReviewSummaryResponse } from '../../schemas/reviews';
import { QualityTagList } from './QualityTagList';
import { StarRating } from './StarRating';

interface PreOrderQualityCardProps {
  foodItemName: string;
  itemSummary: ReviewSummaryResponse | null | undefined;
  restaurantPulseScore: number | null;
  onViewLatestReviews: () => void;
}

export function PreOrderQualityCard({
  foodItemName,
  itemSummary,
  restaurantPulseScore,
  onViewLatestReviews,
}: PreOrderQualityCardProps) {
  const hasFoodRating =
    itemSummary !== null &&
    itemSummary !== undefined &&
    itemSummary.average_rating !== null &&
    itemSummary.average_rating !== undefined &&
    itemSummary.total_review_count > 0;

  return (
    <div className="rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[#171717]">Quality Insights · {foodItemName}</span>
        <button
          type="button"
          onClick={onViewLatestReviews}
          className="font-semibold text-[#FC8019] hover:underline"
        >
          View Latest Reviews
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600">
        {hasFoodRating &&
        itemSummary.average_rating !== null &&
        itemSummary.average_rating !== undefined ? (
          <span className="inline-flex items-center gap-1">
            <StarRating rating={itemSummary.average_rating} showValue />
            <span>({String(itemSummary.total_review_count)} reviews)</span>
          </span>
        ) : (
          <span>No item reviews yet</span>
        )}

        <span className="inline-flex items-center gap-1 font-medium text-[#171717]">
          <Activity className="h-3 w-3 text-[#FC8019]" aria-hidden="true" />
          Kitchen Pulse:{' '}
          {restaurantPulseScore !== null ? restaurantPulseScore.toFixed(1) : 'Insufficient data'}
        </span>
      </div>

      {itemSummary &&
        (itemSummary.positive_tags.length > 0 || itemSummary.critical_tags.length > 0) && (
          <QualityTagList tags={[...itemSummary.positive_tags, ...itemSummary.critical_tags]} />
        )}
    </div>
  );
}

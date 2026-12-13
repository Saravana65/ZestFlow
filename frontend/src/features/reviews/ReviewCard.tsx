import { CheckCircle2 } from 'lucide-react';
import type { PublicReviewItem } from '../../schemas/reviews';
import { formatSimClock } from '../../utils/formatters';
import { QualityTagList } from './QualityTagList';
import { StarRating } from './StarRating';

interface ReviewCardProps {
  review: PublicReviewItem;
}

export function ReviewCard({ review }: ReviewCardProps) {
  return (
    <article className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#171717]">
              {review.reviewer_display_name}
            </span>
            {review.verified_order && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Verified ZestFlow order
              </span>
            )}
            {review.is_demo_review && (
              <span className="rounded-full border border-neutral-200 bg-[#F5F5F5] px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                Simulated demo review
              </span>
            )}
          </div>
          <p className="text-[11px] text-neutral-500">
            {review.review_scope === 'FOOD_ITEM' ? review.food_item : review.restaurant_name} ·{' '}
            {formatSimClock(review.created_at)}
          </p>
        </div>

        <StarRating rating={review.rating} showValue />
      </div>

      <p className="text-sm text-neutral-800 whitespace-pre-line break-words">
        {review.review_text}
      </p>

      <QualityTagList tags={review.quality_tags} />
    </article>
  );
}

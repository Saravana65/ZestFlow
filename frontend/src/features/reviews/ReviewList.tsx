import { RefreshCw } from 'lucide-react';
import type { PublicReviewItem, ReviewSentimentFilter, ReviewSort } from '../../schemas/reviews';
import { ReviewCard } from './ReviewCard';

interface ReviewListProps {
  reviews: readonly PublicReviewItem[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore?: boolean;
  sort: ReviewSort;
  sentiment: ReviewSentimentFilter;
  recentOnly: boolean;
  onSortChange: (sort: ReviewSort) => void;
  onSentimentChange: (sentiment: ReviewSentimentFilter) => void;
  onRecentOnlyChange: (recentOnly: boolean) => void;
  onRefresh: () => void;
  onLoadMore: () => void;
}

export function ReviewList({
  reviews,
  loading,
  error,
  hasMore,
  loadingMore = false,
  sort,
  sentiment,
  recentOnly,
  onSortChange,
  onSentimentChange,
  onRecentOnlyChange,
  onRefresh,
  onLoadMore,
}: ReviewListProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'positive', label: 'Positive' },
              { key: 'neutral', label: 'Neutral' },
              { key: 'critical', label: 'Critical' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={sentiment === item.key}
              onClick={() => {
                onSentimentChange(item.key);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                sentiment === item.key
                  ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                  : 'border-[#E5E5E5] bg-white text-neutral-700 hover:bg-[#F5F5F5]'
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={recentOnly}
            onClick={() => {
              onRecentOnlyChange(!recentOnly);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              recentOnly
                ? 'border-[#FC8019] bg-[#FFF3E8] text-[#FC8019]'
                : 'border-[#E5E5E5] bg-white text-neutral-700 hover:bg-[#F5F5F5]'
            }`}
          >
            Last 48 Hours
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="review-sort-select" className="sr-only">
            Sort reviews
          </label>
          <select
            id="review-sort-select"
            value={sort}
            onChange={(e) => {
              onSortChange(e.target.value as ReviewSort);
            }}
            className="rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
          >
            <option value="latest">Latest</option>
            <option value="oldest">Oldest</option>
            <option value="highest_rated">Highest rated</option>
            <option value="lowest_rated">Lowest rated</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F5F5F5]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FC8019]" aria-hidden="true" />
            Refresh Reviews
          </button>
        </div>
      </div>

      {loading && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-xs text-neutral-500">
          Loading customer reviews...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {!loading && !error && reviews.length === 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-6 text-center text-xs text-neutral-500">
          No matching customer reviews yet.
        </div>
      )}

      {!loading && !error && reviews.length > 0 && (
        <div className="space-y-3">
          {reviews.map((review) => (
            <ReviewCard key={review.review_id} review={review} />
          ))}
        </div>
      )}

      {hasMore && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-semibold text-[#171717] hover:border-[#FC8019] hover:text-[#FC8019] disabled:opacity-50"
          >
            {loadingMore ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </div>
  );
}

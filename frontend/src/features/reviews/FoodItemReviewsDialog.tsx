import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  PublicReviewItem,
  ReviewListResponse,
  ReviewSentimentFilter,
  ReviewSort,
} from '../../schemas/reviews';
import { fetchFoodItemReviews } from '../../services/apiClient';
import { ReviewList } from './ReviewList';
import { ReviewSummary } from './ReviewSummary';

interface FoodItemReviewsDialogProps {
  open: boolean;
  restaurantId: string;
  menuItemId: string;
  foodItemName: string;
  onClose: () => void;
}

export function FoodItemReviewsDialog({
  open,
  restaurantId,
  menuItemId,
  foodItemName,
  onClose,
}: FoodItemReviewsDialogProps) {
  const [sort, setSort] = useState<ReviewSort>('latest');
  const [sentiment, setSentiment] = useState<ReviewSentimentFilter>('all');
  const [recentOnly, setRecentOnly] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [summaryData, setSummaryData] = useState<ReviewListResponse | null>(null);
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (!open) {
      return;
    }
    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (seq === requestSeqRef.current) {
        setLoading(true);
        setError(null);
      }
    });

    fetchFoodItemReviews(
      restaurantId,
      menuItemId,
      {
        sort,
        sentiment,
        ...(recentOnly ? { window_hours: 48 } : {}),
        verified_only: true,
        include_demo: false,
        limit: 10,
        offset: 0,
      },
      { signal: controller.signal },
    )
      .then((res) => {
        if (seq !== requestSeqRef.current) return;
        setSummaryData(res);
        setReviews(res.reviews);
        setHasMore(res.has_more);
        setOffset(res.reviews.length);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to load food item reviews.');
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [open, restaurantId, menuItemId, sort, sentiment, recentOnly, refreshTick]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchFoodItemReviews(restaurantId, menuItemId, {
        sort,
        sentiment,
        ...(recentOnly ? { window_hours: 48 } : {}),
        verified_only: true,
        include_demo: false,
        limit: 10,
        offset,
      });
      setReviews((prev) => {
        const seen = new Set(prev.map((r) => r.review_id));
        const next = res.reviews.filter((r) => !seen.has(r.review_id));
        return [...prev, ...next];
      });
      setHasMore(res.has_more);
      setOffset((prev) => prev + res.reviews.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load more reviews.');
    } finally {
      setLoadingMore(false);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-item-reviews-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] pb-3">
          <div>
            <h2 id="food-item-reviews-title" className="text-base font-bold text-[#171717]">
              {foodItemName} — Reviews
            </h2>
            <p className="text-xs text-neutral-500">
              Food-specific customer feedback from verified ZestFlow orders
            </p>
          </div>
          <button
            type="button"
            aria-label="Close food item reviews"
            onClick={onClose}
            className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-neutral-600 hover:bg-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {summaryData && (
          <ReviewSummary
            historicalAverage={summaryData.historical_average_rating}
            totalCount={summaryData.total_review_count}
            recentAverage={summaryData.recent_48h_average_rating}
            recentCount={summaryData.recent_48h_review_count}
            livePulseScore={summaryData.live_pulse_score}
            confidence={summaryData.confidence}
            ratingDistribution={summaryData.rating_distribution}
            positiveTags={summaryData.positive_tags}
            criticalTags={summaryData.critical_tags}
          />
        )}

        <ReviewList
          reviews={reviews}
          loading={loading}
          error={error}
          hasMore={hasMore}
          loadingMore={loadingMore}
          sort={sort}
          sentiment={sentiment}
          recentOnly={recentOnly}
          onSortChange={setSort}
          onSentimentChange={setSentiment}
          onRecentOnlyChange={setRecentOnly}
          onRefresh={() => {
            setRefreshTick((t) => t + 1);
          }}
          onLoadMore={() => {
            void handleLoadMore();
          }}
        />
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type {
  PublicReviewItem,
  ReviewListResponse,
  ReviewSentimentFilter,
  ReviewSort,
} from '../../schemas/reviews';
import { fetchRestaurantReviews } from '../../services/apiClient';
import { ReviewList } from './ReviewList';
import { ReviewSummary } from './ReviewSummary';

interface RestaurantReviewsSectionProps {
  restaurantId: string;
}

export function RestaurantReviewsSection({ restaurantId }: RestaurantReviewsSectionProps) {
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
    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (seq === requestSeqRef.current) {
        setLoading(true);
        setError(null);
      }
    });

    fetchRestaurantReviews(
      restaurantId,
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
        setError(err instanceof Error ? err.message : 'Unable to load restaurant reviews.');
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [restaurantId, sort, sentiment, recentOnly, refreshTick]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchRestaurantReviews(restaurantId, {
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

  return (
    <div className="space-y-4">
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
  );
}

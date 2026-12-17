import { Activity, AlertCircle } from 'lucide-react';
import type { ReviewConfidence } from '../../schemas/reviews';
import { QualityTagList } from './QualityTagList';
import { StarRating } from './StarRating';

interface ReviewSummaryProps {
  historicalAverage: number | null | undefined;
  totalCount: number;
  recentAverage: number | null | undefined;
  recentCount: number;
  livePulseScore: number | null | undefined;
  confidence: ReviewConfidence;
  ratingDistribution?: Record<string, number>;
  positiveTags?: readonly string[];
  criticalTags?: readonly string[];
}

function formatConfidenceLabel(confidence: ReviewConfidence): string {
  switch (confidence) {
    case 'INSUFFICIENT_DATA':
      return 'Not enough recent feedback';
    case 'LOW':
      return 'Low confidence';
    case 'MEDIUM':
      return 'Moderate confidence';
    case 'HIGH':
      return 'High confidence';
  }
}

export function ReviewSummary({
  historicalAverage,
  totalCount,
  recentAverage,
  recentCount,
  livePulseScore,
  confidence,
  ratingDistribution = {},
  positiveTags = [],
  criticalTags = [],
}: ReviewSummaryProps) {
  const showAdvisory =
    recentCount > 0 &&
    ((recentAverage !== null && recentAverage !== undefined && recentAverage < 3.5) ||
      criticalTags.length > 0);

  return (
    <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg bg-[#F5F5F5] p-3">
          <p className="text-[11px] font-medium text-neutral-500">Historical Rating</p>
          {historicalAverage !== null && historicalAverage !== undefined && totalCount > 0 ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StarRating rating={historicalAverage} size="md" showValue />
              <span className="text-xs text-neutral-600">({String(totalCount)} reviews)</span>
            </div>
          ) : (
            <p className="mt-1 text-xs font-medium text-neutral-600">No reviews yet</p>
          )}
        </div>

        <div className="rounded-lg bg-[#F5F5F5] p-3">
          <p className="text-[11px] font-medium text-neutral-500">Last 48 Hours</p>
          {recentAverage !== null && recentAverage !== undefined && recentCount > 0 ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StarRating rating={recentAverage} size="md" showValue />
              <span className="text-xs text-neutral-600">({String(recentCount)} recent)</span>
            </div>
          ) : (
            <p className="mt-1 text-xs font-medium text-neutral-600">Not enough recent feedback</p>
          )}
        </div>

        <div className="rounded-lg bg-[#FFF3E8] p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FC8019]">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            Kitchen Pulse ({formatConfidenceLabel(confidence)})
          </p>
          {livePulseScore !== null && livePulseScore !== undefined ? (
            <p className="mt-1 font-mono text-base font-bold text-[#171717]">
              {livePulseScore.toFixed(1)} / 5.0
            </p>
          ) : (
            <p className="mt-1 text-xs text-neutral-700">
              Not enough recent reviews to calculate Kitchen Pulse.
            </p>
          )}
        </div>
      </div>

      {totalCount > 0 && Object.keys(ratingDistribution).length > 0 && (
        <div className="space-y-1.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = ratingDistribution[String(star)] ?? 0;
            const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-xs">
                <span className="w-8 font-mono text-neutral-600">{String(star)}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F5F5F5]">
                  <div
                    className="h-full rounded-full bg-[#FC8019]"
                    style={{ width: `${String(pct)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-neutral-500">{String(count)}</span>
              </div>
            );
          })}
        </div>
      )}

      {(positiveTags.length > 0 || criticalTags.length > 0) && (
        <div className="space-y-1.5">
          <QualityTagList tags={[...positiveTags, ...criticalTags]} />
        </div>
      )}

      {showAdvisory && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            Recent customers have reported quality concerns. You may want to read the latest reviews
            before ordering.
          </span>
        </div>
      )}
    </div>
  );
}

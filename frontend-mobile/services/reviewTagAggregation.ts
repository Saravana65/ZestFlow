import { REVIEW_TAG_BY_ID } from '@/data/reviewTags';
import { LivePulseTagSummary } from '@/models';

import { WeightedReviewEntry } from './livePulseEngine';

export function aggregateReviewTags(
  weightedReviews: WeightedReviewEntry[],
  minCount = 1,
): LivePulseTagSummary[] {
  const map = new Map<string, { count: number; weightedScore: number }>();

  for (const entry of weightedReviews) {
    for (const tagId of entry.review.selectedTags) {
      if (!REVIEW_TAG_BY_ID[tagId]) continue;
      const cur = map.get(tagId) ?? { count: 0, weightedScore: 0 };
      cur.count += 1;
      cur.weightedScore += entry.weight;
      map.set(tagId, cur);
    }
  }

  const summaries: LivePulseTagSummary[] = [];
  for (const [tagId, stats] of map.entries()) {
    if (stats.count < minCount) continue;
    const def = REVIEW_TAG_BY_ID[tagId];
    summaries.push({
      tagId,
      label: def.label,
      polarity: def.polarity,
      count: stats.count,
      weightedScore: stats.weightedScore,
    });
  }

  return summaries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.weightedScore - a.weightedScore;
  });
}

import { REVIEW_TAG_BY_ID } from '@/data/reviewTags';
import { SentimentLabel } from '@/models';

const POSITIVE_WORDS = new Set([
  'great',
  'good',
  'fresh',
  'hot',
  'tasty',
  'delicious',
  'amazing',
  'loved',
  'generous',
  'clean',
  'fast',
  'accurate',
  'awesome',
  'excellent',
]);

const NEGATIVE_WORDS = new Set([
  'bad',
  'poor',
  'cold',
  'stale',
  'late',
  'delay',
  'delayed',
  'small',
  'missing',
  'wrong',
  'worst',
  'soggy',
  'bland',
  'terrible',
]);

const NEGATIONS = new Set(['not', 'never', 'no', "wasn't", "isn't", "didn't"]);

/**
 * Lightweight deterministic keyword & negation-aware sentiment classifier.
 * Never calls external AI services and never overrides explicit star ratings.
 */
export function analyzeReviewSentiment(
  writtenFeedback?: string,
  selectedTags: string[] = [],
): SentimentLabel {
  const trimmed = (writtenFeedback ?? '').trim().toLowerCase();
  let pos = 0;
  let neg = 0;

  for (const tagId of selectedTags) {
    const tag = REVIEW_TAG_BY_ID[tagId];
    if (!tag) continue;
    if (tag.polarity === 'positive') pos += 1;
    else neg += 1;
  }

  if (trimmed.length > 0) {
    const tokens = trimmed.replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < tokens.length; i += 1) {
      const word = tokens[i];
      const prevNegated = i > 0 && NEGATIONS.has(tokens[i - 1]);
      if (POSITIVE_WORDS.has(word)) {
        if (prevNegated) neg += 1;
        else pos += 1;
      } else if (NEGATIVE_WORDS.has(word)) {
        if (prevNegated) pos += 1;
        else neg += 1;
      }
    }
  }

  if (pos === 0 && neg === 0) {
    return trimmed.length === 0 && selectedTags.length === 0
      ? 'insufficient'
      : 'neutral';
  }
  if (pos > 0 && neg > 0) {
    return 'mixed';
  }
  return pos > neg ? 'positive' : 'negative';
}

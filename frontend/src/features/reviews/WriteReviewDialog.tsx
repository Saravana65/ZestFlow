import { useEffect, useState, type SyntheticEvent } from 'react';
import { Star, X } from 'lucide-react';
import {
  CRITICAL_QUALITY_TAGS,
  POSITIVE_QUALITY_TAGS,
  type ReviewScope,
} from '../../schemas/reviews';
import { ApiError, submitOrderReview } from '../../services/apiClient';

interface WriteReviewDialogProps {
  open: boolean;
  orderId: string;
  scope: ReviewScope;
  targetLabel: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export function WriteReviewDialog({
  open,
  orderId,
  scope,
  targetLabel,
  onClose,
  onSubmitted,
}: WriteReviewDialogProps) {
  const [rating, setRating] = useState<number>(5);
  const [reviewText, setReviewText] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || submitting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open) {
    return null;
  }

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmed = reviewText.trim();
    if (rating < 1 || rating > 5) {
      setError('Please select a star rating between 1 and 5.');
      return;
    }
    if (trimmed.length < 3 || trimmed.length > 2000) {
      setError('Review text must be between 3 and 2000 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await submitOrderReview(orderId, {
        review_scope: scope,
        rating,
        review_text: trimmed,
        quality_tags: selectedTags,
        ...(displayName.trim().length > 0 ? { reviewer_display_name: displayName.trim() } : {}),
      });
      onSubmitted();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.status === 403) {
          setError('You are not authorized to review this order from this browser session.');
        } else if (err.status === 409) {
          setError('This review has already been submitted or the order is not eligible.');
          onSubmitted();
        } else {
          setError(err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : 'Unable to submit review. Please retry.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="write-review-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F5F5F5] pb-3">
          <div>
            <h2 id="write-review-title" className="text-base font-bold text-[#171717]">
              Write a {scope === 'FOOD_ITEM' ? 'Food Item' : 'Restaurant'} Review
            </h2>
            <p className="text-xs text-neutral-500">
              {targetLabel} · Order {orderId}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close review dialog"
            onClick={onClose}
            className="rounded-lg border border-[#E5E5E5] bg-white p-1.5 text-neutral-600 hover:bg-[#F5F5F5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#171717]">Star Rating</span>
          <div className="mt-1.5 flex items-center gap-1.5" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`${String(star)} star${star === 1 ? '' : 's'}`}
                onClick={() => {
                  setRating(star);
                }}
                className="rounded-md p-1 hover:bg-[#FFF3E8]"
              >
                <Star
                  className={`h-6 w-6 ${
                    star <= rating ? 'fill-[#FC8019] text-[#FC8019]' : 'text-neutral-300'
                  }`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="review-text-input" className="text-xs font-semibold text-[#171717]">
              Your Review
            </label>
            <span className="font-mono text-[11px] text-neutral-500">
              {String(reviewText.trim().length)} / 2000
            </span>
          </div>
          <textarea
            id="review-text-input"
            rows={3}
            value={reviewText}
            onChange={(e) => {
              setReviewText(e.target.value);
            }}
            placeholder="Share food freshness, taste, packaging, or portion feedback..."
            className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reviewer-name-input" className="text-xs font-semibold text-[#171717]">
            Display Name (optional)
          </label>
          <input
            id="reviewer-name-input"
            type="text"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
            }}
            placeholder="Campus Student"
            className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs text-[#171717] focus:border-[#FC8019] focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#171717]">
            Quality Tags (optional)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {POSITIVE_QUALITY_TAGS.map((tag) => {
              const active = selectedTags.includes(tag.value);
              return (
                <button
                  key={tag.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    toggleTag(tag.value);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-[#E5E5E5] bg-white text-neutral-700 hover:bg-[#F5F5F5]'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
            {CRITICAL_QUALITY_TAGS.map((tag) => {
              const active = selectedTags.includes(tag.value);
              return (
                <button
                  key={tag.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    toggleTag(tag.value);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    active
                      ? 'border-amber-500 bg-amber-50 text-amber-800'
                      : 'border-[#E5E5E5] bg-white text-neutral-700 hover:bg-[#F5F5F5]'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-[#F5F5F5] pt-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e57112] disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit Review'}
          </button>
        </div>
      </form>
    </div>
  );
}

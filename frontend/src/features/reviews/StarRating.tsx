import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
}

export function StarRating({ rating, size = 'sm', showValue = false }: StarRatingProps) {
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const rounded = Math.round(rating);

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconClass} ${
              star <= rounded ? 'fill-[#FC8019] text-[#FC8019]' : 'text-neutral-300'
            }`}
            aria-hidden="true"
          />
        ))}
      </span>
      {showValue && (
        <span className="font-mono text-xs font-semibold text-[#171717]">{rating.toFixed(1)}</span>
      )}
    </span>
  );
}

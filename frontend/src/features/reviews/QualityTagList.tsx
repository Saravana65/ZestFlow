import { formatQualityTagLabel, isCriticalQualityTag } from '../../schemas/reviews';

interface QualityTagListProps {
  tags: readonly string[];
}

export function QualityTagList({ tags }: QualityTagListProps) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => {
        const critical = isCriticalQualityTag(tag);
        return (
          <span
            key={tag}
            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              critical
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {formatQualityTagLabel(tag)}
          </span>
        );
      })}
    </div>
  );
}

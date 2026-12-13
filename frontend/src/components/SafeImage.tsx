import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = '' }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1.5 bg-[#FFF3E8] text-[#B85400] ${className}`}
      >
        <Utensils className="h-6 w-6 text-[#FC8019]" aria-hidden="true" />
        <span className="px-2 text-center text-[11px] font-medium line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="eager"
      decoding="async"
      onError={() => {
        setFailedSrc(src);
      }}
      className={`object-cover ${className}`}
    />
  );
}

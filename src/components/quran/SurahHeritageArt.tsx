import React, { useMemo, useState } from 'react';
import { getSurahHeritageArt } from '../../data/surahHeritageArt';
import type { SurahMeta } from '../../types/noor';

interface SurahHeritageArtProps {
  meta: Pick<SurahMeta, 'number' | 'revelationType'>;
  language?: 'en' | 'bn' | 'ar';
  /** Compact variant used in Mushaf banners */
  compact?: boolean;
  className?: string;
}

/**
 * Compact monochrome architectural ink illustration accent inspired by a
 * verified Islamic heritage landmark. Sized conservatively (~20–26% of card
 * width) so Surah typography and Quran text always remain the focal point.
 */
export function SurahHeritageArt({
  meta,
  language = 'en',
  compact = false,
  className = '',
}: SurahHeritageArtProps) {
  const artwork = useMemo(() => getSurahHeritageArt(meta), [meta.number, meta.revelationType]);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasFailed = failedSrc === artwork.src;

  const label = language === 'bn' ? artwork.landmarkBn : artwork.landmark;

  return (
    <figure
      title={`${label}, ${artwork.city} · ${artwork.referenceCredit}`}
      aria-label={`${artwork.landmark}, ${artwork.city} illustration`}
      className={`pointer-events-none select-none shrink-0 overflow-hidden ${className}`}
    >
      <div
        className={`relative overflow-hidden rounded-xl ${
          compact
            ? 'w-[76px] sm:w-[108px] md:w-[136px] aspect-[4/3]'
            : 'w-[86px] sm:w-[120px] md:w-[152px] lg:w-[168px] aspect-[4/3]'
        }`}
      >
        {hasFailed ? (
          <FallbackArchMotif />
        ) : (
          <img
            src={artwork.src}
            alt={`${artwork.landmark}, ${artwork.city} — architectural ink illustration`}
            loading="eager"
            decoding="async"
            onError={() => setFailedSrc(artwork.src)}
            style={{ objectPosition: artwork.objectPosition }}
            className="h-full w-full object-cover mix-blend-multiply opacity-85 dark:mix-blend-screen dark:invert dark:opacity-70"
          />
        )}
      </div>
    </figure>
  );
}

function FallbackArchMotif() {
  return (
    <svg
      viewBox="0 0 160 120"
      aria-hidden="true"
      className="h-full w-full text-emerald-900/25 dark:text-emerald-200/25"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <path d="M12 108 H148" />
      <path d="M34 108 V76 Q58 44 80 44 Q102 44 126 76 V108" />
      <path d="M62 108 V84 Q80 62 98 84 V108" />
      <path d="M80 44 V28" />
      <circle cx="80" cy="24" r="3" />
    </svg>
  );
}

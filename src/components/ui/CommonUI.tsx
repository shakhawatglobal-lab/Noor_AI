import React from 'react';
import { AlertCircle, BookOpen, RefreshCw } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getHeritageHeader, type HeritageHeaderKey } from '../../data/heritageHeaders';

export type FeatureAccent =
  | 'default'
  | 'sky'
  | 'turquoise'
  | 'royal'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'orange';

const CARD_ACCENT_STYLES: Record<FeatureAccent, string> = {
  default: '',
  sky: 'border-sky-300/60 dark:border-sky-400/25 ring-1 ring-sky-400/10',
  turquoise: 'border-teal-300/60 dark:border-teal-400/25 ring-1 ring-teal-400/10',
  royal: 'border-blue-300/60 dark:border-blue-400/25 ring-1 ring-blue-400/10',
  emerald: 'border-emerald-300/60 dark:border-emerald-400/25 ring-1 ring-emerald-400/10',
  violet: 'border-violet-300/60 dark:border-violet-400/25 ring-1 ring-violet-400/10',
  amber: 'border-amber-300/70 dark:border-amber-400/25 ring-1 ring-amber-400/10',
  orange: 'border-orange-300/70 dark:border-orange-400/25 ring-1 ring-orange-400/10',
};

const BADGE_MEDALLIONS: Record<FeatureAccent, string> = {
  default: 'from-emerald-600 to-teal-700 text-white shadow-emerald-900/25',
  sky: 'from-sky-500 to-teal-600 text-white shadow-sky-900/25',
  turquoise: 'from-teal-500 to-emerald-600 text-white shadow-teal-900/25',
  royal: 'from-blue-600 to-indigo-700 text-white shadow-indigo-900/25',
  emerald: 'from-emerald-500 to-teal-700 text-white shadow-emerald-900/25',
  violet: 'from-indigo-500 to-violet-700 text-white shadow-indigo-900/25',
  amber: 'from-amber-500 to-amber-600 text-white shadow-amber-900/25',
  orange: 'from-amber-500 to-orange-600 text-white shadow-orange-900/25',
};

export function SectionHeader({
  title,
  subtitle,
  action,
  accent = 'sky',
  icon,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  accent?: FeatureAccent;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        {icon && (
          <div
            className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${BADGE_MEDALLIONS[accent]} shadow-md flex items-center justify-center shrink-0`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0C1E38] dark:text-[#F0F7FF] text-balance">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-[#496584] dark:text-[#98B4D4]">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {action && (
        <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}

export function FeatureHeroBanner({
  title,
  subtitle,
  arabicTitle,
  accent: _accent = 'emerald',
  icon,
  action,
  heritage,
  showArtwork = false,
  compact = false,
  children,
}: {
  title: string;
  subtitle?: string;
  arabicTitle?: string;
  accent?: FeatureAccent;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  heritage?: HeritageHeaderKey;
  /** Shows a small subtle monochrome mosque ink accent on atmospheric/library pages only */
  showArtwork?: boolean;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const heritageAsset = showArtwork && heritage ? getHeritageHeader(heritage) : null;
  const inkSrc = heritageAsset?.inkSrc ?? null;
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [inkSrc]);

  const displayInk = Boolean(inkSrc && !imgFailed);

  return (
    <header
      className={`relative overflow-hidden rounded-2xl border border-emerald-900/10 dark:border-emerald-300/14 bg-[#FCFBF7] dark:bg-[#0B1B20] shadow-[0_6px_22px_-16px_rgba(6,41,37,0.16)] ${
        compact ? 'px-4 py-3 sm:px-5 sm:py-3.5' : 'px-4 py-3.5 sm:px-5 sm:py-4'
      }`}
    >
      {/* Delicate hairline gold top accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/30 to-transparent"
      />

      <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {icon && (
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-emerald-900/7 dark:bg-emerald-400/10 border border-emerald-900/10 dark:border-emerald-300/15 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 [&>svg]:text-emerald-800 dark:[&>svg]:text-emerald-300">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            {arabicTitle && (
              <p
                dir="rtl"
                className="font-arabic text-sm sm:text-base text-emerald-800/80 dark:text-amber-200/85 leading-tight mb-0.5 text-left"
              >
                {arabicTitle}
              </p>
            )}
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-emerald-950 dark:text-[#ECF6F4] leading-snug text-balance">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-xs sm:text-[13px] text-[#526D6B] dark:text-[#8FB0AC] leading-relaxed max-w-2xl">
                {subtitle}
              </p>
            )}
            {action && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {action}
              </div>
            )}
          </div>
        </div>

        {/* Small subtle monochrome mosque ink accent (~20–24% width max, never dominates) */}
        {displayInk && heritageAsset && inkSrc && (
          <figure
            title={`Illustration inspired by ${heritageAsset.landmark}, ${heritageAsset.city} (photo: ${heritageAsset.author}, ${heritageAsset.license})`}
            aria-hidden="true"
            className="pointer-events-none select-none shrink-0 w-[72px] sm:w-[104px] md:w-[128px] aspect-[4/3] overflow-hidden rounded-xl"
          >
            <img
              src={inkSrc}
              alt=""
              loading="eager"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-center mix-blend-multiply opacity-80 dark:mix-blend-screen dark:invert dark:opacity-65"
            />
          </figure>
        )}
      </div>

      {children && <div className="relative z-10 mt-3">{children}</div>}
    </header>
  );
}

export function SurfaceCard({
  children,
  className = '',
  interactive = false,
  accent = 'default',
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  accent?: FeatureAccent;
}) {
  return (
    <div
      className={`noor-card ${interactive ? 'noor-card-interactive' : ''} ${CARD_ACCENT_STYLES[accent]} ${className}`}
    >
      {children}
    </div>
  );
}

export function LoadingState({ message = 'Initializing sanctuary modules...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full border-2 border-sky-500/20 border-t-sky-500 dark:border-sky-400/20 dark:border-t-sky-400 animate-spin" />
        <div
          className="absolute inset-2 rounded-full border-2 border-emerald-500/20 border-b-emerald-500 dark:border-emerald-400/20 dark:border-b-emerald-400 animate-spin"
          style={{ animationDirection: 'reverse' }}
        />
      </div>
      <p className="mt-4 text-sm font-medium text-[#496584] dark:text-[#98B4D4]">
        {message}
      </p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <SurfaceCard className="p-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/25">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
        Unable to complete request
      </h3>
      <p className="mt-1 text-sm text-[#496584] dark:text-[#98B4D4] max-w-md mx-auto">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="noor-btn-3d mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Try again</span>
        </button>
      )}
    </SurfaceCard>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <SurfaceCard className="p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-lg shadow-sky-500/25">
        <BookOpen className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
        {title}
      </h3>
      <p className="mt-1 text-sm text-[#496584] dark:text-[#98B4D4] max-w-sm mx-auto">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </SurfaceCard>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-sky-600 via-teal-600 to-indigo-700 text-white islamic-lattice ${className}`}
      >
        <span className="font-display text-lg font-medium tracking-tight px-4 text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

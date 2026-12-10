import React from 'react';
import { AlertCircle, BookOpen, RefreshCw } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';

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

const HERO_GRADIENTS: Record<FeatureAccent, string> = {
  default: 'from-sky-500 via-cyan-500 to-teal-500',
  sky: 'from-sky-400 via-sky-500 to-blue-600',
  turquoise: 'from-cyan-500 via-teal-500 to-emerald-500',
  royal: 'from-blue-600 via-indigo-600 to-violet-600',
  emerald: 'from-emerald-500 via-teal-500 to-cyan-600',
  violet: 'from-violet-600 via-purple-600 to-indigo-600',
  amber: 'from-amber-400 via-orange-500 to-amber-600',
  orange: 'from-orange-500 via-amber-500 to-rose-500',
};

const BADGE_MEDALLIONS: Record<FeatureAccent, string> = {
  default: 'from-sky-500 to-teal-500 text-white shadow-sky-500/30',
  sky: 'from-sky-400 to-blue-600 text-white shadow-sky-500/35',
  turquoise: 'from-cyan-400 to-teal-600 text-white shadow-teal-500/35',
  royal: 'from-blue-500 to-indigo-600 text-white shadow-indigo-500/35',
  emerald: 'from-emerald-400 to-teal-600 text-white shadow-emerald-500/35',
  violet: 'from-violet-500 to-purple-600 text-white shadow-violet-500/35',
  amber: 'from-amber-400 to-orange-500 text-white shadow-amber-500/35',
  orange: 'from-orange-400 to-rose-500 text-white shadow-orange-500/35',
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
            className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${BADGE_MEDALLIONS[accent]} shadow-lg flex items-center justify-center shrink-0`}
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
      {action && <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function FeatureHeroBanner({
  title,
  subtitle,
  arabicTitle,
  accent = 'sky',
  icon,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  arabicTitle?: string;
  accent?: FeatureAccent;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { preferences } = useNoor();
  const isPremium3D = preferences.appTheme === 'premium-3d';

  return (
    <div
      className={`relative overflow-hidden p-5 sm:p-6 text-white transition-all duration-300 ${
        isPremium3D
          ? `rounded-[26px] bg-gradient-to-br ${HERO_GRADIENTS[accent]} border border-white/30 dark:border-cyan-300/28 shadow-[0_22px_48px_-16px_rgba(2,132,199,0.58),inset_0_1.5px_0_rgba(255,255,255,0.42)]`
          : `rounded-[24px] bg-gradient-to-br ${HERO_GRADIENTS[accent]} shadow-[0_18px_40px_-18px_rgba(2,132,199,0.48)]`
      }`}
    >
      {/* Subtle geometric & celestial silhouette overlay */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full blur-2xl ${
          isPremium3D ? 'bg-cyan-200/25' : 'bg-white/15'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -bottom-12 h-36 w-36 rounded-full bg-black/10 blur-2xl"
      />
      {isPremium3D && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent"
        />
      )}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className={`pointer-events-none absolute right-3 bottom-1 h-24 w-24 ${
          isPremium3D ? 'opacity-22' : 'opacity-15'
        }`}
        fill="none"
      >
        <path
          d="M60 10 L72 48 L110 60 L72 72 L60 110 L48 72 L10 60 L48 48 Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="60" cy="60" r="30" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0 sm:flex-1">
          {icon && (
            <div
              className={`h-11 w-11 sm:h-12 sm:w-12 rounded-2xl backdrop-blur-md flex items-center justify-center shrink-0 ${
                isPremium3D
                  ? 'bg-white/24 border border-white/45 shadow-[0_8px_18px_-6px_rgba(8,47,73,0.45),inset_0_1.5px_0_rgba(255,255,255,0.55)]'
                  : 'bg-white/20 border border-white/30 shadow-inner'
              }`}
            >
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            {arabicTitle && (
              <p dir="rtl" className="font-arabic text-base sm:text-lg text-white/90 leading-tight mb-0.5">
                {arabicTitle}
              </p>
            )}
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white text-balance drop-shadow-[0_1px_6px_rgba(8,47,73,0.28)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs sm:text-sm text-white/90 leading-relaxed max-w-2xl">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {action && (
          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 shrink-0 sm:max-w-[48%]">
            {action}
          </div>
        )}
      </div>

      {children && <div className="relative z-10 mt-4">{children}</div>}
    </div>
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

import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Clock, MapPin } from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  computePrayerWindowProgress,
  DEFAULT_WIDGET_PREFERENCES,
  formatWidgetCountdown,
  getLocalizedPrayerLabel,
  WIDGET_THEMES,
} from '../../utils/prayerWidgetUtils';
import type { ObligatoryPrayerKey, WidgetSize, WidgetThemeId } from '../../types/noor';

export interface PrayerWidgetCardProps {
  size?: WidgetSize;
  theme?: WidgetThemeId;
  showProgress?: boolean;
  showStatus?: boolean;
  interactive?: boolean;
  onCardClick?: () => void;
  className?: string;
}

function IslamicGeometricOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* 8-point Rub el Hizb star + subtle inner crescent */}
      <rect
        x="9"
        y="9"
        width="22"
        height="22"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.65"
      />
      <rect
        x="9"
        y="9"
        width="22"
        height="22"
        rx="2"
        transform="rotate(45 20 20)"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.65"
      />
      <path
        d="M22.2 14.2A5.8 5.8 0 1 0 25.4 24.4A4.7 4.7 0 1 1 22.2 14.2Z"
        fill="currentColor"
        fillOpacity="0.88"
      />
      <circle cx="24.2" cy="17.8" r="1.05" fill="currentColor" />
    </svg>
  );
}

export function PrayerWidgetCard({
  size = DEFAULT_WIDGET_PREFERENCES.size,
  theme = DEFAULT_WIDGET_PREFERENCES.theme,
  showProgress = true,
  showStatus = true,
  interactive = false,
  onCardClick,
  className = '',
}: PrayerWidgetCardProps) {
  const {
    preferences,
    prayerTimes,
    refreshPrayerTimes,
    prayerLogs,
    togglePrayerLogged,
  } = useNoor();

  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);
  const preset = WIDGET_THEMES[theme] ?? WIDGET_THEMES.emerald_cyber;
  const ringGradId = useId();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const refreshedForIsoRef = useRef<string | null>(null);

  const nextIso = prayerTimes?.nextPrayer?.timeIso;

  useEffect(() => {
    const syncNow = () => {
      const currentMs = Date.now();
      setNowMs(currentMs);
      if (nextIso) {
        const targetMs = new Date(nextIso).getTime();
        if (
          Number.isFinite(targetMs) &&
          targetMs - currentMs <= 0 &&
          refreshedForIsoRef.current !== nextIso
        ) {
          refreshedForIsoRef.current = nextIso;
          void refreshPrayerTimes();
        }
      }
    };

    syncNow();
    const timer = window.setInterval(syncNow, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, [nextIso, refreshPrayerTimes]);

  const countdown = formatWidgetCountdown(nextIso, nowMs);
  const progress = computePrayerWindowProgress(prayerTimes, nowMs);

  const nextPrayerEntry = prayerTimes?.nextPrayer;
  const nextPrayerName = getLocalizedPrayerLabel(nextPrayerEntry, lang);
  const city = prayerTimes?.location.city ?? preferences.location.city;
  const country = prayerTimes?.location.country ?? preferences.location.country;
  const scheduledTime = nextPrayerEntry?.formattedTime ?? '--:--';
  const prayerStatus = prayerTimes?.currentPrayerStatus ?? '';

  const todayKey = getLocationDateKey(
    prayerTimes?.timezone ?? preferences.location.timezone
  );
  const todayLog = prayerLogs[todayKey];

  // Orbital SVG ring metrics for Medium / Expanded modes
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progress.elapsedPercent / 100) * ringCircumference;

  const isCompact = size === 'compact';
  const isExpanded = size === 'expanded';

  return (
    <div
      onClick={interactive ? onCardClick : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCardClick?.();
              }
            }
          : undefined
      }
      aria-label={`${t.widget.nextPrayerLabel}: ${nextPrayerName} at ${scheduledTime}, countdown ${countdown.formatted}`}
      className={`group relative rounded-[28px] p-[1.5px] bg-gradient-to-br ${preset.borderGlowClass} select-none transition-transform duration-200 ${
        interactive ? 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]' : ''
      } ${
        isCompact
          ? 'w-full max-w-[248px] aspect-square mx-auto'
          : 'w-full max-w-[440px] mx-auto'
      } ${className}`}
    >
      {/* Inner Dark Futuristic Glassmorphism Core */}
      <div
        className={`relative h-full w-full overflow-hidden rounded-[26.5px] ${preset.frameGradientClass} backdrop-blur-2xl text-[#ECFEFF] flex flex-col justify-between ${
          isCompact ? 'p-4' : 'p-5 sm:p-6'
        }`}
      >
        {/* Subtle Islamic 8-point Lattice + Multi-tone Nebula Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 islamic-lattice opacity-60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-violet-500/18 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-14 -left-10 h-36 w-36 rounded-full bg-emerald-400/18 blur-2xl"
        />
        {/* Subtle horizontal robotic HUD scan sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-cyan-300/10 to-transparent animate-noor-hud-sweep"
        />

        {/* Subtle HUD Corner Brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 rounded-tl-md border-t border-l border-cyan-300/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 rounded-tr-md border-t border-r border-amber-300/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 rounded-bl-md border-b border-l border-emerald-300/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 rounded-br-md border-b border-r border-violet-300/45"
        />

        {/* TOP: Noor AI Logo/Brand + Compact Location Label */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={resolvePublicAsset('icon.svg')}
              alt=""
              className={`${
                isCompact ? 'h-5 w-5 rounded-md' : 'h-6 w-6 rounded-lg'
              } ring-1 ring-cyan-300/35 shrink-0`}
            />
            <span className="font-display text-xs sm:text-sm font-bold tracking-tight text-cyan-50 whitespace-nowrap">
              {t.appName}
            </span>
          </div>

          <div
            className="flex items-center gap-1 min-w-0 text-[11px] font-medium text-cyan-100/80"
            title={`${city}, ${country}`}
          >
            <MapPin className="h-3 w-3 text-cyan-300 shrink-0" />
            <span className="truncate max-w-[132px] sm:max-w-[175px]">
              {city}
              {!isCompact && country ? `, ${country}` : ''}
            </span>
          </div>
        </div>

        {/* CENTER: NEXT PRAYER Label, Prayer Name, Live Countdown HUD & Status */}
        {isCompact ? (
          <div className="relative z-10 my-auto py-2 flex flex-col justify-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-300/90">
              {t.widget.nextPrayerLabel}
            </p>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-bold tracking-tight text-white truncate">
                {nextPrayerName}
              </h3>
              {nextPrayerEntry?.nameArabic && lang !== 'ar' && (
                <span className="font-arabic text-base text-amber-200/90 leading-none shrink-0">
                  {nextPrayerEntry.nameArabic}
                </span>
              )}
            </div>

            <p
              className={`font-mono-num mt-1.5 text-[28px] leading-none font-bold tracking-tight bg-gradient-to-r ${preset.countdownTextClass} bg-clip-text text-transparent`}
            >
              {countdown.formatted}
            </p>

            {showStatus && prayerStatus && (
              <p className="mt-1.5 text-[10px] leading-snug text-cyan-100/70 truncate">
                {prayerStatus}
              </p>
            )}
          </div>
        ) : (
          <div className="relative z-10 my-4 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300/90">
                {t.widget.nextPrayerLabel}
              </p>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {nextPrayerName}
                </h3>
                {nextPrayerEntry?.nameArabic && lang !== 'ar' && (
                  <span className="font-arabic text-xl text-amber-200/90 leading-none">
                    {nextPrayerEntry.nameArabic}
                  </span>
                )}
              </div>

              <p
                className={`font-mono-num pt-1 text-3xl sm:text-[38px] leading-none font-bold tracking-tight bg-gradient-to-r ${preset.countdownTextClass} bg-clip-text text-transparent`}
              >
                {countdown.formatted}
              </p>

              {showStatus && prayerStatus && (
                <p className="pt-1 text-xs text-cyan-100/80 leading-relaxed line-clamp-1">
                  {prayerStatus}
                </p>
              )}
            </div>

            {/* Orbital Islamic HUD Ring */}
            <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 96 96"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={preset.ringStopStart} />
                    <stop offset="50%" stopColor={preset.ringStopMid} />
                    <stop offset="100%" stopColor={preset.ringStopEnd} />
                  </linearGradient>
                </defs>
                {/* Outer segmented HUD track */}
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  stroke="rgba(165, 243, 252, 0.14)"
                  strokeWidth="5"
                  fill="none"
                />
                {/* Luminous progress arc */}
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  stroke={`url(#${ringGradId})`}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  fill="none"
                  className="transition-[stroke-dashoffset] duration-700 ease-out"
                />
              </svg>

              {/* Center Islamic Geometric Crescent + Percentage */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <IslamicGeometricOrnament className="h-7 w-7 text-amber-300/95 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]" />
                <span className="font-mono-num text-[10px] font-semibold text-cyan-100/90 mt-0.5">
                  {progress.elapsedPercent}%
                </span>
              </div>
            </div>
          </div>
        )}

        {/* EXPANDED 4x4 EXTRA: Live 5-Prayer HUD Grid */}
        {isExpanded && prayerTimes?.prayers && (
          <div className="relative z-10 mb-3 grid grid-cols-5 gap-1.5 border-y border-cyan-300/15 py-2.5">
            {prayerTimes.prayers.map((entry) => {
              if (entry.key === 'sunrise') return null;
              const pKey = entry.key as ObligatoryPrayerKey;
              const isDone = Boolean(todayLog?.[pKey]);
              const label = getLocalizedPrayerLabel(entry, lang);
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void togglePrayerLogged(todayKey, pKey);
                  }}
                  className={`rounded-xl px-1.5 py-2 text-center transition-colors cursor-pointer min-h-[44px] flex flex-col items-center justify-center gap-0.5 border ${
                    entry.isNext
                      ? 'border-cyan-300/65 bg-cyan-400/18 text-white shadow-[0_0_16px_-6px_rgba(34,211,238,0.6)]'
                      : isDone
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                        : 'border-cyan-300/10 bg-[#04141D]/70 text-cyan-100/80 hover:border-cyan-300/35'
                  }`}
                >
                  <span className="text-[10px] font-semibold tracking-tight truncate max-w-full">
                    {label}
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-cyan-200/95">
                    {entry.formattedTime.replace(/\s?(AM|PM)/i, '')}
                  </span>
                  {isDone && <Check className="h-2.5 w-2.5 text-emerald-300" />}
                </button>
              );
            })}
          </div>
        )}

        {/* BOTTOM: Scheduled Time, Islamic Geometric Detail & Progress Bar */}
        <div className="relative z-10 space-y-2 pt-1 border-t border-cyan-300/15">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span className="text-cyan-100/75 whitespace-nowrap">
                {!isCompact ? `${t.widget.scheduledTimeLabel}:` : ''}
              </span>
              <span className="font-mono-num font-bold text-white whitespace-nowrap">
                {scheduledTime}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isCompact && (
                <span className="text-[11px] text-cyan-200/75 whitespace-nowrap">
                  {prayerTimes?.method ?? preferences.calculationMethod} · {prayerTimes?.madhab ?? preferences.madhab}
                </span>
              )}
              <IslamicGeometricOrnament className="h-5 w-5 text-cyan-300/85 shrink-0" />
            </div>
          </div>

          {showProgress && (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-cyan-950/80 border border-cyan-300/15">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${preset.accentBarGradientClass} transition-[width] duration-700 ease-out shadow-[0_0_12px_rgba(34,211,238,0.65)]`}
                  style={{ width: `${Math.max(4, progress.elapsedPercent)}%` }}
                />
              </div>
              {!isCompact && (
                <div className="flex items-center justify-between text-[10px] text-cyan-100/65 font-mono-num">
                  <span>
                    {progress.previousLabel} · {progress.previousTime}
                  </span>
                  <span>
                    {progress.remainingPercent}% left
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getDateKeyInTimeZone } from '../../data/islamicEvents';
import { loadRamadanSettings } from '../../services/ramadanStorage';
import type { AppLanguage } from '../../types/noor';
import { resolveLocationTimezoneOffline } from '../../utils/offlinePrayers';
import { resolveRamadanCycle } from '../../utils/ramadanEngine';

interface RamadanHomeCountdownCardProps {
  now: Date;
  lang: AppLanguage;
  onExplore: () => void;
  className?: string;
}

function formatExpectedDate(dateKey: string, lang: AppLanguage, timeZone: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const locale = lang === 'bn' ? 'bn-BD' : lang === 'ar' ? 'ar-SA' : 'en-US';
  try {
    return date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone,
    });
  } catch {
    return dateKey;
  }
}

export function RamadanHomeCountdownCard({
  now,
  lang,
  onExplore,
  className = '',
}: RamadanHomeCountdownCardProps) {
  const { preferences, appConfig, isToolEnabled } = useNoor();
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const defaultImsak = appConfig.ramadan?.defaultImsakMinutesBeforeFajr ?? 10;

  const timezone = useMemo(
    () => resolveLocationTimezoneOffline(preferences.location),
    [preferences.location]
  );
  const localDateKey = getDateKeyInTimeZone(now, timezone);

  const cycle = useMemo(() => {
    const settings = loadRamadanSettings(defaultImsak);
    return resolveRamadanCycle({
      now,
      location: preferences.location,
      hijriAdjustment: preferences.hijriAdjustment,
      userShiftDays: settings.manualStartShiftDays,
      adminRamadan: appConfig.ramadan,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    localDateKey,
    preferences.location,
    preferences.hijriAdjustment,
    defaultImsak,
    appConfig.ramadan,
  ]);

  if (!isToolEnabled('ramadan')) return null;

  const expectedDateLabel = formatExpectedDate(cycle.startDateKey, lang, cycle.timezone);
  const isActive = cycle.mode === 'active';
  const isCompleted = cycle.mode === 'completed';

  const title = isActive
    ? lang === 'bn'
      ? 'রমজান মুবারক'
      : lang === 'ar'
        ? 'رمضان مبارك'
        : 'Ramadan Mubarak'
    : isCompleted
      ? lang === 'bn'
        ? 'রমজান সেন্টার'
        : lang === 'ar'
          ? 'مركز رمضان'
          : 'Ramadan Center'
      : lang === 'bn'
        ? 'রমজানের অপেক্ষায়'
        : lang === 'ar'
          ? 'العد التنازلي لرمضان'
          : 'Ramadan Countdown';

  const primaryStat = isActive
    ? `${cycle.currentRamadanDay ?? 1}/${cycle.lengthDays}`
    : String(Math.max(0, cycle.daysUntilStart));

  const primaryUnit = isActive
    ? lang === 'bn'
      ? 'দিন'
      : lang === 'ar'
        ? 'يوم'
        : 'Day'
    : lang === 'bn'
      ? 'দিন বাকি'
      : lang === 'ar'
        ? 'يوم'
        : cycle.daysUntilStart === 1
          ? 'day left'
          : 'days left';

  const exploreLabel =
    lang === 'bn'
      ? 'বিস্তারিত'
      : lang === 'ar'
        ? 'استكشف'
        : 'Explore Ramadan';

  return (
    <button
      type="button"
      onClick={onExplore}
      aria-label={`${title} — ${primaryStat} ${primaryUnit}`}
      className={`noor-card noor-card-interactive group relative w-full overflow-hidden text-start px-3.5 py-3 sm:px-4 sm:py-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:scale-[0.99] transition-all ${className}`}
    >
      {/* Subtle theme-native ambient glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl opacity-55 dark:opacity-40 ${
          isPremium3D
            ? 'bg-cyan-300/45 dark:bg-sky-400/25'
            : 'bg-sky-300/40 dark:bg-amber-400/18'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 islamic-lattice opacity-45 dark:opacity-55"
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        {/* Left: Crescent visual + Title + Expected Date */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`relative h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              isPremium3D
                ? 'bg-gradient-to-br from-sky-500/14 via-cyan-400/12 to-emerald-500/14 dark:from-cyan-400/18 dark:to-sky-500/14 border-sky-400/30 dark:border-cyan-300/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]'
                : 'bg-gradient-to-br from-emerald-500/12 to-sky-500/12 dark:from-amber-400/15 dark:to-sky-500/15 border-sky-300/40 dark:border-sky-400/25'
            }`}
          >
            <svg
              viewBox="0 0 36 36"
              className="h-6 w-6"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M23.5 7.5A10.5 10.5 0 1 0 28.5 23.2A8.4 8.4 0 1 1 23.5 7.5Z"
                className={
                  isPremium3D
                    ? 'fill-sky-600 dark:fill-amber-300'
                    : 'fill-emerald-700 dark:fill-amber-300'
                }
              />
              <path
                d="M26 10L26.85 12.15L29 13L26.85 13.85L26 16L25.15 13.85L23 13L25.15 12.15L26 10Z"
                className="fill-amber-500 dark:fill-amber-200"
              />
            </svg>
          </div>

          <div className="min-w-0">
            <h2
              className={`text-[13.5px] sm:text-sm font-bold leading-tight truncate text-[#0C1E38] dark:text-[#F0F7FF] ${
                lang === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#496584] dark:text-[#98B4D4] truncate">
              {expectedDateLabel}
            </p>
            <span
              className={`mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                isPremium3D
                  ? 'text-[#0284C7] dark:text-cyan-300'
                  : 'text-emerald-700 dark:text-sky-300'
              }`}
            >
              <span>{exploreLabel}</span>
              <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
            </span>
          </div>
        </div>

        {/* Right: Clean Days Remaining / Day Counter */}
        {!isCompleted && (
          <div className="shrink-0 text-end pl-1">
            <div
              className={`font-mono-num text-[26px] sm:text-[30px] font-bold leading-none tabular-nums tracking-tight ${
                isPremium3D
                  ? 'text-[#0C3764] dark:text-cyan-200'
                  : 'text-[#0B4F4A] dark:text-white'
              }`}
            >
              {primaryStat}
            </div>
            <div
              className={`mt-1 text-[10.5px] font-semibold leading-none text-[#496584] dark:text-[#98B4D4] ${
                lang === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {primaryUnit}
            </div>
          </div>
        )}
      </div>
    </button>
  );
}

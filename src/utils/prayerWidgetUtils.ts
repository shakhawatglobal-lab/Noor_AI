import type {
  AppLanguage,
  PrayerTimeEntry,
  PrayerTimesResponse,
  WidgetPreferences,
  WidgetThemeId,
} from '../types/noor';

export interface WidgetCountdownState {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
  remainingMs: number;
  reachedZero: boolean;
}

export interface WidgetProgressState {
  /** 0..100 elapsed percentage between previous milestone and next prayer */
  elapsedPercent: number;
  /** 0..100 remaining percentage until next prayer */
  remainingPercent: number;
  previousLabel: string;
  previousTime: string;
}

export interface WidgetThemePreset {
  id: WidgetThemeId;
  name: string;
  swatchClass: string;
  borderGlowClass: string;
  frameGradientClass: string;
  countdownTextClass: string;
  accentBarGradientClass: string;
  ringStopStart: string;
  ringStopMid: string;
  ringStopEnd: string;
  badgeTextClass: string;
}

export const DEFAULT_WIDGET_PREFERENCES: WidgetPreferences = {
  size: 'medium',
  theme: 'emerald_cyber',
  showProgress: true,
  showStatus: true,
};

export const WIDGET_THEMES: Record<WidgetThemeId, WidgetThemePreset> = {
  emerald_cyber: {
    id: 'emerald_cyber',
    name: 'Emerald & Cyan',
    swatchClass: 'from-emerald-400 via-teal-400 to-cyan-400',
    borderGlowClass:
      'from-emerald-400/70 via-cyan-400/70 to-blue-500/70 shadow-[0_24px_56px_-18px_rgba(16,185,129,0.45)]',
    frameGradientClass:
      'bg-[radial-gradient(120%_100%_at_10%_0%,rgba(16,185,129,0.22),transparent_52%),radial-gradient(90%_90%_at_95%_100%,rgba(34,211,238,0.20),transparent_55%),linear-gradient(160deg,#030D12_0%,#04171F_55%,#030A14_100%)]',
    countdownTextClass:
      'from-emerald-200 via-cyan-200 to-teal-300 drop-shadow-[0_0_18px_rgba(34,211,238,0.38)]',
    accentBarGradientClass: 'from-emerald-400 via-teal-300 to-cyan-400',
    ringStopStart: '#10B981',
    ringStopMid: '#22D3EE',
    ringStopEnd: '#3B82F6',
    badgeTextClass: 'text-emerald-300',
  },
  royal_turquoise: {
    id: 'royal_turquoise',
    name: 'Turquoise & Royal',
    swatchClass: 'from-cyan-400 via-blue-500 to-indigo-500',
    borderGlowClass:
      'from-cyan-400/75 via-blue-500/75 to-violet-500/70 shadow-[0_24px_56px_-18px_rgba(37,99,235,0.48)]',
    frameGradientClass:
      'bg-[radial-gradient(120%_100%_at_10%_0%,rgba(6,182,212,0.24),transparent_52%),radial-gradient(90%_90%_at_95%_100%,rgba(59,130,246,0.24),transparent_55%),linear-gradient(160deg,#040B18_0%,#061830_55%,#030914_100%)]',
    countdownTextClass:
      'from-cyan-100 via-sky-200 to-blue-300 drop-shadow-[0_0_18px_rgba(56,189,248,0.4)]',
    accentBarGradientClass: 'from-cyan-400 via-sky-400 to-blue-500',
    ringStopStart: '#22D3EE',
    ringStopMid: '#2563EB',
    ringStopEnd: '#8B5CF6',
    badgeTextClass: 'text-cyan-300',
  },
  violet_crescent: {
    id: 'violet_crescent',
    name: 'Violet & Astral',
    swatchClass: 'from-violet-400 via-cyan-400 to-emerald-400',
    borderGlowClass:
      'from-violet-400/70 via-cyan-400/70 to-emerald-400/65 shadow-[0_24px_56px_-18px_rgba(139,92,246,0.45)]',
    frameGradientClass:
      'bg-[radial-gradient(120%_100%_at_12%_0%,rgba(139,92,246,0.24),transparent_54%),radial-gradient(90%_90%_at_92%_100%,rgba(20,184,166,0.20),transparent_55%),linear-gradient(160deg,#08091A_0%,#0D132B_54%,#040A14_100%)]',
    countdownTextClass:
      'from-violet-200 via-cyan-200 to-emerald-200 drop-shadow-[0_0_18px_rgba(167,139,250,0.4)]',
    accentBarGradientClass: 'from-violet-400 via-cyan-400 to-emerald-400',
    ringStopStart: '#8B5CF6',
    ringStopMid: '#22D3EE',
    ringStopEnd: '#10B981',
    badgeTextClass: 'text-violet-300',
  },
  gilded_midnight: {
    id: 'gilded_midnight',
    name: 'Gold & Emerald',
    swatchClass: 'from-amber-300 via-emerald-400 to-cyan-400',
    borderGlowClass:
      'from-amber-300/70 via-emerald-400/65 to-cyan-400/70 shadow-[0_24px_56px_-18px_rgba(245,158,11,0.36)]',
    frameGradientClass:
      'bg-[radial-gradient(115%_95%_at_12%_0%,rgba(245,158,11,0.18),transparent_52%),radial-gradient(90%_90%_at_92%_100%,rgba(16,185,129,0.22),transparent_55%),linear-gradient(160deg,#080E12_0%,#0A1A1D_56%,#040A0D_100%)]',
    countdownTextClass:
      'from-amber-200 via-yellow-100 to-emerald-200 drop-shadow-[0_0_18px_rgba(251,191,36,0.34)]',
    accentBarGradientClass: 'from-amber-300 via-emerald-400 to-cyan-400',
    ringStopStart: '#FBBF24',
    ringStopMid: '#10B981',
    ringStopEnd: '#22D3EE',
    badgeTextClass: 'text-amber-300',
  },
};

export function normalizeWidgetPreferences(
  raw?: Partial<WidgetPreferences>
): WidgetPreferences {
  const validSize =
    raw?.size === 'compact' || raw?.size === 'medium' || raw?.size === 'expanded'
      ? raw.size
      : DEFAULT_WIDGET_PREFERENCES.size;
  const validTheme =
    raw?.theme && raw.theme in WIDGET_THEMES
      ? raw.theme
      : DEFAULT_WIDGET_PREFERENCES.theme;
  return {
    size: validSize,
    theme: validTheme,
    showProgress: raw?.showProgress ?? DEFAULT_WIDGET_PREFERENCES.showProgress,
    showStatus: raw?.showStatus ?? DEFAULT_WIDGET_PREFERENCES.showStatus,
  };
}

export function getLocalizedPrayerLabel(
  entry: Pick<PrayerTimeEntry, 'name' | 'nameArabic' | 'nameBengali'> | null | undefined,
  language: AppLanguage
): string {
  if (!entry) return '--';
  if (language === 'bn') return entry.nameBengali;
  if (language === 'ar') return entry.nameArabic;
  return entry.name;
}

export function formatWidgetCountdown(
  targetIso: string | undefined,
  nowMs: number = Date.now()
): WidgetCountdownState {
  if (!targetIso) {
    return {
      hours: '--',
      minutes: '--',
      seconds: '--',
      formatted: '--:--:--',
      remainingMs: 0,
      reachedZero: false,
    };
  }
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs)) {
    return {
      hours: '--',
      minutes: '--',
      seconds: '--',
      formatted: '--:--:--',
      remainingMs: 0,
      reachedZero: false,
    };
  }
  const rawDiff = targetMs - nowMs;
  const clamped = Math.max(0, rawDiff);
  const totalSec = Math.floor(clamped / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const hours = String(h).padStart(2, '0');
  const minutes = String(m).padStart(2, '0');
  const seconds = String(s).padStart(2, '0');
  return {
    hours,
    minutes,
    seconds,
    formatted: `${hours}:${minutes}:${seconds}`,
    remainingMs: clamped,
    reachedZero: rawDiff <= 0,
  };
}

/**
 * Computes interval progress solely from the already-calculated PrayerTimesResponse schedule.
 * Does NOT calculate prayer times independently.
 */
export function computePrayerWindowProgress(
  prayerTimes: PrayerTimesResponse | null,
  nowMs: number = Date.now()
): WidgetProgressState {
  if (!prayerTimes?.nextPrayer?.timeIso) {
    return {
      elapsedPercent: 0,
      remainingPercent: 100,
      previousLabel: '--',
      previousTime: '--:--',
    };
  }

  const nextMs = new Date(prayerTimes.nextPrayer.timeIso).getTime();
  const orderedMilestones: Array<{ label: string; time: string; ms: number }> = [
    ...prayerTimes.prayers,
    prayerTimes.sunrise,
  ]
    .filter((item): item is PrayerTimeEntry => Boolean(item && item.timeIso))
    .map((item) => ({
      label: item.name,
      time: item.formattedTime,
      ms: new Date(item.timeIso).getTime(),
    }))
    .filter((item) => Number.isFinite(item.ms))
    .sort((a, b) => a.ms - b.ms);

  // Previous milestone strictly before now (and before nextMs)
  let previous = [...orderedMilestones]
    .reverse()
    .find((m) => m.ms <= nowMs && m.ms < nextMs);

  if (!previous) {
    // Before today's Fajr: approximate interval start using previous night's Isha (~24h before today's Isha)
    const todayIsha = orderedMilestones.find((m) => m.label === 'Isha');
    if (todayIsha && nextMs > todayIsha.ms - 86_400_000) {
      previous = {
        label: 'Isha',
        time: todayIsha.time,
        ms: todayIsha.ms - 86_400_000,
      };
    } else {
      // Fallback 6-hour window if crossing unusual high-latitude boundary
      previous = {
        label: 'Night',
        time: '--:--',
        ms: nextMs - 6 * 3_600_000,
      };
    }
  }

  const totalWindow = Math.max(60_000, nextMs - previous.ms);
  const elapsed = Math.min(totalWindow, Math.max(0, nowMs - previous.ms));
  const elapsedPercent = Math.round((elapsed / totalWindow) * 100);
  const remainingPercent = Math.max(0, Math.min(100, 100 - elapsedPercent));

  return {
    elapsedPercent,
    remainingPercent,
    previousLabel: previous.label,
    previousTime: previous.time,
  };
}

export function isWidgetLaunchMode(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('widget') === 'prayer' || params.get('mode') === 'widget';
}

export function getRequestedInitialTool(): 'qibla' | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('tool') === 'qibla' ? 'qibla' : null;
}

export function buildWidgetShareUrl(): string {
  if (typeof window === 'undefined') return '?widget=prayer';
  const url = new URL(window.location.href);
  url.search = '?widget=prayer';
  url.hash = '';
  return url.toString();
}

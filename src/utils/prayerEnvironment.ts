import type {
  AppLanguage,
  ObligatoryPrayerKey,
  PrayerTimesResponse,
} from '../types/noor';

export type PrayerEnvironmentPeriod =
  | 'fajr'
  | 'sunrise'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha';

export type PrayerCardStatus = 'active' | 'next' | 'passed' | 'upcoming';

export interface PrayerEnvironmentState {
  period: PrayerEnvironmentPeriod;
  activeObligatoryKey: ObligatoryPrayerKey | null;
  activeCardKey: PrayerEnvironmentPeriod;
  isSunriseActive: boolean;
  isDarkSky: boolean;
  progressInPeriod: number;
  labelEnglish: string;
  labelArabic: string;
  labelBengali: string;
}

export interface PrayerCardResolvedState {
  key: PrayerEnvironmentPeriod;
  status: PrayerCardStatus;
  isActivePeriod: boolean;
  isNextPrayer: boolean;
  isPassed: boolean;
  isObligatory: boolean;
  isLoggedCompleted: boolean;
}

const PERIOD_LABELS: Record<
  PrayerEnvironmentPeriod,
  { en: string; ar: string; bn: string; isDarkSky: boolean }
> = {
  fajr: { en: 'Fajr Dawn', ar: 'الفجر', bn: 'ফজর ভোর', isDarkSky: true },
  sunrise: { en: 'Sunrise · Shuruq', ar: 'الشروق', bn: 'সূর্যোদয়', isDarkSky: true },
  dhuhr: { en: 'Dhuhr Midday', ar: 'الظهر', bn: 'যোহর মধ্যাহ্ন', isDarkSky: false },
  asr: { en: 'Asr Afternoon', ar: 'العصر', bn: 'আসর বিকাল', isDarkSky: false },
  maghrib: { en: 'Maghrib Sunset', ar: 'المغرب', bn: 'মাগরিব সন্ধ্যা', isDarkSky: true },
  isha: { en: 'Isha Night', ar: 'العشاء', bn: 'ইশা রাত্রি', isDarkSky: true },
};

function parsePrayerTimestamps(prayerTimes: PrayerTimesResponse | null): {
  fajrMs: number;
  sunriseMs: number;
  dhuhrMs: number;
  asrMs: number;
  maghribMs: number;
  ishaMs: number;
} {
  const byKey = new Map<string, number>();
  if (prayerTimes?.prayers) {
    for (const p of prayerTimes.prayers) {
      const ms = new Date(p.timeIso).getTime();
      if (Number.isFinite(ms)) {
        byKey.set(p.key, ms);
      }
    }
  }
  const sunriseRaw = prayerTimes?.sunrise?.timeIso
    ? new Date(prayerTimes.sunrise.timeIso).getTime()
    : NaN;

  const fajrMs = byKey.get('fajr') ?? 0;
  const dhuhrMs = byKey.get('dhuhr') ?? 0;
  const sunriseMs = Number.isFinite(sunriseRaw)
    ? sunriseRaw
    : fajrMs && dhuhrMs
      ? fajrMs + Math.round((dhuhrMs - fajrMs) * 0.22)
      : 0;

  return {
    fajrMs,
    sunriseMs,
    dhuhrMs,
    asrMs: byKey.get('asr') ?? 0,
    maghribMs: byKey.get('maghrib') ?? 0,
    ishaMs: byKey.get('isha') ?? 0,
  };
}

function getFallbackHourInTz(nowMs: number, timeZone?: string): number {
  const date = new Date(nowMs);
  try {
    const str = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).format(date);
    const [hStr, mStr] = str.split(':');
    const h = Number(hStr) % 24;
    const m = Number(mStr) || 0;
    if (Number.isFinite(h)) return h + m / 60;
  } catch {
    // ignore
  }
  return date.getHours() + date.getMinutes() / 60;
}

/**
 * Resolves the exact visual atmospheric period and active prayer window
 * from Noor AI's calculated daily prayer schedule (`prayerTimes`).
 */
export function resolvePrayerEnvironmentPeriod(
  prayerTimes: PrayerTimesResponse | null,
  nowMs: number = Date.now()
): PrayerEnvironmentState {
  const { fajrMs, sunriseMs, dhuhrMs, asrMs, maghribMs, ishaMs } =
    parsePrayerTimestamps(prayerTimes);

  let period: PrayerEnvironmentPeriod;
  let activeObligatoryKey: ObligatoryPrayerKey | null;
  let progressInPeriod = 0.5;

  if (fajrMs && sunriseMs && dhuhrMs && asrMs && maghribMs && ishaMs) {
    if (nowMs < fajrMs) {
      period = 'isha';
      activeObligatoryKey = 'isha';
      const prevIshaMs = ishaMs - 86_400_000;
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - prevIshaMs) / Math.max(60_000, fajrMs - prevIshaMs))
      );
    } else if (nowMs < sunriseMs) {
      period = 'fajr';
      activeObligatoryKey = 'fajr';
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - fajrMs) / Math.max(60_000, sunriseMs - fajrMs))
      );
    } else if (nowMs < dhuhrMs) {
      period = 'sunrise';
      activeObligatoryKey = null;
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - sunriseMs) / Math.max(60_000, dhuhrMs - sunriseMs))
      );
    } else if (nowMs < asrMs) {
      period = 'dhuhr';
      activeObligatoryKey = 'dhuhr';
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - dhuhrMs) / Math.max(60_000, asrMs - dhuhrMs))
      );
    } else if (nowMs < maghribMs) {
      period = 'asr';
      activeObligatoryKey = 'asr';
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - asrMs) / Math.max(60_000, maghribMs - asrMs))
      );
    } else if (nowMs < ishaMs) {
      period = 'maghrib';
      activeObligatoryKey = 'maghrib';
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - maghribMs) / Math.max(60_000, ishaMs - maghribMs))
      );
    } else {
      period = 'isha';
      activeObligatoryKey = 'isha';
      const nextFajrMs = fajrMs + 86_400_000;
      progressInPeriod = Math.max(
        0,
        Math.min(1, (nowMs - ishaMs) / Math.max(60_000, nextFajrMs - ishaMs))
      );
    }
  } else {
    // Fallback strictly when prayer schedule has not loaded yet
    const hour = getFallbackHourInTz(nowMs, prayerTimes?.timezone);
    if (hour >= 4.5 && hour < 6) {
      period = 'fajr';
      activeObligatoryKey = 'fajr';
    } else if (hour >= 6 && hour < 12) {
      period = 'sunrise';
      activeObligatoryKey = null;
    } else if (hour >= 12 && hour < 15.25) {
      period = 'dhuhr';
      activeObligatoryKey = 'dhuhr';
    } else if (hour >= 15.25 && hour < 17.75) {
      period = 'asr';
      activeObligatoryKey = 'asr';
    } else if (hour >= 17.75 && hour < 19.25) {
      period = 'maghrib';
      activeObligatoryKey = 'maghrib';
    } else {
      period = 'isha';
      activeObligatoryKey = 'isha';
    }
  }

  const meta = PERIOD_LABELS[period];
  return {
    period,
    activeObligatoryKey,
    activeCardKey: period,
    isSunriseActive: period === 'sunrise',
    isDarkSky: meta.isDarkSky,
    progressInPeriod,
    labelEnglish: meta.en,
    labelArabic: meta.ar,
    labelBengali: meta.bn,
  };
}

export interface PrayerEnvironmentSceneMeta {
  period: PrayerEnvironmentPeriod;
  isDarkSky: boolean;
  labelEnglish: string;
  labelArabic: string;
  labelBengali: string;
}

export interface PreviewHeroState {
  realEnv: PrayerEnvironmentState;
  displayedPeriod: PrayerEnvironmentPeriod;
  displayedMeta: PrayerEnvironmentSceneMeta;
  isPreviewMode: boolean;
}

export function getPrayerEnvironmentForPeriod(
  period: PrayerEnvironmentPeriod
): PrayerEnvironmentSceneMeta {
  const meta = PERIOD_LABELS[period];
  return {
    period,
    isDarkSky: meta.isDarkSky,
    labelEnglish: meta.en,
    labelArabic: meta.ar,
    labelBengali: meta.bn,
  };
}

export function resolvePreviewHeroState(
  prayerTimes: PrayerTimesResponse | null,
  nowMs: number,
  previewPeriod: PrayerEnvironmentPeriod | null
): PreviewHeroState {
  const realEnv = resolvePrayerEnvironmentPeriod(prayerTimes, nowMs);
  const displayedPeriod = previewPeriod ?? realEnv.period;
  const displayedMeta = getPrayerEnvironmentForPeriod(displayedPeriod);
  return {
    realEnv,
    displayedPeriod,
    displayedMeta,
    isPreviewMode: previewPeriod !== null,
  };
}

export function getPeriodLocalizedLabel(
  env: Pick<PrayerEnvironmentState, 'labelArabic' | 'labelBengali' | 'labelEnglish'>,
  lang: AppLanguage
): string {
  if (lang === 'ar') return env.labelArabic;
  if (lang === 'bn') return env.labelBengali;
  return env.labelEnglish;
}

/**
 * Computes card state for all 6 prayer strip slots (`fajr`, `sunrise`, `dhuhr`, `asr`, `maghrib`, `isha`).
 * Guarantees `sunrise` is never treated as an obligatory prayer while accurately highlighting the active period.
 */
export function resolvePrayerCardStates(
  prayerTimes: PrayerTimesResponse | null,
  nowMs: number,
  todayLog: Partial<Record<ObligatoryPrayerKey, boolean>>
): Record<PrayerEnvironmentPeriod, PrayerCardResolvedState> {
  const env = resolvePrayerEnvironmentPeriod(prayerTimes, nowMs);
  const timestamps = parsePrayerTimestamps(prayerTimes);
  const timeByKey: Record<PrayerEnvironmentPeriod, number> = {
    fajr: timestamps.fajrMs,
    sunrise: timestamps.sunriseMs,
    dhuhr: timestamps.dhuhrMs,
    asr: timestamps.asrMs,
    maghrib: timestamps.maghribMs,
    isha: timestamps.ishaMs,
  };

  const nextPrayerKey = prayerTimes?.nextPrayer?.key ?? null;
  const keys: PrayerEnvironmentPeriod[] = [
    'fajr',
    'sunrise',
    'dhuhr',
    'asr',
    'maghrib',
    'isha',
  ];

  const result = {} as Record<PrayerEnvironmentPeriod, PrayerCardResolvedState>;

  for (const key of keys) {
    const isObligatory = key !== 'sunrise';
    const isActivePeriod = env.activeCardKey === key;
    const isNextPrayer = isObligatory && nextPrayerKey === key;
    const slotMs = timeByKey[key];
    // Before today's Fajr (e.g., 02:00 AM), today's upcoming Fajr..Isha haven't passed yet, while Isha is active
    const isPassed = Boolean(
      !isActivePeriod &&
        slotMs > 0 &&
        timestamps.fajrMs > 0 &&
        nowMs >= timestamps.fajrMs &&
        nowMs > slotMs
    );

    let status: PrayerCardStatus = 'upcoming';
    if (isActivePeriod) {
      status = 'active';
    } else if (isNextPrayer) {
      status = 'next';
    } else if (isPassed) {
      status = 'passed';
    }

    result[key] = {
      key,
      status,
      isActivePeriod,
      isNextPrayer,
      isPassed,
      isObligatory,
      isLoggedCompleted: isObligatory
        ? Boolean(todayLog[key as ObligatoryPrayerKey])
        : false,
    };
  }

  return result;
}

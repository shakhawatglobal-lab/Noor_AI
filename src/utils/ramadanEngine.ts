import {
  getDateKeyInTimeZone,
  getHijriDate,
  getHijriDateForDateKey,
  getHijriMonthCalendar,
  normalizeHijriAdjustment,
} from '../data/islamicEvents';
import type {
  AppLanguage,
  AppRamadanConfig,
  CalculationMethodId,
  MadhabId,
  PrayerTimeEntry,
  UserLocation,
} from '../types/noor';
import { dateKeyToUtcNoon, shiftDateKey } from './lunarPhase';
import {
  calculatePrayerTimesOffline,
  resolveLocationTimezoneOffline,
} from './offlinePrayers';
import {
  getAsrMadhabLabel,
  getCalculationMethodLabel,
} from './prayerMethodResolver';

export type RamadanPhaseMode = 'countdown' | 'active' | 'completed';

export type RamadanSourceKind =
  | 'user_override'
  | 'admin_confirmed'
  | 'admin_expected'
  | 'umm_al_qura';

export interface RamadanCycleInfo {
  hijriYear: number;
  startDateKey: string; // 1 Ramadan YYYY-MM-DD
  endDateKey: string; // last day YYYY-MM-DD (inclusive)
  lengthDays: 29 | 30;
  isConfirmed: boolean;
  source: RamadanSourceKind;
  adminNote?: string;
  userShiftDays: number;
  todayDateKey: string;
  timezone: string;
  mode: RamadanPhaseMode;
  currentRamadanDay: number | null; // 1..lengthDays when mode === 'active'
  daysUntilStart: number; // >= 0 when mode === 'countdown'
  isLastTenNights: boolean;
  isOddNight: boolean;
}

export interface RamadanTimetableRow {
  dayNumber: number; // 1..29/30
  gregorianDateKey: string;
  gregorianShort: string;
  gregorianLong: string;
  weekdayShort: string;
  hijriLabel: string;
  sehriEndIso: string; // Exact Fajr start (obligatory end of Sehri)
  sehriEndFormatted: string;
  imsakIso: string; // Optional precaution time before Fajr (NOT fasting start)
  imsakFormatted: string;
  imsakOffsetMinutes: number;
  sunriseFormatted: string;
  dhuhrFormatted: string;
  asrFormatted: string;
  iftarIso: string; // Exact Maghrib / sunset
  iftarFormatted: string;
  ishaIso: string;
  ishaFormatted: string;
  taraweehEstimateFormatted: string; // Clearly labeled after-Isha guidance
  isToday: boolean;
  isPast: boolean;
  isLastTenNights: boolean;
  isOddNight: boolean;
}

export interface RamadanLiveSnapshot {
  cycle: RamadanCycleInfo;
  mode: RamadanPhaseMode;
  nowMs: number;
  locationLabel: string;
  methodLabel: string;
  madhabLabel: string;
  countdownToRamadan: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    totalMs: number;
  } | null;
  todayRow: RamadanTimetableRow | null;
  nextPrayer: PrayerTimeEntry | null;
  nextPrayerCountdown: {
    hours: number;
    minutes: number;
    seconds: number;
    formatted: string;
  } | null;
  sehriCountdown: {
    targetIso: string;
    targetFormatted: string;
    isTomorrow: boolean;
    hours: number;
    minutes: number;
    seconds: number;
    formatted: string;
  } | null;
  iftarCountdown: {
    targetIso: string;
    targetFormatted: string;
    isTomorrow: boolean;
    hours: number;
    minutes: number;
    seconds: number;
    formatted: string;
  } | null;
  isCurrentlyFastingWindow: boolean;
}

function daysBetweenDateKeys(aKey: string, bKey: string): number {
  const aMs = dateKeyToUtcNoon(aKey).getTime();
  const bMs = dateKeyToUtcNoon(bKey).getTime();
  return Math.round((bMs - aMs) / 86_400_000);
}

/**
 * Returns the UTC timestamp corresponding to 00:00:00 local time on `dateKey`
 * inside the given IANA timezone (DST-safe via Intl.DateTimeFormat offset lookup).
 */
export function getLocalMidnightMs(dateKey: string, timeZone: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const approxUtc = Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0);

  const readOffsetMs = (instantMs: number): number => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date(instantMs));
      const py = Number(parts.find((p) => p.type === 'year')?.value);
      const pm = Number(parts.find((p) => p.type === 'month')?.value);
      const pd = Number(parts.find((p) => p.type === 'day')?.value);
      const ph = Number(parts.find((p) => p.type === 'hour')?.value);
      const pmin = Number(parts.find((p) => p.type === 'minute')?.value);
      const ps = Number(parts.find((p) => p.type === 'second')?.value);
      const asUtc = Date.UTC(py, pm - 1, pd, ph, pmin, ps);
      return asUtc - instantMs;
    } catch {
      return 0;
    }
  };

  const firstOffset = readOffsetMs(approxUtc);
  const candidate = approxUtc - firstOffset;
  const refinedOffset = readOffsetMs(candidate);
  return approxUtc - refinedOffset;
}

function formatClock(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
}

function formatCountdownParts(msRemaining: number): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
} {
  const safeMs = Math.max(0, Math.floor(msRemaining));
  const totalSec = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, totalMs: safeMs };
}

function formatHms(hours: number, minutes: number, seconds: number): string {
  const pad = (n: number) => String(Math.max(0, n)).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function formatGregorianCell(
  dateKey: string,
  language: AppLanguage
): { short: string; long: string; weekdayShort: string } {
  const dt = dateKeyToUtcNoon(dateKey);
  const locale = language === 'bn' ? 'bn-BD' : language === 'ar' ? 'ar-SA' : 'en-US';
  try {
    return {
      short: dt.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
      long: dt.toLocaleDateString(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      weekdayShort: dt.toLocaleDateString(locale, {
        weekday: 'short',
        timeZone: 'UTC',
      }),
    };
  } catch {
    return { short: dateKey, long: dateKey, weekdayShort: '' };
  }
}

/**
 * Resolves the active or upcoming Ramadan cycle using:
 * 1) Admin Remote Config official start date (if valid and relevant to current window)
 * 2) Otherwise Umm al-Qura baseline via existing `getHijriMonthCalendar`
 * Plus optional user manual moon-sighting day shift (-2..+2 days).
 */
export function resolveRamadanCycle(params: {
  now?: Date;
  location: UserLocation;
  hijriAdjustment?: -1 | 0 | 1;
  userShiftDays?: number;
  adminRamadan?: AppRamadanConfig;
}): RamadanCycleInfo {
  const now = params.now ?? new Date();
  const timezone = resolveLocationTimezoneOffline(params.location);
  const todayDateKey = getDateKeyInTimeZone(now, timezone);
  const safeHijriAdj = normalizeHijriAdjustment(params.hijriAdjustment ?? 0);
  const rawShift = Math.round(Number(params.userShiftDays ?? 0));
  const userShiftDays = Number.isFinite(rawShift)
    ? Math.max(-2, Math.min(2, rawShift))
    : 0;

  const todayHijri = getHijriDate(now, safeHijriAdj, timezone);

  // Resolve baseline Ramadan start date from Umm al-Qura calendar
  const candidateYear =
    todayHijri.month > 9 ? todayHijri.year + 1 : todayHijri.year;
  let monthGrid = getHijriMonthCalendar(candidateYear, 9, safeHijriAdj, timezone);

  let baseStartKey =
    monthGrid.days[0]?.gregorianDateKey ??
    shiftDateKey(todayDateKey, 30);
  let lengthDays: 29 | 30 = monthGrid.days.length === 29 ? 29 : 30;
  let hijriYear = monthGrid.hijriYear;
  let isConfirmed = false;
  let source: RamadanSourceKind = 'umm_al_qura';
  let adminNote: string | undefined;

  // Apply Admin Remote Config if configured & relevant (within [-35, +370] days of today)
  const adminStart = params.adminRamadan?.officialStartDate;
  if (adminStart && /^\d{4}-\d{2}-\d{2}$/.test(adminStart)) {
    const diffToAdmin = daysBetweenDateKeys(todayDateKey, adminStart);
    if (diffToAdmin >= -35 && diffToAdmin <= 370) {
      baseStartKey = adminStart;
      lengthDays = params.adminRamadan?.lengthDays === 29 ? 29 : 30;
      isConfirmed = Boolean(params.adminRamadan?.isConfirmed);
      source = isConfirmed ? 'admin_confirmed' : 'admin_expected';
      adminNote = params.adminRamadan?.note;
      // Align Hijri year label to admin start date (+1 day inside month to avoid boundary drift)
      hijriYear = getHijriDateForDateKey(shiftDateKey(adminStart, 1), 0).year;
    }
  }

  // Apply optional local user moon-sighting offset
  const startDateKey =
    userShiftDays !== 0 ? shiftDateKey(baseStartKey, userShiftDays) : baseStartKey;
  if (userShiftDays !== 0) {
    source = 'user_override';
  }

  const endDateKey = shiftDateKey(startDateKey, lengthDays - 1);
  const diffFromStart = daysBetweenDateKeys(startDateKey, todayDateKey);

  let mode: RamadanPhaseMode = 'countdown';
  let currentRamadanDay: number | null = null;
  let daysUntilStart = 0;

  if (diffFromStart < 0) {
    mode = 'countdown';
    daysUntilStart = Math.abs(diffFromStart);
  } else if (diffFromStart < lengthDays) {
    mode = 'active';
    currentRamadanDay = diffFromStart + 1;
  } else {
    // Passed this Ramadan; if user hasn't explicitly pinned an older admin date, advance to next year's Ramadan countdown
    const daysSinceEnd = diffFromStart - (lengthDays - 1);
    if (daysSinceEnd <= 3) {
      // Show warm post-Ramadan completion state briefly around Eid al-Fitr
      mode = 'completed';
    } else {
      monthGrid = getHijriMonthCalendar(hijriYear + 1, 9, safeHijriAdj, timezone);
      const nextBase = monthGrid.days[0]?.gregorianDateKey;
      if (nextBase) {
        const nextStart =
          userShiftDays !== 0 ? shiftDateKey(nextBase, userShiftDays) : nextBase;
        const nextLen: 29 | 30 = monthGrid.days.length === 29 ? 29 : 30;
        const nextEnd = shiftDateKey(nextStart, nextLen - 1);
        return {
          hijriYear: monthGrid.hijriYear,
          startDateKey: nextStart,
          endDateKey: nextEnd,
          lengthDays: nextLen,
          isConfirmed: false,
          source: userShiftDays !== 0 ? 'user_override' : 'umm_al_qura',
          userShiftDays,
          todayDateKey,
          timezone,
          mode: 'countdown',
          currentRamadanDay: null,
          daysUntilStart: Math.max(0, daysBetweenDateKeys(todayDateKey, nextStart)),
          isLastTenNights: false,
          isOddNight: false,
        };
      }
      mode = 'completed';
    }
  }

  const isLastTenNights =
    currentRamadanDay !== null && currentRamadanDay >= Math.max(1, lengthDays - 9);
  const isOddNight =
    isLastTenNights &&
    currentRamadanDay !== null &&
    [21, 23, 25, 27, 29].includes(currentRamadanDay);

  return {
    hijriYear,
    startDateKey,
    endDateKey,
    lengthDays,
    isConfirmed,
    source,
    adminNote,
    userShiftDays,
    todayDateKey,
    timezone,
    mode,
    currentRamadanDay,
    daysUntilStart,
    isLastTenNights,
    isOddNight,
  };
}

function buildRowForDay(params: {
  dayNumber: number;
  gregorianDateKey: string;
  hijriYear: number;
  lengthDays: 29 | 30;
  todayDateKey: string;
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  language: AppLanguage;
  imsakOffsetMinutes: number;
  timezone: string;
}): RamadanTimetableRow {
  const safeImsak = Math.max(0, Math.min(30, Math.round(params.imsakOffsetMinutes)));
  const noonDate = dateKeyToUtcNoon(params.gregorianDateKey);
  const dayPrayers = calculatePrayerTimesOffline({
    location: params.location,
    method: params.method,
    madhab: params.madhab,
    date: noonDate,
  });

  const fajr = dayPrayers.prayers.find((p) => p.key === 'fajr')!;
  const dhuhr = dayPrayers.prayers.find((p) => p.key === 'dhuhr')!;
  const asr = dayPrayers.prayers.find((p) => p.key === 'asr')!;
  const maghrib = dayPrayers.prayers.find((p) => p.key === 'maghrib')!;
  const isha = dayPrayers.prayers.find((p) => p.key === 'isha')!;

  const fajrDate = new Date(fajr.timeIso);
  const imsakDate = new Date(fajrDate.getTime() - safeImsak * 60_000);

  // Taraweeh begins after Isha prayer; show clearly-labeled after-Isha guidance
  const taraweehEstDate = new Date(new Date(isha.timeIso).getTime() + 15 * 60_000);
  const greg = formatGregorianCell(params.gregorianDateKey, params.language);

  const hijriLabel =
    params.language === 'bn'
      ? `${params.dayNumber} রমজান ${params.hijriYear}`
      : params.language === 'ar'
        ? `${params.dayNumber} رمضان ${params.hijriYear}`
        : `${params.dayNumber} Ramadan ${params.hijriYear}`;

  const isLastTenNights = params.dayNumber >= Math.max(1, params.lengthDays - 9);
  const isOddNight =
    isLastTenNights && [21, 23, 25, 27, 29].includes(params.dayNumber);

  return {
    dayNumber: params.dayNumber,
    gregorianDateKey: params.gregorianDateKey,
    gregorianShort: greg.short,
    gregorianLong: greg.long,
    weekdayShort: greg.weekdayShort,
    hijriLabel,
    sehriEndIso: fajr.timeIso,
    sehriEndFormatted: fajr.formattedTime,
    imsakIso: imsakDate.toISOString(),
    imsakFormatted: formatClock(imsakDate, params.timezone),
    imsakOffsetMinutes: safeImsak,
    sunriseFormatted: dayPrayers.sunrise.formattedTime,
    dhuhrFormatted: dhuhr.formattedTime,
    asrFormatted: asr.formattedTime,
    iftarIso: maghrib.timeIso,
    iftarFormatted: maghrib.formattedTime,
    ishaIso: isha.timeIso,
    ishaFormatted: isha.formattedTime,
    taraweehEstimateFormatted: formatClock(taraweehEstDate, params.timezone),
    isToday: params.gregorianDateKey === params.todayDateKey,
    isPast: params.gregorianDateKey < params.todayDateKey,
    isLastTenNights,
    isOddNight,
  };
}

/**
 * Generates the complete location-aware 29 or 30 day Ramadan timetable using QALB's
 * existing offline Adhan calculation engine (`calculatePrayerTimesOffline`).
 */
export function generateRamadanTimetable(params: {
  cycle: RamadanCycleInfo;
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  language: AppLanguage;
  imsakOffsetMinutes: number;
}): RamadanTimetableRow[] {
  const rows: RamadanTimetableRow[] = [];
  for (let i = 0; i < params.cycle.lengthDays; i++) {
    const dateKey = shiftDateKey(params.cycle.startDateKey, i);
    rows.push(
      buildRowForDay({
        dayNumber: i + 1,
        gregorianDateKey: dateKey,
        hijriYear: params.cycle.hijriYear,
        lengthDays: params.cycle.lengthDays,
        todayDateKey: params.cycle.todayDateKey,
        location: params.location,
        method: params.method,
        madhab: params.madhab,
        language: params.language,
        imsakOffsetMinutes: params.imsakOffsetMinutes,
        timezone: params.cycle.timezone,
      })
    );
  }
  return rows;
}

/**
 * Builds a live second-by-second snapshot supporting automatic transition
 * from Countdown Mode → Live Ramadan Mode when the countdown reaches zero.
 */
export function buildRamadanLiveSnapshot(params: {
  now: Date;
  cycle: RamadanCycleInfo;
  timetable: RamadanTimetableRow[];
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  language: AppLanguage;
  imsakOffsetMinutes: number;
  previewActive?: boolean;
}): RamadanLiveSnapshot {
  const nowMs = params.now.getTime();
  const effectiveCycle: RamadanCycleInfo = params.previewActive
    ? {
        ...params.cycle,
        mode: 'active',
        currentRamadanDay: params.cycle.currentRamadanDay ?? 1,
      }
    : params.cycle;

  const locationLabel = params.location.area
    ? `${params.location.area}, ${params.location.city}`
    : `${params.location.city}${params.location.country ? `, ${params.location.country}` : ''}`;

  const livePrayers = calculatePrayerTimesOffline({
    location: params.location,
    method: params.method,
    madhab: params.madhab,
    date: params.now,
  });

  const nextPrayer = livePrayers.nextPrayer ?? null;
  let nextPrayerCountdown: RamadanLiveSnapshot['nextPrayerCountdown'] = null;
  if (nextPrayer) {
    const diff = new Date(nextPrayer.timeIso).getTime() - nowMs;
    const p = formatCountdownParts(diff);
    nextPrayerCountdown = {
      hours: p.days * 24 + p.hours,
      minutes: p.minutes,
      seconds: p.seconds,
      formatted: formatHms(p.days * 24 + p.hours, p.minutes, p.seconds),
    };
  }

  let countdownToRamadan: RamadanLiveSnapshot['countdownToRamadan'] = null;
  if (effectiveCycle.mode === 'countdown') {
    const startMidnightMs = getLocalMidnightMs(
      effectiveCycle.startDateKey,
      effectiveCycle.timezone
    );
    countdownToRamadan = formatCountdownParts(startMidnightMs - nowMs);
  }

  const todayRow =
    params.timetable.find((r) => r.isToday) ??
    (params.previewActive ? params.timetable[0] ?? null : null);

  // Live Sehri & Iftar countdowns computed from exact live GPS/city prayer times
  const todayFajr = livePrayers.prayers.find((p) => p.key === 'fajr');
  const todayMaghrib = livePrayers.prayers.find((p) => p.key === 'maghrib');

  let tomorrowPrayers: ReturnType<typeof calculatePrayerTimesOffline> | null = null;
  const ensureTomorrow = () => {
    if (!tomorrowPrayers) {
      const tomorrowKey = shiftDateKey(livePrayers.locationDate, 1);
      tomorrowPrayers = calculatePrayerTimesOffline({
        location: params.location,
        method: params.method,
        madhab: params.madhab,
        date: dateKeyToUtcNoon(tomorrowKey),
      });
    }
    return tomorrowPrayers;
  };

  let sehriCountdown: RamadanLiveSnapshot['sehriCountdown'] = null;
  if (todayFajr) {
    const fajrMs = new Date(todayFajr.timeIso).getTime();
    if (nowMs < fajrMs) {
      const p = formatCountdownParts(fajrMs - nowMs);
      sehriCountdown = {
        targetIso: todayFajr.timeIso,
        targetFormatted: todayFajr.formattedTime,
        isTomorrow: false,
        hours: p.days * 24 + p.hours,
        minutes: p.minutes,
        seconds: p.seconds,
        formatted: formatHms(p.days * 24 + p.hours, p.minutes, p.seconds),
      };
    } else {
      const tomFajr = ensureTomorrow().prayers.find((pr) => pr.key === 'fajr');
      if (tomFajr) {
        const p = formatCountdownParts(new Date(tomFajr.timeIso).getTime() - nowMs);
        sehriCountdown = {
          targetIso: tomFajr.timeIso,
          targetFormatted: tomFajr.formattedTime,
          isTomorrow: true,
          hours: p.days * 24 + p.hours,
          minutes: p.minutes,
          seconds: p.seconds,
          formatted: formatHms(p.days * 24 + p.hours, p.minutes, p.seconds),
        };
      }
    }
  }

  let iftarCountdown: RamadanLiveSnapshot['iftarCountdown'] = null;
  if (todayMaghrib) {
    const maghribMs = new Date(todayMaghrib.timeIso).getTime();
    if (nowMs < maghribMs) {
      const p = formatCountdownParts(maghribMs - nowMs);
      iftarCountdown = {
        targetIso: todayMaghrib.timeIso,
        targetFormatted: todayMaghrib.formattedTime,
        isTomorrow: false,
        hours: p.days * 24 + p.hours,
        minutes: p.minutes,
        seconds: p.seconds,
        formatted: formatHms(p.days * 24 + p.hours, p.minutes, p.seconds),
      };
    } else {
      const tomMaghrib = ensureTomorrow().prayers.find((pr) => pr.key === 'maghrib');
      if (tomMaghrib) {
        const p = formatCountdownParts(new Date(tomMaghrib.timeIso).getTime() - nowMs);
        iftarCountdown = {
          targetIso: tomMaghrib.timeIso,
          targetFormatted: tomMaghrib.formattedTime,
          isTomorrow: true,
          hours: p.days * 24 + p.hours,
          minutes: p.minutes,
          seconds: p.seconds,
          formatted: formatHms(p.days * 24 + p.hours, p.minutes, p.seconds),
        };
      }
    }
  }

  const isCurrentlyFastingWindow = Boolean(
    todayFajr &&
      todayMaghrib &&
      nowMs >= new Date(todayFajr.timeIso).getTime() &&
      nowMs < new Date(todayMaghrib.timeIso).getTime()
  );

  return {
    cycle: effectiveCycle,
    mode: effectiveCycle.mode,
    nowMs,
    locationLabel,
    methodLabel: getCalculationMethodLabel(params.method),
    madhabLabel: getAsrMadhabLabel(params.madhab),
    countdownToRamadan,
    todayRow,
    nextPrayer,
    nextPrayerCountdown,
    sehriCountdown,
    iftarCountdown,
    isCurrentlyFastingWindow,
  };
}

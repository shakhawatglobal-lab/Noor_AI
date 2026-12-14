import {
  getHijriDateForDateKey,
  normalizeHijriAdjustment,
} from '../data/islamicEvents';
import { formatLocationLabel } from '../services/locationService';
import type {
  PrayerTimeEntry,
  PrayerTimesResponse,
  UserPreferences,
} from '../types/noor';
import {
  QALB_WIDGET_SCHEMA_VERSION,
  type QalbPrayerWidgetPayload,
  type WidgetHijriDate,
  type WidgetNextPrayer,
  type WidgetPrayerEntry,
  type WidgetPrayerKey,
  type WidgetResolvedInstantState,
  type WidgetTimelineDay,
} from '../types/prayerWidget';
import {
  calculatePrayerTimesOffline,
  resolveLocationTimezoneOffline,
} from './offlinePrayers';
import {
  getCalculationMethodLabel,
  getCalculationMethodShortLabel,
  resolveEffectivePrayerSettings,
} from './prayerMethodResolver';

const TIMELINE_HORIZON_DAYS = 7;

/**
 * Formats an instant as an ISO-8601 timestamp including the explicit UTC offset
 * of the target IANA timezone (e.g. `2026-12-13T05:14:00+06:00` or `Z`).
 * Seconds are whole-integer for strict compatibility with Swift `ISO8601DateFormatter`
 * and Java/Kotlin `OffsetDateTime.parse`.
 */
export function formatIso8601WithTimezone(date: Date, timeZone: string): string {
  const safeTz = timeZone || 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    let hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
    if (hour === '24') hour = '00';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const second = parts.find((p) => p.type === 'second')?.value ?? '00';

    const wallUtcMs = Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    );
    const roundedInstantMs = Math.floor(date.getTime() / 1000) * 1000;
    const offsetMinutes = Math.round((wallUtcMs - roundedInstantMs) / 60_000);

    if (offsetMinutes === 0) {
      return `${year}-${month}-${day}T${hour}:${minute}:${second}Z`;
    }
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const absMins = Math.abs(offsetMinutes);
    const offH = String(Math.floor(absMins / 60)).padStart(2, '0');
    const offM = String(absMins % 60).padStart(2, '0');
    return `${year}-${month}-${day}T${hour}:${minute}:${second}${sign}${offH}:${offM}`;
  } catch {
    return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
}

function toWidgetPrayerEntry(
  entry: PrayerTimeEntry,
  timeZone: string,
  isNext: boolean
): WidgetPrayerEntry {
  const instant = new Date(entry.timeIso);
  return {
    key: entry.key as WidgetPrayerKey,
    name: entry.name,
    nameArabic: entry.nameArabic,
    nameBengali: entry.nameBengali,
    timeIso: formatIso8601WithTimezone(instant, timeZone),
    epochMs: instant.getTime(),
    formattedTime: entry.formattedTime,
    isNext,
  };
}

function toWidgetHijriDate(
  gregorianDateKey: string,
  hijriAdjustment: -1 | 0 | 1
): WidgetHijriDate {
  const info = getHijriDateForDateKey(gregorianDateKey, hijriAdjustment);
  return {
    day: info.day,
    month: info.month,
    year: info.year,
    monthName: info.monthName,
    monthNameArabic: info.monthNameArabic,
    monthNameBengali: info.monthNameBengali,
    formatted: info.formatted,
    formattedArabic: info.formattedArabic,
    formattedBengali: info.formattedBengali,
  };
}

function buildTimelineDay(
  response: PrayerTimesResponse,
  hijriAdjustment: -1 | 0 | 1,
  nextKey?: WidgetPrayerKey | null
): WidgetTimelineDay {
  const byKey = new Map<string, PrayerTimeEntry>(
    response.prayers.map((p) => [p.key, p])
  );
  const pick = (key: Exclude<WidgetPrayerKey, 'sunrise'>): WidgetPrayerEntry => {
    const found = byKey.get(key);
    if (!found) {
      throw new Error(`Missing prayer entry '${key}' in QALB schedule`);
    }
    return toWidgetPrayerEntry(found, response.timezone, nextKey === key);
  };

  return {
    gregorianDate: response.locationDate,
    gregorianDateFormatted: response.locationDateFormatted,
    hijriDate: toWidgetHijriDate(response.locationDate, hijriAdjustment),
    prayers: {
      fajr: pick('fajr'),
      sunrise: toWidgetPrayerEntry(response.sunrise, response.timezone, false),
      dhuhr: pick('dhuhr'),
      asr: pick('asr'),
      maghrib: pick('maghrib'),
      isha: pick('isha'),
    },
  };
}

/**
 * Generates the canonical cross-platform widget payload directly from QALB's
 * Adhan calculation engine (`calculatePrayerTimesOffline` + `getHijriDateForDateKey`).
 * Native iOS and Android widgets consume this exact payload and never compute
 * independent prayer times.
 */
export function buildPrayerWidgetPayload(params: {
  preferences: UserPreferences;
  currentPrayerTimes?: PrayerTimesResponse | null;
  now?: Date;
}): QalbPrayerWidgetPayload {
  const now = params.now ?? new Date();
  const prefs = params.preferences;
  const effective = resolveEffectivePrayerSettings(prefs);
  const hijriAdjustment = normalizeHijriAdjustment(prefs.hijriAdjustment);
  const timezone = resolveLocationTimezoneOffline(prefs.location);

  const canReuseCurrent =
    params.currentPrayerTimes &&
    params.currentPrayerTimes.timezone === timezone &&
    params.currentPrayerTimes.method === effective.calculationMethod &&
    params.currentPrayerTimes.madhab === effective.madhab &&
    Math.abs(params.currentPrayerTimes.location.latitude - prefs.location.latitude) <
      0.0001 &&
    Math.abs(params.currentPrayerTimes.location.longitude - prefs.location.longitude) <
      0.0001;

  const baseToday = canReuseCurrent
    ? (params.currentPrayerTimes as PrayerTimesResponse)
    : calculatePrayerTimesOffline({
        location: { ...prefs.location, timezone },
        method: effective.calculationMethod,
        madhab: effective.madhab,
        date: now,
      });

  const timelineDays: WidgetTimelineDay[] = [];
  const nextIsTomorrow =
    new Date(baseToday.nextPrayer.timeIso).getTime() >
    new Date(
      baseToday.prayers.find((p) => p.key === 'isha')?.timeIso ??
        baseToday.nextPrayer.timeIso
    ).getTime();

  const todayTimeline = buildTimelineDay(
    baseToday,
    hijriAdjustment,
    nextIsTomorrow ? null : (baseToday.nextPrayer.key as WidgetPrayerKey)
  );
  timelineDays.push(todayTimeline);

  for (let offset = 1; offset < TIMELINE_HORIZON_DAYS; offset++) {
    const futureInstant = new Date(now.getTime() + offset * 86_400_000);
    const daySchedule = calculatePrayerTimesOffline({
      location: { ...prefs.location, timezone: baseToday.timezone },
      method: effective.calculationMethod,
      madhab: effective.madhab,
      date: futureInstant,
    });
    const highlightFajr = offset === 1 && nextIsTomorrow ? 'fajr' : null;
    timelineDays.push(buildTimelineDay(daySchedule, hijriAdjustment, highlightFajr));
  }

  const nextPrayerInstant = new Date(baseToday.nextPrayer.timeIso);
  const nextPrayer: WidgetNextPrayer = {
    key: (baseToday.nextPrayer.key === 'sunrise'
      ? 'dhuhr'
      : baseToday.nextPrayer.key) as WidgetNextPrayer['key'],
    name: baseToday.nextPrayer.name,
    nameArabic: baseToday.nextPrayer.nameArabic,
    nameBengali: baseToday.nextPrayer.nameBengali,
    timeIso: formatIso8601WithTimezone(nextPrayerInstant, baseToday.timezone),
    epochMs: nextPrayerInstant.getTime(),
    formattedTime: baseToday.nextPrayer.formattedTime,
    isTomorrow: nextIsTomorrow,
  };

  const formattedLocation = formatLocationLabel(prefs.location);

  return {
    schemaVersion: QALB_WIDGET_SCHEMA_VERSION,
    locationName:
      formattedLocation.displayCompact ||
      formattedLocation.displayFull ||
      [prefs.location.city, prefs.location.country].filter(Boolean).join(', '),
    city: prefs.location.city,
    country: prefs.location.country,
    latitude: Number(baseToday.location.latitude.toFixed(6)),
    longitude: Number(baseToday.location.longitude.toFixed(6)),
    timezone: baseToday.timezone,
    gregorianDate: todayTimeline.gregorianDate,
    gregorianDateFormatted: todayTimeline.gregorianDateFormatted,
    hijriDate: todayTimeline.hijriDate,
    prayers: todayTimeline.prayers,
    nextPrayer,
    currentPrayerStatus: baseToday.currentPrayerStatus,
    calculationMethod: effective.calculationMethod,
    calculationMethodLabel: getCalculationMethodLabel(effective.calculationMethod),
    calculationMethodShortLabel: getCalculationMethodShortLabel(
      effective.calculationMethod
    ),
    madhab: effective.madhab,
    hijriAdjustment,
    language: prefs.language ?? 'en',
    theme: prefs.theme === 'light' ? 'light' : 'dark',
    lastUpdatedAt: formatIso8601WithTimezone(now, baseToday.timezone),
    deepLinks: {
      home: 'qalb://home',
      prayerTimes: 'qalb://prayer-times',
      webHome: '/?tab=home',
      webPrayerTimes: '/?tab=tools&tool=prayer-times',
    },
    timelineDays,
  };
}

/**
 * Deterministic timeline lookup algorithm shared in semantics with iOS WidgetKit
 * (`QalbPrayerTimelineProvider.swift`) and Android (`QalbPrayerModels.kt`).
 * Given a synced `QalbPrayerWidgetPayload`, resolves today's schedule and the exact
 * active/next prayer for any `at` instant (including midnight rollover and multi-day
 * offline usage across `timelineDays`).
 */
export function resolveWidgetStateAtInstant(
  payload: QalbPrayerWidgetPayload,
  at: Date = new Date()
): WidgetResolvedInstantState {
  const nowMs = at.getTime();
  const days =
    payload.timelineDays && payload.timelineDays.length > 0
      ? payload.timelineDays
      : [
          {
            gregorianDate: payload.gregorianDate,
            gregorianDateFormatted: payload.gregorianDateFormatted,
            hijriDate: payload.hijriDate,
            prayers: payload.prayers,
          },
        ];

  let dateKeyInTz = payload.gregorianDate;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: payload.timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(at);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) dateKeyInTz = `${y}-${m}-${d}`;
  } catch {
    // retain payload date
  }

  let dayIdx = days.findIndex((d) => d.gregorianDate === dateKeyInTz);
  let isStaleOfflineFallback = false;
  if (dayIdx === -1) {
    dayIdx = days.length - 1;
    for (let i = 0; i < days.length; i++) {
      if (days[i].gregorianDate >= dateKeyInTz) {
        dayIdx = i;
        break;
      }
    }
    if (dateKeyInTz > days[days.length - 1].gregorianDate) {
      isStaleOfflineFallback = true;
    }
  }

  const activeDay = days[dayIdx];
  const obligatory: Array<{
    key: WidgetNextPrayer['key'];
    entry: WidgetPrayerEntry;
  }> = [
    { key: 'fajr', entry: activeDay.prayers.fajr },
    { key: 'dhuhr', entry: activeDay.prayers.dhuhr },
    { key: 'asr', entry: activeDay.prayers.asr },
    { key: 'maghrib', entry: activeDay.prayers.maghrib },
    { key: 'isha', entry: activeDay.prayers.isha },
  ];

  let matchedNext = obligatory.find((p) => p.entry.epochMs > nowMs);
  let isTomorrow = false;

  if (!matchedNext) {
    const nextDay = days[dayIdx + 1];
    if (nextDay) {
      matchedNext = { key: 'fajr', entry: nextDay.prayers.fajr };
      isTomorrow = true;
    } else {
      isStaleOfflineFallback = true;
      const syntheticNextMs = activeDay.prayers.fajr.epochMs + 86_400_000;
      matchedNext = {
        key: 'fajr',
        entry: {
          ...activeDay.prayers.fajr,
          epochMs: syntheticNextMs,
          timeIso: formatIso8601WithTimezone(
            new Date(syntheticNextMs),
            payload.timezone
          ),
        },
      };
      isTomorrow = true;
    }
  }

  const nextKeyHighlight = isTomorrow ? null : matchedNext.key;
  const prayers: WidgetTimelineDay['prayers'] = {
    fajr: { ...activeDay.prayers.fajr, isNext: nextKeyHighlight === 'fajr' },
    sunrise: { ...activeDay.prayers.sunrise, isNext: false },
    dhuhr: { ...activeDay.prayers.dhuhr, isNext: nextKeyHighlight === 'dhuhr' },
    asr: { ...activeDay.prayers.asr, isNext: nextKeyHighlight === 'asr' },
    maghrib: {
      ...activeDay.prayers.maghrib,
      isNext: nextKeyHighlight === 'maghrib',
    },
    isha: { ...activeDay.prayers.isha, isNext: nextKeyHighlight === 'isha' },
  };

  return {
    gregorianDate: activeDay.gregorianDate,
    gregorianDateFormatted: activeDay.gregorianDateFormatted,
    hijriDate: activeDay.hijriDate,
    prayers,
    nextPrayer: {
      key: matchedNext.key,
      name: matchedNext.entry.name,
      nameArabic: matchedNext.entry.nameArabic,
      nameBengali: matchedNext.entry.nameBengali,
      timeIso: matchedNext.entry.timeIso,
      epochMs: matchedNext.entry.epochMs,
      formattedTime: matchedNext.entry.formattedTime,
      isTomorrow,
    },
    remainingMs: Math.max(0, matchedNext.entry.epochMs - nowMs),
    isStaleOfflineFallback,
  };
}

/**
 * Produces a stable fingerprint for deduplicating widget sync dispatches when
 * unrelated app state (bookmarks, chats, scroll position) updates.
 */
export function getWidgetPayloadFingerprint(payload: QalbPrayerWidgetPayload): string {
  return JSON.stringify({
    v: payload.schemaVersion,
    loc: payload.locationName,
    lat: payload.latitude,
    lng: payload.longitude,
    tz: payload.timezone,
    date: payload.gregorianDate,
    hijri: payload.hijriDate.formatted,
    hijriAdj: payload.hijriAdjustment,
    method: payload.calculationMethod,
    madhab: payload.madhab,
    lang: payload.language,
    theme: payload.theme,
    next: payload.nextPrayer.key,
    nextIso: payload.nextPrayer.timeIso,
    fajr: payload.prayers.fajr.timeIso,
    isha: payload.prayers.isha.timeIso,
  });
}

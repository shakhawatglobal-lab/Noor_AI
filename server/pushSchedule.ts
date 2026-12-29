import type {
  AppLanguage,
  AyatReminderConfig,
  CalculationMethodId,
  DuaRemindersConfig,
  MadhabId,
  ObligatoryPrayerKey,
  UserLocation,
  UserPreferences,
} from '../src/types/noor.ts';
import {
  buildAyatNotificationPayload,
  isAyatScheduledForWeekday,
  isMinuteWithinQuietHours,
  normalizeAyatReminderConfig,
  selectAyatForDateKey,
} from '../src/data/ayatOfTheDay.ts';
import {
  calculatePrayerTimes,
  isValidIanaTimezone,
  resolveLocationTimezone,
} from './prayers.ts';

export type PushEventCategory = 'prayer_pre5' | 'prayer_exact' | 'dua' | 'ayat';
export type DuaReminderSlotKey = 'morning' | 'evening' | 'night';

export interface NotificationScheduleSettings {
  enabled: boolean;
  prePrayerReminderEnabled: boolean;
  exactPrayerTimeEnabled: boolean;
  prayers: Record<ObligatoryPrayerKey, boolean>;
  duaReminders: DuaRemindersConfig;
  ayatReminder?: AyatReminderConfig;
  language?: AppLanguage;
}

export interface ScheduledPushCandidate {
  dedupeKey: string;
  localDate: string;
  itemKey: string;
  eventType: PushEventCategory;
  targetMs: number;
  title: string;
  body: string;
  tag: string;
  urlPath: string;
  category: 'prayer' | 'dua' | 'ayat';
  prayerKey?: ObligatoryPrayerKey;
  duaSlot?: DuaReminderSlotKey;
  surahNumber?: number;
  ayahNumber?: number;
  verseId?: string;
  formattedTime: string;
}

export const DEFAULT_DUA_REMINDERS: DuaRemindersConfig = {
  morning: { enabled: true, time: '07:00' },
  evening: { enabled: true, time: '17:00' },
  night: { enabled: true, time: '21:00' },
};

export const PUSH_DUE_LOOKBACK_MS = 180_000; // 3-minute tolerance window for cron timing jitter
export const PUSH_DUE_LOOKAHEAD_MS = 20_000; // 20-second lookahead for :00 minute boundary ticks

export function parseHhMm(raw: unknown, fallback: string): { hour: number; minute: number; normalized: string } {
  const safeFallback = /^\d{2}:\d{2}$/.test(fallback) ? fallback : '07:00';
  const str = typeof raw === 'string' ? raw.trim() : '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(str);
  if (!match) {
    const [fh, fm] = safeFallback.split(':').map(Number);
    return { hour: fh, minute: fm, normalized: safeFallback };
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    const [fh, fm] = safeFallback.split(':').map(Number);
    return { hour: fh, minute: fm, normalized: safeFallback };
  }
  return {
    hour,
    minute,
    normalized: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

export function normalizeDuaReminders(raw?: Partial<DuaRemindersConfig> | null): DuaRemindersConfig {
  const morningTime = parseHhMm(raw?.morning?.time, DEFAULT_DUA_REMINDERS.morning.time).normalized;
  const eveningTime = parseHhMm(raw?.evening?.time, DEFAULT_DUA_REMINDERS.evening.time).normalized;
  const nightTime = parseHhMm(raw?.night?.time, DEFAULT_DUA_REMINDERS.night.time).normalized;

  return {
    morning: {
      enabled: typeof raw?.morning?.enabled === 'boolean' ? raw.morning.enabled : true,
      time: morningTime,
    },
    evening: {
      enabled: typeof raw?.evening?.enabled === 'boolean' ? raw.evening.enabled : true,
      time: eveningTime,
    },
    night: {
      enabled: typeof raw?.night?.enabled === 'boolean' ? raw.night.enabled : true,
      time: nightTime,
    },
  };
}

export function extractScheduleSettingsFromPreferences(
  prefs?: Partial<UserPreferences> | null,
  enabledOverride?: boolean
): NotificationScheduleSettings {
  const n = prefs?.notifications;
  const perPrayer = prefs?.adhanSettings?.perPrayer;
  const enabled =
    typeof enabledOverride === 'boolean'
      ? enabledOverride
      : Boolean(n?.browserEnabled);

  return {
    enabled,
    prePrayerReminderEnabled:
      typeof n?.prePrayerReminderEnabled === 'boolean' ? n.prePrayerReminderEnabled : true,
    exactPrayerTimeEnabled:
      typeof n?.exactPrayerTimeEnabled === 'boolean' ? n.exactPrayerTimeEnabled : true,
    prayers: {
      fajr:
        typeof n?.fajr === 'boolean'
          ? n.fajr && (perPrayer?.fajr?.notificationEnabled ?? true)
          : perPrayer?.fajr?.notificationEnabled ?? true,
      dhuhr:
        typeof n?.dhuhr === 'boolean'
          ? n.dhuhr && (perPrayer?.dhuhr?.notificationEnabled ?? true)
          : perPrayer?.dhuhr?.notificationEnabled ?? true,
      asr:
        typeof n?.asr === 'boolean'
          ? n.asr && (perPrayer?.asr?.notificationEnabled ?? true)
          : perPrayer?.asr?.notificationEnabled ?? true,
      maghrib:
        typeof n?.maghrib === 'boolean'
          ? n.maghrib && (perPrayer?.maghrib?.notificationEnabled ?? true)
          : perPrayer?.maghrib?.notificationEnabled ?? true,
      isha:
        typeof n?.isha === 'boolean'
          ? n.isha && (perPrayer?.isha?.notificationEnabled ?? true)
          : perPrayer?.isha?.notificationEnabled ?? true,
    },
    duaReminders: normalizeDuaReminders(n?.duaReminders),
    ayatReminder: normalizeAyatReminderConfig(n?.ayatReminder),
    language:
      prefs?.language === 'bn' || prefs?.language === 'ar' || prefs?.language === 'en'
        ? prefs.language
        : 'en',
  };
}

export function normalizeScheduleSettings(
  raw?: Partial<NotificationScheduleSettings> | null
): NotificationScheduleSettings {
  const prayersRaw = raw?.prayers;
  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : true,
    prePrayerReminderEnabled:
      typeof raw?.prePrayerReminderEnabled === 'boolean' ? raw.prePrayerReminderEnabled : true,
    exactPrayerTimeEnabled:
      typeof raw?.exactPrayerTimeEnabled === 'boolean' ? raw.exactPrayerTimeEnabled : true,
    prayers: {
      fajr: typeof prayersRaw?.fajr === 'boolean' ? prayersRaw.fajr : true,
      dhuhr: typeof prayersRaw?.dhuhr === 'boolean' ? prayersRaw.dhuhr : true,
      asr: typeof prayersRaw?.asr === 'boolean' ? prayersRaw.asr : true,
      maghrib: typeof prayersRaw?.maghrib === 'boolean' ? prayersRaw.maghrib : true,
      isha: typeof prayersRaw?.isha === 'boolean' ? prayersRaw.isha : true,
    },
    duaReminders: normalizeDuaReminders(raw?.duaReminders),
    ...(raw?.ayatReminder ? { ayatReminder: normalizeAyatReminderConfig(raw.ayatReminder) } : {}),
    language:
      raw?.language === 'bn' || raw?.language === 'ar' || raw?.language === 'en'
        ? raw.language
        : 'en',
  };
}

function getZonedDateParts(
  utcMs: number,
  timeZone: string
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcMs));

  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  const rawHour = read('hour');
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: read('minute'),
    second: read('second'),
  };
}

/**
 * Converts a wall-clock local date+time in an IANA timezone into exact UTC epoch milliseconds.
 * Two-pass offset convergence handles DST transitions cleanly.
 */
export function zonedLocalDateTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  rawTimeZone: string
): number {
  const timeZone = isValidIanaTimezone(rawTimeZone) ? rawTimeZone : 'UTC';
  const desiredUtcWall = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  let guess = desiredUtcWall;
  for (let pass = 0; pass < 3; pass++) {
    const actual = getZonedDateParts(guess, timeZone);
    const actualUtcWall = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
      0
    );
    const diff = desiredUtcWall - actualUtcWall;
    if (diff === 0) {
      return guess;
    }
    guess += diff;
  }

  return guess;
}

function getCalendarIsoInTimezone(utcMs: number, timeZone: string): { year: number; month: number; day: number; isoDate: string } {
  const p = getZonedDateParts(utcMs, timeZone);
  return {
    year: p.year,
    month: p.month,
    day: p.day,
    isoDate: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
  };
}

function format12Hour(hour: number, minute: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function generateScheduleCandidates(params: {
  nowMs: number;
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  settings: NotificationScheduleSettings;
}): ScheduledPushCandidate[] {
  if (!params.settings.enabled) {
    return [];
  }

  const timezone = resolveLocationTimezone({
    ...params.location,
    timezone:
      params.location.timezone && isValidIanaTimezone(params.location.timezone)
        ? params.location.timezone
        : undefined,
  });

  const baseCal = getCalendarIsoInTimezone(params.nowMs, timezone);
  const dayOffsets = [-1, 0, 1];
  const candidates: ScheduledPushCandidate[] = [];
  const cityLabel = (params.location.city || '').trim();
  const areaLabel = (params.location.area || '').trim();
  const locText = areaLabel && cityLabel && areaLabel.toLowerCase() !== cityLabel.toLowerCase()
    ? `${areaLabel}, ${cityLabel}`
    : cityLabel || areaLabel;

  for (const offset of dayOffsets) {
    // Use local-noon anchor in the target timezone so day +/- 1 always matches local calendar date across DST
    const anchorLocalNoonMs = zonedLocalDateTimeToUtcMs(
      baseCal.year,
      baseCal.month,
      baseCal.day + offset,
      12,
      0,
      timezone
    );
    const dayCal = getCalendarIsoInTimezone(anchorLocalNoonMs, timezone);

    // 1. Prayer events for this local day
    if (params.settings.prePrayerReminderEnabled || params.settings.exactPrayerTimeEnabled) {
      const prayerSchedule = calculatePrayerTimes({
        location: { ...params.location, timezone },
        method: params.method,
        madhab: params.madhab,
        date: new Date(anchorLocalNoonMs),
      });

      for (const prayer of prayerSchedule.prayers) {
        if (prayer.key === 'sunrise') continue;
        const key = prayer.key as ObligatoryPrayerKey;
        if (!params.settings.prayers[key]) continue;

        const exactMs = new Date(prayer.timeIso).getTime();
        if (!Number.isFinite(exactMs)) continue;

        if (params.settings.prePrayerReminderEnabled) {
          const preMs = exactMs - 5 * 60_000;
          candidates.push({
            dedupeKey: `${dayCal.isoDate}:${key}:prayer_pre5`,
            localDate: dayCal.isoDate,
            itemKey: key,
            eventType: 'prayer_pre5',
            targetMs: preMs,
            title: `${prayer.name} Prayer in 5 Minutes`,
            body: `${prayer.name} prayer begins in 5 minutes. Prepare for Salah.${locText ? ` (${prayer.formattedTime} · ${locText})` : ` (${prayer.formattedTime})`}`,
            tag: `noor-prayer-pre5-${key}-${dayCal.isoDate}`,
            urlPath: '?tab=tools&tool=prayer-times',
            category: 'prayer',
            prayerKey: key,
            formattedTime: prayer.formattedTime,
          });
        }

        if (params.settings.exactPrayerTimeEnabled) {
          candidates.push({
            dedupeKey: `${dayCal.isoDate}:${key}:prayer_exact`,
            localDate: dayCal.isoDate,
            itemKey: key,
            eventType: 'prayer_exact',
            targetMs: exactMs,
            title: `${prayer.name} Prayer Time (${prayer.formattedTime})`,
            body: `It is now time for ${prayer.name} Salah.${locText ? ` · ${locText}` : ''}`,
            tag: `noor-prayer-exact-${key}-${dayCal.isoDate}`,
            urlPath: '?tab=tools&tool=prayer-times',
            category: 'prayer',
            prayerKey: key,
            formattedTime: prayer.formattedTime,
          });
        }
      }
    }

    // 2. Daily Dua reminders for this local day
    const duaDefs: Array<{
      slot: DuaReminderSlotKey;
      categoryQuery: 'Morning' | 'Evening' | 'Sleep';
      title: string;
      body: string;
      fallbackTime: string;
    }> = [
      {
        slot: 'morning',
        categoryQuery: 'Morning',
        title: 'Morning Adhkar & Dua Reminder',
        body: 'Begin your morning with remembrance of Allah. Tap to open Morning Duas.',
        fallbackTime: DEFAULT_DUA_REMINDERS.morning.time,
      },
      {
        slot: 'evening',
        categoryQuery: 'Evening',
        title: 'Evening Adhkar & Dua Reminder',
        body: 'Take a peaceful moment for your Evening Duas and protection adhkar.',
        fallbackTime: DEFAULT_DUA_REMINDERS.evening.time,
      },
      {
        slot: 'night',
        categoryQuery: 'Sleep',
        title: 'Night & Sleep Dua Reminder',
        body: 'Recite your bedtime Duas before sleeping tonight. Tap to open Sleep Duas.',
        fallbackTime: DEFAULT_DUA_REMINDERS.night.time,
      },
    ];

    for (const def of duaDefs) {
      const slotCfg = params.settings.duaReminders[def.slot];
      if (!slotCfg?.enabled) continue;
      const parsed = parseHhMm(slotCfg.time, def.fallbackTime);
      const targetMs = zonedLocalDateTimeToUtcMs(
        dayCal.year,
        dayCal.month,
        dayCal.day,
        parsed.hour,
        parsed.minute,
        timezone
      );
      candidates.push({
        dedupeKey: `${dayCal.isoDate}:dua_${def.slot}:dua`,
        localDate: dayCal.isoDate,
        itemKey: `dua_${def.slot}`,
        eventType: 'dua',
        targetMs,
        title: def.title,
        body: def.body,
        tag: `noor-dua-${def.slot}-${dayCal.isoDate}`,
        urlPath: `?tab=tools&tool=dua&category=${def.categoryQuery}`,
        category: 'dua',
        duaSlot: def.slot,
        formattedTime: format12Hour(parsed.hour, parsed.minute),
      });
    }

    // Optional Ayat of the Day reminder (opt-in once client syncs ayatReminder settings)
    const ayatCfg = params.settings.ayatReminder
      ? normalizeAyatReminderConfig(params.settings.ayatReminder)
      : null;
    if (ayatCfg && ayatCfg.enabled) {
      const parsedAyat = parseHhMm(ayatCfg.time, '08:30');
      const weekday = new Date(Date.UTC(dayCal.year, dayCal.month - 1, dayCal.day, 12, 0, 0)).getUTCDay();
      if (
        isAyatScheduledForWeekday(weekday, ayatCfg) &&
        !isMinuteWithinQuietHours(parsedAyat.hour, parsedAyat.minute, ayatCfg)
      ) {
        const targetMs = zonedLocalDateTimeToUtcMs(
          dayCal.year,
          dayCal.month,
          dayCal.day,
          parsedAyat.hour,
          parsedAyat.minute,
          timezone
        );
        const effLang: AppLanguage =
          ayatCfg.language && ayatCfg.language !== 'app'
            ? ayatCfg.language
            : params.settings.language ?? 'en';
        const verse = selectAyatForDateKey(dayCal.isoDate);
        const payload = buildAyatNotificationPayload(verse, effLang, dayCal.isoDate);
        candidates.push({
          dedupeKey: `${dayCal.isoDate}:ayat_of_day:ayat`,
          localDate: dayCal.isoDate,
          itemKey: 'ayat_of_day',
          eventType: 'ayat',
          targetMs,
          title: payload.title,
          body: payload.body,
          tag: payload.tag,
          urlPath: payload.url,
          category: 'ayat',
          surahNumber: payload.surahNumber,
          ayahNumber: payload.ayahNumber,
          verseId: payload.verseId,
          formattedTime: format12Hour(parsedAyat.hour, parsedAyat.minute),
        });
      }
    }
  }

  candidates.sort((a, b) => a.targetMs - b.targetMs);
  return candidates;
}

export function evaluateDueAndNextEvent(params: {
  nowMs: number;
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  settings: NotificationScheduleSettings;
  sentDedupeKeys?: Set<string>;
  lookbackMs?: number;
  lookaheadMs?: number;
}): {
  dueEvents: ScheduledPushCandidate[];
  nextDueAtMs: number;
  upcomingPreview: Array<{
    dedupeKey: string;
    title: string;
    category: 'prayer' | 'dua' | 'ayat';
    formattedTime: string;
    targetIso: string;
    targetMs: number;
  }>;
} {
  const sent = params.sentDedupeKeys ?? new Set<string>();
  const lookbackMs = params.lookbackMs ?? PUSH_DUE_LOOKBACK_MS;
  const lookaheadMs = params.lookaheadMs ?? PUSH_DUE_LOOKAHEAD_MS;

  const candidates = generateScheduleCandidates({
    nowMs: params.nowMs,
    location: params.location,
    method: params.method,
    madhab: params.madhab,
    settings: params.settings,
  });

  const dueEvents: ScheduledPushCandidate[] = [];
  let nextDueAtMs = 0;
  const upcomingPreview: Array<{
    dedupeKey: string;
    title: string;
    category: 'prayer' | 'dua' | 'ayat';
    formattedTime: string;
    targetIso: string;
    targetMs: number;
  }> = [];

  for (const c of candidates) {
    if (sent.has(c.dedupeKey)) {
      continue;
    }
    if (c.targetMs >= params.nowMs - lookbackMs && c.targetMs <= params.nowMs + lookaheadMs) {
      dueEvents.push(c);
      continue;
    }
    if (c.targetMs > params.nowMs + lookaheadMs) {
      if (nextDueAtMs === 0 || c.targetMs < nextDueAtMs) {
        nextDueAtMs = c.targetMs;
      }
      if (upcomingPreview.length < 8) {
        upcomingPreview.push({
          dedupeKey: c.dedupeKey,
          title: c.title,
          category: c.category,
          formattedTime: c.formattedTime,
          targetIso: new Date(c.targetMs).toISOString(),
          targetMs: c.targetMs,
        });
      }
    }
  }

  return {
    dueEvents,
    nextDueAtMs,
    upcomingPreview,
  };
}

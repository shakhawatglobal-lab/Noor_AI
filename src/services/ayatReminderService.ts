import {
  buildAyatNotificationPayload,
  getVerifiedAyatById,
  isAyatScheduledForWeekday,
  isMinuteWithinQuietHours,
  normalizeAyatReminderConfig,
  selectNextNonRepeatingAyat,
  type BuiltAyatNotificationPayload,
  type VerifiedAyatEntry,
} from '../data/ayatOfTheDay';
import type { AppLanguage, AyatReminderConfig, UserPreferences } from '../types/noor';
import {
  cancelNativeAyatAlarms,
  canUseNativeNotificationPlugin,
  getNotificationPermissionState,
  scheduleNativeAyatAlarms,
  showNativeAyatNotificationNow,
  showNotificationViaServiceWorker,
  type NativeAyatAlarmItem,
} from './prayerNotifications';

const AYAT_STATE_STORAGE_KEY = 'qalb_ayat_reminder_state_v1';
const AYAT_NOTIFIED_DEDUPE_KEY = 'qalb_ayat_notified_dates_v1';
const NATIVE_ALARM_BASE_ID = 40100;
const NATIVE_SCHEDULE_HORIZON = 14;

interface StoredAyatRotationState {
  lastDateKey?: string;
  selectedVerseId?: string;
  recentIds: string[];
}

const sessionNotifiedDates = new Set<string>();

function readRotationState(): StoredAyatRotationState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { recentIds: [] };
  }
  try {
    const raw = window.localStorage.getItem(AYAT_STATE_STORAGE_KEY);
    if (!raw) return { recentIds: [] };
    const parsed = JSON.parse(raw) as Partial<StoredAyatRotationState>;
    return {
      lastDateKey: typeof parsed.lastDateKey === 'string' ? parsed.lastDateKey : undefined,
      selectedVerseId:
        typeof parsed.selectedVerseId === 'string' ? parsed.selectedVerseId : undefined,
      recentIds: Array.isArray(parsed.recentIds)
        ? parsed.recentIds.filter((id): id is string => typeof id === 'string').slice(-32)
        : [],
    };
  } catch {
    return { recentIds: [] };
  }
}

function writeRotationState(next: StoredAyatRotationState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      AYAT_STATE_STORAGE_KEY,
      JSON.stringify({
        lastDateKey: next.lastDateKey,
        selectedVerseId: next.selectedVerseId,
        recentIds: next.recentIds.slice(-32),
      })
    );
  } catch {
    // ignore quota errors
  }
}

function loadNotifiedDates(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set();
  try {
    const raw = window.localStorage.getItem(AYAT_NOTIFIED_DEDUPE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function wasAyatNotifiedForDate(dateKey: string): boolean {
  return sessionNotifiedDates.has(dateKey) || loadNotifiedDates().has(dateKey);
}

function markAyatNotifiedForDate(dateKey: string): void {
  sessionNotifiedDates.add(dateKey);
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const list = Array.from(loadNotifiedDates());
    if (!list.includes(dateKey)) list.push(dateKey);
    window.localStorage.setItem(AYAT_NOTIFIED_DEDUPE_KEY, JSON.stringify(list.slice(-60)));
  } catch {
    // ignore storage errors
  }
}

function resolveEffectiveLanguage(
  config: AyatReminderConfig,
  appLanguage: AppLanguage
): AppLanguage {
  return config.language && config.language !== 'app' ? config.language : appLanguage;
}

function getSafeTimezone(preferredTimezone?: string): string {
  if (preferredTimezone) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: preferredTimezone }).format(new Date());
      return preferredTimezone;
    } catch {
      // fall through to device timezone
    }
  }
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function getZonedDateParts(utcMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
  dateKey: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcMs));
  const read = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const year = Number(read('year'));
  const month = Number(read('month'));
  const day = Number(read('day'));
  const rawHour = Number(read('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(read('minute'));
  const wdMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = wdMap[read('weekday')] ?? new Date(utcMs).getDay();
  return {
    year,
    month,
    day,
    weekday,
    hour,
    minute,
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

function zonedLocalToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): number {
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = desired;
  for (let pass = 0; pass < 3; pass++) {
    const actual = getZonedDateParts(guess, timeZone);
    const actualUtcWall = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      0,
      0
    );
    const diff = desired - actualUtcWall;
    if (diff === 0) return guess;
    guess += diff;
  }
  return guess;
}

/**
 * Returns the persisted Ayat of the Day for `dateKey`, choosing a non-repeating
 * authentic verse and persisting its ID so notification taps match the exact verse.
 */
export function getOrSelectAyatForDate(dateKey: string): VerifiedAyatEntry {
  const state = readRotationState();
  if (state.lastDateKey === dateKey && state.selectedVerseId) {
    const existing = getVerifiedAyatById(state.selectedVerseId);
    if (existing) return existing;
  }
  const picked = selectNextNonRepeatingAyat(state.recentIds, dateKey);
  const nextRecent = [...state.recentIds.filter((id) => id !== picked.id), picked.id].slice(-32);
  writeRotationState({
    lastDateKey: dateKey,
    selectedVerseId: picked.id,
    recentIds: nextRecent,
  });
  return picked;
}

export function buildUpcomingAyatScheduleItems(params: {
  preferences: UserPreferences;
  nowMs?: number;
  maxItems?: number;
}): Array<BuiltAyatNotificationPayload & { triggerAtMs: number; dateKey: string; alarmId: number }> {
  const config = normalizeAyatReminderConfig(params.preferences.notifications.ayatReminder);
  if (!config.enabled) return [];

  const [hour, minute] = config.time.split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return [];
  if (isMinuteWithinQuietHours(hour, minute, config)) return [];

  const timeZone = getSafeTimezone(params.preferences.location.timezone);
  const lang = resolveEffectiveLanguage(config, params.preferences.language);
  const nowMs = params.nowMs ?? Date.now();
  const maxItems = params.maxItems ?? NATIVE_SCHEDULE_HORIZON;
  const baseParts = getZonedDateParts(nowMs, timeZone);

  const rotation = readRotationState();
  const simulatedRecent = [...rotation.recentIds];
  const results: Array<
    BuiltAyatNotificationPayload & { triggerAtMs: number; dateKey: string; alarmId: number }
  > = [];

  for (let offset = 0; offset < 45 && results.length < maxItems; offset++) {
    const anchorNoonMs = zonedLocalToUtcMs(
      baseParts.year,
      baseParts.month,
      baseParts.day + offset,
      12,
      0,
      timeZone
    );
    const dayParts = getZonedDateParts(anchorNoonMs, timeZone);
    if (!isAyatScheduledForWeekday(dayParts.weekday, config)) continue;

    const triggerAtMs = zonedLocalToUtcMs(
      dayParts.year,
      dayParts.month,
      dayParts.day,
      hour,
      minute,
      timeZone
    );
    if (triggerAtMs <= nowMs + 10_000) continue;
    if (wasAyatNotifiedForDate(dayParts.dateKey)) continue;

    const entry =
      offset === 0 && rotation.lastDateKey === dayParts.dateKey && rotation.selectedVerseId
        ? getVerifiedAyatById(rotation.selectedVerseId) ??
          selectNextNonRepeatingAyat(simulatedRecent, dayParts.dateKey)
        : selectNextNonRepeatingAyat(simulatedRecent, dayParts.dateKey);

    simulatedRecent.push(entry.id);
    if (offset === 0 && rotation.lastDateKey !== dayParts.dateKey) {
      writeRotationState({
        lastDateKey: dayParts.dateKey,
        selectedVerseId: entry.id,
        recentIds: simulatedRecent.slice(-32),
      });
    }

    const payload = buildAyatNotificationPayload(entry, lang, dayParts.dateKey);
    results.push({
      ...payload,
      triggerAtMs,
      dateKey: dayParts.dateKey,
      alarmId: NATIVE_ALARM_BASE_ID + results.length,
    });
  }

  return results;
}

/**
 * Schedules Ayat of the Day notifications using:
 * 1) Native Android AlarmManager alarms (via QalbNotificationPlugin) when running in Capacitor Android APK,
 * 2) Deduplicated foreground/ServiceWorker timer on web/PWA (while closed-app PWA delivery uses Web Push).
 * Never interferes with prayer times, Adhan, or Dua schedules.
 */
export function scheduleAyatOfTheDayReminders(params: {
  preferences: UserPreferences;
}): {
  scheduledCount: number;
  nextAtMs: number | null;
  mode: 'native' | 'web' | 'off';
  cleanup: () => void;
} {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  const cleanup = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  if (typeof window === 'undefined') {
    return { scheduledCount: 0, nextAtMs: null, mode: 'off', cleanup };
  }

  const config = normalizeAyatReminderConfig(params.preferences.notifications.ayatReminder);
  const isNative = canUseNativeNotificationPlugin();
  const permission = getNotificationPermissionState();

  if (!config.enabled || permission !== 'granted') {
    if (isNative) {
      void cancelNativeAyatAlarms();
    }
    return { scheduledCount: 0, nextAtMs: null, mode: 'off', cleanup };
  }

  const upcoming = buildUpcomingAyatScheduleItems({
    preferences: params.preferences,
    maxItems: isNative ? NATIVE_SCHEDULE_HORIZON : 2,
  });

  if (upcoming.length === 0) {
    if (isNative) {
      void cancelNativeAyatAlarms();
    }
    return { scheduledCount: 0, nextAtMs: null, mode: isNative ? 'native' : 'web', cleanup };
  }

  if (isNative) {
    const alarms: NativeAyatAlarmItem[] = upcoming.map((item) => ({
      id: item.alarmId,
      triggerAtMs: item.triggerAtMs,
      title: item.title,
      body: item.body,
      deepLink: item.deepLink,
      verseId: item.verseId,
      surahNumber: item.surahNumber,
      ayahNumber: item.ayahNumber,
    }));
    void scheduleNativeAyatAlarms(alarms);
    return {
      scheduledCount: alarms.length,
      nextAtMs: upcoming[0].triggerAtMs,
      mode: 'native',
      cleanup,
    };
  }

  // Web / PWA foreground timer (up to 24h; Web Push handles closed-app delivery on supported PWAs)
  const nextItem = upcoming[0];
  const delayMs = nextItem.triggerAtMs - Date.now();
  const MAX_WEB_TIMER_MS = 24 * 60 * 60 * 1000;
  if (delayMs > 0 && delayMs <= MAX_WEB_TIMER_MS) {
    timerId = setTimeout(() => {
      if (wasAyatNotifiedForDate(nextItem.dateKey)) return;
      markAyatNotifiedForDate(nextItem.dateKey);
      void showNotificationViaServiceWorker({
        title: nextItem.title,
        body: nextItem.body,
        tag: nextItem.tag,
        url: nextItem.url,
        category: 'ayat',
        surahNumber: nextItem.surahNumber,
        ayahNumber: nextItem.ayahNumber,
        verseId: nextItem.verseId,
      });
    }, delayMs);
    return {
      scheduledCount: 1,
      nextAtMs: nextItem.triggerAtMs,
      mode: 'web',
      cleanup,
    };
  }

  return {
    scheduledCount: upcoming.length,
    nextAtMs: nextItem.triggerAtMs,
    mode: 'web',
    cleanup,
  };
}

/**
 * Triggers an immediate Ayat of the Day preview notification using the exact same
 * authentic verse payload and deep link that scheduled reminders use.
 */
export async function sendAyatReminderPreviewNotification(
  preferences: UserPreferences
): Promise<{ ok: boolean; payload: BuiltAyatNotificationPayload; reason?: string }> {
  const config = normalizeAyatReminderConfig(preferences.notifications.ayatReminder);
  const lang = resolveEffectiveLanguage(config, preferences.language);
  const timeZone = getSafeTimezone(preferences.location.timezone);
  const todayKey = getZonedDateParts(Date.now(), timeZone).dateKey;
  const entry = getOrSelectAyatForDate(todayKey);
  const payload = buildAyatNotificationPayload(entry, lang, `preview-${Date.now()}`);

  const permission = getNotificationPermissionState();
  if (permission !== 'granted') {
    return { ok: false, payload, reason: 'permission_required' };
  }

  if (canUseNativeNotificationPlugin()) {
    const shown = await showNativeAyatNotificationNow({
      title: payload.title,
      body: payload.body,
      deepLink: payload.deepLink,
      verseId: payload.verseId,
      surahNumber: payload.surahNumber,
      ayahNumber: payload.ayahNumber,
    });
    return { ok: shown, payload, ...(shown ? {} : { reason: 'native_show_failed' }) };
  }

  const shown = await showNotificationViaServiceWorker({
    title: payload.title,
    body: payload.body,
    tag: payload.tag,
    url: payload.url,
    category: 'ayat',
    surahNumber: payload.surahNumber,
    ayahNumber: payload.ayahNumber,
    verseId: payload.verseId,
  });
  return { ok: shown, payload, ...(shown ? {} : { reason: 'sw_show_failed' }) };
}

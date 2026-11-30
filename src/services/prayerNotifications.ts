import {
  DEFAULT_ADHAN_TRACK_ID,
  getAdhanTrackById,
  normalizeAdhanSettings,
} from '../data/adhanCatalog';
import type {
  AdhanSettings,
  ObligatoryPrayerKey,
  PrayerTimesResponse,
  UserPreferences,
} from '../types/noor';
import { adhanPlayer } from './adhanPlayer';

export type BrowserNotificationSupport =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

const DEDUPE_STORAGE_KEY = 'noor_notified_prayers_v1';
const sessionTriggeredKeys = new Set<string>();

export const NOTIFICATION_PLATFORM_LIMITATION =
  'Browser platform reality: Full Adhan audio and timers run reliably while Noor AI is open. Standard web tabs may be suspended by iOS/Android when minimized or screen-locked, and closed apps cannot trigger Adhan alarms without a native mobile alarm or Web Push server.';

export function getNotificationPermissionState(): BrowserNotificationSupport {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestPrayerNotificationPermission(): Promise<BrowserNotificationSupport> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

export function playGentleAdhanChime(volume = 85, muted = false): void {
  if (typeof window === 'undefined' || muted || volume <= 0) return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const notes = [392.0, 493.88, 587.33]; // Gentle G4-B4-D5 harmonic chime
    const start = ctx.currentTime + 0.03;
    const peakGain = Math.max(0.005, Math.min(0.14, (volume / 100) * 0.1));

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start + idx * 0.22);

      gain.gain.setValueAtTime(0.0001, start + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + idx * 0.22 + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + idx * 0.22);
      osc.stop(start + idx * 0.22 + 0.9);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2200);
  } catch {
    // Autoplay policy may block WebAudio until user interacts
  }
}

function getNotifiedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(DEDUPE_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function markNotified(dedupeKey: string): void {
  sessionTriggeredKeys.add(dedupeKey);
  try {
    const next = Array.from(getNotifiedSet());
    if (!next.includes(dedupeKey)) {
      next.push(dedupeKey);
    }
    localStorage.setItem(DEDUPE_STORAGE_KEY, JSON.stringify(next.slice(-40)));
  } catch {
    // ignore storage quota restrictions
  }
}

function wasNotified(dedupeKey: string): boolean {
  return sessionTriggeredKeys.has(dedupeKey) || getNotifiedSet().has(dedupeKey);
}

export interface ScheduledNotificationsResult {
  scheduledCount: number;
  scheduledAdhanCount: number;
  cleanup: () => void;
}

export function triggerPrayerAudioAndNotification(params: {
  prayerName: string;
  prayerKey: ObligatoryPrayerKey;
  formattedTime: string;
  city: string;
  method: string;
  madhab: string;
  locationDate: string;
  sendBrowserNotification: boolean;
  adhanEnabledForPrayer: boolean;
  adhanSettings: AdhanSettings;
  kind?: 'prayer' | 'test';
}): void {
  if (params.sendBrowserNotification && getNotificationPermissionState() === 'granted') {
    try {
      new Notification(`${params.prayerName} Prayer Time (${params.formattedTime})`, {
        body: `${params.city} · ${params.method} (${params.madhab === 'Hanafi' ? 'Hanafi Asr' : 'Standard Asr'})`,
        tag: `noor-prayer-${params.prayerKey}-${params.locationDate}`,
      });
    } catch {
      // Notification construction may fail in restricted contexts
    }
  }

  if (!params.adhanSettings.globalEnabled || !params.adhanEnabledForPrayer) {
    return;
  }

  if (params.adhanSettings.playbackMode === 'silent') {
    return;
  }

  if (params.adhanSettings.playbackMode === 'chime') {
    playGentleAdhanChime(params.adhanSettings.volume, params.adhanSettings.muted);
    return;
  }

  // Full Adhan playback
  const perPrayerTrackId = params.adhanSettings.perPrayer[params.prayerKey]?.adhanTrackId;
  const resolvedId =
    perPrayerTrackId && perPrayerTrackId !== 'default'
      ? perPrayerTrackId
      : params.adhanSettings.defaultTrackId;
  const track = getAdhanTrackById(resolvedId);
  const fallbackTrack = getAdhanTrackById(DEFAULT_ADHAN_TRACK_ID);

  void adhanPlayer.playTrack({
    track,
    volume: params.adhanSettings.volume,
    muted: params.adhanSettings.muted,
    contextLabel: `${params.prayerName} Adhan · ${params.formattedTime} (${params.city})`,
    kind: params.kind ?? 'prayer',
    fallbackTrack,
  });
}

export function schedulePrayerNotifications(
  prayerTimes: PrayerTimesResponse | null,
  notifications: UserPreferences['notifications'],
  rawAdhanSettings?: AdhanSettings
): ScheduledNotificationsResult {
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  const cleanup = () => {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers.length = 0;
  };

  if (!prayerTimes) {
    return { scheduledCount: 0, scheduledAdhanCount: 0, cleanup };
  }

  const adhanSettings = normalizeAdhanSettings(rawAdhanSettings, notifications);
  const permissionGranted = getNotificationPermissionState() === 'granted';
  const browserAlertsOn = Boolean(notifications.browserEnabled) && permissionGranted;

  const nowMs = Date.now();
  let scheduledCount = 0;
  let scheduledAdhanCount = 0;

  for (const prayer of prayerTimes.prayers) {
    if (prayer.key === 'sunrise') continue;
    const key = prayer.key as ObligatoryPrayerKey;
    const perPrayer = adhanSettings.perPrayer[key];

    const wantsNotif = browserAlertsOn && Boolean(notifications[key]) && perPrayer.notificationEnabled;
    const wantsAdhan =
      adhanSettings.globalEnabled &&
      perPrayer.adhanEnabled &&
      adhanSettings.playbackMode !== 'silent';

    if (!wantsNotif && !wantsAdhan) continue;

    const targetMs = new Date(prayer.timeIso).getTime();
    const delayMs = targetMs - nowMs;

    // Optional pre-prayer reminder notification (only when browser alerts are enabled)
    if (wantsNotif && perPrayer.reminderMinutesBefore > 0) {
      const reminderDelayMs = delayMs - perPrayer.reminderMinutesBefore * 60_000;
      const reminderKey = `${prayerTimes.locationDate}:${key}:pre${perPrayer.reminderMinutesBefore}:${prayer.timeIso}`;
      if (
        Number.isFinite(reminderDelayMs) &&
        reminderDelayMs > 0 &&
        reminderDelayMs <= 24 * 60 * 60 * 1000 &&
        !wasNotified(reminderKey)
      ) {
        const remTimer = setTimeout(() => {
          if (wasNotified(reminderKey)) return;
          markNotified(reminderKey);
          try {
            new Notification(
              `${prayer.name} in ${perPrayer.reminderMinutesBefore} min (${prayer.formattedTime})`,
              {
                body: `${prayerTimes.location.city} · Upcoming obligatory prayer`,
                tag: `noor-reminder-${key}-${prayerTimes.locationDate}`,
              }
            );
          } catch {
            // ignore
          }
        }, reminderDelayMs);
        timers.push(remTimer);
      }
    }

    if (!Number.isFinite(delayMs) || delayMs <= 0 || delayMs > 24 * 60 * 60 * 1000) {
      continue;
    }

    const dedupeKey = `${prayerTimes.locationDate}:${key}:${prayer.timeIso}`;
    if (wasNotified(dedupeKey)) {
      continue;
    }

    if (wantsNotif) scheduledCount++;
    if (wantsAdhan) scheduledAdhanCount++;

    const timerId = setTimeout(() => {
      if (wasNotified(dedupeKey)) return;
      markNotified(dedupeKey);

      triggerPrayerAudioAndNotification({
        prayerName: prayer.name,
        prayerKey: key,
        formattedTime: prayer.formattedTime,
        city: prayerTimes.location.city,
        method: prayerTimes.method,
        madhab: prayerTimes.madhab,
        locationDate: prayerTimes.locationDate,
        sendBrowserNotification: wantsNotif,
        adhanEnabledForPrayer: wantsAdhan,
        adhanSettings,
        kind: 'prayer',
      });
    }, delayMs);

    timers.push(timerId);
  }

  return { scheduledCount, scheduledAdhanCount, cleanup };
}

export function previewGentleChime(volume = 85, muted = false): void {
  playGentleAdhanChime(volume, muted);
}

export function resetNotificationDedupeForTests(): void {
  sessionTriggeredKeys.clear();
  try {
    localStorage.removeItem(DEDUPE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

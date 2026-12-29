import { Capacitor, registerPlugin } from '@capacitor/core';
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
import { getActiveServiceWorkerRegistration, isNativeCapacitorApp } from './pwa';

export type BrowserNotificationSupport =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

interface QalbNotificationNativeStatus {
  permission?: string;
  areNotificationsEnabled?: boolean;
  canOpenSettings?: boolean;
  sdkInt?: number;
  inFlight?: boolean;
}

export interface NativeAyatAlarmItem {
  id: number;
  triggerAtMs: number;
  title: string;
  body: string;
  deepLink: string;
  verseId: string;
  surahNumber: number;
  ayahNumber: number;
}

interface QalbNotificationNativePlugin {
  checkPermission(): Promise<QalbNotificationNativeStatus>;
  requestPermission(): Promise<QalbNotificationNativeStatus>;
  openNotificationSettings(): Promise<{ opened?: boolean }>;
  scheduleAyatReminders?(options: { alarms: NativeAyatAlarmItem[] }): Promise<{
    ok?: boolean;
    scheduledCount?: number;
  }>;
  cancelAyatReminders?(): Promise<{ ok?: boolean }>;
  showAyatNotificationNow?(options: {
    title: string;
    body: string;
    deepLink: string;
    verseId: string;
    surahNumber: number;
    ayahNumber: number;
  }): Promise<{ ok?: boolean; shown?: boolean }>;
}

const QalbNotificationNative = registerPlugin<QalbNotificationNativePlugin>('QalbNotification');

export async function scheduleNativeAyatAlarms(
  alarms: NativeAyatAlarmItem[]
): Promise<{ ok: boolean; scheduledCount: number }> {
  if (!canUseNativeNotificationPlugin()) return { ok: false, scheduledCount: 0 };
  if (typeof QalbNotificationNative.scheduleAyatReminders !== 'function') {
    return { ok: false, scheduledCount: 0 };
  }
  try {
    const res = await QalbNotificationNative.scheduleAyatReminders({ alarms });
    return {
      ok: Boolean(res?.ok !== false),
      scheduledCount: typeof res?.scheduledCount === 'number' ? res.scheduledCount : alarms.length,
    };
  } catch {
    return { ok: false, scheduledCount: 0 };
  }
}

export async function cancelNativeAyatAlarms(): Promise<boolean> {
  if (!canUseNativeNotificationPlugin()) return false;
  if (typeof QalbNotificationNative.cancelAyatReminders !== 'function') return false;
  try {
    const res = await QalbNotificationNative.cancelAyatReminders();
    return Boolean(res?.ok !== false);
  } catch {
    return false;
  }
}

export async function showNativeAyatNotificationNow(params: {
  title: string;
  body: string;
  deepLink: string;
  verseId: string;
  surahNumber: number;
  ayahNumber: number;
}): Promise<boolean> {
  if (!canUseNativeNotificationPlugin()) return false;
  if (typeof QalbNotificationNative.showAyatNotificationNow !== 'function') return false;
  try {
    const res = await QalbNotificationNative.showAyatNotificationNow(params);
    return Boolean(res?.shown ?? res?.ok);
  } catch {
    return false;
  }
}

const DEDUPE_STORAGE_KEY = 'noor_notified_prayers_v1';
const sessionTriggeredKeys = new Set<string>();
let cachedNativePermission: BrowserNotificationSupport | null = null;
let inFlightPermissionRequest: Promise<BrowserNotificationSupport> | null = null;

export const NOTIFICATION_PLATFORM_LIMITATION =
  'On Android Chrome & Android installed PWA, background prayer & Dua notifications arrive even when QALB is closed via Web Push. On iPhone/iPad (iOS 16.4+), Web Push requires adding QALB to your Home Screen first (Share → Add to Home Screen) and opening it from the Home Screen icon. Full spoken Adhan audio playback is only allowed by mobile browsers while QALB is open.';

function normalizePermissionValue(value: unknown): BrowserNotificationSupport {
  if (value === 'granted' || value === 'denied' || value === 'default') {
    return value;
  }
  return 'unsupported';
}

export function canUseNativeNotificationPlugin(): boolean {
  if (typeof window === 'undefined' || !isNativeCapacitorApp()) return false;
  try {
    return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('QalbNotification');
  } catch {
    return false;
  }
}

export function canOpenDeviceNotificationSettings(): boolean {
  return canUseNativeNotificationPlugin();
}

export async function openDeviceNotificationSettings(): Promise<boolean> {
  if (!canUseNativeNotificationPlugin()) return false;
  try {
    const res = await QalbNotificationNative.openNotificationSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export function getNotificationPermissionState(): BrowserNotificationSupport {
  if (typeof window === 'undefined') return 'unsupported';
  if (canUseNativeNotificationPlugin()) {
    return cachedNativePermission ?? 'default';
  }
  if (isNativeCapacitorApp()) {
    // Older native Android APK without QalbNotification plugin: do not rely on unreliable WebView Notification API
    return 'unsupported';
  }
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  return normalizePermissionValue(Notification.permission);
}

export async function getRealNotificationPermissionState(): Promise<BrowserNotificationSupport> {
  if (typeof window === 'undefined') return 'unsupported';
  if (canUseNativeNotificationPlugin()) {
    try {
      const status = await QalbNotificationNative.checkPermission();
      const normalized = normalizePermissionValue(status?.permission);
      cachedNativePermission = normalized;
      return normalized;
    } catch {
      return cachedNativePermission ?? 'unsupported';
    }
  }
  if (isNativeCapacitorApp()) {
    return 'unsupported';
  }
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  return normalizePermissionValue(Notification.permission);
}

export function requestPrayerNotificationPermission(): Promise<BrowserNotificationSupport> {
  if (inFlightPermissionRequest) {
    return inFlightPermissionRequest;
  }

  if (typeof window === 'undefined') {
    return Promise.resolve('unsupported');
  }

  if (canUseNativeNotificationPlugin()) {
    const promise = (async (): Promise<BrowserNotificationSupport> => {
      try {
        const res = await QalbNotificationNative.requestPermission();
        const normalized = normalizePermissionValue(res?.permission);
        cachedNativePermission = normalized;
        return normalized;
      } catch {
        return getRealNotificationPermissionState();
      } finally {
        inFlightPermissionRequest = null;
      }
    })();
    inFlightPermissionRequest = promise;
    return promise;
  }

  if (isNativeCapacitorApp()) {
    return Promise.resolve('unsupported');
  }

  if (!('Notification' in window)) {
    return Promise.resolve('unsupported');
  }

  const current = normalizePermissionValue(Notification.permission);
  if (current === 'granted' || current === 'denied') {
    return Promise.resolve(current);
  }

  // Invoke Notification.requestPermission() synchronously to preserve user gesture activation
  const promise = new Promise<BrowserNotificationSupport>((resolve) => {
    let settled = false;
    const finish = (value: unknown) => {
      if (settled) return;
      settled = true;
      inFlightPermissionRequest = null;
      const normalized = normalizePermissionValue(value);
      resolve(normalized === 'unsupported' ? normalizePermissionValue(Notification.permission) : normalized);
    };

    try {
      const result = Notification.requestPermission((cbPermission) => {
        finish(cbPermission);
      });
      if (result && typeof result.then === 'function') {
        result.then(finish).catch(() => finish(Notification.permission));
      }
    } catch {
      finish(Notification.permission);
    }
  });

  inFlightPermissionRequest = promise;
  return promise;
}

export async function showNotificationViaServiceWorker(params: {
  title: string;
  body: string;
  tag: string;
  url?: string;
  category?: 'prayer' | 'dua' | 'ayat' | 'test';
  prayerKey?: ObligatoryPrayerKey;
  duaCategory?: 'Morning' | 'Evening' | 'Sleep';
  surahNumber?: number;
  ayahNumber?: number;
  verseId?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || getNotificationPermissionState() !== 'granted') {
    return false;
  }

  const base = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
  const iconUrl = `${base}pwa-192x192.png`;

  try {
    const reg = await getActiveServiceWorkerRegistration(2000);
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(params.title, {
        body: params.body,
        icon: iconUrl,
        badge: iconUrl,
        tag: params.tag,
        data: {
          url: params.url ?? '?tab=tools&tool=prayer-times',
          category: params.category ?? 'prayer',
          prayerKey: params.prayerKey,
          duaCategory: params.duaCategory,
          surahNumber: params.surahNumber,
          ayahNumber: params.ayahNumber,
          verseId: params.verseId,
        },
      });
      return true;
    }
  } catch {
    // Fall through to desktop Notification API if SW is unavailable
  }

  if ('Notification' in window) {
    try {
      new Notification(params.title, {
        body: params.body,
        icon: iconUrl,
        tag: params.tag,
      });
      return true;
    } catch {
      // Mobile browsers reject new Notification() without SW; caller handles false cleanly
    }
  }

  return false;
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
    void showNotificationViaServiceWorker({
      title: `${params.prayerName} Prayer Time (${params.formattedTime})`,
      body: `It is now time for ${params.prayerName} Salah. · ${params.city}`,
      tag: `noor-prayer-exact-${params.prayerKey}-${params.locationDate}`,
      url: '?tab=tools&tool=prayer-times',
      category: params.kind === 'test' ? 'test' : 'prayer',
      prayerKey: params.prayerKey,
    });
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
  const prePrayerOn =
    typeof notifications.prePrayerReminderEnabled === 'boolean'
      ? notifications.prePrayerReminderEnabled
      : true;
  const exactPrayerOn =
    typeof notifications.exactPrayerTimeEnabled === 'boolean'
      ? notifications.exactPrayerTimeEnabled
      : true;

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

    // 5-minute pre-prayer reminder (with ServiceWorker showNotification)
    const reminderMinutes = perPrayer.reminderMinutesBefore > 0 ? perPrayer.reminderMinutesBefore : 5;
    if (wantsNotif && prePrayerOn && reminderMinutes > 0) {
      const reminderDelayMs = delayMs - reminderMinutes * 60_000;
      const reminderKey = `${prayerTimes.locationDate}:${key}:pre${reminderMinutes}:${prayer.timeIso}`;
      if (
        Number.isFinite(reminderDelayMs) &&
        reminderDelayMs > 0 &&
        reminderDelayMs <= 24 * 60 * 60 * 1000 &&
        !wasNotified(reminderKey)
      ) {
        const remTimer = setTimeout(() => {
          if (wasNotified(reminderKey)) return;
          markNotified(reminderKey);
          void showNotificationViaServiceWorker({
            title: `${prayer.name} Prayer in ${reminderMinutes} Minutes`,
            body: `${prayer.name} prayer begins in ${reminderMinutes} minutes. Prepare for Salah. (${prayer.formattedTime} · ${prayerTimes.location.city})`,
            tag: `noor-prayer-pre5-${key}-${prayerTimes.locationDate}`,
            url: '?tab=tools&tool=prayer-times',
            category: 'prayer',
            prayerKey: key,
          });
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

    if (wantsNotif && exactPrayerOn) scheduledCount++;
    if (wantsAdhan) scheduledAdhanCount++;

    if (!exactPrayerOn && !wantsAdhan) {
      continue;
    }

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
        sendBrowserNotification: wantsNotif && exactPrayerOn,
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

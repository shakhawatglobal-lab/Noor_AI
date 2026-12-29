import { normalizeAyatReminderConfig } from '../data/ayatOfTheDay';
import type { UserPreferences } from '../types/noor';
import { api } from './api';
import {
  canOpenDeviceNotificationSettings,
  canUseNativeNotificationPlugin,
  getNotificationPermissionState,
  getRealNotificationPermissionState,
  requestPrayerNotificationPermission,
  showNotificationViaServiceWorker,
  type BrowserNotificationSupport,
} from './prayerNotifications';
import { getActiveServiceWorkerRegistration, isNativeCapacitorApp } from './pwa';

export interface PushPlatformDiagnostics {
  isIos: boolean;
  isAndroid: boolean;
  isNativeApp: boolean;
  isStandalone: boolean;
  iosVersion: number | null;
  supportsNotificationApi: boolean;
  supportsServiceWorker: boolean;
  supportsPushManager: boolean;
  canUseWebPush: boolean;
  canOpenSettings: boolean;
  permission: BrowserNotificationSupport;
  readinessCode:
    | 'ready'
    | 'native_ready'
    | 'native_unavailable'
    | 'ios_needs_home_screen'
    | 'ios_too_old'
    | 'unsupported_browser'
    | 'permission_denied';
}

export interface PushSubscriptionStatusView {
  serverConfigured: boolean;
  subscribed: boolean;
  currentEndpointRegistered: boolean;
  subscriptionCount: number;
  endpoint: string | null;
  timezone: string | null;
  nextDueAtMs: number;
  nextScheduledIso: string | null;
  lastSentAt: string | null;
  lastError: string | null;
  upcomingEvents: Array<{
    dedupeKey: string;
    title: string;
    category: 'prayer' | 'dua' | 'ayat';
    formattedTime: string;
    targetIso: string;
    targetMs: number;
  }>;
}

export const DEFAULT_CLIENT_DUA_REMINDERS = {
  morning: { enabled: true, time: '07:00' },
  evening: { enabled: true, time: '17:00' },
  night: { enabled: true, time: '21:00' },
};

function parseIosMajorMinorVersion(ua: string): number | null {
  const match = /OS (\d+)[_.](\d+)/i.exec(ua);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  if (!Number.isFinite(major)) return null;
  return Number(`${major}.${Number.isFinite(minor) ? minor : 0}`);
}

export function getPushPlatformDiagnostics(): PushPlatformDiagnostics {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIos: false,
      isAndroid: false,
      isNativeApp: false,
      isStandalone: false,
      iosVersion: null,
      supportsNotificationApi: false,
      supportsServiceWorker: false,
      supportsPushManager: false,
      canUseWebPush: false,
      canOpenSettings: false,
      permission: 'unsupported',
      readinessCode: 'unsupported_browser',
    };
  }

  const ua = navigator.userAgent || '';
  const isNativeApp = isNativeCapacitorApp();
  const hasNativePlugin = canUseNativeNotificationPlugin();
  const canOpenSettings = canOpenDeviceNotificationSettings();
  const isIos =
    (/iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  const isAndroid = /Android/i.test(ua);
  const isStandalone =
    isNativeApp ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const iosVersion = isIos ? parseIosMajorMinorVersion(ua) : null;

  const supportsNotificationApi = hasNativePlugin || (!isNativeApp && 'Notification' in window);
  const supportsServiceWorker = !isNativeApp && 'serviceWorker' in navigator;
  const supportsPushManager = !isNativeApp && 'PushManager' in window;
  const permission = getNotificationPermissionState();

  let readinessCode: PushPlatformDiagnostics['readinessCode'] = 'ready';
  if (isNativeApp) {
    if (!hasNativePlugin) {
      readinessCode = 'native_unavailable';
    } else if (permission === 'denied') {
      readinessCode = 'permission_denied';
    } else {
      readinessCode = 'native_ready';
    }
  } else if (isIos && !isStandalone) {
    readinessCode = 'ios_needs_home_screen';
  } else if (isIos && iosVersion !== null && iosVersion < 16.4) {
    readinessCode = 'ios_too_old';
  } else if (!supportsNotificationApi || !supportsServiceWorker || !supportsPushManager) {
    readinessCode = 'unsupported_browser';
  } else if (permission === 'denied') {
    readinessCode = 'permission_denied';
  }

  return {
    isIos,
    isAndroid,
    isNativeApp,
    isStandalone,
    iosVersion,
    supportsNotificationApi,
    supportsServiceWorker,
    supportsPushManager,
    canUseWebPush:
      !isNativeApp &&
      supportsNotificationApi &&
      supportsServiceWorker &&
      supportsPushManager &&
      (!isIos || isStandalone),
    canOpenSettings,
    permission,
    readinessCode,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function uint8ArrayToBase64Url(bytes: ArrayBuffer | null | undefined): string {
  if (!bytes) return '';
  const arr = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function buildPushScheduleSettingsPayload(preferences: UserPreferences) {
  const n = preferences.notifications;
  const perPrayer = preferences.adhanSettings?.perPrayer;
  const dua = n.duaReminders ?? DEFAULT_CLIENT_DUA_REMINDERS;
  return {
    enabled: Boolean(n.browserEnabled),
    prePrayerReminderEnabled:
      typeof n.prePrayerReminderEnabled === 'boolean' ? n.prePrayerReminderEnabled : true,
    exactPrayerTimeEnabled:
      typeof n.exactPrayerTimeEnabled === 'boolean' ? n.exactPrayerTimeEnabled : true,
    prayers: {
      fajr: Boolean(n.fajr) && (perPrayer?.fajr?.notificationEnabled ?? true),
      dhuhr: Boolean(n.dhuhr) && (perPrayer?.dhuhr?.notificationEnabled ?? true),
      asr: Boolean(n.asr) && (perPrayer?.asr?.notificationEnabled ?? true),
      maghrib: Boolean(n.maghrib) && (perPrayer?.maghrib?.notificationEnabled ?? true),
      isha: Boolean(n.isha) && (perPrayer?.isha?.notificationEnabled ?? true),
    },
    duaReminders: {
      morning: {
        enabled: dua.morning?.enabled ?? true,
        time: dua.morning?.time || '07:00',
      },
      evening: {
        enabled: dua.evening?.enabled ?? true,
        time: dua.evening?.time || '17:00',
      },
      night: {
        enabled: dua.night?.enabled ?? true,
        time: dua.night?.time || '21:00',
      },
    },
    ayatReminder: normalizeAyatReminderConfig(n.ayatReminder),
    language: preferences.language,
  };
}

export async function getBrowserPushSubscription(): Promise<PushSubscription | null> {
  try {
    const reg = await getActiveServiceWorkerRegistration(2000);
    if (!reg || !reg.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchPushNotificationStatus(): Promise<PushSubscriptionStatusView> {
  const browserSub = await getBrowserPushSubscription();
  const endpoint = browserSub?.endpoint ?? null;

  try {
    const [config, status] = await Promise.all([
      api.push.getConfig(),
      api.push.getStatus(endpoint),
    ]);
    return {
      serverConfigured: config.configured,
      subscribed: status.subscribed,
      currentEndpointRegistered: status.currentEndpointRegistered,
      subscriptionCount: status.subscriptionCount,
      endpoint,
      timezone: status.timezone,
      nextDueAtMs: status.nextDueAtMs,
      nextScheduledIso: status.nextScheduledIso,
      lastSentAt: status.lastSentAt,
      lastError: status.lastError,
      upcomingEvents: status.upcomingEvents ?? [],
    };
  } catch {
    return {
      serverConfigured: false,
      subscribed: false,
      currentEndpointRegistered: false,
      subscriptionCount: 0,
      endpoint,
      timezone: null,
      nextDueAtMs: 0,
      nextScheduledIso: null,
      lastSentAt: null,
      lastError: null,
      upcomingEvents: [],
    };
  }
}

export async function enableWebPushNotifications(preferences: UserPreferences): Promise<{
  permission: BrowserNotificationSupport;
  subscribedToServer: boolean;
  reason?: string;
  status?: PushSubscriptionStatusView;
}> {
  const diag = getPushPlatformDiagnostics();
  if (diag.readinessCode === 'ios_needs_home_screen') {
    return {
      permission: diag.permission,
      subscribedToServer: false,
      reason: 'ios_needs_home_screen',
    };
  }
  if (diag.readinessCode === 'ios_too_old') {
    return {
      permission: diag.permission,
      subscribedToServer: false,
      reason: 'ios_too_old',
    };
  }
  if (diag.readinessCode === 'native_unavailable') {
    return {
      permission: 'unsupported',
      subscribedToServer: false,
      reason: 'native_unavailable',
    };
  }

  const permission = await requestPrayerNotificationPermission();
  if (permission !== 'granted') {
    const resolvedReason =
      permission === 'denied'
        ? 'permission_denied'
        : permission === 'unsupported'
          ? diag.isNativeApp
            ? 'native_unavailable'
            : 'unsupported_browser'
          : 'permission_dismissed';
    return {
      permission,
      subscribedToServer: false,
      reason: resolvedReason,
    };
  }

  if (diag.isNativeApp) {
    return {
      permission,
      subscribedToServer: false,
      reason: 'native_no_background_scheduler',
    };
  }

  if (!diag.canUseWebPush) {
    return {
      permission,
      subscribedToServer: false,
      reason: 'push_manager_unsupported',
    };
  }

  const config = await api.push.getConfig().catch(() => null);
  if (!config || !config.configured || !config.publicKey) {
    return {
      permission,
      subscribedToServer: false,
      reason: 'vapid_unconfigured',
    };
  }

  const reg = await getActiveServiceWorkerRegistration(4000);
  if (!reg || !reg.pushManager) {
    return {
      permission,
      subscribedToServer: false,
      reason: 'service_worker_unavailable',
    };
  }

  try {
    const applicationServerKey = urlBase64ToUint8Array(config.publicKey);
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const p256dh = uint8ArrayToBase64Url(subscription.getKey('p256dh'));
    const auth = uint8ArrayToBase64Url(subscription.getKey('auth'));
    if (!subscription.endpoint || !p256dh || !auth) {
      return {
        permission,
        subscribedToServer: false,
        reason: 'missing_subscription_keys',
      };
    }

    const scheduleSettings = buildPushScheduleSettingsPayload({
      ...preferences,
      notifications: {
        ...preferences.notifications,
        browserEnabled: true,
      },
    });

    await api.push.subscribe({
      subscription: {
        endpoint: subscription.endpoint,
        keys: { p256dh, auth },
      },
      location: preferences.location,
      calculationMethod: preferences.calculationMethod,
      madhab: preferences.madhab,
      settings: scheduleSettings,
    });

    const status = await fetchPushNotificationStatus();
    return {
      permission,
      subscribedToServer: true,
      status,
    };
  } catch {
    return {
      permission,
      subscribedToServer: false,
      reason: 'push_subscribe_failed',
    };
  }
}

export async function disableWebPushNotifications(): Promise<void> {
  const browserSub = await getBrowserPushSubscription();
  const endpoint = browserSub?.endpoint;
  try {
    await api.push.unsubscribe(endpoint);
  } catch {
    // Allow local unsubscribe even if offline
  }
  if (browserSub) {
    try {
      await browserSub.unsubscribe();
    } catch {
      // ignore
    }
  }
}

export async function syncWebPushScheduleToServer(preferences: UserPreferences): Promise<boolean> {
  const browserSub = await getBrowserPushSubscription();
  if (!browserSub) return false;

  const settings = buildPushScheduleSettingsPayload(preferences);
  const p256dh = uint8ArrayToBase64Url(browserSub.getKey('p256dh'));
  const auth = uint8ArrayToBase64Url(browserSub.getKey('auth'));

  try {
    const res = await api.push.updateSettings({
      location: preferences.location,
      calculationMethod: preferences.calculationMethod,
      madhab: preferences.madhab,
      settings,
    });
    if (res.updatedCount === 0 && p256dh && auth) {
      await api.push.subscribe({
        subscription: {
          endpoint: browserSub.endpoint,
          keys: { p256dh, auth },
        },
        location: preferences.location,
        calculationMethod: preferences.calculationMethod,
        madhab: preferences.madhab,
        settings,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function sendTestPushOrLocalNotification(): Promise<{
  mode: 'web_push' | 'local_sw' | 'failed';
  message: string;
}> {
  const permission = await getRealNotificationPermissionState();
  if (permission !== 'granted') {
    return {
      mode: 'failed',
      message:
        permission === 'denied'
          ? 'Notifications are blocked. Enable them in your device settings.'
          : permission === 'unsupported'
            ? 'Notifications are not available on this device or browser yet.'
            : 'Notification permission is not granted yet. Tap Enable Notifications first.',
    };
  }

  const browserSub = await getBrowserPushSubscription();
  if (browserSub) {
    try {
      const serverRes = await api.push.sendTest(browserSub.endpoint);
      if (serverRes.ok && serverRes.sent > 0) {
        return {
          mode: 'web_push',
          message:
            'Test Web Push sent through the push service. Check your device notification shade.',
        };
      }
    } catch {
      // Fall back to direct Service Worker notification below
    }
  }

  const shown = await showNotificationViaServiceWorker({
    title: 'QALB — Notification Preview',
    body: 'Notifications are active on this device. Background closed-app push requires VAPID keys on the backend Worker.',
    tag: `noor-local-test-${Date.now()}`,
    url: '?tab=settings&section=notifications',
    category: 'test',
  });

  if (shown) {
    return {
      mode: 'local_sw',
      message:
        'Service Worker notification displayed locally. (Configure VAPID keys on the server for closed-app background delivery.)',
    };
  }

  return {
    mode: 'failed',
    message: 'Unable to display notification in this browser context.',
  };
}

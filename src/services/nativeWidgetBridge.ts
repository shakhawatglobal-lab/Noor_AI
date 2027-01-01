import { Capacitor, registerPlugin } from '@capacitor/core';
import type { MainTab, ToolId } from '../types/noor';
import {
  QALB_SHARED_STORAGE_KEY,
  type NativeWidgetSyncResult,
  type QalbPrayerWidgetPayload,
} from '../types/prayerWidget';
import { getWidgetPayloadFingerprint } from '../utils/prayerWidgetContract';
import { offlineDb } from './offlineDb';

export type PrayerWidgetVariant = 'small' | 'medium' | 'large';

export interface WidgetPromoState {
  isAndroid: boolean;
  supported: boolean;
  isPinSupported: boolean;
  hasWidget: boolean;
  addedFlag: boolean;
  installedVersionCode: number;
  installedVersionName: string;
  lastShownVersionCode: number;
  lastDismissedVersionCode: number;
  shouldShowPromo: boolean;
}

export interface RequestPinWidgetResult {
  requested: boolean;
  supported: boolean;
  confirmed: boolean;
  variant: PrayerWidgetVariant;
  reason: string;
}

export interface WidgetPinnedEventDetail {
  confirmed: boolean;
  variant: PrayerWidgetVariant;
}

export interface WidgetStatusChangedDetail {
  hasWidget: boolean;
}

export const OPEN_WIDGET_PROMO_EVENT = 'qalb:open-widget-promo';

interface QalbWidgetBridgeNativePlugin {
  syncPrayerData(options: {
    key: string;
    payloadJson: string;
    payload: QalbPrayerWidgetPayload;
  }): Promise<{ ok: boolean; syncedAt?: string; platform?: string }>;
  reloadTimelines(): Promise<{ ok: boolean }>;
  consumePendingDeepLink(): Promise<{ url?: string | null }>;
  consumePendingOAuthCallback(): Promise<{ url?: string | null }>;
  openExternalUrl(options: { url: string }): Promise<{ ok: boolean; method?: string }>;
  getWidgetPromoState(): Promise<WidgetPromoState>;
  markWidgetPromoShown(): Promise<{ ok: boolean; lastShownVersionCode: number }>;
  dismissWidgetPromo(): Promise<{ ok: boolean; lastDismissedVersionCode: number }>;
  markWidgetAdded(): Promise<{ ok: boolean; addedFlag: boolean }>;
  requestPinPrayerWidget(options: {
    variant: PrayerWidgetVariant;
  }): Promise<RequestPinWidgetResult>;
}

export const QalbWidgetBridgeNative =
  registerPlugin<QalbWidgetBridgeNativePlugin>('QalbWidgetBridge');

export type QalbDeepLinkTarget =
  | {
      tab: MainTab;
      tool?: ToolId;
      surahNumber?: number;
      ayahNumber?: number;
      verseId?: string;
    }
  | null;

let lastSyncedFingerprint: string | null = null;
let lastNativeSyncResult: NativeWidgetSyncResult | null = null;
const statusListeners = new Set<(status: NativeWidgetSyncResult | null) => void>();

function notifyListeners(): void {
  statusListeners.forEach((fn) => fn(lastNativeSyncResult));
}

export function isRunningInNativeContainer(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatformKind(): 'ios' | 'android' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
  } catch {
    // web fallback
  }
  return 'web';
}

export function getLastNativeWidgetSyncResult(): NativeWidgetSyncResult | null {
  return lastNativeSyncResult;
}

export function subscribeNativeWidgetSyncStatus(
  listener: (status: NativeWidgetSyncResult | null) => void
): () => void {
  statusListeners.add(listener);
  listener(lastNativeSyncResult);
  return () => {
    statusListeners.delete(listener);
  };
}

/**
 * Synchronizes QALB's canonical prayer widget payload to local IndexedDB AND,
 * when running inside a native iOS/Android Capacitor shell, writes to the OS
 * App Group / SharedPreferences store and triggers WidgetKit / Glance reload.
 */
export async function syncPrayerWidgetSnapshot(
  payload: QalbPrayerWidgetPayload,
  options?: { force?: boolean }
): Promise<NativeWidgetSyncResult> {
  const platform = getNativePlatformKind();
  const fingerprint = getWidgetPayloadFingerprint(payload);
  const isDuplicate = !options?.force && fingerprint === lastSyncedFingerprint;

  if (isDuplicate && lastNativeSyncResult) {
    return lastNativeSyncResult;
  }

  // Always cache the canonical widget snapshot locally in IndexedDB so offline mode works cleanly.
  await offlineDb.saveWidgetSnapshot(payload);
  lastSyncedFingerprint = fingerprint;

  const nowIso = new Date().toISOString();

  if (!isRunningInNativeContainer()) {
    lastNativeSyncResult = {
      synced: false,
      platform: 'web',
      syncedAt: nowIso,
      reason: 'web_pwa_offline_cache_only',
    };
    notifyListeners();
    return lastNativeSyncResult;
  }

  try {
    const payloadJson = JSON.stringify(payload);
    const res = await QalbWidgetBridgeNative.syncPrayerData({
      key: QALB_SHARED_STORAGE_KEY,
      payloadJson,
      payload,
    });
    lastNativeSyncResult = {
      synced: Boolean(res?.ok !== false),
      platform,
      syncedAt: res?.syncedAt ?? nowIso,
    };
  } catch (err) {
    lastNativeSyncResult = {
      synced: false,
      platform,
      syncedAt: nowIso,
      reason:
        err instanceof Error
          ? err.message
          : 'Native widget bridge plugin is not attached in this shell build.',
    };
  }

  notifyListeners();
  return lastNativeSyncResult;
}

/**
 * Parses widget & notification deep links across both native custom schemes
 * (`qalb://prayer-times`, `qalb://home`) and web query URLs (`/?tab=tools&tool=prayer-times`).
 */
export function parseQalbDeepLink(rawUrl: string | null | undefined): QalbDeepLinkTarget {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const normalized = trimmed.startsWith('?')
      ? `https://qalb.local/${trimmed}`
      : trimmed.startsWith('/')
        ? `https://qalb.local${trimmed}`
        : trimmed;
    const url = new URL(normalized);

    const parsePositiveInt = (raw: string | null | undefined): number | undefined => {
      if (!raw) return undefined;
      const n = Math.floor(Number(raw));
      return Number.isFinite(n) && n >= 1 ? n : undefined;
    };

    if (url.protocol === 'qalb:') {
      const host = url.hostname.toLowerCase();
      const path = url.pathname.replace(/^\/+/, '').toLowerCase();
      if (host === 'oauth-callback' || path === 'oauth-callback') {
        return null;
      }
      if (host === 'quran' || path === 'quran' || path.startsWith('quran/')) {
        const pathParts = path.split('/').filter(Boolean);
        const pathSurah =
          host === 'quran' ? parsePositiveInt(pathParts[0]) : parsePositiveInt(pathParts[1]);
        const pathAyah =
          host === 'quran' ? parsePositiveInt(pathParts[1]) : parsePositiveInt(pathParts[2]);
        const surahNumber = parsePositiveInt(url.searchParams.get('surah')) ?? pathSurah;
        const ayahNumber = parsePositiveInt(url.searchParams.get('ayah')) ?? pathAyah;
        const verseId = url.searchParams.get('verseId') || undefined;
        if (surahNumber && surahNumber <= 114) {
          return { tab: 'quran', surahNumber, ayahNumber, verseId };
        }
        return { tab: 'quran' };
      }
      if (host === 'prayer-times' || path === 'prayer-times' || path === 'tools/prayer-times') {
        return { tab: 'tools', tool: 'prayer-times' };
      }
      if (host === 'qibla' || path === 'qibla' || path === 'tools/qibla') {
        return { tab: 'tools', tool: 'qibla' };
      }
      if (host === 'reels' || path === 'reels' || path === 'tools/reels') {
        return { tab: 'tools', tool: 'reels' };
      }
      if (host === 'home' || path === 'home' || (!host && !path)) {
        return { tab: 'home' };
      }
      if (host === 'settings' || path === 'settings') {
        return { tab: 'settings' };
      }
      return { tab: 'home' };
    }

    const tabParam = url.searchParams.get('tab');
    const toolParam = url.searchParams.get('tool');
    const surahParam = parsePositiveInt(url.searchParams.get('surah'));
    const ayahParam = parsePositiveInt(url.searchParams.get('ayah'));
    const verseIdParam = url.searchParams.get('verseId') || undefined;
    if ((tabParam === 'quran' || surahParam) && surahParam && surahParam <= 114) {
      return {
        tab: 'quran',
        surahNumber: surahParam,
        ayahNumber: ayahParam,
        verseId: verseIdParam,
      };
    }
    if (tabParam === 'quran') {
      return { tab: 'quran' };
    }
    if (toolParam === 'prayer-times') {
      return { tab: 'tools', tool: 'prayer-times' };
    }
    if (toolParam === 'qibla') {
      return { tab: 'tools', tool: 'qibla' };
    }
    if (toolParam === 'reels') {
      return { tab: 'tools', tool: 'reels' };
    }
    if (tabParam === 'home') {
      return { tab: 'home' };
    }
  } catch {
    const quranMatch = /surah=(\d{1,3})(?:&ayah=(\d{1,3}))?/i.exec(trimmed);
    if (quranMatch) {
      const s = Number(quranMatch[1]);
      const a = quranMatch[2] ? Number(quranMatch[2]) : undefined;
      if (s >= 1 && s <= 114) {
        return { tab: 'quran', surahNumber: s, ayahNumber: a };
      }
    }
    if (trimmed.includes('prayer-times')) {
      return { tab: 'tools', tool: 'prayer-times' };
    }
    if (trimmed.includes('qalb://home')) {
      return { tab: 'home' };
    }
  }
  return null;
}

export function subscribeNativeWidgetDeepLinks(
  onNavigate: (target: NonNullable<QalbDeepLinkTarget>) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUrl = (rawUrl: string | null | undefined) => {
    const parsed = parseQalbDeepLink(rawUrl);
    if (parsed) {
      onNavigate(parsed);
    }
  };

  // Support custom DOM event dispatched by Capacitor AppDelegate/MainActivity or tests
  const onDomDeepLink = (ev: Event) => {
    const custom = ev as CustomEvent<{ url?: string }>;
    handleUrl(custom.detail?.url);
  };
  window.addEventListener('qalb:deep-link', onDomDeepLink);

  // Consume any cold-launch deep link stored by native AppDelegate / MainActivity
  if (isRunningInNativeContainer()) {
    void QalbWidgetBridgeNative.consumePendingDeepLink()
      .then((res) => {
        if (res?.url) {
          handleUrl(res.url);
        }
      })
      .catch(() => {
        // Plugin optional on web or older shells
      });
  }

  return () => {
    window.removeEventListener('qalb:deep-link', onDomDeepLink);
  };
}

/**
 * Pure decision helper matching native Android `QalbWidgetRepository.getWidgetPromoState`
 * so promo rules can be unit-tested independently of Android runtime.
 */
export function shouldShowWidgetPromoDecision(input: {
  platform: 'ios' | 'android' | 'web';
  installedVersionCode: number;
  lastShownVersionCode: number;
  lastDismissedVersionCode: number;
  hasWidget: boolean;
  addedFlag: boolean;
}): { shouldShow: boolean; reason: string } {
  if (input.platform !== 'android') {
    return { shouldShow: false, reason: 'not_android' };
  }
  if (input.hasWidget || input.addedFlag) {
    return { shouldShow: false, reason: 'widget_already_added' };
  }
  if (!Number.isFinite(input.installedVersionCode) || input.installedVersionCode <= 0) {
    return { shouldShow: false, reason: 'invalid_version_code' };
  }
  if (input.installedVersionCode <= input.lastDismissedVersionCode) {
    return { shouldShow: false, reason: 'dismissed_for_version' };
  }
  if (input.installedVersionCode <= input.lastShownVersionCode) {
    return { shouldShow: false, reason: 'already_shown_for_version' };
  }
  return { shouldShow: true, reason: 'eligible_first_launch_for_version' };
}

export function isAndroidNativeWidgetPlatform(): boolean {
  return isRunningInNativeContainer() && getNativePlatformKind() === 'android';
}

export function openWidgetPromoModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_WIDGET_PROMO_EVENT));
}

export async function getNativeWidgetPromoState(): Promise<WidgetPromoState | null> {
  if (!isAndroidNativeWidgetPlatform()) {
    return {
      isAndroid: false,
      supported: false,
      isPinSupported: false,
      hasWidget: false,
      addedFlag: false,
      installedVersionCode: 0,
      installedVersionName: '',
      lastShownVersionCode: 0,
      lastDismissedVersionCode: 0,
      shouldShowPromo: false,
    };
  }
  try {
    return await QalbWidgetBridgeNative.getWidgetPromoState();
  } catch {
    return null;
  }
}

export async function markNativeWidgetPromoShown(): Promise<void> {
  if (!isAndroidNativeWidgetPlatform()) return;
  try {
    await QalbWidgetBridgeNative.markWidgetPromoShown();
  } catch {
    // Non-fatal on older shells
  }
}

export async function dismissNativeWidgetPromo(): Promise<void> {
  if (!isAndroidNativeWidgetPlatform()) return;
  try {
    await QalbWidgetBridgeNative.dismissWidgetPromo();
  } catch {
    // Non-fatal on older shells
  }
}

export async function requestPinNativePrayerWidget(
  variant: PrayerWidgetVariant = 'medium'
): Promise<RequestPinWidgetResult> {
  if (!isAndroidNativeWidgetPlatform()) {
    return {
      requested: false,
      supported: false,
      confirmed: false,
      variant,
      reason: 'not_android',
    };
  }
  try {
    return await QalbWidgetBridgeNative.requestPinPrayerWidget({ variant });
  } catch (err) {
    return {
      requested: false,
      supported: false,
      confirmed: false,
      variant,
      reason: err instanceof Error ? err.message : 'pin_request_failed',
    };
  }
}

export function subscribeWidgetPinEvents(handlers: {
  onPinned?: (detail: WidgetPinnedEventDetail) => void;
  onStatusChanged?: (detail: WidgetStatusChangedDetail) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const handlePinned = (ev: Event) => {
    const custom = ev as CustomEvent<Partial<WidgetPinnedEventDetail>>;
    if (custom.detail?.confirmed && handlers.onPinned) {
      const v = custom.detail.variant;
      const variant: PrayerWidgetVariant =
        v === 'small' || v === 'large' ? v : 'medium';
      handlers.onPinned({ confirmed: true, variant });
    }
  };

  const handleStatus = (ev: Event) => {
    const custom = ev as CustomEvent<Partial<WidgetStatusChangedDetail>>;
    if (typeof custom.detail?.hasWidget === 'boolean' && handlers.onStatusChanged) {
      handlers.onStatusChanged({ hasWidget: custom.detail.hasWidget });
    }
  };

  window.addEventListener('qalb:widget-pinned', handlePinned);
  window.addEventListener('qalb:widget-status-changed', handleStatus);
  return () => {
    window.removeEventListener('qalb:widget-pinned', handlePinned);
    window.removeEventListener('qalb:widget-status-changed', handleStatus);
  };
}


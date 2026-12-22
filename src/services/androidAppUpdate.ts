import { registerPlugin } from '@capacitor/core';
import type { MainTab, ToolId } from '../types/noor';
import {
  getNativePlatformKind,
  isRunningInNativeContainer,
} from './nativeWidgetBridge';

export type PlayUpdateMode = 'flexible' | 'immediate';

export interface InstalledAndroidVersion {
  packageName: string;
  versionCode: number;
  versionName: string;
}

export interface PlayStoreUpdateInfo {
  available: boolean;
  inProgress: boolean;
  downloaded: boolean;
  packageName: string;
  currentVersionCode: number;
  currentVersionName: string;
  availableVersionCode: number | null;
  flexibleAllowed: boolean;
  immediateAllowed: boolean;
  updatePriority: number;
  stalenessDays: number | null;
  installStatus: number;
  installStatusLabel: string;
  source: 'play_core' | 'unavailable' | 'offline' | 'throttled' | 'non_android';
  reason: string;
}

export interface StartInAppUpdateResult {
  started: boolean;
  cancelled: boolean;
  fallbackToStore: boolean;
  mode?: PlayUpdateMode;
  reason: string;
}

export interface CompleteUpdateResult {
  completed: boolean;
  reason: string;
}

export interface OpenPlayStoreResult {
  ok: boolean;
  method: 'play_store_app' | 'browser' | 'unavailable';
  reason?: string;
}

export interface PlayUpdateStateEventDetail {
  status: string;
  installStatus: number;
  bytesDownloaded?: number;
  totalBytesToDownload?: number;
  errorCode?: number;
  downloaded?: boolean;
  cancelled?: boolean;
  failed?: boolean;
}

interface QalbAppUpdateNativePlugin {
  getInstalledAppVersion(): Promise<InstalledAndroidVersion>;
  checkPlayStoreUpdate(): Promise<PlayStoreUpdateInfo>;
  startInAppUpdate(options?: { mode?: PlayUpdateMode }): Promise<StartInAppUpdateResult>;
  completeFlexibleUpdate(): Promise<CompleteUpdateResult>;
  openPlayStoreListing(): Promise<OpenPlayStoreResult>;
}

const QalbAppUpdateNative =
  registerPlugin<QalbAppUpdateNativePlugin>('QalbAppUpdate');

export const ANDROID_UPDATE_STATE_STORAGE_KEY = 'qalb_android_update_state_v1';
export const PLAY_UPDATE_STATE_EVENT = 'qalb:play-update-state';
export const UPDATE_CHECK_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
export const UPDATE_DISMISS_SNOOZE_MS = 48 * 60 * 60 * 1000; // 48 hours
export const HIGH_PRIORITY_IMMEDIATE_THRESHOLD = 4;

export interface AndroidUpdateStorageState {
  lastCheckedAtMs: number | null;
  dismissedVersionCode: number | null;
  dismissedUntilMs: number | null;
}

export interface UpdateSuppressionContext {
  loadingState: boolean;
  activeWalkthrough: boolean;
  isAudioBusy: boolean;
  activeTab: MainTab;
  activeTool: ToolId;
  otherDialogOpen: boolean;
}

export function isAndroidNativeApp(): boolean {
  return isRunningInNativeContainer() && getNativePlatformKind() === 'android';
}

/**
 * Strictly compares positive integer Android versionCodes.
 * Returns true ONLY when candidate is a valid integer strictly greater than current.
 * Guarantees QALB never triggers a downgrade or invalid version prompt.
 */
export function isNewerVersionCode(
  currentVersionCode: unknown,
  candidateVersionCode: unknown
): boolean {
  if (typeof currentVersionCode !== 'number' || typeof candidateVersionCode !== 'number') {
    return false;
  }
  if (!Number.isInteger(currentVersionCode) || !Number.isInteger(candidateVersionCode)) {
    return false;
  }
  if (currentVersionCode < 0 || candidateVersionCode <= 0) {
    return false;
  }
  return candidateVersionCode > currentVersionCode;
}

/**
 * Compares two semantic version strings (e.g., "1.0.0" vs "1.2.0").
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const parse = (input: string): number[] =>
    String(input || '')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => {
        const n = Number.parseInt(part, 10);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      });

  const left = parse(a);
  const right = parse(b);
  const len = Math.max(left.length, right.length, 3);
  for (let i = 0; i < len; i += 1) {
    const lv = left[i] ?? 0;
    const rv = right[i] ?? 0;
    if (lv < rv) return -1;
    if (lv > rv) return 1;
  }
  return 0;
}

export function readUpdateStorageState(): AndroidUpdateStorageState {
  const fallback: AndroidUpdateStorageState = {
    lastCheckedAtMs: null,
    dismissedVersionCode: null,
    dismissedUntilMs: null,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(ANDROID_UPDATE_STATE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AndroidUpdateStorageState>;
    return {
      lastCheckedAtMs:
        typeof parsed.lastCheckedAtMs === 'number' && Number.isFinite(parsed.lastCheckedAtMs)
          ? parsed.lastCheckedAtMs
          : null,
      dismissedVersionCode:
        typeof parsed.dismissedVersionCode === 'number' &&
        Number.isInteger(parsed.dismissedVersionCode) &&
        parsed.dismissedVersionCode > 0
          ? parsed.dismissedVersionCode
          : null,
      dismissedUntilMs:
        typeof parsed.dismissedUntilMs === 'number' && Number.isFinite(parsed.dismissedUntilMs)
          ? parsed.dismissedUntilMs
          : null,
    };
  } catch {
    return fallback;
  }
}

export function writeUpdateStorageState(state: AndroidUpdateStorageState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ANDROID_UPDATE_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/availability failures cleanly
  }
}

export function shouldRunPeriodicUpdateCheck(
  state: AndroidUpdateStorageState,
  nowMs: number = Date.now(),
  cooldownMs: number = UPDATE_CHECK_COOLDOWN_MS
): boolean {
  if (state.lastCheckedAtMs === null) return true;
  if (nowMs < state.lastCheckedAtMs) return true; // Clock moved backwards
  return nowMs - state.lastCheckedAtMs >= cooldownMs;
}

export function isVersionDismissedOrSnoozed(
  state: AndroidUpdateStorageState,
  candidateVersionCode: number | null,
  nowMs: number = Date.now()
): boolean {
  if (candidateVersionCode === null || !Number.isInteger(candidateVersionCode)) {
    return true;
  }
  if (state.dismissedVersionCode === null || state.dismissedUntilMs === null) {
    return false;
  }
  // A newer Play Store release automatically clears a prior release's snooze.
  if (candidateVersionCode > state.dismissedVersionCode) {
    return false;
  }
  return nowMs < state.dismissedUntilMs;
}

export function dismissUpdatePrompt(
  versionCode: number,
  nowMs: number = Date.now(),
  snoozeMs: number = UPDATE_DISMISS_SNOOZE_MS
): AndroidUpdateStorageState {
  const prev = readUpdateStorageState();
  const next: AndroidUpdateStorageState = {
    ...prev,
    dismissedVersionCode: versionCode,
    dismissedUntilMs: nowMs + snoozeMs,
  };
  writeUpdateStorageState(next);
  return next;
}

/**
 * Ensures the Update Available dialog never interrupts worship, Quran reading,
 * prayer times, active Tasbih counting, Adhan playback, walkthroughs, or other modals.
 */
export function shouldSuppressUpdatePrompt(ctx: UpdateSuppressionContext): boolean {
  if (ctx.loadingState) return true;
  if (ctx.activeWalkthrough) return true;
  if (ctx.isAudioBusy) return true;
  if (ctx.otherDialogOpen) return true;
  if (ctx.activeTab === 'quran') return true;
  if (ctx.activeTab === 'tools' && (ctx.activeTool === 'prayer-times' || ctx.activeTool === 'tasbih')) {
    return true;
  }
  return false;
}

export function choosePreferredUpdateMode(info: PlayStoreUpdateInfo): PlayUpdateMode {
  if (info.inProgress && info.immediateAllowed) {
    return 'immediate';
  }
  if (info.updatePriority >= HIGH_PRIORITY_IMMEDIATE_THRESHOLD && info.immediateAllowed) {
    return 'immediate';
  }
  if (info.flexibleAllowed) {
    return 'flexible';
  }
  return info.immediateAllowed ? 'immediate' : 'flexible';
}

export async function getInstalledAndroidVersion(): Promise<InstalledAndroidVersion | null> {
  if (!isAndroidNativeApp()) return null;
  try {
    return await QalbAppUpdateNative.getInstalledAppVersion();
  } catch {
    return null;
  }
}

export async function checkForAndroidPlayUpdate(options?: {
  force?: boolean;
}): Promise<PlayStoreUpdateInfo> {
  const empty = (
    source: PlayStoreUpdateInfo['source'],
    reason: string
  ): PlayStoreUpdateInfo => ({
    available: false,
    inProgress: false,
    downloaded: false,
    packageName: 'com.qalb.companion',
    currentVersionCode: 0,
    currentVersionName: '',
    availableVersionCode: null,
    flexibleAllowed: false,
    immediateAllowed: false,
    updatePriority: 0,
    stalenessDays: null,
    installStatus: 0,
    installStatusLabel: 'unknown',
    source,
    reason,
  });

  if (!isAndroidNativeApp()) {
    return empty('non_android', 'not_android_native');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return empty('offline', 'device_offline');
  }

  const nowMs = Date.now();
  const state = readUpdateStorageState();
  if (!options?.force && !shouldRunPeriodicUpdateCheck(state, nowMs)) {
    return empty('throttled', 'cooldown_active');
  }

  try {
    const result = await QalbAppUpdateNative.checkPlayStoreUpdate();
    writeUpdateStorageState({
      ...state,
      lastCheckedAtMs: nowMs,
    });

    // Double-check strict forward-only upgrade safety on the JS side as well.
    if (
      result.available &&
      !isNewerVersionCode(result.currentVersionCode, result.availableVersionCode)
    ) {
      return {
        ...result,
        available: false,
        reason: 'not_newer',
      };
    }

    return result;
  } catch (err) {
    return empty(
      'unavailable',
      err instanceof Error ? err.message : 'play_store_check_failed'
    );
  }
}

export async function startAndroidUpdate(
  mode: PlayUpdateMode = 'flexible'
): Promise<StartInAppUpdateResult> {
  if (!isAndroidNativeApp()) {
    return {
      started: false,
      cancelled: false,
      fallbackToStore: false,
      reason: 'not_android_native',
    };
  }

  try {
    return await QalbAppUpdateNative.startInAppUpdate({ mode });
  } catch (err) {
    return {
      started: false,
      cancelled: false,
      fallbackToStore: true,
      reason: err instanceof Error ? err.message : 'update_flow_failed',
    };
  }
}

export async function completeDownloadedFlexibleUpdate(): Promise<CompleteUpdateResult> {
  if (!isAndroidNativeApp()) {
    return { completed: false, reason: 'not_android_native' };
  }
  try {
    return await QalbAppUpdateNative.completeFlexibleUpdate();
  } catch (err) {
    return {
      completed: false,
      reason: err instanceof Error ? err.message : 'complete_failed',
    };
  }
}

export async function openPlayStoreListing(): Promise<OpenPlayStoreResult> {
  if (!isAndroidNativeApp()) {
    return { ok: false, method: 'unavailable', reason: 'not_android_native' };
  }
  try {
    return await QalbAppUpdateNative.openPlayStoreListing();
  } catch (err) {
    return {
      ok: false,
      method: 'unavailable',
      reason: err instanceof Error ? err.message : 'store_unavailable',
    };
  }
}

export function subscribePlayUpdateState(
  callback: (detail: PlayUpdateStateEventDetail) => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const listener = (event: Event) => {
    const custom = event as CustomEvent<PlayUpdateStateEventDetail>;
    if (custom?.detail) {
      callback(custom.detail);
    }
  };
  window.addEventListener(PLAY_UPDATE_STATE_EVENT, listener);
  return () => {
    window.removeEventListener(PLAY_UPDATE_STATE_EVENT, listener);
  };
}

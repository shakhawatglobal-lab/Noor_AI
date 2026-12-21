import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

import { getEffectiveApiBase } from './apiBase';
import { getNativePlatformKind, isRunningInNativeContainer } from './nativeWidgetBridge';

/**
 * Returns true when QALB is running inside a Capacitor native shell (e.g. Android/iOS).
 * Uses @capacitor/core via nativeWidgetBridge and returns false on normal web browsers and SSR.
 */
export function isNativeCapacitorApp(): boolean {
  return isRunningInNativeContainer();
}

export function getNativeCapacitorPlatform(): 'ios' | 'android' | 'web' {
  return getNativePlatformKind();
}

function getHealthProbeUrl(): string {
  const apiBase = getEffectiveApiBase();
  if (apiBase) {
    return `${apiBase}/api/health`;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/health`;
  }
  return '/api/health';
}

declare const __QALB_IS_BUILD__: boolean;

const IS_PRODUCTION_BUILD =
  typeof __QALB_IS_BUILD__ !== 'undefined' ? __QALB_IS_BUILD__ : Boolean(import.meta.env.PROD);

let swRegistered = false;
let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swNeedsRefresh = false;
const swListeners = new Set<() => void>();

let globalOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
const onlineListeners = new Set<() => void>();
let probeInFlight: Promise<boolean> | null = null;

function setGlobalOnline(next: boolean): void {
  if (globalOnline !== next) {
    globalOnline = next;
    onlineListeners.forEach((fn) => fn());
  }
}

export function reportNetworkReachable(): void {
  setGlobalOnline(true);
}

export function reportNetworkOffline(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setGlobalOnline(false);
  }
}

export async function verifyOnlineConnectivity(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return true;
  }
  if (probeInFlight) return probeInFlight;

  probeInFlight = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(getHealthProbeUrl(), {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal,
      });
      // Any HTTP response confirms network reachability
      void res;
      setGlobalOnline(true);
      return true;
    } catch {
      setGlobalOnline(false);
      return false;
    } finally {
      window.clearTimeout(timer);
      probeInFlight = null;
    }
  })();

  return probeInFlight;
}

export function initPwaServiceWorker(): void {
  if (swRegistered || typeof window === 'undefined') return;
  if (isNativeCapacitorApp()) {
    swRegistered = true;
    return;
  }
  swRegistered = true;

  if (!IS_PRODUCTION_BUILD) {
    if ('serviceWorker' in navigator) {
      const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
      void navigator.serviceWorker
        .register(`${base}push-sw.js`, { scope: base, updateViaCache: 'none' })
        .catch(() => {
          // Ignore in restricted iframe/sandbox contexts
        });
    }
    return;
  }

  try {
    swUpdateFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        swNeedsRefresh = true;
        swListeners.forEach((fn) => fn());
      },
      onOfflineReady() {
        swListeners.forEach((fn) => fn());
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration || typeof window === 'undefined') return;
        const triggerUpdateCheck = () => {
          if (typeof navigator === 'undefined' || navigator.onLine) {
            void registration.update().catch(() => {});
          }
        };
        window.addEventListener('online', triggerUpdateCheck);
      },
      onRegisterError() {
        // Ignore in unsupported iframe environments
      },
    });
  } catch {
    // Graceful no-op when serviceWorker unsupported
  }
}

export async function getActiveServiceWorkerRegistration(
  timeoutMs = 3000
): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === 'undefined' ||
    isNativeCapacitorApp() ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }
  initPwaServiceWorker();
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), timeoutMs)
    );
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

interface NavigatorUAData {
  platform?: string;
  mobile?: boolean;
  brands?: Array<{ brand: string; version: string }>;
}

export type DetectedOS =
  | 'android'
  | 'ios'
  | 'windows'
  | 'macos'
  | 'chromeos'
  | 'linux'
  | 'other';

export type PlatformCardId = 'android' | 'ios' | 'windows';

export type DetectedBrowser =
  | 'safari'
  | 'chrome'
  | 'edge'
  | 'firefox'
  | 'samsung'
  | 'opera'
  | 'webview'
  | 'other';

export interface DeviceInstallProfile {
  os: DetectedOS;
  deviceKind: 'android-phone' | 'android-tablet' | 'iphone' | 'ipad' | 'windows-pc' | 'mac' | 'desktop' | 'unknown';
  browser: DetectedBrowser;
  isIos: boolean;
  isAndroid: boolean;
  isWindows: boolean;
  isMac: boolean;
  isDesktop: boolean;
  isMobile: boolean;
  isIosSafari: boolean;
  isInAppBrowser: boolean;
  isChromiumDesktop: boolean;
  recommendedPlatform: PlatformCardId;
  supportsBeforeInstallPromptHint: boolean;
}

export function detectDeviceInstallProfile(): DeviceInstallProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'other',
      deviceKind: 'unknown',
      browser: 'other',
      isIos: false,
      isAndroid: false,
      isWindows: false,
      isMac: false,
      isDesktop: true,
      isMobile: false,
      isIosSafari: false,
      isInAppBrowser: false,
      isChromiumDesktop: false,
      recommendedPlatform: 'windows',
      supportsBeforeInstallPromptHint: false,
    };
  }

  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData;
  const uaPlatform = (uaData?.platform || navigator.platform || '').toLowerCase();
  const maxTouch = navigator.maxTouchPoints || 0;
  const msStream = (window as Window & { MSStream?: unknown }).MSStream;

  // Capability + platform detection for iPhone / iPad (including iPadOS 13+ requesting desktop site)
  const isIpadTouchMac =
    maxTouch > 1 && (uaPlatform.includes('mac') || /macintosh/i.test(uaLower)) && !msStream;
  const isIpad = (/ipad/i.test(uaLower) || isIpadTouchMac) && !msStream;
  const isIphoneOrIpod = /iphone|ipod/i.test(uaLower) && !msStream;
  const isIos = isIpad || isIphoneOrIpod;

  const isAndroid =
    !isIos && (uaPlatform.includes('android') || /android/i.test(uaLower));

  const isWindows =
    !isIos &&
    !isAndroid &&
    (uaPlatform.startsWith('win') || /windows nt|win32|win64/i.test(uaLower));

  const isMac =
    !isIos &&
    !isAndroid &&
    !isWindows &&
    (uaPlatform.includes('mac') || /mac os x|macintosh/i.test(uaLower));

  const isChromeOs = !isIos && !isAndroid && (/cros/i.test(uaLower) || uaPlatform.includes('chrome os'));
  const isLinux = !isIos && !isAndroid && !isWindows && !isMac && !isChromeOs && (uaPlatform.includes('linux') || /linux/i.test(uaLower));

  let os: DetectedOS = 'other';
  if (isAndroid) os = 'android';
  else if (isIos) os = 'ios';
  else if (isWindows) os = 'windows';
  else if (isMac) os = 'macos';
  else if (isChromeOs) os = 'chromeos';
  else if (isLinux) os = 'linux';

  // Browser identification using uaData.brands + UA capability tokens
  const brandStrings = (uaData?.brands || []).map((b) => b.brand.toLowerCase());
  const isInAppWebView =
    /fbav|fban|instagram|line\/|tiktok|musical_ly|snapchat|wv\)/i.test(uaLower) ||
    (isIos && !/safari/i.test(uaLower));

  let browser: DetectedBrowser = 'other';
  if (isInAppWebView) {
    browser = 'webview';
  } else if (/edg|edga|edgios/i.test(uaLower) || brandStrings.some((b) => b.includes('edge'))) {
    browser = 'edge';
  } else if (/samsungbrowser/i.test(uaLower)) {
    browser = 'samsung';
  } else if (/opr\/|opera|opios/i.test(uaLower) || brandStrings.some((b) => b.includes('opera'))) {
    browser = 'opera';
  } else if (/firefox|fxios/i.test(uaLower)) {
    browser = 'firefox';
  } else if (
    (/chrome|crios|chromium/i.test(uaLower) ||
      brandStrings.some((b) => b.includes('chrome') || b.includes('chromium'))) &&
    !/edg|opr|samsungbrowser/i.test(uaLower)
  ) {
    browser = 'chrome';
  } else if (/safari/i.test(uaLower) && !/chrome|crios|fxios|edgios|opios/i.test(uaLower)) {
    browser = 'safari';
  }

  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isMobile =
    isIos || isAndroid || Boolean(uaData?.mobile) || (isCoarsePointer && window.innerWidth < 1024);
  const isDesktop = !isMobile;

  let deviceKind: DeviceInstallProfile['deviceKind'] = 'desktop';
  if (isIphoneOrIpod) deviceKind = 'iphone';
  else if (isIpad) deviceKind = 'ipad';
  else if (isAndroid) {
    const looksTablet = !/mobile/i.test(uaLower) && Math.min(window.innerWidth, window.innerHeight) >= 600;
    deviceKind = looksTablet ? 'android-tablet' : 'android-phone';
  } else if (isWindows) deviceKind = 'windows-pc';
  else if (isMac) deviceKind = 'mac';

  const isIosSafari = isIos && browser === 'safari';
  const isChromiumDesktop =
    isDesktop && (browser === 'chrome' || browser === 'edge' || browser === 'opera');

  const supportsBeforeInstallPromptHint =
    !isNativeCapacitorApp() &&
    ('BeforeInstallPromptEvent' in window ||
      'onbeforeinstallprompt' in window ||
      (!isIos && (browser === 'chrome' || browser === 'edge' || browser === 'samsung' || browser === 'opera')));

  let recommendedPlatform: PlatformCardId = 'windows';
  if (isAndroid) recommendedPlatform = 'android';
  else if (isIos) recommendedPlatform = 'ios';
  else recommendedPlatform = 'windows';

  return {
    os,
    deviceKind,
    browser,
    isIos,
    isAndroid,
    isWindows,
    isMac,
    isDesktop,
    isMobile,
    isIosSafari,
    isInAppBrowser: isInAppWebView,
    isChromiumDesktop,
    recommendedPlatform,
    supportsBeforeInstallPromptHint,
  };
}

let appInstalledConfirmedGlobal = false;

export function detectStandaloneInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const matchesDisplayMode = (mode: string) =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia(`(display-mode: ${mode})`).matches;

  return (
    matchesDisplayMode('standalone') ||
    matchesDisplayMode('window-controls-overlay') ||
    matchesDisplayMode('minimal-ui') ||
    matchesDisplayMode('fullscreen') ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

if (typeof window !== 'undefined' && !isNativeCapacitorApp()) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    installListeners.forEach((fn) => fn());
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    appInstalledConfirmedGlobal = true;
    installListeners.forEach((fn) => fn());
  });

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = () => installListeners.forEach((fn) => fn());
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    }
  }
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() => globalOnline);

  useEffect(() => {
    const sync = () => setIsOnline(globalOnline);
    onlineListeners.add(sync);

    const onOnline = () => {
      setGlobalOnline(true);
      void verifyOnlineConnectivity();
    };
    const onOffline = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setGlobalOnline(false);
      }
      // Also verify reachability in case an iframe sandbox emitted a false-negative
      void verifyOnlineConnectivity();
    };
    const onResume = () => {
      if (document.visibilityState === 'visible') {
        void verifyOnlineConnectivity();
      }
    };
    const onFocus = () => {
      void verifyOnlineConnectivity();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onResume);

    // Initial verification on mount so stale navigator.onLine=false recovers immediately
    void verifyOnlineConnectivity();

    const retryTimer = window.setInterval(() => {
      if (!globalOnline) {
        void verifyOnlineConnectivity();
      }
    }, 15_000);

    return () => {
      onlineListeners.delete(sync);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onResume);
      window.clearInterval(retryTimer);
    };
  }, []);

  return isOnline;
}

export type InstallOutcomeState =
  | 'idle'
  | 'prompting'
  | 'accepted'
  | 'dismissed'
  | 'installed';

export function usePWAInstall() {
  const isNativeApp = isNativeCapacitorApp();
  const [, bump] = useState(0);
  const [installOutcome, setInstallOutcome] = useState<InstallOutcomeState>(() =>
    isNativeApp || detectStandaloneInstalled() || appInstalledConfirmedGlobal ? 'installed' : 'idle'
  );
  const [deviceProfile, setDeviceProfile] = useState<DeviceInstallProfile>(() =>
    detectDeviceInstallProfile()
  );

  useEffect(() => {
    if (isNativeApp) {
      return;
    }
    initPwaServiceWorker();
    const notify = () => {
      setDeviceProfile(detectDeviceInstallProfile());
      if (detectStandaloneInstalled() || appInstalledConfirmedGlobal) {
        setInstallOutcome('installed');
      }
      bump((n) => n + 1);
    };
    installListeners.add(notify);
    swListeners.add(notify);
    window.addEventListener('resize', notify);
    return () => {
      installListeners.delete(notify);
      swListeners.delete(notify);
      window.removeEventListener('resize', notify);
    };
  }, [isNativeApp]);

  const isStandalone = detectStandaloneInstalled();
  const isIos = deviceProfile.isIos;
  const canPromptNative = !isNativeApp && Boolean(deferredPromptGlobal);
  const isInstalled = isNativeApp || isStandalone || appInstalledConfirmedGlobal;

  const promptInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'ios_instructions' | 'manual_instructions'
  > => {
    if (isNativeApp) {
      return 'dismissed';
    }
    if (deferredPromptGlobal) {
      setInstallOutcome('prompting');
      try {
        await deferredPromptGlobal.prompt();
        const choice = await deferredPromptGlobal.userChoice;
        if (choice.outcome === 'accepted') {
          deferredPromptGlobal = null;
          appInstalledConfirmedGlobal = true;
          setInstallOutcome('accepted');
        } else {
          setInstallOutcome('dismissed');
        }
        installListeners.forEach((fn) => fn());
        return choice.outcome;
      } catch {
        setInstallOutcome('idle');
        return isIos ? 'ios_instructions' : 'manual_instructions';
      }
    }
    if (isIos) {
      return 'ios_instructions';
    }
    return 'manual_instructions';
  }, [isIos, isNativeApp]);

  const applySwUpdate = useCallback(async () => {
    if (isNativeApp) {
      return;
    }
    if (swUpdateFn) {
      await swUpdateFn(true);
    }
  }, [isNativeApp]);

  return {
    isNativeApp,
    isStandalone,
    isInstalled,
    appInstalledConfirmed: appInstalledConfirmedGlobal,
    isIos,
    canPromptNative,
    swNeedsRefresh: isNativeApp ? false : swNeedsRefresh,
    installOutcome,
    deviceProfile,
    promptInstall,
    applySwUpdate,
  };
}

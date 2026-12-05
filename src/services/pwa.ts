import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

const RAW_PROBE_API_BASE =
  typeof import.meta !== 'undefined' &&
  typeof import.meta.env?.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

function getHealthProbeUrl(): string {
  if (RAW_PROBE_API_BASE) {
    return `${RAW_PROBE_API_BASE}/api/health`;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/health`;
  }
  return '/api/health';
}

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
      // Any HTTP response confirms network & server reachability
      void res;
      setGlobalOnline(true);
      return true;
    } catch {
      const fallback = typeof navigator !== 'undefined' ? navigator.onLine : false;
      setGlobalOnline(fallback);
      return fallback;
    } finally {
      window.clearTimeout(timer);
      probeInFlight = null;
    }
  })();

  return probeInFlight;
}

export function initPwaServiceWorker(): void {
  if (swRegistered || typeof window === 'undefined') return;
  swRegistered = true;

  if (typeof import.meta !== 'undefined' && !import.meta.env?.PROD) {
    if ('serviceWorker' in navigator) {
      const base = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
      void navigator.serviceWorker
        .register(`${base}push-sw.js`, { scope: base })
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
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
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

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e as BeforeInstallPromptEvent;
    installListeners.forEach((fn) => fn());
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    installListeners.forEach((fn) => fn());
  });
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
      // Verify before locking offline in case browser emitted a transient/iframe false-negative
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

export function usePWAInstall() {
  const [, bump] = useState(0);

  useEffect(() => {
    initPwaServiceWorker();
    const notify = () => bump((n) => n + 1);
    installListeners.add(notify);
    swListeners.add(notify);
    return () => {
      installListeners.delete(notify);
      swListeners.delete(notify);
    };
  }, []);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream;

  const canPromptNative = Boolean(deferredPromptGlobal);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'ios_instructions' | 'manual_instructions'> => {
    if (deferredPromptGlobal) {
      await deferredPromptGlobal.prompt();
      const choice = await deferredPromptGlobal.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPromptGlobal = null;
      }
      installListeners.forEach((fn) => fn());
      return choice.outcome;
    }
    if (isIos) {
      return 'ios_instructions';
    }
    return 'manual_instructions';
  }, [isIos]);

  const applySwUpdate = useCallback(async () => {
    if (swUpdateFn) {
      await swUpdateFn(true);
    }
  }, []);

  return {
    isStandalone,
    isIos,
    canPromptNative,
    swNeedsRefresh,
    promptInstall,
    applySwUpdate,
  };
}

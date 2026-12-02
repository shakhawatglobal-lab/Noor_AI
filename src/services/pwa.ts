import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<() => void>();

let swRegistered = false;
let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swNeedsRefresh = false;
const swListeners = new Set<() => void>();

export function initPwaServiceWorker(): void {
  if (swRegistered || typeof window === 'undefined') return;
  swRegistered = true;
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
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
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

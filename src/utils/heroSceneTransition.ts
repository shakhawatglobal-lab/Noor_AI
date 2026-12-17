import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import type { PrayerEnvironmentPeriod } from './prayerEnvironment';

export const HERO_CROSSFADE_DURATION_MS = 4800;
export const HERO_CROSSFADE_EASING = 'cubic-bezier(0.42, 0, 0.58, 1)';
export const HERO_VISIBILITY_SNAP_THRESHOLD_MS = 60_000;

const loadedAssetsCache = new Set<string>();
const inFlightPreloads = new Map<string, Promise<boolean>>();

export function isHeroAssetCached(assetUrl: string | null | undefined): boolean {
  if (!assetUrl) return true;
  return loadedAssetsCache.has(assetUrl);
}

/**
 * Preloads and GPU-decodes a hero environment image once.
 * Never redownloads already-loaded assets and resolves cleanly to `false` on error
 * so callers can preserve the currently visible environment instead of flashing blank.
 */
export function preloadHeroAsset(assetUrl: string | null | undefined): Promise<boolean> {
  if (!assetUrl) return Promise.resolve(true);
  if (loadedAssetsCache.has(assetUrl)) return Promise.resolve(true);
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    loadedAssetsCache.add(assetUrl);
    return Promise.resolve(true);
  }

  const existing = inFlightPreloads.get(assetUrl);
  if (existing) return existing;

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      inFlightPreloads.delete(assetUrl);
      if (ok) {
        loadedAssetsCache.add(assetUrl);
      }
      resolve(ok);
    };

    const timeoutId = window.setTimeout(() => {
      finish(false);
    }, 12_000);

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onerror = () => {
      finish(false);
    };

    img.src = assetUrl;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    }
  });

  inFlightPreloads.set(assetUrl, promise);
  return promise;
}

/**
 * Quietly warms all hero environment assets in the background (respecting PWA cache).
 */
export function preloadHeroAssetsBatch(urls: string[]): () => void {
  if (typeof window === 'undefined') return () => {};
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  let cancelled = false;

  const runWarmup = () => {
    if (cancelled) return;
    for (const url of uniqueUrls) {
      if (!loadedAssetsCache.has(url)) {
        void preloadHeroAsset(url);
      }
    }
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof w.requestIdleCallback === 'function') {
    const idleId = w.requestIdleCallback(runWarmup, { timeout: 1800 });
    return () => {
      cancelled = true;
      w.cancelIdleCallback?.(idleId);
    };
  }

  const timerId = window.setTimeout(runWarmup, 350);
  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
  };
}

export interface VisibilityResumeDecision<TKey extends string> {
  action: 'none' | 'snap' | 'crossfade';
  nextKey: TKey;
}

export function resolveVisibilityResumeDecision<TKey extends string>(params: {
  visibleKey: TKey;
  targetKey: TKey;
  hiddenDurationMs: number;
  reducedMotion: boolean;
  snapThresholdMs?: number;
}): VisibilityResumeDecision<TKey> {
  const {
    visibleKey,
    targetKey,
    hiddenDurationMs,
    reducedMotion,
    snapThresholdMs = HERO_VISIBILITY_SNAP_THRESHOLD_MS,
  } = params;
  if (visibleKey === targetKey) {
    return { action: 'none', nextKey: targetKey };
  }
  if (reducedMotion || hiddenDurationMs >= snapThresholdMs) {
    return { action: 'snap', nextKey: targetKey };
  }
  return { action: 'crossfade', nextKey: targetKey };
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mql.matches);
    setReduced(mql.matches);

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  return reduced;
}

export type HeroAnimationPauseReason =
  | 'none'
  | 'user-disabled'
  | 'reduced-motion'
  | 'tab-hidden'
  | 'out-of-viewport';

export interface HeroAnimationState {
  active: boolean;
  userEnabled: boolean;
  prefersReducedMotion: boolean;
  isDocumentVisible: boolean;
  isInViewport: boolean;
  pauseReason: HeroAnimationPauseReason;
}

/**
 * Tracks whether subtle ambient Hero Header animations should actively run,
 * returning both the boolean `active` flag and exact pause reason for diagnostics.
 */
export function useHeroAnimationState(
  userEnabled: boolean,
  viewportRef?: React.RefObject<HTMLElement | null>
): HeroAnimationState {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isDocumentVisible, setIsDocumentVisible] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.visibilityState !== 'hidden';
  });
  const [isInViewport, setIsInViewport] = useState<boolean>(true);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncVis = () => setIsDocumentVisible(document.visibilityState !== 'hidden');
    syncVis();
    document.addEventListener('visibilitychange', syncVis);
    window.addEventListener('focus', syncVis);
    window.addEventListener('pageshow', syncVis);
    return () => {
      document.removeEventListener('visibilitychange', syncVis);
      window.removeEventListener('focus', syncVis);
      window.removeEventListener('pageshow', syncVis);
    };
  }, []);

  useEffect(() => {
    const el = viewportRef?.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (latest) {
          setIsInViewport(latest.isIntersecting);
        }
      },
      { threshold: 0, rootMargin: '120px 0px' }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [viewportRef]);

  return useMemo(() => {
    let pauseReason: HeroAnimationPauseReason = 'none';
    if (!userEnabled) {
      pauseReason = 'user-disabled';
    } else if (prefersReducedMotion) {
      pauseReason = 'reduced-motion';
    } else if (!isDocumentVisible) {
      pauseReason = 'tab-hidden';
    } else if (!isInViewport) {
      pauseReason = 'out-of-viewport';
    }

    return {
      active: pauseReason === 'none',
      userEnabled,
      prefersReducedMotion,
      isDocumentVisible,
      isInViewport,
      pauseReason,
    };
  }, [userEnabled, prefersReducedMotion, isDocumentVisible, isInViewport]);
}

/**
 * Determines whether subtle ambient Hero Header animations should actively run.
 * Pauses cleanly when user disables Hero Animation, OS prefers-reduced-motion is active,
 * the app/tab is backgrounded (`visibilitychange`), or the hero scrolls out of view.
 */
export function useHeroAnimationActive(
  userEnabled: boolean,
  viewportRef?: React.RefObject<HTMLElement | null>
): boolean {
  return useHeroAnimationState(userEnabled, viewportRef).active;
}

export interface UsePrayerSceneTransitionOptions<TKey extends string = PrayerEnvironmentPeriod> {
  targetKey: TKey;
  getAssetUrl?: (key: TKey) => string | null;
  preloadUrls?: string[];
  durationMs?: number;
}

export interface PrayerSceneTransitionState<TKey extends string = PrayerEnvironmentPeriod> {
  baseKey: TKey;
  overlayKey: TKey | null;
  overlayVisible: boolean;
  isTransitioning: boolean;
  transitionDurationMs: number;
  activeFadeSeq: number;
  onOverlayTransitionEnd: (e: React.TransitionEvent<HTMLElement>) => void;
}

interface InternalLayerState<TKey extends string> {
  baseKey: TKey;
  overlayKey: TKey | null;
  overlayVisible: boolean;
  isTransitioning: boolean;
  activeFadeSeq: number;
}

/**
 * Cinematic dual-layer crossfade state machine for prayer-based hero environments.
 *
 * Guarantees:
 * - Only triggers when `targetKey` actually changes (never on countdown ticks).
 * - Preloads & decodes the next environment asset before revealing it.
 * - Falls back cleanly by preserving current scene if an asset fails to load.
 * - Prevents overlapping transitions by queuing the latest target key.
 * - Uses 2-RAF commit before fading and 2-RAF overlap on promotion to prevent flashes.
 * - Handles `visibilitychange` cleanly so backgrounded tabs never freeze mid-fade.
 * - Respects `prefers-reduced-motion`.
 */
export function usePrayerSceneTransition<TKey extends string = PrayerEnvironmentPeriod>({
  targetKey,
  getAssetUrl,
  preloadUrls,
  durationMs = HERO_CROSSFADE_DURATION_MS,
}: UsePrayerSceneTransitionOptions<TKey>): PrayerSceneTransitionState<TKey> {
  const prefersReducedMotion = usePrefersReducedMotion();
  const effectiveDurationMs = prefersReducedMotion ? 0 : Math.max(0, durationMs);

  const [layerState, setLayerState] = useState<InternalLayerState<TKey>>(() => ({
    baseKey: targetKey,
    overlayKey: null,
    overlayVisible: false,
    isTransitioning: false,
    activeFadeSeq: 0,
  }));

  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const settledSeqRef = useRef(0);
  const baseKeyRef = useRef<TKey>(targetKey);
  const overlayKeyRef = useRef<TKey | null>(null);
  const isFadingRef = useRef(false);
  const isPreloadingRef = useRef(false);
  const queuedTargetRef = useRef<TKey | null>(null);
  const targetKeyRef = useRef<TKey>(targetKey);
  const hiddenAtRef = useRef<number | null>(null);
  const pendingSnapAfterHiddenRef = useRef(false);
  const getAssetUrlRef = useRef(getAssetUrl);
  const durationRef = useRef(effectiveDurationMs);
  const rafIdsRef = useRef<number[]>([]);
  const timerIdsRef = useRef<number[]>([]);

  targetKeyRef.current = targetKey;
  getAssetUrlRef.current = getAssetUrl;
  durationRef.current = effectiveDurationMs;

  const clearScheduledAsync = useCallback(() => {
    for (const id of rafIdsRef.current) {
      window.cancelAnimationFrame(id);
    }
    rafIdsRef.current = [];
    for (const id of timerIdsRef.current) {
      window.clearTimeout(id);
    }
    timerIdsRef.current = [];
  }, []);

  const scheduleRaf = useCallback((fn: () => void) => {
    const id = window.requestAnimationFrame(fn);
    rafIdsRef.current.push(id);
    return id;
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timerIdsRef.current.push(id);
    return id;
  }, []);

  const startTransitionRef = useRef<(nextKey: TKey, options?: { immediate?: boolean }) => void>(
    () => {}
  );

  const settleFade = useCallback(
    (seq: number, completedKey: TKey) => {
      if (!mountedRef.current || settledSeqRef.current >= seq || seq !== seqRef.current) {
        return;
      }
      settledSeqRef.current = seq;
      clearScheduledAsync();

      baseKeyRef.current = completedKey;
      // Step 1: Promote baseKey while keeping identical overlayKey mounted at opacity: 1
      setLayerState((prev) => ({
        ...prev,
        baseKey: completedKey,
        overlayKey: completedKey,
        overlayVisible: true,
        isTransitioning: true,
      }));

      // Step 2: Wait 2 frames so baseKey is fully painted underneath before removing overlay
      scheduleRaf(() => {
        scheduleRaf(() => {
          if (!mountedRef.current || seq !== seqRef.current) return;
          overlayKeyRef.current = null;
          isFadingRef.current = false;

          setLayerState({
            baseKey: completedKey,
            overlayKey: null,
            overlayVisible: false,
            isTransitioning: false,
            activeFadeSeq: seq,
          });

          const queued = queuedTargetRef.current;
          queuedTargetRef.current = null;
          if (queued && queued !== baseKeyRef.current) {
            startTransitionRef.current(queued);
          }
        });
      });
    },
    [clearScheduledAsync, scheduleRaf]
  );

  const startTransition = useCallback(
    (nextKey: TKey, options?: { immediate?: boolean }) => {
      if (!mountedRef.current) return;
      if (nextKey === baseKeyRef.current && overlayKeyRef.current === null) {
        isPreloadingRef.current = false;
        isFadingRef.current = false;
        return;
      }

      // Never start a second fade while one is already running; queue latest target instead
      if (isFadingRef.current) {
        queuedTargetRef.current = nextKey;
        return;
      }

      const seq = ++seqRef.current;
      isPreloadingRef.current = true;
      queuedTargetRef.current = null;

      const run = async () => {
        const assetUrl = getAssetUrlRef.current?.(nextKey) ?? null;
        const ok = await preloadHeroAsset(assetUrl);

        if (!mountedRef.current || seq !== seqRef.current) {
          return;
        }
        isPreloadingRef.current = false;

        // If asset fails to load, preserve the current visible environment cleanly
        if (!ok) {
          setLayerState((prev) => ({
            ...prev,
            isTransitioning: false,
          }));
          return;
        }

        const fadeDuration = options?.immediate ? 0 : durationRef.current;

        // Reduced motion or immediate snap after long tab suspension: promote directly cleanly
        if (fadeDuration <= 0 || document.visibilityState === 'hidden') {
          clearScheduledAsync();
          baseKeyRef.current = nextKey;
          overlayKeyRef.current = null;
          isFadingRef.current = false;
          settledSeqRef.current = seq;
          setLayerState({
            baseKey: nextKey,
            overlayKey: null,
            overlayVisible: false,
            isTransitioning: false,
            activeFadeSeq: seq,
          });
          return;
        }

        // Mount incoming scene on top layer at opacity: 0 first
        overlayKeyRef.current = nextKey;
        isFadingRef.current = true;
        setLayerState({
          baseKey: baseKeyRef.current,
          overlayKey: nextKey,
          overlayVisible: false,
          isTransitioning: true,
          activeFadeSeq: seq,
        });

        // Commit opacity: 0 frame + GPU texture before initiating crossfade
        scheduleRaf(() => {
          scheduleRaf(() => {
            if (!mountedRef.current || seq !== seqRef.current) return;
            setLayerState({
              baseKey: baseKeyRef.current,
              overlayKey: nextKey,
              overlayVisible: true,
              isTransitioning: true,
              activeFadeSeq: seq,
            });

            // Safety completion fallback in case transitionend is skipped or throttled
            scheduleTimeout(() => {
              settleFade(seq, nextKey);
            }, fadeDuration + 180);
          });
        });
      };

      void run();
    },
    [clearScheduledAsync, scheduleRaf, scheduleTimeout, settleFade]
  );

  startTransitionRef.current = startTransition;

  // Warm preload all theme assets in background once
  useEffect(() => {
    if (!preloadUrls || preloadUrls.length === 0) return;
    return preloadHeroAssetsBatch(preloadUrls);
  }, [preloadUrls]);

  // Trigger transition strictly when `targetKey` actually changes
  useEffect(() => {
    if (targetKey === baseKeyRef.current && overlayKeyRef.current === null && !isPreloadingRef.current) {
      return;
    }
    if (isFadingRef.current) {
      if (targetKey !== overlayKeyRef.current) {
        queuedTargetRef.current = targetKey;
      } else {
        queuedTargetRef.current = null;
      }
      return;
    }
    const shouldSnap = pendingSnapAfterHiddenRef.current;
    pendingSnapAfterHiddenRef.current = false;
    startTransition(targetKey, { immediate: shouldSnap });
  }, [targetKey, startTransition]);

  // Handle browser tab / PWA lifecycle visibility changes cleanly
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        // Settle any in-progress CSS transition cleanly so background throttling never stalls mid-fade
        if (isFadingRef.current && overlayKeyRef.current !== null) {
          const settledKey = overlayKeyRef.current;
          const seq = ++seqRef.current;
          settledSeqRef.current = seq;
          clearScheduledAsync();
          baseKeyRef.current = settledKey;
          overlayKeyRef.current = null;
          isFadingRef.current = false;
          isPreloadingRef.current = false;
          setLayerState({
            baseKey: settledKey,
            overlayKey: null,
            overlayVisible: false,
            isTransitioning: false,
            activeFadeSeq: seq,
          });
        }
        return;
      }

      if (document.visibilityState === 'visible') {
        const hiddenDurationMs = hiddenAtRef.current
          ? Math.max(0, Date.now() - hiddenAtRef.current)
          : 0;
        hiddenAtRef.current = null;

        const decision = resolveVisibilityResumeDecision({
          visibleKey: baseKeyRef.current,
          targetKey: targetKeyRef.current,
          hiddenDurationMs,
          reducedMotion: durationRef.current <= 0,
        });

        if (decision.action === 'snap') {
          pendingSnapAfterHiddenRef.current = false;
          startTransitionRef.current(decision.nextKey, { immediate: true });
        } else if (decision.action === 'crossfade') {
          startTransitionRef.current(decision.nextKey);
        } else if (hiddenDurationMs >= HERO_VISIBILITY_SNAP_THRESHOLD_MS) {
          // If HomeDashboard's visibility listener updates `targetKey` on the next tick, snap cleanly
          pendingSnapAfterHiddenRef.current = true;
          scheduleTimeout(() => {
            pendingSnapAfterHiddenRef.current = false;
          }, 300);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearScheduledAsync, scheduleTimeout]);

  // Cleanup on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearScheduledAsync();
    };
  }, [clearScheduledAsync]);

  const onOverlayTransitionEnd = useCallback(
    (e: React.TransitionEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget || e.propertyName !== 'opacity') return;
      if (!isFadingRef.current || overlayKeyRef.current === null) return;
      settleFade(seqRef.current, overlayKeyRef.current);
    },
    [settleFade]
  );

  return {
    baseKey: layerState.baseKey,
    overlayKey: layerState.overlayKey,
    overlayVisible: layerState.overlayVisible,
    isTransitioning: layerState.isTransitioning,
    transitionDurationMs: effectiveDurationMs,
    activeFadeSeq: layerState.activeFadeSeq,
    onOverlayTransitionEnd,
  };
}

import React from 'react';

const RECOVERY_STORAGE_KEY = 'qalb_chunk_recovery_ts_v1';
const RECOVERY_COOLDOWN_MS = 30_000;
const CURRENT_LAZY_3D_CACHE = 'qalb-lazy-3d-v2';

const CHUNK_ERROR_PATTERNS = [
  /importing a module script failed/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /loading chunk [\d]+ failed/i,
  /chunkloaderror/i,
  /failed to load module script/i,
  /expected a javascript(?:-or-wasm)? module script/i,
  /strict mime type checking is enforced/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name : '';
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : String(error);
  const combined = `${name} ${message}`;
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(combined));
}

export async function clearStaleLazyChunkCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(
      keys.map((key) => {
        if (
          key === 'qalb-lazy-3d-v1' ||
          key === 'qalb-dev-runtime-v1' ||
          (key.startsWith('qalb-lazy-3d-') && key !== CURRENT_LAZY_3D_CACHE)
        ) {
          return window.caches.delete(key);
        }
        return Promise.resolve(false);
      })
    );
  } catch {
    // Ignore storage access errors in restricted sandboxes
  }
}

export async function triggerServiceWorkerUpdate(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
    }
  } catch {
    // Ignore SW update errors
  }
}

/**
 * Performs a safe, cooldown-guarded page reload after clearing stale lazy JS chunk caches.
 * Never touches IndexedDB, localStorage user data, bookmarks, Tasbih counts, or offline Quran.
 */
export async function reloadWithCacheRecovery(force = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  if (!force) {
    try {
      const lastRaw = window.sessionStorage.getItem(RECOVERY_STORAGE_KEY);
      const lastTs = lastRaw ? Number(lastRaw) : 0;
      if (Number.isFinite(lastTs) && Date.now() - lastTs < RECOVERY_COOLDOWN_MS) {
        return false;
      }
      window.sessionStorage.setItem(RECOVERY_STORAGE_KEY, String(Date.now()));
    } catch {
      // If sessionStorage is unavailable, avoid auto-reload loops
      return false;
    }
  }

  await clearStaleLazyChunkCaches();
  await triggerServiceWorkerUpdate();
  window.location.reload();
  return true;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Wraps a dynamic import factory with transient retry logic and safe stale-chunk recovery.
 * If the import fails with a module/chunk error (e.g. after a deployment), it clears stale
 * lazy caches and performs a single guarded reload so the latest manifest & chunks load cleanly.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options?: { retries?: number; retryDelayMs?: number; autoReloadOnChunkError?: boolean }
): React.LazyExoticComponent<T> {
  const maxRetries = options?.retries ?? 2;
  const retryDelayMs = options?.retryDelayMs ?? 350;
  const autoReload = options?.autoReloadOnChunkError ?? true;

  return React.lazy(async () => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        const isChunkErr = isChunkLoadError(err);

        if (attempt < maxRetries) {
          if (isChunkErr) {
            await clearStaleLazyChunkCaches();
          }
          await delay(retryDelayMs * (attempt + 1));
          continue;
        }

        if (isChunkErr && autoReload) {
          const reloaded = await reloadWithCacheRecovery(false);
          if (reloaded) {
            // Keep Suspense pending while browser reloads to avoid flashing a broken state
            return await new Promise<{ default: T }>(() => {});
          }
        }
      }
    }

    throw lastError;
  });
}

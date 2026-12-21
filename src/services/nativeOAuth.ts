import { QalbWidgetBridgeNative, isRunningInNativeContainer } from './nativeWidgetBridge';

const PENDING_OAUTH_STORAGE_KEY = 'qalb_native_oauth_pending';
const PENDING_OAUTH_TTL_MS = 10 * 60 * 1000;
const MAX_DEDUPE_KEYS = 50;

export interface PendingNativeOAuth {
  nonce: string;
  codeVerifier: string;
  createdAt: number;
}

export type ParsedNativeOAuthCallback =
  | { ok: true; nonce: string; exchange: string }
  | { ok: false; nonce: string; error: string };

let memoryPendingOAuth: PendingNativeOAuth | null = null;
const processedCallbackKeys = new Set<string>();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function generatePkcePair(): Promise<{
  codeVerifier: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
}> {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const codeVerifier = bytesToBase64Url(randomBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  const codeChallenge = bytesToBase64Url(new Uint8Array(digest));
  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: 'S256',
  };
}

function isValidPending(candidate: unknown): candidate is PendingNativeOAuth {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<PendingNativeOAuth>;
  return (
    typeof obj.nonce === 'string' &&
    /^[a-f0-9]{48}$/i.test(obj.nonce) &&
    typeof obj.codeVerifier === 'string' &&
    /^[A-Za-z0-9_-]{43,128}$/.test(obj.codeVerifier) &&
    typeof obj.createdAt === 'number' &&
    Number.isFinite(obj.createdAt) &&
    Date.now() - obj.createdAt < PENDING_OAUTH_TTL_MS
  );
}

export function savePendingNativeOAuth(pending: PendingNativeOAuth): void {
  memoryPendingOAuth = pending;
  try {
    localStorage.setItem(PENDING_OAUTH_STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Storage may be unavailable; in-memory state still covers warm resume.
  }
}

export function loadPendingNativeOAuth(): PendingNativeOAuth | null {
  if (memoryPendingOAuth && isValidPending(memoryPendingOAuth)) {
    return memoryPendingOAuth;
  }
  memoryPendingOAuth = null;
  try {
    const raw = localStorage.getItem(PENDING_OAUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (isValidPending(parsed)) {
      memoryPendingOAuth = parsed;
      return parsed;
    }
    localStorage.removeItem(PENDING_OAUTH_STORAGE_KEY);
  } catch {
    try {
      localStorage.removeItem(PENDING_OAUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return null;
}

export function clearPendingNativeOAuth(): void {
  memoryPendingOAuth = null;
  try {
    localStorage.removeItem(PENDING_OAUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getNativeOAuthCallbackKey(parsed: ParsedNativeOAuthCallback): string {
  return parsed.ok
    ? `ok:${parsed.nonce}:${parsed.exchange}`
    : `err:${parsed.nonce}:${parsed.error}`;
}

export function markNativeOAuthCallbackProcessed(parsed: ParsedNativeOAuthCallback): boolean {
  const key = getNativeOAuthCallbackKey(parsed);
  if (processedCallbackKeys.has(key)) {
    return false;
  }
  processedCallbackKeys.add(key);
  if (processedCallbackKeys.size > MAX_DEDUPE_KEYS) {
    const first = processedCallbackKeys.values().next().value;
    if (first !== undefined) {
      processedCallbackKeys.delete(first);
    }
  }
  return true;
}

export function resetNativeOAuthDedupeForTests(): void {
  processedCallbackKeys.clear();
  memoryPendingOAuth = null;
}

/**
 * Strictly parses `qalb://oauth-callback?...` deep links.
 * Unexpected query parameters (such as injected `token`, `access_token`, or PII)
 * are ignored completely and never returned.
 */
export function parseNativeOAuthCallbackUrl(
  rawUrl: string | null | undefined
): ParsedNativeOAuthCallback | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol.toLowerCase() !== 'qalb:') return null;
    const host = url.hostname.toLowerCase();
    const path = url.pathname.replace(/^\/+/, '').toLowerCase();
    if (host !== 'oauth-callback' && path !== 'oauth-callback') return null;

    const nonce = (url.searchParams.get('nonce') || '').trim();
    if (!/^[a-f0-9]{48}$/i.test(nonce)) return null;

    const errorParam = (url.searchParams.get('error') || '').trim();
    if (errorParam) {
      const safeError = errorParam.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'auth_failed';
      return { ok: false, nonce, error: safeError };
    }

    const exchange = (url.searchParams.get('exchange') || '').trim();
    if (!/^[a-f0-9]{64}$/i.test(exchange)) return null;

    return { ok: true, nonce, exchange };
  } catch {
    return null;
  }
}

export async function openNativeOAuthBrowser(authUrl: string): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(authUrl);
  } catch {
    throw new Error('Invalid Google sign-in URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Google sign-in URL must use HTTPS.');
  }
  await QalbWidgetBridgeNative.openExternalUrl({ url: parsed.toString() });
}

export function formatNativeOAuthErrorMessage(code: string): string {
  if (code === 'cancelled') {
    return 'Google sign-in was cancelled.';
  }
  if (code === 'denied') {
    return 'Google sign-in permission was denied.';
  }
  return 'Google sign-in could not be completed. Please try again.';
}

export function subscribeNativeOAuthCallbacks(
  onCallback: (parsed: ParsedNativeOAuthCallback) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleRawUrl = (rawUrl: string | null | undefined) => {
    const parsed = parseNativeOAuthCallbackUrl(rawUrl);
    if (!parsed) return;
    if (!markNativeOAuthCallbackProcessed(parsed)) return;
    onCallback(parsed);
  };

  const onEvent = (ev: Event) => {
    const custom = ev as CustomEvent<{ url?: string }>;
    handleRawUrl(custom.detail?.url);
  };

  window.addEventListener('qalb:oauth-callback', onEvent);

  if (isRunningInNativeContainer()) {
    void QalbWidgetBridgeNative.consumePendingOAuthCallback()
      .then((res) => {
        if (res?.url) {
          handleRawUrl(res.url);
        }
      })
      .catch(() => {
        // Native bridge plugin optional outside native Android shell.
      });
  }

  return () => {
    window.removeEventListener('qalb:oauth-callback', onEvent);
  };
}

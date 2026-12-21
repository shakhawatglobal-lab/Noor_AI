import { scrypt as nodeScrypt, timingSafeEqual as nodeTimingSafeEqual } from 'node:crypto';
import { mergeWithVerifiedTasbihPresets } from '../src/data/tasbihPresets.ts';
import type {
  AuthMergeStrategy,
  BookmarkItem,
  FavoriteItem,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  TasbihItem,
  UserAccountSnapshot,
  UserPreferences,
} from '../src/types/noor.ts';
import { normalizeLearningProgress } from '../src/utils/learningEngine.ts';
import { mergeAnnouncementStates } from '../src/utils/updateTracker.ts';
import { consumeOAuthState, saveOAuthState } from './db.ts';
import type { Env } from './types.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PBKDF2_PREFIX = 'pbkdf2_sha256';
const PBKDF2_ITERATIONS = 100_000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

// Ephemeral isolate signing fallback for local development when secrets are unset (lazy: Workers forbid crypto RNG in global scope)
let ephemeralDevSigningKey: string | null = null;
function getEphemeralDevSigningKey(): string {
  if (!ephemeralDevSigningKey) {
    ephemeralDevSigningKey = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  }
  return ephemeralDevSigningKey;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[a-f0-9]+$/i.test(hex)) {
    return null;
  }
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function timingSafeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean;
  };
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 254) : '';
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254;
}

export function validatePasswordStrength(password: unknown): {
  ok: boolean;
  error?: string;
} {
  if (typeof password !== 'string') {
    return { ok: false, error: 'Password is required.' };
  }
  if (password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  return { ok: true };
}

async function derivePbkdf2Hex(
  password: string,
  saltHex: string,
  iterations: number
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: enc.encode(saltHex),
      iterations,
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

/**
 * Generates new password hashes using native Web Crypto PBKDF2-SHA256 (<2ms CPU in Workers).
 * Format: `pbkdf2_sha256$<iterations>$<64-char-hex>`
 */
export async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const digestHex = await derivePbkdf2Hex(password, salt, PBKDF2_ITERATIONS);
  return {
    salt,
    hash: `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${digestHex}`,
  };
}

/**
 * Verifies legacy Node.js `scrypt` (N=16384, r=8, p=1) hashes via `nodejs_compat`
 * as well as modern Web Crypto `pbkdf2_sha256` hashes.
 */
export function verifyLegacyScrypt(
  password: string,
  salt: string,
  expectedHashHex: string
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!salt || !expectedHashHex || !/^[a-f0-9]{128}$/i.test(expectedHashHex)) {
      resolve(false);
      return;
    }
    nodeScrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) {
        resolve(false);
        return;
      }
      try {
        const expectedBuf = Buffer.from(expectedHashHex, 'hex');
        if (expectedBuf.length !== derivedKey.length) {
          resolve(false);
          return;
        }
        resolve(nodeTimingSafeEqual(expectedBuf, derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

export async function dummyPasswordCheck(password: string): Promise<void> {
  await derivePbkdf2Hex(
    password || 'dummy-constant-time-check',
    '00000000000000000000000000000000',
    PBKDF2_ITERATIONS
  ).catch(() => {});
}

export async function verifyPassword(
  password: string,
  salt: string,
  storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!salt || !storedHash) {
    return { valid: false, needsRehash: false };
  }

  if (storedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const iterations = Number(parts[1]);
    const expectedBytes = hexToBytes(parts[2]);
    if (
      !Number.isInteger(iterations) ||
      iterations < 10_000 ||
      !expectedBytes ||
      expectedBytes.length !== 32
    ) {
      return { valid: false, needsRehash: false };
    }
    const derivedHex = await derivePbkdf2Hex(password, salt, iterations);
    const derivedBytes = hexToBytes(derivedHex);
    if (!derivedBytes) return { valid: false, needsRehash: false };
    return {
      valid: timingSafeBytesEqual(expectedBytes, derivedBytes),
      needsRehash: false,
    };
  }

  // Legacy Node.js scrypt hash -> verify strictly and mark for transparent PBKDF2 upgrade AFTER verification
  const valid = await verifyLegacyScrypt(password, salt, storedHash);
  return { valid, needsRehash: valid };
}

export function generateSessionToken(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (/^[a-f0-9]{64}$/i.test(token)) {
      return token;
    }
  }
  const cookies = parseCookies(request.headers.get('cookie'));
  const cookieToken = cookies.noor_session;
  if (cookieToken && /^[a-f0-9]{64}$/i.test(cookieToken)) {
    return cookieToken;
  }
  return null;
}

function isHttpsRequest(request: Request): boolean {
  const fwdProto = request.headers.get('x-forwarded-proto');
  if (fwdProto) return fwdProto.includes('https');
  return new URL(request.url).protocol === 'https:';
}

export function buildSessionCookieHeader(
  request: Request,
  token: string,
  clear = false
): string {
  const isHttps = isHttpsRequest(request);
  const parts = [
    `noor_session=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    clear ? 'Max-Age=0' : 'Max-Age=2592000',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

// =====================================================================
// Server-Verified Administrator Authentication Helpers
// =====================================================================
const DEFAULT_PRIMARY_ADMIN_EMAIL = 'shakhawatsvlog@gmail.com';

export function getPrimaryAdminEmail(env: Env): string {
  const configured = normalizeEmail(env.ADMIN_EMAIL);
  return configured && isValidEmail(configured) ? configured : DEFAULT_PRIMARY_ADMIN_EMAIL;
}

export function isAdminEmail(email: unknown, env: Env): boolean {
  const normalized = normalizeEmail(email);
  return Boolean(normalized) && normalized === getPrimaryAdminEmail(env);
}

export function isAdminPasscodeConfigured(env: Env): boolean {
  return (env.ADMIN_PASSCODE || '').trim().length > 0;
}

export async function verifyAdminEnvPasscode(
  candidate: unknown,
  env: Env
): Promise<boolean> {
  const secret = (env.ADMIN_PASSCODE || '').trim();
  if (!secret || typeof candidate !== 'string' || !candidate) {
    return false;
  }
  const enc = new TextEncoder();
  const [secretDigest, candidateDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(secret)),
    crypto.subtle.digest('SHA-256', enc.encode(candidate)),
  ]);
  return timingSafeBytesEqual(new Uint8Array(secretDigest), new Uint8Array(candidateDigest));
}

export function verifyCookieOriginIfNeeded(request: Request, env: Env): boolean {
  const authHeader = request.headers.get('authorization');
  if (authHeader && /^Bearer\s+[a-f0-9]{64}$/i.test(authHeader.trim())) {
    return true;
  }
  if (request.headers.get('x-requested-with') === 'XMLHttpRequest') {
    return isRequestOriginAllowed(request, env);
  }
  const originHeader = request.headers.get('origin') || '';
  const refererHeader = request.headers.get('referer') || '';
  const source = originHeader || refererHeader;
  if (!source) return false;
  try {
    const sourceOrigin = new URL(source).origin;
    const allowed = getAllowedOrigins(env);
    if (allowed.has(sourceOrigin)) {
      return true;
    }
    const reqOrigin = new URL(request.url).origin;
    if (sourceOrigin === reqOrigin) {
      return true;
    }
    const fwdHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(fwdHost) && new URL(source).host.toLowerCase() === fwdHost;
  } catch {
    return false;
  }
}

// =====================================================================
// Signed Anonymous Guest Identifier (isolates every visitor)
// =====================================================================
async function hmacSignHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

function getGuestSigningSecret(env: Env): string {
  const configured =
    (env.GUEST_SIGNING_SECRET || '').trim() || (env.OAUTH_STATE_SECRET || '').trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('GUEST_SIGNING_SECRET must be configured in production.');
  }
  return getEphemeralDevSigningKey();
}

function getOAuthStateSecret(env: Env): string {
  const configured =
    (env.OAUTH_STATE_SECRET || '').trim() || (env.GOOGLE_CLIENT_SECRET || '').trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('OAUTH_STATE_SECRET must be configured in production.');
  }
  return getEphemeralDevSigningKey();
}

export async function issueSignedGuestToken(
  env: Env
): Promise<{ guestId: string; signedToken: string }> {
  const guestId = `g_${crypto.randomUUID().replace(/-/g, '')}`;
  const sig = await hmacSignHex(getGuestSigningSecret(env), guestId);
  return { guestId, signedToken: `${guestId}.${sig}` };
}

export async function verifySignedGuestToken(
  rawToken: string | null | undefined,
  env: Env
): Promise<string | null> {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const parts = rawToken.trim().split('.');
  if (parts.length !== 2) return null;
  const [guestId, sigHex] = parts;
  if (!/^g_[a-f0-9]{32}$/i.test(guestId)) return null;
  const providedSig = hexToBytes(sigHex);
  if (!providedSig) return null;
  const expectedSigHex = await hmacSignHex(getGuestSigningSecret(env), guestId);
  const expectedSig = hexToBytes(expectedSigHex);
  if (!expectedSig || !timingSafeBytesEqual(providedSig, expectedSig)) {
    return null;
  }
  return guestId;
}

export async function resolveOrCreateGuestIdentity(
  request: Request,
  env: Env
): Promise<{ guestId: string; setCookieHeader?: string; signedToken: string; isNew: boolean }> {
  const headerToken = request.headers.get('x-noor-guest-token');
  const cookies = parseCookies(request.headers.get('cookie'));
  const candidate = headerToken || cookies.noor_guest;

  const verifiedGuestId = await verifySignedGuestToken(candidate, env);
  if (verifiedGuestId && candidate) {
    return {
      guestId: verifiedGuestId,
      signedToken: candidate.trim(),
      isNew: false,
    };
  }

  const created = await issueSignedGuestToken(env);
  const isHttps = isHttpsRequest(request);
  const cookieParts = [
    `noor_guest=${encodeURIComponent(created.signedToken)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=31536000',
  ];
  if (isHttps) {
    cookieParts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    cookieParts.push('SameSite=Lax');
  }
  return {
    guestId: created.guestId,
    signedToken: created.signedToken,
    setCookieHeader: cookieParts.join('; '),
    isNew: true,
  };
}

// =====================================================================
// CORS & Origin Validation
// =====================================================================
export function getAllowedOrigins(env: Env): Set<string> {
  const origins = new Set<string>();
  const rawList = [
    env.FRONTEND_ORIGIN || '',
    ...(env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',') : []),
  ];
  for (const item of rawList) {
    const trimmed = item.trim().replace(/\/+$/, '');
    if (trimmed && /^https?:\/\//i.test(trimmed)) {
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // ignore invalid URL
      }
    }
  }
  if (env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:8787');
    origins.add('http://127.0.0.1:8787');
  }
  return origins;
}

export function isRequestOriginAllowed(request: Request, env: Env): boolean {
  const reqOrigin = request.headers.get('origin');
  if (!reqOrigin) return true;
  try {
    const normalized = new URL(reqOrigin).origin;
    return getAllowedOrigins(env).has(normalized);
  } catch {
    return false;
  }
}

export function resolveSafeFrontendOrigin(request: Request, env: Env): string {
  const allowed = getAllowedOrigins(env);
  const reqOrigin = request.headers.get('origin');
  if (reqOrigin) {
    let normalized = '';
    try {
      normalized = new URL(reqOrigin).origin;
    } catch {
      throw new Error('Invalid Origin header.');
    }
    if (!allowed.has(normalized)) {
      throw new Error('Untrusted frontend origin.');
    }
    return normalized;
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (allowed.has(refOrigin)) {
        return refOrigin;
      }
    } catch {
      // ignore invalid referer
    }
  }

  const configured = (env.FRONTEND_ORIGIN || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    const cfgOrigin = new URL(configured).origin;
    if (allowed.has(cfgOrigin)) {
      return cfgOrigin;
    }
  }

  if (env.NODE_ENV !== 'production') {
    const reqUrlOrigin = new URL(request.url).origin;
    if (allowed.has(reqUrlOrigin)) {
      return reqUrlOrigin;
    }
  }
  throw new Error('No allowlisted frontend origin available for OAuth.');
}

export function getAllowedRedirectUris(request: Request, env: Env): Set<string> {
  const uris = new Set<string>();
  const workerConfigured = (env.WORKER_URL || '').trim().replace(/\/+$/, '');
  if (workerConfigured && /^https?:\/\//i.test(workerConfigured)) {
    try {
      const origin = new URL(workerConfigured).origin;
      uris.add(`${origin}/auth/callback`);
    } catch {
      // ignore malformed WORKER_URL
    }
  }
  if (env.ALLOWED_REDIRECT_URIS) {
    for (const raw of env.ALLOWED_REDIRECT_URIS.split(',')) {
      const trimmed = raw.trim().replace(/\/+$/, '');
      if (/^https?:\/\//i.test(trimmed)) {
        try {
          const parsed = new URL(trimmed);
          uris.add(`${parsed.origin}${parsed.pathname}`);
        } catch {
          // ignore malformed URI
        }
      }
    }
  }
  if (env.NODE_ENV !== 'production') {
    try {
      const reqUrl = new URL(request.url);
      if (reqUrl.hostname === '127.0.0.1' || reqUrl.hostname === 'localhost') {
        uris.add(`${reqUrl.origin}/auth/callback`);
      }
    } catch {
      // ignore
    }
  }
  return uris;
}

export function resolveWorkerOrigin(request: Request, env: Env): string {
  const configured = (env.WORKER_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return new URL(configured).origin;
  }
  if (env.NODE_ENV !== 'production') {
    return new URL(request.url).origin;
  }
  throw new Error('WORKER_URL must be configured in production.');
}

export function getGoogleCallbackUrl(request: Request, env: Env): string {
  const candidate = `${resolveWorkerOrigin(request, env)}/auth/callback`;
  const allowed = getAllowedRedirectUris(request, env);
  if (!allowed.has(candidate)) {
    throw new Error('OAuth callback redirect URI is not in the configured allowlist.');
  }
  return candidate;
}

const PKCE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const NATIVE_HANDOFF_TTL_MS = 2 * 60 * 1000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isValidPkceValue(value: unknown): value is string {
  return typeof value === 'string' && PKCE_PATTERN.test(value.trim());
}

export async function computePkceChallengeS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return bytesToBase64Url(new Uint8Array(digest));
}

export function generatePkceVerifier(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export function isGoogleOAuthConfigured(env: Env): boolean {
  const id = (env.GOOGLE_CLIENT_ID || '').trim();
  const secret = (env.GOOGLE_CLIENT_SECRET || '').trim();
  return Boolean(
    id &&
      secret &&
      id !== 'MY_GOOGLE_CLIENT_ID' &&
      secret !== 'MY_GOOGLE_CLIENT_SECRET'
  );
}

export async function createGoogleAuthorizationUrl(
  request: Request,
  env: Env,
  options?: { mode?: 'web' | 'native'; clientCodeChallenge?: string }
): Promise<{
  url: string;
  callbackOrigin: string;
  frontendOrigin: string;
  mode: 'web' | 'native';
  nonce: string;
}> {
  const clientId = (env.GOOGLE_CLIENT_ID || '').trim();
  const nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
  const redirectUri = getGoogleCallbackUrl(request, env);
  const stateSecret = getOAuthStateSecret(env);

  if (options?.mode === 'native') {
    const clientChallenge = (options.clientCodeChallenge || '').trim();
    if (!isValidPkceValue(clientChallenge)) {
      throw new Error('A valid PKCE S256 code_challenge is required for native sign-in.');
    }
    const frontendOrigin = resolveSafeFrontendOrigin(request, env);
    const workerVerifier = generatePkceVerifier();
    const workerChallenge = await computePkceChallengeS256(workerVerifier);
    const sig = await hmacSignHex(
      stateSecret,
      `native|${nonce}|${clientChallenge}|${redirectUri}`
    );
    const state = `${nonce}.${sig.slice(0, 32)}`;

    const storedMeta = JSON.stringify({
      mode: 'native',
      cc: clientChallenge,
      wv: workerVerifier,
    });
    await saveOAuthState(env.DB, state, storedMeta, OAUTH_STATE_TTL_MS);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state,
      code_challenge: workerChallenge,
      code_challenge_method: 'S256',
    });
    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      callbackOrigin: new URL(redirectUri).origin,
      frontendOrigin,
      mode: 'native',
      nonce,
    };
  }

  const frontendOrigin = resolveSafeFrontendOrigin(request, env);
  const sig = await hmacSignHex(stateSecret, `${nonce}|${frontendOrigin}|${redirectUri}`);
  const state = `${nonce}.${sig.slice(0, 32)}`;

  await saveOAuthState(env.DB, state, frontendOrigin, OAUTH_STATE_TTL_MS);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state,
  });
  return {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    callbackOrigin: new URL(redirectUri).origin,
    frontendOrigin,
    mode: 'web',
    nonce,
  };
}

export type VerifiedGoogleOAuthState =
  | { mode: 'web'; origin: string; nonce: string }
  | { mode: 'native'; nonce: string; clientChallenge: string; workerVerifier: string };

export async function verifyAndConsumeGoogleState(
  state: string,
  request: Request,
  env: Env
): Promise<VerifiedGoogleOAuthState | null> {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [nonce, sigPrefix] = parts;
  if (!/^[a-f0-9]{48}$/i.test(nonce) || !/^[a-f0-9]{32}$/i.test(sigPrefix)) {
    return null;
  }
  const stored = await consumeOAuthState(env.DB, state);
  if (!stored) return null;

  let redirectUri: string;
  try {
    redirectUri = getGoogleCallbackUrl(request, env);
  } catch {
    return null;
  }

  const stateSecret = getOAuthStateSecret(env);

  if (stored.frontendOrigin.startsWith('{')) {
    try {
      const parsed = JSON.parse(stored.frontendOrigin) as {
        mode?: unknown;
        cc?: unknown;
        wv?: unknown;
      };
      if (
        parsed?.mode === 'native' &&
        isValidPkceValue(parsed.cc) &&
        isValidPkceValue(parsed.wv)
      ) {
        const expectedSig = await hmacSignHex(
          stateSecret,
          `native|${nonce}|${parsed.cc}|${redirectUri}`
        );
        const expectedBytes = hexToBytes(expectedSig.slice(0, 32));
        const actualBytes = hexToBytes(sigPrefix);
        if (!expectedBytes || !actualBytes || !timingSafeBytesEqual(expectedBytes, actualBytes)) {
          return null;
        }
        return {
          mode: 'native',
          nonce,
          clientChallenge: parsed.cc,
          workerVerifier: parsed.wv,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  const allowed = getAllowedOrigins(env);
  if (!allowed.has(stored.frontendOrigin)) {
    return null;
  }

  const expectedSig = await hmacSignHex(
    stateSecret,
    `${nonce}|${stored.frontendOrigin}|${redirectUri}`
  );
  const expectedBytes = hexToBytes(expectedSig.slice(0, 32));
  const actualBytes = hexToBytes(sigPrefix);
  if (!expectedBytes || !actualBytes || !timingSafeBytesEqual(expectedBytes, actualBytes)) {
    return null;
  }
  return { mode: 'web', origin: stored.frontendOrigin, nonce };
}

/**
 * Issues a short-lived (2-min), single-use opaque exchange code for native deep-link handoff.
 * Only the SHA-256 hash of the code is stored in D1 (oauth_states table), bound to the user ID
 * and client PKCE code_challenge. No access, refresh, or session tokens ever enter deep-link URLs.
 */
export async function issueNativeOAuthHandoffCode(
  env: Env,
  params: { userId: string; clientChallenge: string }
): Promise<string> {
  if (!params.userId || !isValidPkceValue(params.clientChallenge)) {
    throw new Error('Invalid native handoff parameters.');
  }
  const exchangeCode = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const key = `handoff:${await hashSessionToken(exchangeCode)}`;
  const payload = JSON.stringify({
    mode: 'native_handoff',
    u: params.userId,
    cc: params.clientChallenge,
  });
  await saveOAuthState(env.DB, key, payload, NATIVE_HANDOFF_TTL_MS);
  return exchangeCode;
}

export async function consumeNativeOAuthHandoffCode(
  env: Env,
  params: { exchangeCode: string; codeVerifier: string }
): Promise<{ userId: string } | null> {
  const rawCode = (params.exchangeCode || '').trim();
  const verifier = (params.codeVerifier || '').trim();
  if (!/^[a-f0-9]{64}$/i.test(rawCode) || !isValidPkceValue(verifier)) {
    return null;
  }

  const key = `handoff:${await hashSessionToken(rawCode)}`;
  const stored = await consumeOAuthState(env.DB, key);
  if (!stored) return null;

  try {
    const parsed = JSON.parse(stored.frontendOrigin) as {
      mode?: unknown;
      u?: unknown;
      cc?: unknown;
    };
    if (
      parsed?.mode !== 'native_handoff' ||
      typeof parsed.u !== 'string' ||
      !parsed.u ||
      !isValidPkceValue(parsed.cc)
    ) {
      return null;
    }

    const derivedChallenge = await computePkceChallengeS256(verifier);
    const enc = new TextEncoder();
    if (!timingSafeBytesEqual(enc.encode(derivedChallenge), enc.encode(parsed.cc))) {
      return null;
    }
    return { userId: parsed.u };
  } catch {
    return null;
  }
}

export async function exchangeGoogleCodeForProfile(
  code: string,
  request: Request,
  env: Env,
  options?: { codeVerifier?: string }
): Promise<{
  email: string;
  name: string;
  googleSub: string;
  avatarUrl?: string;
}> {
  const clientId = (env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = getGoogleCallbackUrl(request, env);

  const formParams: Record<string, string> = {
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  };
  if (options?.codeVerifier && isValidPkceValue(options.codeVerifier)) {
    formParams.code_verifier = options.codeVerifier;
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(formParams),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description || tokenJson.error || 'Google token exchange failed.'
    );
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const profile = (await profileRes.json().catch(() => ({}))) as {
    id?: string;
    email?: string;
    verified_email?: boolean;
    name?: string;
    picture?: string;
  };
  if (!profileRes.ok || !profile.id || !profile.email) {
    throw new Error('Unable to load verified Google profile information.');
  }
  if (profile.verified_email === false) {
    throw new Error('Google account email address is not verified.');
  }
  const email = normalizeEmail(profile.email);
  if (!isValidEmail(email)) {
    throw new Error('Google profile did not provide a valid email address.');
  }
  return {
    email,
    name: (profile.name || email.split('@')[0]).trim().slice(0, 80),
    googleSub: String(profile.id),
    avatarUrl: typeof profile.picture === 'string' ? profile.picture : undefined,
  };
}

// =====================================================================
// Safe Guest + Account Snapshot Merge Logic
// =====================================================================
function mergeBookmarks(a: BookmarkItem[], b: BookmarkItem[]): BookmarkItem[] {
  const map = new Map<string, BookmarkItem>();
  for (const item of [...a, ...b]) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev || String(item.createdAt) > String(prev.createdAt)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((x, y) =>
    String(y.createdAt).localeCompare(String(x.createdAt))
  );
}

function mergeFavorites(a: FavoriteItem[], b: FavoriteItem[]): FavoriteItem[] {
  const map = new Map<string, FavoriteItem>();
  for (const item of [...a, ...b]) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev || String(item.createdAt) > String(prev.createdAt)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((x, y) =>
    String(y.createdAt).localeCompare(String(x.createdAt))
  );
}

function mergePrayerLogs(
  a: Record<string, PrayerLogDay>,
  b: Record<string, PrayerLogDay>
): Record<string, PrayerLogDay> {
  const result: Record<string, PrayerLogDay> = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const left = a[key];
    const right = b[key];
    if (left && right) {
      result[key] = {
        dateKey: key,
        fajr: Boolean(left.fajr || right.fajr),
        dhuhr: Boolean(left.dhuhr || right.dhuhr),
        asr: Boolean(left.asr || right.asr),
        maghrib: Boolean(left.maghrib || right.maghrib),
        isha: Boolean(left.isha || right.isha),
      };
    } else if (left || right) {
      result[key] = (left || right) as PrayerLogDay;
    }
  }
  return result;
}

function mergeTasbihItems(guest: TasbihItem[], account: TasbihItem[]): TasbihItem[] {
  const map = new Map<string, TasbihItem>();
  for (const item of account) {
    if (item?.id) map.set(item.id, item);
  }
  for (const gItem of guest) {
    if (!gItem?.id) continue;
    const existing = map.get(gItem.id);
    if (!existing) {
      map.set(gItem.id, gItem);
    } else {
      map.set(gItem.id, {
        ...existing,
        count: Math.max(Number(existing.count) || 0, Number(gItem.count) || 0),
        totalLifetime: Math.max(
          Number(existing.totalLifetime) || 0,
          Number(gItem.totalLifetime) || 0
        ),
        sessionsCompleted: Math.max(
          Number(existing.sessionsCompleted) || 0,
          Number(gItem.sessionsCompleted) || 0
        ),
        lastCompletedAt:
          String(gItem.lastCompletedAt || '') > String(existing.lastCompletedAt || '')
            ? gItem.lastCompletedAt
            : existing.lastCompletedAt,
      });
    }
  }
  return mergeWithVerifiedTasbihPresets(Array.from(map.values()));
}

function mergeQuizAttempts(a: QuizAttempt[], b: QuizAttempt[]): QuizAttempt[] {
  const map = new Map<string, QuizAttempt>();
  for (const item of [...a, ...b]) {
    if (item?.id) map.set(item.id, item);
  }
  return Array.from(map.values())
    .sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)))
    .slice(0, 100);
}

function mergeLearningProgressState(
  guest: LearningProgressState,
  account: LearningProgressState
): LearningProgressState {
  const normGuest = normalizeLearningProgress(guest);
  const normAcc = normalizeLearningProgress(account);
  const completedSet = new Set([...normAcc.completedTopicIds, ...normGuest.completedTopicIds]);
  const mergedTopics = { ...normAcc.topicProgress };

  for (const [topicId, rec] of Object.entries(normGuest.topicProgress)) {
    const prev = mergedTopics[topicId];
    if (!prev) {
      mergedTopics[topicId] = rec;
    } else {
      const rank = (s: string) => (s === 'completed' ? 3 : s === 'in_progress' ? 2 : 1);
      const win =
        rank(rec.status) > rank(prev.status)
          ? rec
          : rank(rec.status) < rank(prev.status)
            ? prev
            : String(rec.lastVisitedAt) >= String(prev.lastVisitedAt)
              ? rec
              : prev;
      mergedTopics[topicId] = win;
    }
  }

  return normalizeLearningProgress({
    completedTopicIds: Array.from(completedSet),
    topicProgress: mergedTopics,
    lastTopicId:
      String(normGuest.updatedAt) > String(normAcc.updatedAt)
        ? normGuest.lastTopicId ?? normAcc.lastTopicId
        : normAcc.lastTopicId ?? normGuest.lastTopicId,
    updatedAt: new Date().toISOString(),
  });
}

export function mergeUserAccountSnapshots(
  guestData: UserAccountSnapshot,
  accountData: UserAccountSnapshot | null,
  strategy: AuthMergeStrategy = 'latest'
): UserAccountSnapshot {
  if (!accountData) {
    return guestData;
  }

  let chosenPreferences: UserPreferences;
  if (strategy === 'keep_guest') {
    chosenPreferences = guestData.preferences;
  } else if (strategy === 'keep_account') {
    chosenPreferences = accountData.preferences;
  } else {
    chosenPreferences = guestData.preferences ?? accountData.preferences;
  }

  const latestReading =
    String(guestData.readingProgress?.updatedAt || '') >
    String(accountData.readingProgress?.updatedAt || '')
      ? guestData.readingProgress
      : accountData.readingProgress;

  return {
    preferences: chosenPreferences,
    bookmarks: mergeBookmarks(guestData.bookmarks ?? [], accountData.bookmarks ?? []),
    favorites: mergeFavorites(guestData.favorites ?? [], accountData.favorites ?? []),
    readingProgress: latestReading,
    prayerLogs: mergePrayerLogs(guestData.prayerLogs ?? {}, accountData.prayerLogs ?? {}),
    tasbih: mergeTasbihItems(guestData.tasbih ?? [], accountData.tasbih ?? []),
    quizAttempts: mergeQuizAttempts(guestData.quizAttempts ?? [], accountData.quizAttempts ?? []),
    learningProgress: mergeLearningProgressState(
      guestData.learningProgress,
      accountData.learningProgress
    ),
    announcementStates: mergeAnnouncementStates(
      guestData.announcementStates,
      accountData.announcementStates,
      strategy
    ),
  };
}

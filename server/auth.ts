import crypto from 'node:crypto';
import type express from 'express';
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
import { mergeWithVerifiedTasbihPresets } from '../src/data/tasbihPresets.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({ salt, hash: derivedKey.toString('hex') });
    });
  });
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHashHex: string
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!salt || !expectedHashHex) {
      resolve(false);
      return;
    }
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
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
        resolve(crypto.timingSafeEqual(expectedBuf, derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function extractSessionToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (/^[a-f0-9]{64}$/i.test(token)) {
      return token;
    }
  }

  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === 'string' && cookieHeader.length > 0) {
    const pairs = cookieHeader.split(';');
    for (const pair of pairs) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const key = pair.slice(0, idx).trim();
      if (key === 'noor_session') {
        const val = decodeURIComponent(pair.slice(idx + 1).trim());
        if (/^[a-f0-9]{64}$/i.test(val)) {
          return val;
        }
      }
    }
  }
  return null;
}

export function setSessionCookie(res: express.Response, req: express.Request, token: string): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const isHttps = proto.includes('https');
  const parts = [
    `noor_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=2592000',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: express.Response, req: express.Request): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const isHttps = proto.includes('https');
  const parts = [
    'noor_session=',
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

const DEFAULT_PRIMARY_ADMIN_EMAIL = 'shakhawatsvlog@gmail.com';

export function getPrimaryAdminEmail(): string {
  const configured = normalizeEmail(process.env.ADMIN_EMAIL);
  return configured && isValidEmail(configured) ? configured : DEFAULT_PRIMARY_ADMIN_EMAIL;
}

export function isAdminEmail(email: unknown): boolean {
  const normalized = normalizeEmail(email);
  return Boolean(normalized) && normalized === getPrimaryAdminEmail();
}

export function isAdminPasscodeConfigured(): boolean {
  return (process.env.ADMIN_PASSCODE || '').trim().length > 0;
}

export function verifyAdminEnvPasscode(candidate: unknown): boolean {
  const secret = (process.env.ADMIN_PASSCODE || '').trim();
  if (!secret || typeof candidate !== 'string' || !candidate) {
    return false;
  }
  const secretDigest = crypto.createHash('sha256').update(secret).digest();
  const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(secretDigest, candidateDigest);
}

export function verifyCookieOriginIfNeeded(req: express.Request): boolean {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && /^Bearer\s+[a-f0-9]{64}$/i.test(authHeader.trim())) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!host) return false;
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  const source = originHeader || refererHeader;
  if (!source) return false;
  try {
    return new URL(source).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const secret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  return Boolean(
    id &&
      secret &&
      id !== 'MY_GOOGLE_CLIENT_ID' &&
      secret !== 'MY_GOOGLE_CLIENT_SECRET'
  );
}

export function resolvePublicOrigin(req: express.Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '127.0.0.1:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

export function getGoogleCallbackUrl(req: express.Request): string {
  return `${resolvePublicOrigin(req)}/auth/callback`;
}

// Short-lived Google OAuth CSRF state store (10 minute TTL)
const oauthStates = new Map<string, { createdAt: number; origin: string }>();
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function pruneOAuthStates(): void {
  const now = Date.now();
  for (const [key, value] of oauthStates.entries()) {
    if (now - value.createdAt > OAUTH_STATE_TTL_MS) {
      oauthStates.delete(key);
    }
  }
}

export function createGoogleAuthorizationUrl(req: express.Request): string {
  pruneOAuthStates();
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const state = crypto.randomBytes(24).toString('hex');
  const origin = resolvePublicOrigin(req);
  oauthStates.set(state, { createdAt: Date.now(), origin });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleCallbackUrl(req),
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function verifyAndConsumeGoogleState(state: string): { origin: string } | null {
  pruneOAuthStates();
  const entry = oauthStates.get(state);
  if (!entry) return null;
  oauthStates.delete(state);
  if (Date.now() - entry.createdAt > OAUTH_STATE_TTL_MS) {
    return null;
  }
  return { origin: entry.origin };
}

export async function exchangeGoogleCodeForProfile(
  code: string,
  req: express.Request
): Promise<{
  email: string;
  name: string;
  googleSub: string;
  avatarUrl?: string;
}> {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = getGoogleCallbackUrl(req);

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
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

function mergeBookmarks(
  a: BookmarkItem[],
  b: BookmarkItem[]
): BookmarkItem[] {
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

function mergeFavorites(
  a: FavoriteItem[],
  b: FavoriteItem[]
): FavoriteItem[] {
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

function mergeTasbihItems(
  guest: TasbihItem[],
  account: TasbihItem[]
): TasbihItem[] {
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

function mergeQuizAttempts(
  a: QuizAttempt[],
  b: QuizAttempt[]
): QuizAttempt[] {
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
  const completedSet = new Set([
    ...normAcc.completedTopicIds,
    ...normGuest.completedTopicIds,
  ]);
  const mergedTopics = { ...normAcc.topicProgress };

  for (const [topicId, rec] of Object.entries(normGuest.topicProgress)) {
    const prev = mergedTopics[topicId];
    if (!prev) {
      mergedTopics[topicId] = rec;
    } else {
      const rank = (s: string) =>
        s === 'completed' ? 3 : s === 'in_progress' ? 2 : 1;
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
    quizAttempts: mergeQuizAttempts(
      guestData.quizAttempts ?? [],
      accountData.quizAttempts ?? []
    ),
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

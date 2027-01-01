import { listKnowledgeSources } from '../server/knowledgeSources.ts';
import {
  calculatePrayerTimes,
  resolveLocationTimezone,
  validateCoordinates,
} from '../server/prayers.ts';
import {
  evaluateDueAndNextEvent,
  extractScheduleSettingsFromPreferences,
  normalizeScheduleSettings,
  type NotificationScheduleSettings,
} from '../server/pushSchedule.ts';
import { base64UrlDecode, validateVapidPublicKey } from '../server/webPush.ts';
import { normalizeAdhanSettings } from '../src/data/adhanCatalog.ts';
import { DUA_CATEGORIES, VERIFIED_DUAS } from '../src/data/duas.ts';
import {
  HADITH_CATEGORIES,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from '../src/data/hadiths.ts';
import {
  normalizeArabicForSearch,
  validateDuaDataset,
  validateHadithDataset,
} from '../src/data/libraryValidation.ts';
import { SURAHS_META } from '../src/data/surahs.ts';
import { PRINTED_QURAN_PROXY_ALLOWLIST } from '../src/data/printedQuranEditions.ts';
import { validateAdminConfigPayload } from '../src/utils/appConfig.ts';
import type {
  AIChatMessage,
  AuthMergeStrategy,
  AuthUser,
  BookmarkItem,
  BookmarkType,
  FavoriteItem,
  FavoriteType,
  LearningProgressState,
  PrayerLogDay,
  QuizAttempt,
  QuizCategory,
  QuizDifficulty,
  ReadingProgress,
  TasbihItem,
  UserAccountSnapshot,
  UserPreferences,
} from '../src/types/noor.ts';
import {
  buildSessionCookieHeader,
  consumeNativeOAuthHandoffCode,
  createGoogleAuthorizationUrl,
  dummyPasswordCheck,
  exchangeGoogleCodeForProfile,
  extractSessionToken,
  generateSessionToken,
  getAllowedOrigins,
  getGoogleCallbackUrl,
  hashPassword,
  hashSessionToken,
  isAdminEmail,
  isGoogleOAuthConfigured,
  isRequestOriginAllowed,
  isValidEmail,
  isValidPkceValue,
  issueNativeOAuthHandoffCode,
  mergeUserAccountSnapshots,
  normalizeEmail,
  resolveOrCreateGuestIdentity,
  validatePasswordStrength,
  verifyAdminEnvPasscode,
  verifyAndConsumeGoogleState,
  verifyCookieOriginIfNeeded,
  verifyPassword,
} from './auth.ts';
import {
  appendChatMessages,
  checkD1Health,
  checkD1RateLimit,
  claimInitialAdminPassword,
  clearChatMessages,
  createEmailUser,
  createUserSession,
  deleteBrandLogoMedia,
  deleteConversation,
  deleteGuestBookmark,
  deleteGuestFavorite,
  deleteUserAccountData,
  deleteUserSession,
  ensureConversation,
  ensureEnvAdminUserRecord,
  getAdminBootstrapStatus,
  getAppRuntimeConfig,
  getBrandLogoMedia,
  getChatMessages,
  getGuestSnapshot,
  getUserByEmail,
  getUserById,
  getUserBySessionTokenHash,
  getUserDataSnapshot,
  listConversations,
  PartialAccountDeletionError,
  resetAppRuntimeConfig,
  revokeOtherUserSessions,
  saveAppRuntimeConfig,
  saveBrandLogoMedia,
  saveGuestLearningProgress,
  saveGuestPrayerLogDay,
  saveGuestPreferences,
  saveGuestQuizAttempt,
  saveGuestReadingProgress,
  saveGuestTasbihItems,
  saveUserDataSnapshot,
  toPublicAuthUser,
  updateConversationTitleIfDefault,
  updateUserPassword,
  updateUserProfile,
  upsertGuestBookmark,
  upsertGuestFavorite,
  upsertGoogleUser,
} from './db.ts';
import {
  getRecentDedupeKeysForSubscription,
  getVapidCredentialsFromEnv,
  listPushSubscriptionsForOwner,
  migrateGuestPushSubscriptionsToUser,
  removePushSubscription,
  runScheduledPushNotifications,
  sendTestPushForOwner,
  syncPushSubscriptionsScheduleForOwner,
  upsertPushSubscription,
} from './pushDb.ts';
import { classifyGeminiError } from '../server/aiShared.ts';
import {
  askIslamicAssistantWorker,
  askIslamicAssistantWorkerStream,
  buildWelcomeAssistantMessage,
  generateIslamicQuizWorker,
} from './gemini.ts';
import {
  getLocalCachedOrFallbackSurahs,
  getSurahDetail,
  searchQuranVerses,
} from './quranService.ts';
import {
  bumpQuranContentRevision,
  getAdminLiveContentStatus,
  getLiveContentManifest,
  getPronunciationDatasetPayload,
  manifestToAppContentVersions,
  publishPronunciationDataset,
  rollbackPronunciationDataset,
} from './liveContentDb.ts';
import {
  createAdminReel,
  createReelDiscoverySource,
  deleteAdminReel,
  deleteReelDiscoverySource,
  getReelAdminSettings,
  listAdminReelReports,
  listAdminReels,
  listPublicReels,
  listReelCategories,
  listReelDiscoverySources,
  resolveAdminReelReport,
  saveReelAdminSettings,
  submitReelReport,
  toggleReelDiscoverySource,
  updateAdminReel,
  updateAdminReelStatus,
  upsertReelCategory,
} from './reelsDb.ts';
import {
  getReelDiscoveryStatus,
  isYouTubeApiConfigured,
  listReelDiscoveryJobs,
  lookupSingleYouTubeVideo,
  runScheduledYouTubeDiscovery,
  runYouTubeDiscoveryBatch,
  testYouTubeApiConnectivity,
} from './youtubeDiscovery.ts';
import { extractYouTubeVideoId } from '../src/utils/reelUrl.ts';
import type { Env } from './types.ts';

const ALLOWED_BOOKMARK_TYPES = new Set<BookmarkType>([
  'ayah',
  'dua',
  'hadith',
  'ai_answer',
]);
const ALLOWED_FAVORITE_TYPES = new Set<FavoriteType>(['dua', 'hadith', 'ayah']);
const ALLOWED_QUIZ_CATEGORIES = new Set<QuizCategory>([
  'aqeedah',
  'salah',
  'quran',
  'hadith',
  'seerah',
  'manners',
  'ramadan',
  'zakat_hajj',
  'history',
  'Islamic History',
  'Quran',
  'Hadith',
  'Seerah',
  'Basic Islamic Knowledge',
]);
const ALLOWED_QUIZ_DIFFICULTIES = new Set<QuizDifficulty>([
  'Beginner',
  'Intermediate',
  'Advanced',
  'Scholar',
]);
const ALLOWED_QUIZ_LANGUAGES = new Set<'en' | 'bn' | 'ar'>(['en', 'bn', 'ar']);
const ALLOWED_CALC_METHODS = new Set<UserPreferences['calculationMethod']>([
  'MuslimWorldLeague',
  'NorthAmerica',
  'Egyptian',
  'UmmAlQura',
  'Karachi',
  'Dubai',
  'Singapore',
  'Tehran',
  'Turkey',
  'MoonsightingCommittee',
  'Kuwait',
  'Qatar',
]);
const ALLOWED_MADHABS = new Set<UserPreferences['madhab']>(['Shafi', 'Hanafi']);

const RATE_WINDOW_MS = 60_000;
const AI_RATE_MAX_REQUESTS = 24;
const AI_SHARED_IP_AUTH_MAX_REQUESTS = 120;
const AI_SHARED_IP_GUEST_MAX_REQUESTS = 72;
const AUTH_RATE_MAX_REQUESTS = 30;
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024;

async function checkScopedAiRateLimit(
  db: D1Database,
  request: Request,
  authUser: AuthUser | null,
  guest: { guestId: string; isNew: boolean }
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ip = getClientIpKey(request);

  if (authUser) {
    const userRl = await checkD1RateLimit(
      db,
      `ai:user:${authUser.id}`,
      RATE_WINDOW_MS,
      AI_RATE_MAX_REQUESTS
    );
    if (!userRl.allowed) return userRl;
    return checkD1RateLimit(
      db,
      `ai:ip-auth:${ip}`,
      RATE_WINDOW_MS,
      AI_SHARED_IP_AUTH_MAX_REQUESTS
    );
  }

  if (!guest.isNew) {
    const guestRl = await checkD1RateLimit(
      db,
      `ai:guest:${guest.guestId}`,
      RATE_WINDOW_MS,
      AI_RATE_MAX_REQUESTS
    );
    if (!guestRl.allowed) return guestRl;
    return checkD1RateLimit(
      db,
      `ai:ip-guest:${ip}`,
      RATE_WINDOW_MS,
      AI_SHARED_IP_GUEST_MAX_REQUESTS
    );
  }

  const newGuestIpRl = await checkD1RateLimit(
    db,
    `ai:ip-new:${ip}`,
    RATE_WINDOW_MS,
    AI_RATE_MAX_REQUESTS
  );
  if (!newGuestIpRl.allowed) return newGuestIpRl;
  return checkD1RateLimit(
    db,
    `ai:ip-guest:${ip}`,
    RATE_WINDOW_MS,
    AI_SHARED_IP_GUEST_MAX_REQUESTS
  );
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
  cookies?: string[]
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(extraHeaders ?? {}),
  });
  if (cookies) {
    for (const c of cookies) {
      if (c) headers.append('Set-Cookie', c);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function htmlResponse(
  html: string,
  status = 200,
  cookies?: string[]
): Response {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (cookies) {
    for (const c of cookies) {
      if (c) headers.append('Set-Cookie', c);
    }
  }
  return new Response(html, { status, headers });
}

function safeJsonForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildNativeOAuthRedirectResponse(
  deepLinkUrl: string,
  heading: string,
  description: string
): Response {
  if (!deepLinkUrl.startsWith('qalb://oauth-callback?')) {
    return htmlResponse(
      `<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
        <p>Invalid native callback destination.</p>
      </body></html>`,
      400
    );
  }
  const safeHref = escapeHtml(deepLinkUrl);
  const body = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
    <body style="font-family:system-ui,-apple-system,sans-serif;background:#040B0E;color:#E6F7F8;padding:32px 24px;text-align:center;">
      <h3 style="margin:0 0 8px;">${escapeHtml(heading)}</h3>
      <p style="margin:0 0 20px;opacity:0.85;">${escapeHtml(description)}</p>
      <a href="${safeHref}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#0F766E;color:#FFFFFF;text-decoration:none;font-weight:600;">Return to QALB</a>
    </body></html>`;
  return new Response(body, {
    status: 302,
    headers: {
      Location: deepLinkUrl,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

class HttpRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function mapWorkerAiUpstreamError(
  err: unknown,
  context: 'chat' | 'quiz'
): { status: number; code: string; message: string; retryable: boolean; retryAfterSec?: number } {
  const classified = classifyGeminiError(err);
  if (classified.code === 'AI_PROCESSING_ERROR') {
    return {
      status: classified.status,
      code: classified.code,
      retryable: classified.retryable,
      retryAfterSec: classified.retryAfterSec,
      message:
        context === 'chat'
          ? 'Islamic AI assistant encountered an unexpected error. Please try again.'
          : 'Unable to generate AI quiz questions right now. Please try again.',
    };
  }
  return classified;
}

async function parseJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes: number = MAX_JSON_BODY_BYTES
): Promise<T> {
  const contentLen = Number(request.headers.get('content-length') || 0);
  if (contentLen > maxBytes) {
    throw new HttpRequestError(
      413,
      `Request payload exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`
    );
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new HttpRequestError(
      413,
      `Request payload exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`
    );
  }
  if (!text.trim()) {
    return {} as T;
  }
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new HttpRequestError(415, 'Content-Type must be application/json.');
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpRequestError(400, 'Malformed JSON request body.');
  }
}

function getClientIpKey(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

async function resolveAuthUser(request: Request, env: Env): Promise<AuthUser | null> {
  const token = extractSessionToken(request);
  if (!token) return null;
  const hash = await hashSessionToken(token);
  return getUserBySessionTokenHash(env.DB, env, hash);
}

async function requireAdmin(
  request: Request,
  env: Env
): Promise<{ user: AuthUser } | { response: Response }> {
  const user = await resolveAuthUser(request, env);
  if (!user) {
    return { response: jsonResponse({ error: 'Administrator authentication required.' }, 401) };
  }
  if (!user.isAdmin || !isAdminEmail(user.email, env)) {
    return {
      response: jsonResponse({ error: 'Forbidden: administrator authorization required.' }, 403),
    };
  }
  return { user };
}

async function requireAdminMutation(
  request: Request,
  env: Env
): Promise<{ user: AuthUser } | { response: Response }> {
  if (!verifyCookieOriginIfNeeded(request, env)) {
    return {
      response: jsonResponse({ error: 'Cross-origin administrative mutation rejected.' }, 403),
    };
  }
  return requireAdmin(request, env);
}

function decodeBase64ToBytes(base64: string): Uint8Array | null {
  try {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function validateAndDecodeBrandLogoDataUrl(raw: unknown): {
  mimeType: string;
  base64: string;
} | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  if (base64.length > 720_000) return null;
  const buf = decodeBase64ToBytes(base64);
  if (!buf || buf.length === 0 || buf.length > 500 * 1024) return null;

  const isPng =
    mimeType === 'image/png' &&
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  const isJpeg =
    mimeType === 'image/jpeg' &&
    buf.length >= 4 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff;
  const isWebp =
    mimeType === 'image/webp' &&
    buf.length >= 12 &&
    buf[0] === 0x52 && // R
    buf[1] === 0x49 && // I
    buf[2] === 0x46 && // F
    buf[3] === 0x46 && // F
    buf[8] === 0x57 && // W
    buf[9] === 0x45 && // E
    buf[10] === 0x42 && // B
    buf[11] === 0x50; // P

  if (!isPng && !isJpeg && !isWebp) return null;
  return { mimeType, base64 };
}

function applyCorsHeaders(request: Request, env: Env, response: Response): Response {
  const reqOrigin = request.headers.get('origin');
  const allowed = getAllowedOrigins(env);
  const headers = new Headers(response.headers);
  headers.set('Vary', 'Origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');

  if (reqOrigin) {
    try {
      const normalized = new URL(reqOrigin).origin;
      if (allowed.has(normalized)) {
        headers.set('Access-Control-Allow-Origin', normalized);
        headers.set('Access-Control-Allow-Credentials', 'true');
        headers.set(
          'Access-Control-Allow-Headers',
          'Content-Type, Accept, Authorization, X-Noor-Guest-Token, X-Requested-With, Range'
        );
        headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, HEAD');
        headers.set(
          'Access-Control-Expose-Headers',
          'X-Noor-Guest-Token, Retry-After, Content-Length, Content-Range, Accept-Ranges'
        );
      }
    } catch {
      // ignore invalid origin header
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function guestHeadersAndCookies(guest: {
  signedToken: string;
  setCookieHeader?: string;
}): { headers: Record<string, string>; cookies: string[] } {
  return {
    headers: { 'X-Noor-Guest-Token': guest.signedToken },
    cookies: guest.setCookieHeader ? [guest.setCookieHeader] : [],
  };
}

const ALLOWED_HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'HEAD']);
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function routeRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  if (!ALLOWED_HTTP_METHODS.has(method)) {
    return jsonResponse({ error: `Method ${method} not allowed.` }, 405, {
      Allow: 'GET, POST, PUT, DELETE, OPTIONS',
    });
  }

  // CORS Preflight
  if (method === 'OPTIONS') {
    if (!isRequestOriginAllowed(request, env)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, {
      status: 204,
      headers: { 'Access-Control-Max-Age': '86400' },
    });
  }

  // Strict origin allowlist enforcement on all state-changing HTTP methods
  if (MUTATING_METHODS.has(method) && !isRequestOriginAllowed(request, env)) {
    return jsonResponse({ error: 'Cross-origin request from untrusted origin blocked.' }, 403);
  }

  // 1. Health check
  if (method === 'GET' && pathname === '/api/health') {
    const d1 = await checkD1Health(env.DB);
    return jsonResponse({
      ok: d1.ok,
      service: 'noor-ai',
      runtime: 'cloudflare-workers',
      d1Tables: d1.tableCount,
    });
  }

  // 2. Auth config
  if (method === 'GET' && pathname === '/api/auth/config') {
    return jsonResponse({
      googleOAuthConfigured: isGoogleOAuthConfigured(env),
      callbackUrl: getGoogleCallbackUrl(request, env),
      passwordResetEmailConfigured: false,
    });
  }

  // 3. Auth me
  if (method === 'GET' && pathname === '/api/auth/me') {
    const user = await resolveAuthUser(request, env);
    return jsonResponse({
      authenticated: Boolean(user),
      user,
    });
  }

  // 3b. Admin setup status check (does not reveal admin email)
  if (method === 'GET' && pathname === '/api/auth/admin-setup-status') {
    const email = normalizeEmail(url.searchParams.get('email'));
    if (!isAdminEmail(email, env)) {
      return jsonResponse({ canClaimInitialPassword: false });
    }
    const status = await getAdminBootstrapStatus(env.DB, env);
    return jsonResponse({ canClaimInitialPassword: status.canClaimInitialPassword });
  }

  // 4. Register
  if (method === 'POST' && pathname === '/api/auth/register') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `auth-reg:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many registration attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    try {
      const body = await parseJsonBody<{ email?: unknown; name?: unknown; password?: unknown }>(
        request
      );
      const email = normalizeEmail(body.email);
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
      const password = body.password;

      if (!isValidEmail(email)) {
        return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
      }
      if (isAdminEmail(email, env)) {
        return jsonResponse(
          {
            error:
              'This email is reserved for the QALB administrator. Please sign in using your configured passcode, Google Sign-In, or first-run admin setup.',
          },
          403
        );
      }
      if (!name || name.length < 2) {
        return jsonResponse({ error: 'Please enter your name (at least 2 characters).' }, 400);
      }
      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.ok) {
        return jsonResponse({ error: pwCheck.error }, 400);
      }
      if (await getUserByEmail(env.DB, email)) {
        return jsonResponse(
          { error: 'An account with this email already exists. Please sign in instead.' },
          409
        );
      }

      const { salt, hash } = await hashPassword(password as string);
      const user = await createEmailUser(env.DB, env, {
        id: `usr-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
        email,
        name,
        passwordHash: hash,
        passwordSalt: salt,
      });

      const token = generateSessionToken();
      await createUserSession(env.DB, user.id, await hashSessionToken(token));
      return jsonResponse({ user, token }, 201, undefined, [
        buildSessionCookieHeader(request, token, false),
      ]);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to register account.' },
        400
      );
    }
  }

  // 5. Login (with ADMIN_PASSCODE support + transparent legacy scrypt -> PBKDF2 upgrade on success)
  if (method === 'POST' && pathname === '/api/auth/login') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `auth-login:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many sign-in attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    try {
      const body = await parseJsonBody<{ email?: unknown; password?: unknown }>(request);
      const email = normalizeEmail(body.email);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!isValidEmail(email) || !password) {
        return jsonResponse({ error: 'Email and password are required.' }, 400);
      }

      if (isAdminEmail(email, env) && (await verifyAdminEnvPasscode(password, env))) {
        const adminRow = await ensureEnvAdminUserRecord(env.DB, env, email);
        const token = generateSessionToken();
        await createUserSession(env.DB, adminRow.id, await hashSessionToken(token));
        return jsonResponse(
          {
            user: toPublicAuthUser(adminRow, env),
            token,
          },
          200,
          undefined,
          [buildSessionCookieHeader(request, token, false)]
        );
      }

      const existing = await getUserByEmail(env.DB, email);
      if (!existing) {
        await dummyPasswordCheck(password);
        return jsonResponse({ error: 'Invalid email or password.' }, 401);
      }
      if (!existing.passwordHash || !existing.passwordSalt) {
        return jsonResponse(
          {
            error:
              existing.authProvider === 'google'
                ? 'This account uses Google Sign-In. Please continue with Google.'
                : 'Password login is not enabled for this account yet.',
          },
          400
        );
      }

      const check = await verifyPassword(password, existing.passwordSalt, existing.passwordHash);
      if (!check.valid) {
        return jsonResponse({ error: 'Invalid email or password.' }, 401);
      }

      // Safely upgrade legacy Node scrypt hashes to Web Crypto PBKDF2 ONLY AFTER verification passes
      if (check.needsRehash) {
        const upgraded = await hashPassword(password);
        await updateUserPassword(env.DB, existing.id, upgraded.hash, upgraded.salt);
      }

      const token = generateSessionToken();
      await createUserSession(env.DB, existing.id, await hashSessionToken(token));
      const user = await getUserById(env.DB, existing.id);

      return jsonResponse(
        {
          user: user ? toPublicAuthUser(user, env) : null,
          token,
        },
        200,
        undefined,
        [buildSessionCookieHeader(request, token, false)]
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to sign in.' },
        500
      );
    }
  }

  // 5b. One-time First-Run Admin Password Claim (locked once ADMIN_PASSCODE is configured or claimed)
  if (method === 'POST' && pathname === '/api/admin/bootstrap') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `admin-bootstrap:${ip}`, RATE_WINDOW_MS, 10);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many setup attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    try {
      const body = await parseJsonBody<{ email?: unknown; name?: unknown; password?: unknown }>(
        request
      );
      const email = normalizeEmail(body.email);
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
      const password = body.password;

      if (!isAdminEmail(email, env)) {
        return jsonResponse(
          { error: 'Only the authorized administrator email may claim initial admin access.' },
          403
        );
      }

      const status = await getAdminBootstrapStatus(env.DB, env);
      if (!status.canClaimInitialPassword) {
        return jsonResponse(
          {
            error: status.envPasscodeConfigured
              ? 'Administrator login uses the server environment passcode.'
              : 'Administrator password has already been claimed. Please sign in normally.',
          },
          409
        );
      }

      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.ok) {
        return jsonResponse({ error: pwCheck.error }, 400);
      }

      const { salt, hash } = await hashPassword(password as string);
      const user = await claimInitialAdminPassword(env.DB, env, {
        email,
        name: name || 'QALB Administrator',
        passwordHash: hash,
        passwordSalt: salt,
      });

      const token = generateSessionToken();
      await createUserSession(env.DB, user.id, await hashSessionToken(token));
      return jsonResponse({ user, token }, 201, undefined, [
        buildSessionCookieHeader(request, token, false),
      ]);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to complete admin setup.' },
        400
      );
    }
  }

  // 5c. Public Runtime Configuration & Branding Media
  if (method === 'GET' && pathname === '/api/config') {
    const [config, manifest] = await Promise.all([
      getAppRuntimeConfig(env.DB),
      getLiveContentManifest(env.DB),
    ]);
    return jsonResponse(
      {
        config: {
          ...config,
          contentVersions: manifestToAppContentVersions(manifest),
        },
      },
      200,
      {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      }
    );
  }

  // 5c-ii. Public Live Content Manifest (Quran revisions + Bengali pronunciation dataset metadata)
  if (method === 'GET' && pathname === '/api/content/manifest') {
    const manifest = await getLiveContentManifest(env.DB);
    return jsonResponse(manifest, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  // 5c-iii. Public Verified Bengali Pronunciation Dataset Download (GET|HEAD + ETag + SHA-256 header)
  if ((method === 'GET' || method === 'HEAD') && pathname === '/api/content/pronunciation') {
    const revParam = url.searchParams.get('revision');
    let requestedRev: number | null = null;
    if (revParam !== null && revParam.trim() !== '') {
      const parsed = Number(revParam);
      if (!Number.isInteger(parsed) || parsed < 1) {
        return jsonResponse({ error: 'Invalid dataset revision parameter.' }, 400);
      }
      requestedRev = parsed;
    }
    try {
      const dataset = await getPronunciationDatasetPayload(env.DB, requestedRev);
      if (!dataset) {
        return jsonResponse(
          { error: 'No remote Bengali pronunciation dataset is currently published.' },
          404
        );
      }
      const etag = `"sha256-${dataset.manifest.sha256}"`;
      const ifNoneMatch = request.headers.get('if-none-match');
      if (ifNoneMatch && ifNoneMatch.trim() === etag) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: etag,
            'X-Content-SHA256': dataset.manifest.sha256,
            'X-Dataset-Revision': String(dataset.manifest.revision),
          },
        });
      }
      const bodyBytes = new TextEncoder().encode(dataset.jsonText);
      const outHeaders = new Headers({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': String(bodyBytes.byteLength),
        ETag: etag,
        'X-Content-SHA256': dataset.manifest.sha256,
        'X-Dataset-Revision': String(dataset.manifest.revision),
        'X-Dataset-Version': dataset.manifest.version,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control':
          requestedRev !== null
            ? 'public, max-age=300, immutable'
            : 'no-store, no-cache, must-revalidate',
      });
      return new Response(method === 'HEAD' ? null : bodyBytes, {
        status: 200,
        headers: outHeaders,
      });
    } catch (err) {
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Unable to serve pronunciation dataset.',
        },
        500
      );
    }
  }

  if (method === 'GET' && pathname === '/api/config/logo') {
    const media = await getBrandLogoMedia(env.DB);
    if (!media) {
      return jsonResponse({ error: 'No custom brand logo uploaded.' }, 404);
    }
    const bytes = decodeBase64ToBytes(media.dataBase64);
    if (!bytes) {
      return jsonResponse({ error: 'Stored brand logo is corrupted.' }, 500);
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': media.mimeType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // 5d. Server-Verified Administrator Control Panel APIs
  if (method === 'GET' && pathname === '/api/admin/status') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const [bootstrapStatus, config] = await Promise.all([
      getAdminBootstrapStatus(env.DB, env),
      getAppRuntimeConfig(env.DB),
    ]);
    return jsonResponse(
      {
        admin: check.user,
        bootstrapStatus,
        config,
      },
      200,
      { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
    );
  }

  if (method === 'GET' && pathname === '/api/admin/config') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const config = await getAppRuntimeConfig(env.DB);
    return jsonResponse({ config }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'PUT' && pathname === '/api/admin/config') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<{ config?: unknown }>(request);
      if (!body.config || typeof body.config !== 'object') {
        return jsonResponse({ error: 'Configuration payload is required.' }, 400);
      }
      const configCheck = validateAdminConfigPayload(body.config);
      if (!configCheck.valid) {
        return jsonResponse({ error: configCheck.error }, 400);
      }
      const saved = await saveAppRuntimeConfig(env.DB, body.config, check.user.email);
      return jsonResponse({ config: saved }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save configuration.' },
        400
      );
    }
  }

  if (method === 'POST' && pathname === '/api/admin/config/reset') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const config = await resetAppRuntimeConfig(env.DB, check.user.email);
    return jsonResponse({ config }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/logo') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<{ imageDataUrl?: unknown }>(request);
      const decoded = validateAndDecodeBrandLogoDataUrl(body.imageDataUrl);
      if (!decoded) {
        return jsonResponse(
          { error: 'Brand logo must be a valid PNG, JPG, or WebP image under 500 KB.' },
          400
        );
      }
      await saveBrandLogoMedia(env.DB, decoded.mimeType, decoded.base64);
      const current = await getAppRuntimeConfig(env.DB);
      const logoUrl = `/api/config/logo?v=${Date.now()}`;
      const updatedConfig = await saveAppRuntimeConfig(
        env.DB,
        {
          ...current,
          branding: {
            ...current.branding,
            logoUrl,
          },
        },
        check.user.email
      );
      return jsonResponse({ logoUrl, config: updatedConfig });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to upload brand logo.' },
        400
      );
    }
  }

  if (method === 'DELETE' && pathname === '/api/admin/logo') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    await deleteBrandLogoMedia(env.DB);
    const current = await getAppRuntimeConfig(env.DB);
    const updatedConfig = await saveAppRuntimeConfig(
      env.DB,
      {
        ...current,
        branding: {
          ...current.branding,
          logoUrl: 'qalb-logo.jpg',
        },
      },
      check.user.email
    );
    return jsonResponse({ logoUrl: 'qalb-logo.jpg', config: updatedConfig });
  }

  // 5e. Server-Verified Admin Live Content Management APIs
  if (method === 'GET' && pathname === '/api/admin/content') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const status = await getAdminLiveContentStatus(env.DB);
    return jsonResponse(status, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/content/quran-bump') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<{ surahNumbers?: unknown }>(request);
      const surahNumbers = Array.isArray(body.surahNumbers)
        ? body.surahNumbers.map((n) => Number(n))
        : undefined;
      await bumpQuranContentRevision(env.DB, {
        surahNumbers,
        updatedBy: check.user.email,
      });
      const status = await getAdminLiveContentStatus(env.DB);
      return jsonResponse(status, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to bump Quran revision.' },
        400
      );
    }
  }

  if (method === 'POST' && pathname === '/api/admin/content/pronunciation') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      // Allow up to 4.5 MB envelope for the full 114-Surah Bengali pronunciation JSON (~1.66 MB raw)
      const body = await parseJsonBody<{
        datasetVersion?: unknown;
        sourceLabel?: unknown;
        notes?: unknown;
        payload?: unknown;
      }>(request, 4_718_592);
      const result = await publishPronunciationDataset(env.DB, {
        datasetVersion: body.datasetVersion,
        sourceLabel: body.sourceLabel,
        notes: body.notes,
        payload: body.payload,
        publishedBy: check.user.email,
      });
      return jsonResponse(result, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Unable to publish pronunciation dataset.',
        },
        400
      );
    }
  }

  if (method === 'POST' && pathname === '/api/admin/content/pronunciation/rollback') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<{
        targetRevision?: unknown;
        useBundled?: unknown;
      }>(request);
      const status = await rollbackPronunciationDataset(env.DB, {
        targetRevision:
          typeof body.targetRevision === 'number' ? body.targetRevision : null,
        useBundled: Boolean(body.useBundled),
        updatedBy: check.user.email,
      });
      return jsonResponse(status, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Unable to roll back pronunciation dataset.',
        },
        400
      );
    }
  }

  // 5f. Islamic Reels — Public Metadata Feed & Reporting APIs (Phase 1)
  if (method === 'GET' && pathname === '/api/reels/categories') {
    const categories = await listReelCategories(env.DB, { includeInactive: false });
    return jsonResponse(
      { categories },
      200,
      { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' }
    );
  }

  if (method === 'GET' && pathname === '/api/reels') {
    try {
      const category = url.searchParams.get('category') ?? 'for-you';
      const cursor = url.searchParams.get('cursor');
      const rawLimit = url.searchParams.get('limit');
      const limit = rawLimit !== null ? Number(rawLimit) : 8;
      if (!Number.isFinite(limit) || limit < 1 || limit > 20) {
        return jsonResponse({ error: 'Limit must be between 1 and 20.' }, 400);
      }
      const feed = await listPublicReels(env.DB, { category, cursor, limit });
      return jsonResponse(feed, 200, {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=180',
      });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to load reels feed.' },
        400
      );
    }
  }

  const publicReelReportMatch = /^\/api\/reels\/([A-Za-z0-9_-]{3,80})\/report$/.exec(pathname);
  if (method === 'POST' && publicReelReportMatch) {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `reel-report:${ip}`, RATE_WINDOW_MS, 10);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many report submissions. Please wait before submitting another.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    try {
      const body = await parseJsonBody<{ reason?: unknown; details?: unknown }>(request);
      const authUser = await resolveAuthUser(request, env);
      const reporterKey = authUser ? `user:${authUser.id}` : `ip:${ip}`;
      const result = await submitReelReport(env.DB, publicReelReportMatch[1], body, reporterKey);
      return jsonResponse(result, 201);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to submit report.' },
        400
      );
    }
  }

  // 5g. Islamic Reels — Server-Verified Admin Management APIs (Phase 1)
  if (method === 'GET' && pathname === '/api/admin/reels') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const status = url.searchParams.get('status') ?? 'all';
    const category = url.searchParams.get('category') ?? 'all';
    const data = await listAdminReels(env.DB, { status, category });
    return jsonResponse(data, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/reels') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const enrichedBody: Record<string, unknown> = { ...body };
      if (isYouTubeApiConfigured(env) && typeof body.url === 'string') {
        const ytId = extractYouTubeVideoId(body.url);
        if (ytId) {
          const meta = await lookupSingleYouTubeVideo(ytId, env.YOUTUBE_API_KEY!.trim());
          if (!String(enrichedBody.title ?? '').trim()) enrichedBody.title = meta.title;
          if (!String(enrichedBody.creatorName ?? '').trim()) enrichedBody.creatorName = meta.creatorName;
          if (!String(enrichedBody.creatorUrl ?? '').trim() && meta.creatorUrl) {
            enrichedBody.creatorUrl = meta.creatorUrl;
          }
          if (!String(enrichedBody.thumbnailUrl ?? '').trim()) enrichedBody.thumbnailUrl = meta.thumbnailUrl;
          if (
            (enrichedBody.durationSeconds === undefined ||
              enrichedBody.durationSeconds === null ||
              String(enrichedBody.durationSeconds).trim() === '') &&
            meta.durationSeconds !== null
          ) {
            enrichedBody.durationSeconds = meta.durationSeconds;
          }
          if (!meta.embeddable) {
            enrichedBody.embedSupported = false;
          }
        }
      }
      const reel = await createAdminReel(env.DB, enrichedBody, check.user.email);
      return jsonResponse({ reel }, 201, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to add video.' },
        400
      );
    }
  }

  if (method === 'GET' && pathname === '/api/admin/reels/categories') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const categories = await listReelCategories(env.DB, { includeInactive: true });
    return jsonResponse({ categories }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/reels/categories') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const category = await upsertReelCategory(env.DB, body);
      return jsonResponse({ category }, 201, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save category.' },
        400
      );
    }
  }

  const adminReelCatMatch = /^\/api\/admin\/reels\/categories\/([A-Za-z0-9_-]{3,80})$/.exec(
    pathname
  );
  if (method === 'PUT' && adminReelCatMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const category = await upsertReelCategory(env.DB, {
        ...body,
        id: adminReelCatMatch[1],
      });
      return jsonResponse({ category }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update category.' },
        400
      );
    }
  }

  if (method === 'GET' && pathname === '/api/admin/reels/reports') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const status = url.searchParams.get('status') ?? 'all';
    const reports = await listAdminReelReports(env.DB, status);
    return jsonResponse({ reports }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  const adminReelReportMatch = /^\/api\/admin\/reels\/reports\/([A-Za-z0-9_-]{3,80})$/.exec(
    pathname
  );
  if (method === 'PUT' && adminReelReportMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const report = await resolveAdminReelReport(
        env.DB,
        adminReelReportMatch[1],
        body,
        check.user.email
      );
      return jsonResponse({ report }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to resolve report.' },
        400
      );
    }
  }

  if (method === 'GET' && pathname === '/api/admin/reels/sources') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const sources = await listReelDiscoverySources(env.DB);
    return jsonResponse({ sources }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/reels/sources') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const source = await createReelDiscoverySource(env.DB, body);
      return jsonResponse({ source }, 201, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to add discovery source.' },
        400
      );
    }
  }

  const adminReelSourceMatch = /^\/api\/admin\/reels\/sources\/([A-Za-z0-9_-]{3,80})$/.exec(
    pathname
  );
  if (method === 'PUT' && adminReelSourceMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<{ isActive?: unknown }>(request);
      const source = await toggleReelDiscoverySource(
        env.DB,
        adminReelSourceMatch[1],
        Boolean(body.isActive)
      );
      return jsonResponse({ source }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update source.' },
        400
      );
    }
  }

  if (method === 'DELETE' && adminReelSourceMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const deleted = await deleteReelDiscoverySource(env.DB, adminReelSourceMatch[1]);
    return jsonResponse({ ok: deleted }, deleted ? 200 : 404);
  }

  if (method === 'GET' && pathname === '/api/admin/reels/settings') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const settings = await getReelAdminSettings(env.DB);
    return jsonResponse({ settings }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'PUT' && pathname === '/api/admin/reels/settings') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const settings = await saveReelAdminSettings(env.DB, body, check.user.email);
      return jsonResponse({ settings }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save Reels settings.' },
        400
      );
    }
  }

  // 5h. Islamic Reels — Phase 2 YouTube Discovery & Metadata Lookup (Admin Only)
  if (method === 'GET' && pathname === '/api/admin/reels/discovery/status') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const status = await getReelDiscoveryStatus(env);
    return jsonResponse(status, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'GET' && pathname === '/api/admin/reels/jobs') {
    const check = await requireAdmin(request, env);
    if ('response' in check) return check.response;
    const jobs = await listReelDiscoveryJobs(env.DB, 30);
    return jsonResponse({ jobs }, 200, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  if (method === 'POST' && pathname === '/api/admin/reels/discovery/run') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(
      env.DB,
      `yt-discovery-run:${ip}`,
      RATE_WINDOW_MS,
      6
    );
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many discovery runs. Please wait before running again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    if (!isYouTubeApiConfigured(env)) {
      return jsonResponse(
        {
          error:
            'YOUTUBE_API_KEY is not configured. Add it as a Cloudflare Worker secret to enable YouTube Data API v3 discovery.',
        },
        503
      );
    }
    try {
      const body = await parseJsonBody<{ sourceId?: unknown }>(request).catch(() => ({
        sourceId: undefined,
      }));
      const sourceId =
        typeof body.sourceId === 'string' && /^[A-Za-z0-9_-]{3,80}$/.test(body.sourceId)
          ? body.sourceId
          : undefined;
      const result = await runYouTubeDiscoveryBatch(env, {
        sourceId,
        respectEnabledFlag: false,
        respectInterval: false,
      });
      return jsonResponse(result, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'YouTube discovery failed.' },
        500
      );
    }
  }

  if (method === 'POST' && pathname === '/api/admin/reels/youtube/lookup') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(
      env.DB,
      `yt-lookup:${ip}`,
      RATE_WINDOW_MS,
      20
    );
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many lookup requests. Please wait a moment.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    if (!isYouTubeApiConfigured(env)) {
      return jsonResponse(
        {
          error:
            'YOUTUBE_API_KEY is not configured in Cloudflare Worker secrets. You can still enter metadata manually.',
        },
        503
      );
    }
    try {
      const body = await parseJsonBody<{ url?: unknown; videoId?: unknown }>(request);
      const raw = typeof body.url === 'string' ? body.url : typeof body.videoId === 'string' ? body.videoId : '';
      const videoId = extractYouTubeVideoId(raw);
      if (!videoId) {
        return jsonResponse(
          { error: 'Provide a valid public YouTube video URL, Shorts URL, youtu.be link, or 11-char video ID.' },
          400
        );
      }
      const metadata = await lookupSingleYouTubeVideo(videoId, env.YOUTUBE_API_KEY!.trim());
      return jsonResponse({ metadata }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to fetch YouTube metadata.' },
        400
      );
    }
  }

  if (method === 'POST' && pathname === '/api/admin/reels/youtube/test-connection') {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `yt-test-conn:${ip}`, RATE_WINDOW_MS, 10);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many connectivity test requests. Please wait a moment.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    const result = await testYouTubeApiConnectivity(env);
    return jsonResponse(result, result.ok ? 200 : result.status === 'not_configured' ? 503 : 502, {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
  }

  const adminReelStatusMatch = /^\/api\/admin\/reels\/([A-Za-z0-9_-]{3,80})\/status$/.exec(
    pathname
  );
  if (method === 'PATCH' && adminReelStatusMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const reel = await updateAdminReelStatus(
        env.DB,
        adminReelStatusMatch[1],
        body,
        check.user.email
      );
      return jsonResponse({ reel }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update video status.' },
        400
      );
    }
  }

  const adminReelIdMatch = /^\/api\/admin\/reels\/([A-Za-z0-9_-]{3,80})$/.exec(pathname);
  if (method === 'PUT' && adminReelIdMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    try {
      const body = await parseJsonBody<Record<string, unknown>>(request);
      const reel = await updateAdminReel(env.DB, adminReelIdMatch[1], body);
      return jsonResponse({ reel }, 200, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update video.' },
        400
      );
    }
  }

  if (method === 'DELETE' && adminReelIdMatch) {
    const check = await requireAdminMutation(request, env);
    if ('response' in check) return check.response;
    const deleted = await deleteAdminReel(env.DB, adminReelIdMatch[1]);
    return jsonResponse({ ok: deleted }, deleted ? 200 : 404);
  }

  // 6. Logout
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = extractSessionToken(request);
    if (token) {
      await deleteUserSession(env.DB, await hashSessionToken(token));
    }
    return jsonResponse({ ok: true }, 200, undefined, [
      buildSessionCookieHeader(request, '', true),
    ]);
  }

  // 6b. Update authenticated profile (display name & safe compressed avatar image)
  if (method === 'PUT' && pathname === '/api/auth/profile') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(
      env.DB,
      `auth-profile:${ip}`,
      RATE_WINDOW_MS,
      AUTH_RATE_MAX_REQUESTS
    );
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many profile update attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in to sync account profile edits.' },
        401
      );
    }

    try {
      const body = await parseJsonBody<{ name?: unknown; avatarDataUrl?: unknown }>(request);
      const rawName = typeof body.name === 'string' ? body.name : '';
      const cleanName = rawName.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
      const nameChars = Array.from(cleanName);
      if (nameChars.length < 2 || nameChars.length > 60) {
        return jsonResponse(
          { error: 'Display name must be between 2 and 60 characters.' },
          400
        );
      }

      let nextAvatarUrl: string | null | undefined = undefined;
      if (body.avatarDataUrl === null || body.avatarDataUrl === '') {
        nextAvatarUrl = null;
      } else if (body.avatarDataUrl !== undefined) {
        if (typeof body.avatarDataUrl !== 'string') {
          return jsonResponse({ error: 'Invalid profile image payload.' }, 400);
        }
        const trimmedAvatar = body.avatarDataUrl.trim();
        if (
          trimmedAvatar.length > 360_000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmedAvatar)
        ) {
          return jsonResponse(
            { error: 'Profile image must be a valid JPG, PNG, or WebP photo under 350 KB.' },
            400
          );
        }
        nextAvatarUrl = trimmedAvatar;
      }

      const updatedUser = await updateUserProfile(env.DB, env, authUser.id, {
        name: cleanName,
        avatarUrl: nextAvatarUrl,
      });
      return jsonResponse({ user: updatedUser });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update profile.' },
        400
      );
    }
  }

  // 7. Change password (revokes all other active sessions for this user)
  if (method === 'POST' && pathname === '/api/auth/change-password') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `auth-chpw:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many password update attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in or continue as guest.' },
        401
      );
    }
    try {
      const fullUser = await getUserById(env.DB, authUser.id);
      if (!fullUser) {
        return jsonResponse({ error: 'Account record not found.' }, 404);
      }
      const body = await parseJsonBody<{ currentPassword?: unknown; newPassword?: unknown }>(
        request
      );
      const newPassword = body.newPassword;
      const pwCheck = validatePasswordStrength(newPassword);
      if (!pwCheck.ok) {
        return jsonResponse({ error: pwCheck.error }, 400);
      }
      if (fullUser.passwordHash && fullUser.passwordSalt) {
        const currentPassword =
          typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const check = await verifyPassword(
          currentPassword,
          fullUser.passwordSalt,
          fullUser.passwordHash
        );
        if (!check.valid) {
          return jsonResponse({ error: 'Current password is incorrect.' }, 401);
        }
      }
      const { salt, hash } = await hashPassword(newPassword as string);
      await updateUserPassword(env.DB, fullUser.id, hash, salt);

      const currentToken = extractSessionToken(request);
      const keepHash = currentToken ? await hashSessionToken(currentToken) : null;
      await revokeOtherUserSessions(env.DB, fullUser.id, keepHash);

      return jsonResponse({ ok: true });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update password.' },
        400
      );
    }
  }

  // 8. Password reset request
  if (method === 'POST' && pathname === '/api/auth/password-reset/request') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `auth-reset:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many requests. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    try {
      const body = await parseJsonBody<{ email?: unknown }>(request);
      const email = normalizeEmail(body.email);
      if (!isValidEmail(email)) {
        return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
      }
      return jsonResponse(
        {
          error:
            'Automated password-reset emails are not configured on this server (no external email provider configured). If you are signed in, you can change your password in Profile or sign in with Google.',
        },
        501
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse({ error: 'Invalid request.' }, 400);
    }
  }

  // 9. Google OAuth URL (strict Origin + Redirect URI validation; web + native PKCE modes)
  if (method === 'GET' && pathname === '/api/auth/google/url') {
    if (!isRequestOriginAllowed(request, env)) {
      return jsonResponse({ error: 'Untrusted origin for Google OAuth initialization.' }, 403);
    }
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `auth-google:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many OAuth attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    if (!isGoogleOAuthConfigured(env)) {
      let callbackUrl = '';
      try {
        callbackUrl = getGoogleCallbackUrl(request, env);
      } catch {
        callbackUrl = '';
      }
      return jsonResponse(
        {
          error:
            'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the Worker to enable Google login.',
          callbackUrl,
        },
        503
      );
    }

    const modeParam = (url.searchParams.get('mode') || '').trim().toLowerCase();
    const isNative = modeParam === 'native';
    let clientCodeChallenge: string | undefined;

    if (isNative) {
      const challengeMethod = (url.searchParams.get('code_challenge_method') || '').trim();
      const rawChallenge = (url.searchParams.get('code_challenge') || '').trim();
      if (challengeMethod !== 'S256' || !isValidPkceValue(rawChallenge)) {
        return jsonResponse(
          { error: 'A valid PKCE S256 code_challenge is required for native Google Sign-In.' },
          400
        );
      }
      clientCodeChallenge = rawChallenge;
    }

    try {
      const created = await createGoogleAuthorizationUrl(
        request,
        env,
        isNative ? { mode: 'native', clientCodeChallenge } : undefined
      );
      if (isNative) {
        return jsonResponse({
          url: created.url,
          callbackOrigin: created.callbackOrigin,
          nonce: created.nonce,
          mode: 'native',
        });
      }
      return jsonResponse({ url: created.url, callbackOrigin: created.callbackOrigin });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OAuth configuration error.';
      const status = /origin|untrusted/i.test(msg) ? 403 : 503;
      return jsonResponse({ error: msg }, status);
    }
  }

  // 10. Google OAuth Callback (single-use D1 state; web postMessage OR native PKCE deep-link handoff)
  if (method === 'GET' && (pathname === '/auth/callback' || pathname === '/auth/callback/')) {
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    const oauthError = url.searchParams.get('error') || '';

    const verifiedState = state ? await verifyAndConsumeGoogleState(state, request, env) : null;

    if (oauthError) {
      if (verifiedState?.mode === 'native') {
        const reason = oauthError === 'access_denied' ? 'cancelled' : 'denied';
        const deepLink = `qalb://oauth-callback?error=${encodeURIComponent(reason)}&nonce=${encodeURIComponent(verifiedState.nonce)}`;
        return buildNativeOAuthRedirectResponse(
          deepLink,
          'Sign-in cancelled',
          'Returning to QALB...'
        );
      }
      const targetOriginScript =
        verifiedState?.mode === 'web' ? safeJsonForInlineScript(verifiedState.origin) : 'null';
      const safeErr = safeJsonForInlineScript({
        type: 'OAUTH_AUTH_ERROR',
        error: `Google sign-in was cancelled or denied (${oauthError}).`,
      });
      return htmlResponse(
        `<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
          <p>${escapeHtml(`Google sign-in was cancelled (${oauthError}). You may close this window.`)}</p>
          <script>
            (function () {
              var origin = ${targetOriginScript};
              if (window.opener && origin) {
                window.opener.postMessage(${safeErr}, origin);
              }
              setTimeout(function () { window.close(); }, 1200);
            })();
          </script>
        </body></html>`,
        400
      );
    }

    if (!verifiedState || !code) {
      return htmlResponse(
        `<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
          <p>Invalid or expired sign-in state. Please close this window and try again.</p>
        </body></html>`,
        400
      );
    }

    if (verifiedState.mode === 'native') {
      try {
        const profile = await exchangeGoogleCodeForProfile(code, request, env, {
          codeVerifier: verifiedState.workerVerifier,
        });
        const user = await upsertGoogleUser(env.DB, env, {
          id: `usr-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          email: profile.email,
          name: profile.name,
          googleSub: profile.googleSub,
          avatarUrl: profile.avatarUrl,
        });

        const exchangeCode = await issueNativeOAuthHandoffCode(env, {
          userId: user.id,
          clientChallenge: verifiedState.clientChallenge,
        });
        const deepLink = `qalb://oauth-callback?exchange=${encodeURIComponent(exchangeCode)}&nonce=${encodeURIComponent(verifiedState.nonce)}`;
        return buildNativeOAuthRedirectResponse(
          deepLink,
          'QALB — Sign-in verified',
          'Returning to the QALB app...'
        );
      } catch {
        const deepLink = `qalb://oauth-callback?error=auth_failed&nonce=${encodeURIComponent(verifiedState.nonce)}`;
        return buildNativeOAuthRedirectResponse(
          deepLink,
          'Sign-in could not be completed',
          'Please return to QALB and try again.'
        );
      }
    }

    const targetOrigin = safeJsonForInlineScript(verifiedState.origin);

    try {
      const profile = await exchangeGoogleCodeForProfile(code, request, env);
      const user = await upsertGoogleUser(env.DB, env, {
        id: `usr-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
        email: profile.email,
        name: profile.name,
        googleSub: profile.googleSub,
        avatarUrl: profile.avatarUrl,
      });

      const token = generateSessionToken();
      await createUserSession(env.DB, user.id, await hashSessionToken(token));

      const payload = safeJsonForInlineScript({
        type: 'OAUTH_AUTH_SUCCESS',
        token,
        user,
      });
      return htmlResponse(
        `<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;text-align:center;">
          <h3>QALB — Sign-in verified</h3>
          <p>Connecting your account...</p>
          <script>
            (function () {
              var payload = ${payload};
              var origin = ${targetOrigin};
              if (window.opener && origin) {
                window.opener.postMessage(payload, origin);
              }
              window.close();
            })();
          </script>
        </body></html>`,
        200,
        [buildSessionCookieHeader(request, token, false)]
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      const safeErr = safeJsonForInlineScript({ type: 'OAUTH_AUTH_ERROR', error: msg });
      return htmlResponse(
        `<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
          <p>${escapeHtml(msg)}</p>
          <script>
            (function () {
              var origin = ${targetOrigin};
              if (window.opener && origin) {
                window.opener.postMessage(${safeErr}, origin);
              }
            })();
          </script>
        </body></html>`,
        500
      );
    }
  }

  // 10b. Native Android Google OAuth PKCE Exchange (consumes single-use handoff code -> session)
  if (method === 'POST' && pathname === '/api/auth/google/native/exchange') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(
      env.DB,
      `auth-google-native:${ip}`,
      RATE_WINDOW_MS,
      AUTH_RATE_MAX_REQUESTS
    );
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many sign-in verification attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    try {
      const body = await parseJsonBody<{ exchange?: unknown; codeVerifier?: unknown }>(request);
      const exchangeCode = typeof body.exchange === 'string' ? body.exchange.trim() : '';
      const codeVerifier = typeof body.codeVerifier === 'string' ? body.codeVerifier.trim() : '';
      if (!/^[a-f0-9]{64}$/i.test(exchangeCode) || !isValidPkceValue(codeVerifier)) {
        return jsonResponse({ error: 'Invalid sign-in exchange payload.' }, 400);
      }

      const handoff = await consumeNativeOAuthHandoffCode(env, { exchangeCode, codeVerifier });
      if (!handoff) {
        return jsonResponse(
          { error: 'Invalid, expired, or already-used sign-in code. Please try again.' },
          401
        );
      }

      const fullUser = await getUserById(env.DB, handoff.userId);
      if (!fullUser) {
        return jsonResponse({ error: 'Account not found. Please try signing in again.' }, 401);
      }

      const token = generateSessionToken();
      await createUserSession(env.DB, fullUser.id, await hashSessionToken(token));

      return jsonResponse(
        { user: toPublicAuthUser(fullUser, env), token },
        200,
        undefined,
        [buildSessionCookieHeader(request, token, false)]
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse({ error: 'Unable to complete native Google Sign-In.' }, 400);
    }
  }

  // 11. Account Data GET
  if (method === 'GET' && pathname === '/api/account/data') {
    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in or continue as guest.' },
        401
      );
    }
    const record = await getUserDataSnapshot(env.DB, authUser.id);
    return jsonResponse({
      hasCloudData: Boolean(record),
      snapshot: record?.snapshot ?? null,
      updatedAt: record?.updatedAt ?? null,
    });
  }

  // 12. Account Data PUT
  if (method === 'PUT' && pathname === '/api/account/data') {
    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in or continue as guest.' },
        401
      );
    }
    try {
      const body = await parseJsonBody<{ snapshot?: UserAccountSnapshot }>(request);
      const snapshot = body.snapshot;
      if (!snapshot || typeof snapshot !== 'object') {
        return jsonResponse({ error: 'Account snapshot payload is required.' }, 400);
      }
      if (snapshot.preferences?.location) {
        validateCoordinates(snapshot.preferences.location);
      }
      const saved = await saveUserDataSnapshot(env.DB, authUser.id, snapshot);
      try {
        await syncPushSubscriptionsScheduleForOwner(env.DB, `user:${authUser.id}`, {
          location: saved.snapshot.preferences.location,
          calculationMethod: saved.snapshot.preferences.calculationMethod,
          madhab: saved.snapshot.preferences.madhab,
          settings: extractScheduleSettingsFromPreferences(saved.snapshot.preferences),
        });
      } catch {
        // Never block cloud snapshot save if push sync fails
      }
      return jsonResponse({
        snapshot: saved.snapshot,
        updatedAt: saved.updatedAt,
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to sync account snapshot.' },
        400
      );
    }
  }

  // 13. Account Merge POST
  if (method === 'POST' && pathname === '/api/account/merge') {
    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in or continue as guest.' },
        401
      );
    }
    try {
      const body = await parseJsonBody<{
        guestSnapshot?: UserAccountSnapshot;
        strategy?: unknown;
      }>(request);
      const guestSnapshot = body.guestSnapshot;
      const strategy: AuthMergeStrategy =
        body.strategy === 'keep_guest' || body.strategy === 'keep_account'
          ? body.strategy
          : 'latest';
      if (!guestSnapshot || typeof guestSnapshot !== 'object') {
        return jsonResponse({ error: 'Guest data snapshot is required for merging.' }, 400);
      }
      if (guestSnapshot.preferences?.location) {
        validateCoordinates(guestSnapshot.preferences.location);
      }

      const existing = await getUserDataSnapshot(env.DB, authUser.id);
      const merged = mergeUserAccountSnapshots(
        guestSnapshot,
        existing?.snapshot ?? null,
        strategy
      );
      const saved = await saveUserDataSnapshot(env.DB, authUser.id, merged);
      try {
        const guest = await resolveOrCreateGuestIdentity(request, env).catch(() => null);
        if (guest?.guestId) {
          await migrateGuestPushSubscriptionsToUser(env.DB, guest.guestId, authUser.id);
        }
        await syncPushSubscriptionsScheduleForOwner(env.DB, `user:${authUser.id}`, {
          location: saved.snapshot.preferences.location,
          calculationMethod: saved.snapshot.preferences.calculationMethod,
          madhab: saved.snapshot.preferences.madhab,
          settings: extractScheduleSettingsFromPreferences(saved.snapshot.preferences),
        });
      } catch {
        // Non-fatal
      }
      return jsonResponse({
        snapshot: saved.snapshot,
        updatedAt: saved.updatedAt,
        hadExistingCloudData: Boolean(existing),
      });
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        {
          error:
            err instanceof Error ? err.message : 'Unable to merge guest data into account.',
        },
        400
      );
    }
  }

  // 13b. Permanently Delete Authenticated Account (self-only, CSRF-safe, re-authenticated, idempotent)
  if (method === 'DELETE' && pathname === '/api/account') {
    if (!verifyCookieOriginIfNeeded(request, env)) {
      return jsonResponse(
        { error: 'Cross-origin account deletion request rejected.' },
        403
      );
    }

    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(
      env.DB,
      `auth-del:${ip}`,
      RATE_WINDOW_MS,
      AUTH_RATE_MAX_REQUESTS
    );
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many account deletion attempts. Please wait a moment and try again.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    const authUser = await resolveAuthUser(request, env);
    if (!authUser) {
      return jsonResponse(
        { error: 'Authentication required. Please sign in to delete your account.' },
        401,
        undefined,
        [buildSessionCookieHeader(request, '', true)]
      );
    }

    try {
      const body = await parseJsonBody<{
        confirm?: unknown;
        currentPassword?: unknown;
        confirmEmail?: unknown;
      }>(request);

      const confirmText =
        typeof body.confirm === 'string' ? body.confirm.trim().toUpperCase() : '';
      if (confirmText !== 'DELETE') {
        return jsonResponse(
          { error: 'Please type DELETE to confirm permanent account deletion.' },
          400
        );
      }

      // Always resolve account strictly from the authenticated server session (never body userId/email)
      const fullUser = await getUserById(env.DB, authUser.id);
      if (!fullUser) {
        return jsonResponse(
          { error: 'Authentication required. Please sign in to delete your account.' },
          401,
          undefined,
          [buildSessionCookieHeader(request, '', true)]
        );
      }

      if (fullUser.passwordHash && fullUser.passwordSalt) {
        const currentPassword =
          typeof body.currentPassword === 'string' ? body.currentPassword : '';
        if (!currentPassword) {
          return jsonResponse(
            { error: 'Current password is required to delete your account.' },
            401
          );
        }
        const pwCheck = await verifyPassword(
          currentPassword,
          fullUser.passwordSalt,
          fullUser.passwordHash
        );
        if (!pwCheck.valid) {
          return jsonResponse({ error: 'Current password is incorrect.' }, 401);
        }
      } else {
        const typedEmail = normalizeEmail(body.confirmEmail);
        if (!typedEmail || typedEmail !== normalizeEmail(fullUser.email)) {
          return jsonResponse(
            { error: 'Please enter your exact account email address to confirm deletion.' },
            400
          );
        }
      }

      const result = await deleteUserAccountData(env.DB, {
        userId: fullUser.id,
        email: fullUser.email,
      });

      return jsonResponse(
        {
          ok: true,
          deleted: result.deleted,
          alreadyDeleted: result.alreadyDeleted,
        },
        200,
        undefined,
        [buildSessionCookieHeader(request, '', true)]
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      if (err instanceof PartialAccountDeletionError) {
        return jsonResponse(
          {
            error:
              'Account deletion could not be completed. Please try again later or submit a request via the account deletion page.',
            code: 'DELETION_INCOMPLETE',
            retryable: true,
          },
          503,
          undefined,
          err.sessionsRevoked ? [buildSessionCookieHeader(request, '', true)] : undefined
        );
      }
      return jsonResponse(
        { error: 'Unable to delete account right now. Please try again later.' },
        500
      );
    }
  }

  // 14. Hydrated Guest / Scoped State GET /api/state
  if (method === 'GET' && pathname === '/api/state') {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const snapshot = authUser
        ? (await getUserDataSnapshot(env.DB, authUser.id))?.snapshot ??
          (await getGuestSnapshot(env.DB, guest.guestId))
        : await getGuestSnapshot(env.DB, guest.guestId);

      await ensureConversation(env.DB, scopeId, 'conv-default', 'QALB Conversation');
      const conversations = await listConversations(env.DB, scopeId);
      const activeConvId = conversations[0]?.id ?? 'conv-default';
      const storedMessages = await getChatMessages(env.DB, scopeId, activeConvId);
      const chatMessages =
        storedMessages.length > 0
          ? storedMessages
          : [buildWelcomeAssistantMessage(activeConvId)];

      return jsonResponse(
        {
          preferences: snapshot.preferences,
          bookmarks: snapshot.bookmarks,
          favorites: snapshot.favorites,
          readingProgress: snapshot.readingProgress,
          prayerLogs: snapshot.prayerLogs,
          tasbih: snapshot.tasbih,
          conversations,
          activeConversationId: activeConvId,
          chatMessages,
          quizAttempts: snapshot.quizAttempts,
          learningProgress: snapshot.learningProgress,
          announcementStates: snapshot.announcementStates ?? {},
        },
        200,
        headers,
        cookies
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to load state' },
        500
      );
    }
  }

  // 15. Preferences PUT
  if (method === 'PUT' && pathname === '/api/preferences') {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const payload = await parseJsonBody<UserPreferences>(request);
      if (payload?.location) {
        validateCoordinates(payload.location);
      }
      const rawAdj = payload?.hijriAdjustment;
      const hijriAdjustment: -1 | 0 | 1 = rawAdj === -1 || rawAdj === 1 ? rawAdj : 0;
      const appTheme =
        payload?.appTheme === 'classic'
          ? 'classic'
          : 'premium-3d';
      const appThemeIsCustom =
        typeof payload?.appThemeIsCustom === 'boolean'
          ? payload.appThemeIsCustom
          : payload?.appTheme === 'classic' || payload?.appTheme === 'premium-3d';
      const normalizedPayload: UserPreferences = {
        ...payload,
        appTheme,
        appThemeIsCustom,
        hijriAdjustment,
        adhanSettings: normalizeAdhanSettings(payload?.adhanSettings, payload?.notifications),
      };
      const updated = await saveGuestPreferences(env.DB, guest.guestId, normalizedPayload);
      try {
        await syncPushSubscriptionsScheduleForOwner(env.DB, scopeId, {
          location: updated.location,
          calculationMethod: updated.calculationMethod,
          madhab: updated.madhab,
          settings: extractScheduleSettingsFromPreferences(updated),
        });
      } catch {
        // Non-fatal
      }
      return jsonResponse(updated, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Invalid preferences payload' },
        400
      );
    }
  }

  // 16. Bookmarks POST
  if (method === 'POST' && pathname === '/api/bookmarks') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const body = await parseJsonBody<Partial<BookmarkItem>>(request);
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !title) {
        return jsonResponse({ error: 'Bookmark requires id, type, and title.' }, 400, headers, cookies);
      }
      if (!ALLOWED_BOOKMARK_TYPES.has(body.type)) {
        return jsonResponse({ error: 'Invalid bookmark type.' }, 400, headers, cookies);
      }
      const list = await upsertGuestBookmark(env.DB, guest.guestId, {
        id,
        type: body.type,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) : '',
        arabic: typeof body.arabic === 'string' ? body.arabic.slice(0, 4000) : undefined,
        translation:
          typeof body.translation === 'string' ? body.translation.slice(0, 4000) : undefined,
        reference:
          typeof body.reference === 'string' ? body.reference.trim().slice(0, 240) : undefined,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim().slice(0, 64)
            : new Date().toISOString(),
      });
      return jsonResponse(list, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save bookmark' },
        400
      );
    }
  }

  // 17. Bookmarks DELETE /api/bookmarks/:id
  const bookmarkDelMatch = pathname.match(/^\/api\/bookmarks\/([^/]+)$/);
  if (method === 'DELETE' && bookmarkDelMatch) {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const id = decodeURIComponent(bookmarkDelMatch[1]);
      const list = await deleteGuestBookmark(env.DB, guest.guestId, id);
      return jsonResponse(list, 200, headers, cookies);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to remove bookmark' },
        400
      );
    }
  }

  // 18. Favorites POST
  if (method === 'POST' && pathname === '/api/favorites') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const body = await parseJsonBody<Partial<FavoriteItem>>(request);
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !itemId || !title) {
        return jsonResponse(
          { error: 'Favorite requires id, type, itemId, and title.' },
          400,
          headers,
          cookies
        );
      }
      if (!ALLOWED_FAVORITE_TYPES.has(body.type)) {
        return jsonResponse({ error: 'Invalid favorite type.' }, 400, headers, cookies);
      }
      const list = await upsertGuestFavorite(env.DB, guest.guestId, {
        id,
        type: body.type,
        itemId,
        title,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 240) : '',
        arabic: typeof body.arabic === 'string' ? body.arabic.slice(0, 4000) : undefined,
        translation:
          typeof body.translation === 'string' ? body.translation.slice(0, 4000) : undefined,
        reference:
          typeof body.reference === 'string' ? body.reference.trim().slice(0, 240) : undefined,
        createdAt:
          typeof body.createdAt === 'string' && body.createdAt.trim()
            ? body.createdAt.trim().slice(0, 64)
            : new Date().toISOString(),
      });
      return jsonResponse(list, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save favorite' },
        400
      );
    }
  }

  // 19. Favorites DELETE /api/favorites/:id
  const favDelMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
  if (method === 'DELETE' && favDelMatch) {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const id = decodeURIComponent(favDelMatch[1]);
      const list = await deleteGuestFavorite(env.DB, guest.guestId, id);
      return jsonResponse(list, 200, headers, cookies);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to remove favorite' },
        400
      );
    }
  }

  // 20. Duas GET
  if (method === 'GET' && pathname === '/api/duas') {
    const category = (url.searchParams.get('category') || '').trim();
    const qRaw = (url.searchParams.get('q') || '').trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    const items = VERIFIED_DUAS.filter((d) => {
      if (category && category !== 'All' && d.category !== category) return false;
      if (!qRaw) return true;
      return (
        d.title.toLowerCase().includes(qLower) ||
        d.titleBengali.includes(qRaw) ||
        d.titleArabic.includes(qRaw) ||
        d.english.toLowerCase().includes(qLower) ||
        d.bengali.includes(qRaw) ||
        d.transliteration.toLowerCase().includes(qLower) ||
        (d.transliterationBengali?.includes(qRaw) ?? false) ||
        d.source.toLowerCase().includes(qLower) ||
        d.reference.toLowerCase().includes(qLower) ||
        d.contextOfUse.toLowerCase().includes(qLower) ||
        d.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(d.arabic).includes(qNormAr))
      );
    });

    return jsonResponse({
      categories: DUA_CATEGORIES,
      totalCount: VERIFIED_DUAS.length,
      items,
      validation: validateDuaDataset(VERIFIED_DUAS, DUA_CATEGORIES),
    });
  }

  // 21. Hadiths GET
  if (method === 'GET' && pathname === '/api/hadiths') {
    const collection = (url.searchParams.get('collection') || '').trim();
    const category = (url.searchParams.get('category') || '').trim();
    const qRaw = (url.searchParams.get('q') || '').trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    const items = VERIFIED_HADITHS.filter((h) => {
      if (collection && collection !== 'All' && h.collection !== collection) return false;
      if (category && category !== 'All' && h.category !== category) return false;
      if (!qRaw) return true;
      return (
        h.collection.toLowerCase().includes(qLower) ||
        h.book.toLowerCase().includes(qLower) ||
        h.chapter.toLowerCase().includes(qLower) ||
        h.hadithNumber.toLowerCase().includes(qLower) ||
        (h.crossReferences?.toLowerCase().includes(qLower) ?? false) ||
        h.category.toLowerCase().includes(qLower) ||
        h.narrator.toLowerCase().includes(qLower) ||
        h.english.toLowerCase().includes(qLower) ||
        h.bengali.includes(qRaw) ||
        h.note.toLowerCase().includes(qLower) ||
        h.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(h.arabic).includes(qNormAr))
      );
    });

    return jsonResponse({
      collections: HADITH_COLLECTIONS,
      categories: HADITH_CATEGORIES,
      totalCount: VERIFIED_HADITHS.length,
      items,
      validation: validateHadithDataset(VERIFIED_HADITHS, HADITH_CATEGORIES, HADITH_COLLECTIONS),
    });
  }

  // 22. Reading Progress PUT
  if (method === 'PUT' && pathname === '/api/reading-progress') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const raw = await parseJsonBody<Partial<ReadingProgress>>(request);
      const surahNumber = Number(raw?.surahNumber);
      const ayahNumber = Number(raw?.ayahNumber);
      const meta = Number.isInteger(surahNumber)
        ? SURAHS_META.find((s) => s.number === surahNumber)
        : undefined;
      if (!meta) {
        return jsonResponse(
          { error: 'Invalid Surah number (expected 1–114).' },
          400,
          headers,
          cookies
        );
      }
      if (!Number.isInteger(ayahNumber) || ayahNumber < 1 || ayahNumber > meta.ayahCount) {
        return jsonResponse(
          { error: `Invalid Ayah number for Surah ${meta.nameEnglish} (expected 1–${meta.ayahCount}).` },
          400,
          headers,
          cookies
        );
      }
      const sanitized: ReadingProgress = {
        surahNumber: meta.number,
        ayahNumber,
        surahNameEnglish:
          typeof raw?.surahNameEnglish === 'string' && raw.surahNameEnglish.trim()
            ? raw.surahNameEnglish.trim().slice(0, 80)
            : meta.nameEnglish,
        surahNameArabic:
          typeof raw?.surahNameArabic === 'string' && raw.surahNameArabic.trim()
            ? raw.surahNameArabic.trim().slice(0, 80)
            : meta.nameArabic,
        updatedAt:
          typeof raw?.updatedAt === 'string' && raw.updatedAt.trim()
            ? raw.updatedAt.trim().slice(0, 64)
            : new Date().toISOString(),
      };
      const saved = await saveGuestReadingProgress(env.DB, guest.guestId, sanitized);
      return jsonResponse(saved, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save reading progress' },
        400
      );
    }
  }

  // 23. Prayer Logs PUT
  if (method === 'PUT' && pathname === '/api/prayer-logs') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const raw = await parseJsonBody<Partial<PrayerLogDay>>(request);
      if (!raw?.dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)) {
        return jsonResponse(
          { error: 'Invalid dateKey format (expected YYYY-MM-DD).' },
          400,
          headers,
          cookies
        );
      }
      const sanitized: PrayerLogDay = {
        dateKey: raw.dateKey,
        fajr: Boolean(raw.fajr),
        dhuhr: Boolean(raw.dhuhr),
        asr: Boolean(raw.asr),
        maghrib: Boolean(raw.maghrib),
        isha: Boolean(raw.isha),
      };
      const logs = await saveGuestPrayerLogDay(env.DB, guest.guestId, sanitized);
      return jsonResponse(logs, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save prayer log' },
        400
      );
    }
  }

  // 24. Tasbih PUT
  if (method === 'PUT' && pathname === '/api/tasbih') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const body = await parseJsonBody<unknown>(request);
      if (!Array.isArray(body)) {
        return jsonResponse({ error: 'Tasbih payload must be an array.' }, 400, headers, cookies);
      }
      const seenIds = new Set<string>();
      const sanitized: TasbihItem[] = [];
      for (const raw of body as Partial<TasbihItem>[]) {
        if (
          !raw ||
          typeof raw.id !== 'string' ||
          !raw.id.trim() ||
          typeof raw.label !== 'string' ||
          !raw.label.trim()
        ) {
          continue;
        }
        const id = raw.id.trim();
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        sanitized.push({
          ...raw,
          id,
          label: raw.label.trim().slice(0, 120),
          arabic: typeof raw.arabic === 'string' ? raw.arabic.trim().slice(0, 300) : id,
          bengali: typeof raw.bengali === 'string' ? raw.bengali.trim().slice(0, 200) : '',
          meaning: typeof raw.meaning === 'string' ? raw.meaning.trim().slice(0, 300) : '',
          count: Math.max(0, Math.min(1_000_000, Math.floor(Number(raw.count) || 0))),
          target: Math.max(1, Math.min(1_000_000, Math.floor(Number(raw.target) || 33))),
          totalLifetime: Math.max(
            0,
            Math.min(100_000_000, Math.floor(Number(raw.totalLifetime) || 0))
          ),
          sessionsCompleted: Math.max(0, Math.floor(Number(raw.sessionsCompleted) || 0)),
        });
      }
      const items = await saveGuestTasbihItems(env.DB, guest.guestId, sanitized);
      return jsonResponse(items, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save tasbih state' },
        400
      );
    }
  }

  // 25. Learning Progress PUT
  if (method === 'PUT' && pathname === '/api/learning-progress') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const payload = await parseJsonBody<LearningProgressState>(request);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return jsonResponse(
          { error: 'Learning progress payload must be an object.' },
          400,
          headers,
          cookies
        );
      }
      const saved = await saveGuestLearningProgress(env.DB, guest.guestId, payload);
      return jsonResponse(saved, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to save learning progress' },
        400
      );
    }
  }

  // 26. Quiz Attempts POST
  if (method === 'POST' && pathname === '/api/quiz/attempts') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const raw = await parseJsonBody<Partial<QuizAttempt>>(request);
      const total = Math.floor(Number(raw?.total));
      if (!Number.isFinite(total) || total < 1 || total > 500) {
        return jsonResponse(
          { error: 'Quiz attempt total must be between 1 and 500.' },
          400,
          headers,
          cookies
        );
      }
      const rawScore = Math.floor(Number(raw?.score) || 0);
      const score = Math.max(0, Math.min(total, rawScore));
      const rawCorrect =
        raw?.correctCount !== undefined ? Math.floor(Number(raw.correctCount)) : score;
      const correctCount = Math.max(
        0,
        Math.min(total, Number.isFinite(rawCorrect) ? rawCorrect : score)
      );
      const rawIncorrect =
        raw?.incorrectCount !== undefined
          ? Math.floor(Number(raw.incorrectCount))
          : total - correctCount;
      const incorrectCount = Math.max(
        0,
        Math.min(
          total - correctCount,
          Number.isFinite(rawIncorrect) ? rawIncorrect : total - correctCount
        )
      );

      const sanitized: QuizAttempt = {
        id:
          typeof raw?.id === 'string' && raw.id.trim()
            ? raw.id.trim().slice(0, 80)
            : `quiz-${Date.now()}`,
        category:
          typeof raw?.category === 'string' && raw.category.trim()
            ? raw.category.trim().slice(0, 80)
            : 'General',
        categoryId: raw?.categoryId,
        topicId:
          typeof raw?.topicId === 'string' && raw.topicId.trim()
            ? raw.topicId.trim().slice(0, 80)
            : undefined,
        topicTitle:
          typeof raw?.topicTitle === 'string' && raw.topicTitle.trim()
            ? raw.topicTitle.trim().slice(0, 140)
            : undefined,
        difficulty:
          typeof raw?.difficulty === 'string' && raw.difficulty.trim()
            ? raw.difficulty.trim().slice(0, 40)
            : 'All',
        score,
        total,
        correctCount,
        incorrectCount,
        isAiGenerated: Boolean(raw?.isAiGenerated),
        createdAt:
          typeof raw?.createdAt === 'string' && raw.createdAt.trim()
            ? raw.createdAt.trim()
            : new Date().toISOString(),
      };

      const list = await saveGuestQuizAttempt(env.DB, guest.guestId, sanitized);
      return jsonResponse(list, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to record quiz attempt' },
        400
      );
    }
  }

  // 27. Prayer Times POST
  if (method === 'POST' && pathname === '/api/prayers') {
    try {
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const body = await parseJsonBody<{
        location?: UserPreferences['location'];
        method?: UserPreferences['calculationMethod'];
        madhab?: UserPreferences['madhab'];
        dateIso?: string;
      }>(request);

      const prefs = (await getGuestSnapshot(env.DB, guest.guestId)).preferences;
      const location = body.location ?? prefs.location;
      const calcMethod = body.method ?? prefs.calculationMethod;
      const madhab = body.madhab ?? prefs.madhab;
      const date =
        typeof body.dateIso === 'string' && body.dateIso ? new Date(body.dateIso) : undefined;
      const result = calculatePrayerTimes({ location, method: calcMethod, madhab, date });
      return jsonResponse(result, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to calculate prayer times' },
        400
      );
    }
  }

  // 28. Quran Surahs Meta GET
  if (method === 'GET' && pathname === '/api/quran/surahs') {
    return jsonResponse(SURAHS_META);
  }

  // 29. Quran Offline Core GET
  if (method === 'GET' && pathname === '/api/quran/offline-core') {
    try {
      const surahs = await getLocalCachedOrFallbackSurahs(env.DB);
      return jsonResponse({ surahs });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to load offline core Surahs' },
        500
      );
    }
  }

  // 30. Quran Surah Detail GET /api/quran/surah/:id
  const surahMatch = pathname.match(/^\/api\/quran\/surah\/([^/]+)$/);
  if (method === 'GET' && surahMatch) {
    const num = Number(surahMatch[1]);
    if (!Number.isInteger(num) || num < 1 || num > 114) {
      return jsonResponse(
        { error: 'Invalid Surah number. Expected an integer from 1 to 114.' },
        400
      );
    }
    try {
      const detail = await getSurahDetail(env.DB, num, ctx);
      return jsonResponse(detail);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to fetch verified Surah text' },
        502
      );
    }
  }

  // 30b. Quran Audio Stream Fallback GET|HEAD /api/quran/audio/:surah/:ayah
  const audioMatch = pathname.match(/^\/api\/quran\/audio\/([^/]+)\/([^/]+)$/);
  if ((method === 'GET' || method === 'HEAD') && audioMatch) {
    const surahNum = Number(audioMatch[1]);
    const ayahNum = Number(audioMatch[2]);
    const meta = SURAHS_META.find((s) => s.number === surahNum);

    if (
      !meta ||
      !Number.isInteger(surahNum) ||
      !Number.isInteger(ayahNum) ||
      ayahNum < 1 ||
      ayahNum > meta.ayahCount
    ) {
      return jsonResponse(
        { error: `Invalid Surah or Ayah reference (${audioMatch[1]}:${audioMatch[2]}).` },
        400
      );
    }

    const code = `${String(surahNum).padStart(3, '0')}${String(ayahNum).padStart(3, '0')}`;
    const mirrors = [
      `https://verses.quran.foundation/Alafasy/mp3/${code}.mp3`,
      `https://everyayah.com/data/Alafasy_128kbps/${code}.mp3`,
    ];

    const rawRange = (request.headers.get('Range') || '').trim();
    const safeRange = /^bytes=\d*-\d*$/i.test(rawRange) ? rawRange : '';

    for (const mirrorUrl of mirrors) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const upstreamHeaders = new Headers();
        if (safeRange) upstreamHeaders.set('Range', safeRange);

        const upstream = await fetch(mirrorUrl, {
          method,
          headers: upstreamHeaders,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
        const isAudio =
          contentType.includes('audio/') ||
          contentType.includes('application/octet-stream');

        if (!upstream.ok || !isAudio) {
          continue;
        }

        const outHeaders = new Headers({
          'Content-Type': contentType.includes('audio/') ? contentType : 'audio/mpeg',
          'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
          'Cache-Control': 'public, max-age=86400',
        });
        const contentLength = upstream.headers.get('content-length');
        if (contentLength) outHeaders.set('Content-Length', contentLength);
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) outHeaders.set('Content-Range', contentRange);

        return new Response(method === 'HEAD' ? null : upstream.body, {
          status: upstream.status,
          headers: outHeaders,
        });
      } catch {
        clearTimeout(timeout);
        // try next mirror
      }
    }

    return jsonResponse(
      {
        error: `Unable to stream Quran audio for ${surahNum}:${ayahNum} from recitation mirrors.`,
      },
      502
    );
  }

  // 31b. Allowlisted Verified Printed Quran PDF Streaming Proxy (GET / HEAD + Range)
  const printedPdfMatch = pathname.match(/^\/api\/printed-quran\/file\/([^/]+)$/);
  if ((method === 'GET' || method === 'HEAD') && printedPdfMatch) {
    const editionId = decodeURIComponent(printedPdfMatch[1]).trim();
    const upstreamUrl = PRINTED_QURAN_PROXY_ALLOWLIST[editionId];
    if (!upstreamUrl) {
      return jsonResponse(
        { error: 'No downloadable verified PDF source is registered for this Printed Quran edition.' },
        404
      );
    }

    const rawRange = (request.headers.get('range') || '').trim();
    const safeRange = /^bytes=\d*-\d*$/i.test(rawRange) ? rawRange : '';
    const upstreamHeaders: Record<string, string> = {};
    if (safeRange) upstreamHeaders.Range = safeRange;

    try {
      const upstream = await fetch(upstreamUrl, {
        method,
        headers: upstreamHeaders,
        redirect: 'follow',
      });

      if (!upstream.ok && upstream.status !== 206) {
        return jsonResponse(
          { error: `Verified PDF archive returned HTTP ${upstream.status}.` },
          upstream.status === 416 ? 416 : 502
        );
      }

      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (ct && !ct.includes('pdf') && !ct.includes('octet-stream')) {
        return jsonResponse({ error: 'Upstream archive response was not a valid PDF document.' }, 502);
      }

      const headers = new Headers({
        'Content-Type': 'application/pdf',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
        'Cache-Control': 'public, max-age=86400',
      });
      const len = upstream.headers.get('content-length');
      if (len) headers.set('Content-Length', len);
      const rangeHeader = upstream.headers.get('content-range');
      if (rangeHeader) headers.set('Content-Range', rangeHeader);

      return new Response(method === 'HEAD' ? null : upstream.body, {
        status: upstream.status,
        headers,
      });
    } catch {
      return jsonResponse(
        { error: 'Unable to reach verified Quran PDF archive right now. Please retry shortly.' },
        502
      );
    }
  }

  // 31. Quran Search GET
  if (method === 'GET' && pathname === '/api/quran/search') {
    try {
      const q = (url.searchParams.get('q') || '').trim();
      if (q.length > 160) {
        return jsonResponse({ error: 'Search query must be 160 characters or fewer.' }, 400);
      }
      const results = await searchQuranVerses(q);
      return jsonResponse(results);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Search failed' },
        500
      );
    }
  }

  // 32. AI Sources GET
  if (method === 'GET' && pathname === '/api/ai/sources') {
    return jsonResponse(listKnowledgeSources());
  }

  // 33. AI Conversations GET
  if (method === 'GET' && pathname === '/api/ai/conversations') {
    const [authUser, guest] = await Promise.all([
      resolveAuthUser(request, env),
      resolveOrCreateGuestIdentity(request, env),
    ]);
    const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
    const { headers, cookies } = guestHeadersAndCookies(guest);
    const convs = await listConversations(env.DB, scopeId);
    return jsonResponse(convs, 200, headers, cookies);
  }

  // 34. AI Conversations POST
  if (method === 'POST' && pathname === '/api/ai/conversations') {
    try {
      const [[authUser, guest], body] = await Promise.all([
        Promise.all([resolveAuthUser(request, env), resolveOrCreateGuestIdentity(request, env)]),
        parseJsonBody<{ title?: unknown }>(request),
      ]);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const id = `conv-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const rawTitle = typeof body?.title === 'string' ? body.title.trim() : '';
      const title = rawTitle ? rawTitle.slice(0, 80) : 'New Islamic Inquiry';

      const conv = await ensureConversation(env.DB, scopeId, id, title);
      const conversations = await listConversations(env.DB, scopeId);
      const messages = [buildWelcomeAssistantMessage(id)];

      return jsonResponse({ conversation: conv, conversations, messages }, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to create conversation.' },
        500
      );
    }
  }

  // 35. AI Conversation Messages GET /api/ai/conversations/:id/messages
  const convMsgsMatch = pathname.match(/^\/api\/ai\/conversations\/([^/]+)\/messages$/);
  if (method === 'GET' && convMsgsMatch) {
    try {
      const [authUser, guest] = await Promise.all([
        resolveAuthUser(request, env),
        resolveOrCreateGuestIdentity(request, env),
      ]);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const convId = decodeURIComponent(convMsgsMatch[1]).trim().slice(0, 100);
      if (!convId) {
        return jsonResponse({ error: 'Conversation id is required.' }, 400, headers, cookies);
      }

      const stored = await getChatMessages(env.DB, scopeId, convId);
      return jsonResponse(
        stored.length > 0 ? stored : [buildWelcomeAssistantMessage(convId)],
        200,
        headers,
        cookies
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_CONVERSATION_ACCESS') {
        return jsonResponse({ error: 'Conversation not found for this session.' }, 403);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to load conversation messages.' },
        500
      );
    }
  }

  // 36. AI Conversation DELETE /api/ai/conversations/:id
  const convDelMatch = pathname.match(/^\/api\/ai\/conversations\/([^/]+)$/);
  if (method === 'DELETE' && convDelMatch) {
    try {
      const [authUser, guest] = await Promise.all([
        resolveAuthUser(request, env),
        resolveOrCreateGuestIdentity(request, env),
      ]);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const convId = decodeURIComponent(convDelMatch[1]).trim().slice(0, 100);
      if (!convId) {
        return jsonResponse({ error: 'Conversation id is required.' }, 400, headers, cookies);
      }

      const res = await deleteConversation(env.DB, scopeId, convId);
      let remaining = res.remaining;
      if (remaining.length === 0) {
        await ensureConversation(env.DB, scopeId, 'conv-default', 'QALB Conversation');
        remaining = await listConversations(env.DB, scopeId);
      }
      const nextConvId = remaining[0].id;
      const stored = await getChatMessages(env.DB, scopeId, nextConvId);
      return jsonResponse(
        {
          conversations: remaining,
          activeConversationId: nextConvId,
          messages: stored.length > 0 ? stored : [buildWelcomeAssistantMessage(nextConvId)],
        },
        200,
        headers,
        cookies
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_CONVERSATION_ACCESS') {
        return jsonResponse({ error: 'Conversation not found for this session.' }, 403);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to delete conversation.' },
        500
      );
    }
  }

  // 37. AI Ask POST (JSON or SSE Streaming on /api/ai/ask & /api/ai/ask/stream)
  if (method === 'POST' && (pathname === '/api/ai/ask' || pathname === '/api/ai/ask/stream')) {
    try {
      const [authUser, guest] = await Promise.all([
        resolveAuthUser(request, env),
        resolveOrCreateGuestIdentity(request, env),
      ]);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      try {
        const rl = await checkScopedAiRateLimit(env.DB, request, authUser, guest);
        if (!rl.allowed) {
          return jsonResponse(
            {
              error:
                'Too many AI requests in a short period. Please wait a moment and try again.',
              code: 'RATE_LIMITED',
              retryable: true,
              retryAfterSec: rl.retryAfterSec,
            },
            429,
            { ...headers, 'Retry-After': String(rl.retryAfterSec) },
            cookies
          );
        }

        const body = await parseJsonBody<{
          question?: unknown;
          language?: unknown;
          conversationId?: unknown;
          stream?: unknown;
          requestId?: unknown;
        }>(request);

        const rawQuestion = body?.question;
        if (typeof rawQuestion !== 'string') {
          return jsonResponse(
            { error: 'Question must be a text string.', retryable: false },
            400,
            headers,
            cookies
          );
        }
        const question = rawQuestion.normalize('NFC').trim();
        if (!question) {
          return jsonResponse(
            { error: 'Please enter a question.', retryable: false },
            400,
            headers,
            cookies
          );
        }
        if (question.length > 1500) {
          return jsonResponse(
            { error: 'Question is too long (maximum 1,500 characters).', retryable: false },
            400,
            headers,
            cookies
          );
        }

        const language = (['en', 'bn', 'ar', 'auto'].includes(String(body?.language))
          ? body.language
          : 'auto') as 'en' | 'bn' | 'ar' | 'auto';
        const conversationId =
          typeof body?.conversationId === 'string' && body.conversationId.trim()
            ? body.conversationId.trim().slice(0, 100)
            : 'conv-default';
        const requestId =
          typeof body?.requestId === 'string' && body.requestId.trim()
            ? body.requestId.trim().slice(0, 80)
            : `req-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

        const wantsStream =
          pathname === '/api/ai/ask/stream' ||
          body?.stream === true ||
          (request.headers.get('accept') || '').toLowerCase().includes('text/event-stream');

        // Run history ownership/load + preferences snapshot in parallel
        const [storedMessages, prefs] = await Promise.all([
          getChatMessages(env.DB, scopeId, conversationId),
          authUser
            ? getUserDataSnapshot(env.DB, authUser.id).then((s) => s?.snapshot.preferences)
            : getGuestSnapshot(env.DB, guest.guestId).then((s) => s.preferences),
        ]);
        const serverHistory = storedMessages
          .slice(-6)
          .map((m) => ({ role: m.role, content: m.content }));

        if (wantsStream) {
          const abortController = new AbortController();
          request.signal?.addEventListener('abort', () => abortController.abort(), { once: true });
          const encoder = new TextEncoder();

          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              const sendEvent = (event: string, data: unknown) => {
                if (abortController.signal.aborted) return;
                try {
                  controller.enqueue(
                    encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
                  );
                } catch {
                  // stream already closed
                }
              };

              void (async () => {
                try {
                  const pipeline = await askIslamicAssistantWorkerStream({
                    env,
                    ctx,
                    question,
                    language,
                    history: serverHistory,
                    preferredMadhab: prefs?.madhab,
                    signal: abortController.signal,
                    onMeta: (meta) => {
                      sendEvent('meta', { requestId, conversationId, ...meta });
                    },
                    onDelta: (delta) => {
                      sendEvent('delta', {
                        requestId,
                        conversationId,
                        answerDelta: delta.answerDelta,
                        explanationDelta: delta.explanationDelta,
                      });
                    },
                  });

                  if (abortController.signal.aborted) {
                    try {
                      controller.close();
                    } catch {
                      // ignore
                    }
                    return;
                  }

                  const now = Date.now();
                  const userMsg: AIChatMessage = {
                    id: `u-${now}-${crypto.randomUUID().slice(0, 8)}`,
                    conversationId,
                    role: 'user',
                    content: question,
                    language: pipeline.retrieval.detectedLanguage,
                    createdAt: new Date(now).toISOString(),
                  };
                  const assistantMsg: AIChatMessage = {
                    id: `a-${now + 1}-${crypto.randomUUID().slice(0, 8)}`,
                    conversationId,
                    role: 'assistant',
                    content: pipeline.validated.answer,
                    explanation: pipeline.validated.explanation,
                    language: pipeline.retrieval.detectedLanguage,
                    intent: pipeline.retrieval.intent,
                    quranReferences: pipeline.validated.quranReferences,
                    hadithReferences: pipeline.validated.hadithReferences,
                    madhabNotes: pipeline.validated.madhabNotes,
                    sourcesUsed: pipeline.validated.sourcesUsed,
                    scholarlyDisclaimer: pipeline.validated.scholarlyDisclaimer,
                    suggestedFollowUps: pipeline.validated.suggestedFollowUps,
                    createdAt: new Date(now + 1).toISOString(),
                  };

                  const messages = await appendChatMessages(
                    env.DB,
                    scopeId,
                    [userMsg, assistantMsg],
                    conversationId
                  );
                  await updateConversationTitleIfDefault(env.DB, scopeId, conversationId, question);
                  const conversations = await listConversations(env.DB, scopeId);

                  sendEvent('done', {
                    requestId,
                    userMsg,
                    assistantMsg,
                    messages,
                    conversations,
                    activeConversationId: conversationId,
                    metrics: {
                      ttftMs: pipeline.ttftMs ?? pipeline.latencyMs,
                      totalMs: pipeline.latencyMs,
                      model: pipeline.model,
                    },
                  });
                  controller.close();
                } catch (err) {
                  if (!abortController.signal.aborted) {
                    const mapped = mapWorkerAiUpstreamError(err, 'chat');
                    sendEvent('error', {
                      requestId,
                      conversationId,
                      error: mapped.message,
                      code: mapped.code,
                      status: mapped.status,
                      retryable: mapped.retryable,
                      retryAfterSec: mapped.retryAfterSec,
                    });
                  }
                  try {
                    controller.close();
                  } catch {
                    // ignore
                  }
                }
              })();
            },
            cancel() {
              abortController.abort();
            },
          });

          const sseHeaders = new Headers({
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
            ...headers,
          });
          for (const c of cookies) {
            if (c) sseHeaders.append('Set-Cookie', c);
          }
          return new Response(stream, { status: 200, headers: sseHeaders });
        }

        const pipeline = await askIslamicAssistantWorker({
          env,
          ctx,
          question,
          language,
          history: serverHistory,
          preferredMadhab: prefs?.madhab,
          signal: request.signal,
        });

        const now = Date.now();
        const userMsg: AIChatMessage = {
          id: `u-${now}-${crypto.randomUUID().slice(0, 8)}`,
          conversationId,
          role: 'user',
          content: question,
          language: pipeline.retrieval.detectedLanguage,
          createdAt: new Date(now).toISOString(),
        };

        const assistantMsg: AIChatMessage = {
          id: `a-${now + 1}-${crypto.randomUUID().slice(0, 8)}`,
          conversationId,
          role: 'assistant',
          content: pipeline.validated.answer,
          explanation: pipeline.validated.explanation,
          language: pipeline.retrieval.detectedLanguage,
          intent: pipeline.retrieval.intent,
          quranReferences: pipeline.validated.quranReferences,
          hadithReferences: pipeline.validated.hadithReferences,
          madhabNotes: pipeline.validated.madhabNotes,
          sourcesUsed: pipeline.validated.sourcesUsed,
          scholarlyDisclaimer: pipeline.validated.scholarlyDisclaimer,
          suggestedFollowUps: pipeline.validated.suggestedFollowUps,
          createdAt: new Date(now + 1).toISOString(),
        };

        const messages = await appendChatMessages(
          env.DB,
          scopeId,
          [userMsg, assistantMsg],
          conversationId
        );
        await updateConversationTitleIfDefault(env.DB, scopeId, conversationId, question);
        const conversations = await listConversations(env.DB, scopeId);

        return jsonResponse(
          {
            userMsg,
            assistantMsg,
            messages,
            conversations,
            activeConversationId: conversationId,
            metrics: {
              totalMs: pipeline.latencyMs,
              model: pipeline.model,
            },
          },
          200,
          headers,
          cookies
        );
      } catch (err) {
        if (err instanceof HttpRequestError) {
          return jsonResponse({ error: err.message, retryable: false }, err.status, headers, cookies);
        }
        if (err instanceof Error && err.message === 'FORBIDDEN_CONVERSATION_ACCESS') {
          return jsonResponse(
            { error: 'Conversation not found for this session.', retryable: false },
            403,
            headers,
            cookies
          );
        }
        const mapped = mapWorkerAiUpstreamError(err, 'chat');
        const errHeaders = mapped.retryAfterSec
          ? { ...headers, 'Retry-After': String(mapped.retryAfterSec) }
          : headers;
        return jsonResponse(
          {
            error: mapped.message,
            code: mapped.code,
            retryable: mapped.retryable,
            retryAfterSec: mapped.retryAfterSec,
          },
          mapped.status,
          errHeaders,
          cookies
        );
      }
    } catch (err) {
      const mapped = mapWorkerAiUpstreamError(err, 'chat');
      return jsonResponse(
        {
          error: mapped.message,
          code: mapped.code,
          retryable: mapped.retryable,
          retryAfterSec: mapped.retryAfterSec,
        },
        mapped.status
      );
    }
  }

  // 38. AI History DELETE
  if (method === 'DELETE' && pathname === '/api/ai/history') {
    try {
      const [authUser, guest] = await Promise.all([
        resolveAuthUser(request, env),
        resolveOrCreateGuestIdentity(request, env),
      ]);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const convId =
        (url.searchParams.get('conversationId') || '').trim().slice(0, 100) || 'conv-default';
      await clearChatMessages(env.DB, scopeId, convId);
      return jsonResponse([buildWelcomeAssistantMessage(convId)], 200, headers, cookies);
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_CONVERSATION_ACCESS') {
        return jsonResponse({ error: 'Conversation not found for this session.' }, 403);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to clear conversation history.' },
        500
      );
    }
  }

  // 39. AI Quiz POST
  if (method === 'POST' && pathname === '/api/ai/quiz') {
    try {
      const [authUser, guest] = await Promise.all([
        resolveAuthUser(request, env),
        resolveOrCreateGuestIdentity(request, env),
      ]);
      const { headers, cookies } = guestHeadersAndCookies(guest);
      const rl = await checkScopedAiRateLimit(env.DB, request, authUser, guest);
      if (!rl.allowed) {
        return jsonResponse(
          {
            error:
              'Too many AI requests in a short period. Please wait a moment and try again.',
            code: 'RATE_LIMITED',
            retryable: true,
            retryAfterSec: rl.retryAfterSec,
          },
          429,
          { ...headers, 'Retry-After': String(rl.retryAfterSec) },
          cookies
        );
      }

      const body = await parseJsonBody<{
        category?: unknown;
        difficulty?: unknown;
        language?: unknown;
      }>(request);

      const rawCategory = body?.category ?? 'Basic Islamic Knowledge';
      const rawDifficulty = body?.difficulty ?? 'Beginner';
      const rawLanguage = body?.language ?? 'en';

      if (
        typeof rawCategory !== 'string' ||
        !ALLOWED_QUIZ_CATEGORIES.has(rawCategory as QuizCategory)
      ) {
        return jsonResponse({ error: 'Invalid quiz category.' }, 400, headers, cookies);
      }
      if (
        typeof rawDifficulty !== 'string' ||
        !ALLOWED_QUIZ_DIFFICULTIES.has(rawDifficulty as QuizDifficulty)
      ) {
        return jsonResponse({ error: 'Invalid quiz difficulty.' }, 400, headers, cookies);
      }
      if (
        typeof rawLanguage !== 'string' ||
        !ALLOWED_QUIZ_LANGUAGES.has(rawLanguage as 'en' | 'bn' | 'ar')
      ) {
        return jsonResponse({ error: 'Invalid quiz language.' }, 400, headers, cookies);
      }

      const questions = await generateIslamicQuizWorker({
        env,
        category: rawCategory as QuizCategory,
        difficulty: rawDifficulty as QuizDifficulty,
        language: rawLanguage as 'en' | 'bn' | 'ar',
      });
      return jsonResponse({ questions }, 200, headers, cookies);
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      const mapped = mapWorkerAiUpstreamError(err, 'quiz');
      const errHeaders = mapped.retryAfterSec
        ? { 'Retry-After': String(mapped.retryAfterSec) }
        : undefined;
      return jsonResponse(
        {
          error: mapped.message,
          code: mapped.code,
          retryable: mapped.retryable,
          retryAfterSec: mapped.retryAfterSec,
        },
        mapped.status,
        errHeaders
      );
    }
  }

  // 40. Web Push Config GET (never exposes VAPID_PRIVATE_KEY)
  if (method === 'GET' && pathname === '/api/push/config') {
    const vapid = getVapidCredentialsFromEnv(env);
    let valid = false;
    if (vapid) {
      try {
        validateVapidPublicKey(vapid.publicKey);
        valid = true;
      } catch {
        valid = false;
      }
    }
    return jsonResponse({
      configured: valid,
      publicKey: valid && vapid ? vapid.publicKey.trim() : null,
      cronSchedule: '* * * * *',
    });
  }

  // 41. Web Push Status GET (scoped to current authenticated user or guest)
  if (method === 'GET' && pathname === '/api/push/status') {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const endpointParam = (url.searchParams.get('endpoint') || '').trim();
      const subs = await listPushSubscriptionsForOwner(env.DB, scopeId);
      const activeSub =
        (endpointParam ? subs.find((s) => s.endpoint === endpointParam) : undefined) ??
        subs[0] ??
        null;

      let upcomingEvents: Array<{
        dedupeKey: string;
        title: string;
        category: 'prayer' | 'dua' | 'ayat';
        formattedTime: string;
        targetIso: string;
        targetMs: number;
      }> = [];

      if (activeSub && activeSub.enabled) {
        const nowMs = Date.now();
        const sentKeys = await getRecentDedupeKeysForSubscription(env.DB, activeSub.id, nowMs);
        upcomingEvents = evaluateDueAndNextEvent({
          nowMs,
          location: activeSub.location,
          method: activeSub.calculationMethod,
          madhab: activeSub.madhab,
          settings: activeSub.settings,
          sentDedupeKeys: sentKeys,
        }).upcomingPreview;
      }

      return jsonResponse(
        {
          subscribed: Boolean(activeSub && activeSub.enabled),
          subscriptionCount: subs.length,
          currentEndpointRegistered: Boolean(
            endpointParam ? subs.some((s) => s.endpoint === endpointParam && s.enabled) : activeSub?.enabled
          ),
          timezone: activeSub?.timezone ?? null,
          nextDueAtMs: activeSub?.nextDueAtMs ?? 0,
          nextScheduledIso:
            activeSub && activeSub.nextDueAtMs > 0
              ? new Date(activeSub.nextDueAtMs).toISOString()
              : null,
          lastSentAt: activeSub?.lastSentAt ?? null,
          lastError: activeSub?.lastError ?? null,
          failureCount: activeSub?.failureCount ?? 0,
          upcomingEvents,
        },
        200,
        headers,
        cookies
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to load push subscription status.' },
        500
      );
    }
  }

  // 42. Web Push Subscribe POST
  if (method === 'POST' && pathname === '/api/push/subscribe') {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const body = await parseJsonBody<{
        subscription?: {
          endpoint?: unknown;
          keys?: { p256dh?: unknown; auth?: unknown };
        };
        location?: UserPreferences['location'];
        calculationMethod?: UserPreferences['calculationMethod'];
        madhab?: UserPreferences['madhab'];
        settings?: Partial<NotificationScheduleSettings>;
      }>(request);

      const endpoint =
        typeof body?.subscription?.endpoint === 'string' ? body.subscription.endpoint.trim() : '';
      const p256dh =
        typeof body?.subscription?.keys?.p256dh === 'string'
          ? body.subscription.keys.p256dh.trim()
          : '';
      const authSecret =
        typeof body?.subscription?.keys?.auth === 'string'
          ? body.subscription.keys.auth.trim()
          : '';

      if (!endpoint || endpoint.length > 2000) {
        return jsonResponse({ error: 'Valid Web Push endpoint URL is required.' }, 400, headers, cookies);
      }

      let parsedEndpoint: URL;
      try {
        parsedEndpoint = new URL(endpoint);
      } catch {
        return jsonResponse({ error: 'Invalid push endpoint URL.' }, 400, headers, cookies);
      }

      const isLocalLoopback =
        parsedEndpoint.hostname === 'localhost' || parsedEndpoint.hostname === '127.0.0.1';
      if (parsedEndpoint.protocol !== 'https:' && !isLocalLoopback) {
        return jsonResponse(
          { error: 'Push subscription endpoint must use HTTPS.' },
          400,
          headers,
          cookies
        );
      }

      try {
        const pubBytes = base64UrlDecode(p256dh);
        const authBytes = base64UrlDecode(authSecret);
        if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || authBytes.length !== 16) {
          return jsonResponse({ error: 'Invalid Web Push subscription encryption keys.' }, 400, headers, cookies);
        }
      } catch {
        return jsonResponse({ error: 'Malformed Web Push encryption keys.' }, 400, headers, cookies);
      }

      const snapshot = authUser
        ? (await getUserDataSnapshot(env.DB, authUser.id))?.snapshot ??
          (await getGuestSnapshot(env.DB, guest.guestId))
        : await getGuestSnapshot(env.DB, guest.guestId);

      const location = body?.location ?? snapshot.preferences.location;
      validateCoordinates(location);
      const calculationMethod =
        body?.calculationMethod && ALLOWED_CALC_METHODS.has(body.calculationMethod)
          ? body.calculationMethod
          : snapshot.preferences.calculationMethod;
      const madhab =
        body?.madhab && ALLOWED_MADHABS.has(body.madhab)
          ? body.madhab
          : snapshot.preferences.madhab;
      const settings = normalizeScheduleSettings({
        ...extractScheduleSettingsFromPreferences(snapshot.preferences, true),
        ...(body?.settings ?? {}),
      });

      const saved = await upsertPushSubscription(env.DB, {
        ownerScope: scopeId,
        endpoint,
        p256dh,
        auth: authSecret,
        location: { ...location, timezone: resolveLocationTimezone(location) },
        calculationMethod,
        madhab,
        settings,
        userAgent: request.headers.get('user-agent') || '',
      });

      const upcomingEvents = evaluateDueAndNextEvent({
        nowMs: Date.now(),
        location: saved.location,
        method: saved.calculationMethod,
        madhab: saved.madhab,
        settings: saved.settings,
      }).upcomingPreview;

      return jsonResponse(
        {
          ok: true,
          subscribed: saved.enabled,
          timezone: saved.timezone,
          nextDueAtMs: saved.nextDueAtMs,
          nextScheduledIso:
            saved.nextDueAtMs > 0 ? new Date(saved.nextDueAtMs).toISOString() : null,
          upcomingEvents,
        },
        200,
        headers,
        cookies
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save push subscription.' },
        400
      );
    }
  }

  // 43. Web Push Settings Sync PUT
  if (method === 'PUT' && pathname === '/api/push/settings') {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const body = await parseJsonBody<{
        location?: UserPreferences['location'];
        calculationMethod?: UserPreferences['calculationMethod'];
        madhab?: UserPreferences['madhab'];
        settings?: Partial<NotificationScheduleSettings>;
      }>(request);

      const snapshot = authUser
        ? (await getUserDataSnapshot(env.DB, authUser.id))?.snapshot ??
          (await getGuestSnapshot(env.DB, guest.guestId))
        : await getGuestSnapshot(env.DB, guest.guestId);

      const location = body?.location ?? snapshot.preferences.location;
      validateCoordinates(location);
      const calculationMethod =
        body?.calculationMethod && ALLOWED_CALC_METHODS.has(body.calculationMethod)
          ? body.calculationMethod
          : snapshot.preferences.calculationMethod;
      const madhab =
        body?.madhab && ALLOWED_MADHABS.has(body.madhab)
          ? body.madhab
          : snapshot.preferences.madhab;
      const settings = normalizeScheduleSettings(body?.settings);

      const updatedCount = await syncPushSubscriptionsScheduleForOwner(env.DB, scopeId, {
        location: { ...location, timezone: resolveLocationTimezone(location) },
        calculationMethod,
        madhab,
        settings,
      });

      const subs = await listPushSubscriptionsForOwner(env.DB, scopeId);
      const firstSub = subs[0] ?? null;

      return jsonResponse(
        {
          ok: true,
          updatedCount,
          nextDueAtMs: firstSub?.nextDueAtMs ?? 0,
          nextScheduledIso:
            firstSub && firstSub.nextDueAtMs > 0
              ? new Date(firstSub.nextDueAtMs).toISOString()
              : null,
        },
        200,
        headers,
        cookies
      );
    } catch (err) {
      if (err instanceof HttpRequestError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to update push notification schedule.' },
        400
      );
    }
  }

  // 44. Web Push Unsubscribe POST / DELETE
  if (
    (method === 'POST' && pathname === '/api/push/unsubscribe') ||
    (method === 'DELETE' && pathname === '/api/push/subscription')
  ) {
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const body =
        method === 'POST'
          ? await parseJsonBody<{ endpoint?: unknown }>(request).catch(() => ({ endpoint: undefined }))
          : { endpoint: url.searchParams.get('endpoint') };
      const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : undefined;
      const removed = await removePushSubscription(env.DB, scopeId, endpoint);
      return jsonResponse({ ok: true, removed }, 200, headers, cookies);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to remove push subscription.' },
        400
      );
    }
  }

  // 45. Web Push Test Notification POST
  if (method === 'POST' && pathname === '/api/push/test') {
    const ip = getClientIpKey(request);
    const rl = await checkD1RateLimit(env.DB, `push-test:${ip}`, RATE_WINDOW_MS, AUTH_RATE_MAX_REQUESTS);
    if (!rl.allowed) {
      return jsonResponse(
        { error: 'Too many test notifications sent. Please wait a moment.' },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    try {
      const authUser = await resolveAuthUser(request, env);
      const guest = await resolveOrCreateGuestIdentity(request, env);
      const scopeId = authUser ? `user:${authUser.id}` : `guest:${guest.guestId}`;
      const { headers, cookies } = guestHeadersAndCookies(guest);

      const body = await parseJsonBody<{ endpoint?: unknown }>(request).catch(() => ({
        endpoint: undefined,
      }));
      const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : undefined;
      const result = await sendTestPushForOwner(env, scopeId, endpoint);
      return jsonResponse({ ok: result.sent > 0, ...result }, 200, headers, cookies);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send test notification.';
      const status = /not configured/i.test(msg) ? 503 : /no registered/i.test(msg) ? 404 : 500;
      return jsonResponse({ error: msg }, status);
    }
  }

  return jsonResponse({ error: `Not found: ${method} ${pathname}` }, 404);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const res = await routeRequest(request, env, ctx);
      return applyCorsHeaders(request, env, res);
    } catch (err) {
      const errRes = jsonResponse(
        { error: err instanceof Error ? err.message : 'Internal Worker error' },
        500
      );
      return applyCorsHeaders(request, env, errRes);
    }
  },

  async scheduled(
    controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    const scheduledAt = controller.scheduledTime || Date.now();
    ctx.waitUntil(
      runScheduledPushNotifications(env, scheduledAt).catch((err) => {
        console.error('[Worker Scheduled Push Error]', err);
      })
    );
    ctx.waitUntil(
      runScheduledYouTubeDiscovery(env, scheduledAt).catch((err) => {
        console.error('[Worker Scheduled YouTube Discovery Error]', err);
      })
    );
  },
};

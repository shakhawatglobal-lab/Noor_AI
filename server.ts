import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Readable } from 'stream';
import { createServer as createViteServer, type Plugin } from 'vite';
import {
  validateDefaultAdhanIdInput,
  validateRamadanConfigInput,
} from './src/utils/appConfig.ts';
import {
  clearSessionCookie,
  createGoogleAuthorizationUrl,
  exchangeGoogleCodeForProfile,
  extractSessionToken,
  generateSessionToken,
  getGoogleCallbackUrl,
  hashPassword,
  hashSessionToken,
  isAdminEmail,
  isGoogleOAuthConfigured,
  isValidEmail,
  mergeUserAccountSnapshots,
  normalizeEmail,
  setSessionCookie,
  validatePasswordStrength,
  verifyAdminEnvPasscode,
  verifyAndConsumeGoogleState,
  verifyCookieOriginIfNeeded,
  verifyPassword,
} from './server/auth.ts';
import {
  appendChatMessages,
  checkDatabaseIntegrity,
  claimInitialAdminPassword,
  clearChatMessages,
  closeDatabase,
  createEmailUser,
  createUserSession,
  deleteBookmark,
  deleteBrandLogoMedia,
  deleteConversation,
  deleteFavorite,
  deleteUserSession,
  ensureConversation,
  ensureEnvAdminUserRecord,
  getAdminBootstrapStatus,
  getAppRuntimeConfig,
  getBookmarks,
  getBrandLogoMedia,
  getChatMessages,
  getFavorites,
  getLearningProgress,
  getPrayerLogs,
  getPreferences,
  getQuizAttempts,
  getReadingProgress,
  getTasbihItems,
  getUserByEmail,
  getUserById,
  getUserBySessionTokenHash,
  getUserDataSnapshot,
  listConversations,
  resetAppRuntimeConfig,
  saveAppRuntimeConfig,
  saveBrandLogoMedia,
  saveLearningProgress,
  savePrayerLogDay,
  savePreferences,
  saveQuizAttempt,
  saveReadingProgress,
  saveTasbihItems,
  saveUserDataSnapshot,
  toPublicAuthUser,
  updateConversationTitleIfDefault,
  updateUserPassword,
  updateUserProfile,
  upsertBookmark,
  upsertFavorite,
  upsertGoogleUser,
  upsertNodePushSubscription,
  listNodePushSubscriptionsForOwner,
  syncNodePushSubscriptionsScheduleForOwner,
  removeNodePushSubscription,
  getNodeRecentDedupeKeys,
  deleteNodePushSubscriptionById,
  markNodePushSent,
  recordNodePushFailure,
  getDueNodePushSubscriptions,
  claimNodePushDeliveryLog,
  releaseNodePushDeliveryLog,
  pruneOldNodePushDeliveryLogs,
} from './server/db.ts';
import { classifyGeminiError } from './server/aiShared.ts';
import {
  askIslamicAssistant,
  askIslamicAssistantStream,
  buildWelcomeAssistantMessage,
  generateIslamicQuiz,
} from './server/gemini.ts';
import { listKnowledgeSources } from './server/knowledgeSources.ts';
import {
  calculatePrayerTimes,
  resolveLocationTimezone,
  validateCoordinates,
} from './server/prayers.ts';
import {
  evaluateDueAndNextEvent,
  extractScheduleSettingsFromPreferences,
  normalizeScheduleSettings,
  type NotificationScheduleSettings,
} from './server/pushSchedule.ts';
import {
  base64UrlDecode,
  sendWebPushNotification,
  validateVapidPublicKey,
  type VapidCredentials,
} from './server/webPush.ts';
import {
  getLocalCachedOrFallbackSurahs,
  getSurahDetail,
  searchQuranVerses,
} from './server/quranService.ts';
import {
  bumpQuranContentRevision,
  getAdminLiveContentStatus,
  getLiveContentManifest,
  getPronunciationDatasetPayload,
  manifestToAppContentVersionsLocal,
  publishPronunciationDataset,
  rollbackPronunciationDataset,
} from './server/db.ts';
import { normalizeAdhanSettings } from './src/data/adhanCatalog.ts';
import { DUA_CATEGORIES, VERIFIED_DUAS } from './src/data/duas.ts';
import {
  HADITH_CATEGORIES,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from './src/data/hadiths.ts';
import {
  normalizeArabicForSearch,
  validateDuaDataset,
  validateHadithDataset,
} from './src/data/libraryValidation.ts';
import { SURAHS_META } from './src/data/surahs.ts';
import {
  PRINTED_QURAN_PROXY_ALLOWLIST,
  getPrintedQuranEditionById,
} from './src/data/printedQuranEditions.ts';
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
} from './src/types/noor.ts';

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

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Lightweight sliding-window rate limiter for AI endpoints
const aiRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 24;
const RATE_SHARED_IP_AUTH_MAX = 120;
const RATE_SHARED_IP_GUEST_MAX = 72;

function hitMemoryBucket(key: string, maxRequests: number, now: number): { allowed: boolean; retryAfterSec: number } {
  const timestamps = (aiRateBuckets.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    aiRateBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  aiRateBuckets.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function checkAiRateLimit(req: express.Request, res: express.Response): boolean {
  const ip = req.ip || 'local';
  const now = Date.now();
  const authUser = resolveAuthUser(req);
  const rawGuest = String(req.header('x-noor-guest-token') || '').trim();
  const hasGuestToken = /^g_[A-Za-z0-9_.-]{8,}$/.test(rawGuest);

  const primary = authUser
    ? hitMemoryBucket(`ai:user:${authUser.id}`, RATE_MAX_REQUESTS, now)
    : hasGuestToken
      ? hitMemoryBucket(`ai:guest:${rawGuest}`, RATE_MAX_REQUESTS, now)
      : hitMemoryBucket(`ai:ip-new:${ip}`, RATE_MAX_REQUESTS, now);

  const secondary = primary.allowed
    ? hitMemoryBucket(
        authUser ? `ai:ip-auth:${ip}` : `ai:ip-guest:${ip}`,
        authUser ? RATE_SHARED_IP_AUTH_MAX : RATE_SHARED_IP_GUEST_MAX,
        now
      )
    : primary;

  if (!primary.allowed || !secondary.allowed) {
    const retryAfterSec = !primary.allowed ? primary.retryAfterSec : secondary.retryAfterSec;
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too many AI requests in a short period. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
      retryable: true,
      retryAfterSec,
    });
    return false;
  }
  return true;
}

function resolveAuthUser(req: express.Request): AuthUser | null {
  const token = extractSessionToken(req);
  if (!token) return null;
  return getUserBySessionTokenHash(hashSessionToken(token));
}

function requireAuth(
  req: express.Request,
  res: express.Response
): AuthUser | null {
  const user = resolveAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in or continue as guest.' });
    return null;
  }
  return user;
}

function requireAdmin(
  req: express.Request,
  res: express.Response
): AuthUser | null {
  const user = resolveAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return null;
  }
  if (!user.isAdmin || !isAdminEmail(user.email)) {
    res.status(403).json({ error: 'Forbidden: administrator authorization required.' });
    return null;
  }
  return user;
}

function requireAdminMutation(
  req: express.Request,
  res: express.Response
): AuthUser | null {
  if (!verifyCookieOriginIfNeeded(req)) {
    res.status(403).json({ error: 'Cross-origin administrative mutation rejected.' });
    return null;
  }
  return requireAdmin(req, res);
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
  const buf = Buffer.from(base64, 'base64');
  if (buf.length === 0 || buf.length > 500 * 1024) return null;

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
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isPng && !isJpeg && !isWebp) return null;
  return { mimeType, base64 };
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

function mapAiUpstreamError(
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

async function startServer() {
  const integrity = checkDatabaseIntegrity();
  if (!integrity.ok) {
    console.error('[SQLite] Startup integrity check reported issues:', integrity.details.join('; '));
  }

  const app = express();
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);
  // Allow larger verified JSON upload strictly on admin pronunciation dataset endpoint
  app.use('/api/admin/content/pronunciation', express.json({ limit: '5mb' }));
  app.use(express.json({ limit: '2mb' }));

  const getNodeVapid = (): VapidCredentials | null => {
    const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (process.env.VAPID_SUBJECT || 'mailto:support@noorai.app').trim();
    if (!publicKey || !privateKey) return null;
    try {
      validateVapidPublicKey(publicKey);
      return { publicKey, privateKey, subject };
    } catch {
      return null;
    }
  };

  const resolvePushOwnerScope = (req: express.Request, res: express.Response): string => {
    const authUser = resolveAuthUser(req);
    if (authUser) return `user:${authUser.id}`;
    const rawGuest = String(req.header('x-noor-guest-token') || '').trim();
    if (/^g_[A-Za-z0-9_.-]{8,}$/.test(rawGuest)) {
      return `guest:${rawGuest}`;
    }
    const generated = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    res.setHeader('x-noor-guest-token', generated);
    return `guest:${generated}`;
  };

  const runNodeScheduledPushTick = async (nowMs = Date.now()) => {
    const vapid = getNodeVapid();
    if (!vapid) return;
    const dueSubs = getDueNodePushSubscriptions(nowMs);
    const nowIso = new Date(nowMs).toISOString();
    for (const sub of dueSubs) {
      const sentKeys = getNodeRecentDedupeKeys(sub.id, nowMs);
      const evalRes = evaluateDueAndNextEvent({
        nowMs,
        location: sub.location,
        method: sub.calculationMethod,
        madhab: sub.madhab,
        settings: sub.settings,
        sentDedupeKeys: sentKeys,
      });
      let removed = false;
      let sentAny = false;
      for (const candidate of evalRes.dueEvents) {
        const dbDedupeKey = `${sub.id}:${candidate.dedupeKey}`;
        const claimed = claimNodePushDeliveryLog({
          dedupeKey: dbDedupeKey,
          ownerScope: sub.ownerScope,
          subscriptionId: sub.id,
          eventType: candidate.eventType,
          itemKey: candidate.itemKey,
          localDate: candidate.localDate,
          sentAtMs: nowMs,
          createdAt: nowIso,
        });
        if (!claimed) {
          sentKeys.add(candidate.dedupeKey);
          continue;
        }
        const duaCategoryMap: Record<'morning' | 'evening' | 'night', 'Morning' | 'Evening' | 'Sleep'> = {
          morning: 'Morning',
          evening: 'Evening',
          night: 'Sleep',
        };
        const res = await sendWebPushNotification({
          subscription: { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          payload: {
            title: candidate.title,
            body: candidate.body,
            tag: candidate.tag,
            url: candidate.urlPath,
            category: candidate.category,
            prayerKey: candidate.prayerKey,
            duaCategory: candidate.duaSlot ? duaCategoryMap[candidate.duaSlot] : undefined,
            timestamp: candidate.targetMs,
          },
          vapid,
          ttlSeconds: candidate.eventType === 'prayer_pre5' ? 300 : 1200,
          urgency: 'high',
          topic: `${candidate.itemKey}-${candidate.eventType}`,
        });
        if (res.ok) {
          sentAny = true;
          sentKeys.add(candidate.dedupeKey);
        } else if (res.expired) {
          removed = true;
          deleteNodePushSubscriptionById(sub.id);
          break;
        } else {
          if (res.status === 0 || res.status >= 500) {
            releaseNodePushDeliveryLog(dbDedupeKey);
          } else {
            sentKeys.add(candidate.dedupeKey);
          }
          recordNodePushFailure(sub.id, res.error ?? 'Push delivery failed', nowIso);
        }
      }
      if (!removed) {
        const refreshed = evaluateDueAndNextEvent({
          nowMs,
          location: sub.location,
          method: sub.calculationMethod,
          madhab: sub.madhab,
          settings: sub.settings,
          sentDedupeKeys: sentKeys,
        });
        if (sentAny) {
          markNodePushSent(sub.id, nowIso, refreshed.nextDueAtMs);
        } else {
          syncNodePushSubscriptionsScheduleForOwner(sub.ownerScope, {
            location: sub.location,
            calculationMethod: sub.calculationMethod,
            madhab: sub.madhab,
            settings: sub.settings,
            nowMs,
          });
        }
      }
    }
    if (new Date(nowMs).getUTCMinutes() === 0) {
      pruneOldNodePushDeliveryLogs(nowMs);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'noor-ai' });
  });

  // Optional Authentication & Cloud Sync Endpoints
  app.get('/api/auth/config', (req, res) => {
    res.json({
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      callbackUrl: getGoogleCallbackUrl(req),
      passwordResetEmailConfigured: false,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = resolveAuthUser(req);
    res.json({
      authenticated: Boolean(user),
      user,
    });
  });

  app.get('/api/auth/admin-setup-status', (req, res) => {
    const email = normalizeEmail(req.query?.email);
    if (!isAdminEmail(email)) {
      res.json({ canClaimInitialPassword: false });
      return;
    }
    const status = getAdminBootstrapStatus();
    res.json({ canClaimInitialPassword: status.canClaimInitialPassword });
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
      const password = req.body?.password;

      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (isAdminEmail(email)) {
        res.status(403).json({
          error:
            'This email is reserved for the QALB administrator. Please sign in using your configured passcode, Google Sign-In, or first-run admin setup.',
        });
        return;
      }
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
        return;
      }
      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }
      if (getUserByEmail(email)) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in instead.',
        });
        return;
      }

      const { salt, hash } = await hashPassword(password);
      const user = createEmailUser({
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        email,
        name,
        passwordHash: hash,
        passwordSalt: salt,
      });

      const token = generateSessionToken();
      createUserSession(user.id, hashSessionToken(token));
      setSessionCookie(res, req, token);
      res.status(201).json({ user, token });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to register account.',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      if (isAdminEmail(email) && verifyAdminEnvPasscode(password)) {
        const adminRow = ensureEnvAdminUserRecord(email);
        const token = generateSessionToken();
        createUserSession(adminRow.id, hashSessionToken(token));
        setSessionCookie(res, req, token);
        res.json({
          user: toPublicAuthUser(adminRow),
          token,
        });
        return;
      }

      const existing = getUserByEmail(email);
      if (!existing) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (!existing.passwordHash || !existing.passwordSalt) {
        res.status(400).json({
          error:
            existing.authProvider === 'google'
              ? 'This account uses Google Sign-In. Please continue with Google.'
              : 'Password login is not enabled for this account yet.',
        });
        return;
      }

      const valid = await verifyPassword(
        password,
        existing.passwordSalt,
        existing.passwordHash
      );
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = generateSessionToken();
      createUserSession(existing.id, hashSessionToken(token));
      setSessionCookie(res, req, token);

      const user = getUserById(existing.id);
      res.json({
        user: user ? toPublicAuthUser(user) : null,
        token,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to sign in.',
      });
    }
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    try {
      const ip = req.ip || 'local';
      const limit = hitMemoryBucket(`admin-bootstrap:${ip}`, 10, Date.now());
      if (!limit.allowed) {
        res.status(429).json({
          error: 'Too many setup attempts. Please wait a moment and try again.',
        });
        return;
      }

      const email = normalizeEmail(req.body?.email);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
      const password = req.body?.password;

      if (!isAdminEmail(email)) {
        res.status(403).json({
          error: 'Only the authorized administrator email may claim initial admin access.',
        });
        return;
      }

      const status = getAdminBootstrapStatus();
      if (!status.canClaimInitialPassword) {
        res.status(409).json({
          error: status.envPasscodeConfigured
            ? 'Administrator login uses the server environment passcode.'
            : 'Administrator password has already been claimed. Please sign in normally.',
        });
        return;
      }

      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }

      const { salt, hash } = await hashPassword(password);
      const user = claimInitialAdminPassword({
        email,
        name: name || 'QALB Administrator',
        passwordHash: hash,
        passwordSalt: salt,
      });

      const token = generateSessionToken();
      createUserSession(user.id, hashSessionToken(token));
      setSessionCookie(res, req, token);
      res.status(201).json({ user, token });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to complete admin setup.',
      });
    }
  });

  // Public Runtime Configuration & Branding Media
  app.get('/api/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    const manifest = getLiveContentManifest();
    res.json({
      config: {
        ...getAppRuntimeConfig(),
        contentVersions: manifestToAppContentVersionsLocal(manifest),
      },
    });
  });

  app.get('/api/content/manifest', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(getLiveContentManifest());
  });

  app.get('/api/content/pronunciation', (req, res) => {
    const revRaw = typeof req.query?.revision === 'string' ? req.query.revision.trim() : '';
    let requestedRev: number | null = null;
    if (revRaw) {
      const parsed = Number(revRaw);
      if (!Number.isInteger(parsed) || parsed < 1) {
        res.status(400).json({ error: 'Invalid dataset revision parameter.' });
        return;
      }
      requestedRev = parsed;
    }
    try {
      const dataset = getPronunciationDatasetPayload(requestedRev);
      if (!dataset) {
        res.status(404).json({
          error: 'No remote Bengali pronunciation dataset is currently published.',
        });
        return;
      }
      const etag = `"sha256-${dataset.manifest.sha256}"`;
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      const buf = Buffer.from(dataset.jsonText, 'utf8');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Length', String(buf.byteLength));
      res.setHeader('ETag', etag);
      res.setHeader('X-Content-SHA256', dataset.manifest.sha256);
      res.setHeader('X-Dataset-Revision', String(dataset.manifest.revision));
      res.setHeader('X-Dataset-Version', dataset.manifest.version);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Cache-Control',
        requestedRev !== null
          ? 'public, max-age=300, immutable'
          : 'no-store, no-cache, must-revalidate'
      );
      res.send(buf);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Unable to serve pronunciation dataset.',
      });
    }
  });

  app.get('/api/config/logo', (_req, res) => {
    const media = getBrandLogoMedia();
    if (!media) {
      res.status(404).json({ error: 'No custom brand logo uploaded.' });
      return;
    }
    const buf = Buffer.from(media.dataBase64, 'base64');
    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buf);
  });

  // Server-Verified Administrator Control Panel APIs
  app.get('/api/admin/status', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({
      admin,
      bootstrapStatus: getAdminBootstrapStatus(),
      config: getAppRuntimeConfig(),
    });
  });

  app.get('/api/admin/config', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({ config: getAppRuntimeConfig() });
  });

  app.put('/api/admin/config', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    try {
      const payload = req.body?.config;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Configuration payload is required.' });
        return;
      }
      const rawCfg = payload as Record<string, unknown>;
      if (Object.prototype.hasOwnProperty.call(rawCfg, 'defaultAdhanId') && rawCfg.defaultAdhanId !== undefined) {
        const adhanCheck = validateDefaultAdhanIdInput(rawCfg.defaultAdhanId);
        if (!adhanCheck.valid) {
          res.status(400).json({ error: adhanCheck.error });
          return;
        }
      }
      if (Object.prototype.hasOwnProperty.call(rawCfg, 'ramadan') && rawCfg.ramadan !== undefined) {
        const ramadanCheck = validateRamadanConfigInput(rawCfg.ramadan);
        if (!ramadanCheck.valid) {
          res.status(400).json({ error: ramadanCheck.error });
          return;
        }
      }
      const saved = saveAppRuntimeConfig(payload, admin.email);
      res.json({ config: saved });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save configuration.',
      });
    }
  });

  app.post('/api/admin/config/reset', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    const config = resetAppRuntimeConfig(admin.email);
    res.json({ config });
  });

  app.post('/api/admin/logo', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    const decoded = validateAndDecodeBrandLogoDataUrl(req.body?.imageDataUrl);
    if (!decoded) {
      res.status(400).json({
        error: 'Brand logo must be a valid PNG, JPG, or WebP image under 500 KB.',
      });
      return;
    }
    saveBrandLogoMedia(decoded.mimeType, decoded.base64);
    const current = getAppRuntimeConfig();
    const logoUrl = `/api/config/logo?v=${Date.now()}`;
    const updatedConfig = saveAppRuntimeConfig(
      {
        ...current,
        branding: {
          ...current.branding,
          logoUrl,
        },
      },
      admin.email
    );
    res.json({ logoUrl, config: updatedConfig });
  });

  app.delete('/api/admin/logo', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    deleteBrandLogoMedia();
    const current = getAppRuntimeConfig();
    const updatedConfig = saveAppRuntimeConfig(
      {
        ...current,
        branding: {
          ...current.branding,
          logoUrl: 'qalb-logo.jpg',
        },
      },
      admin.email
    );
    res.json({ logoUrl: 'qalb-logo.jpg', config: updatedConfig });
  });

  // Server-Verified Admin Live Content Management APIs
  app.get('/api/admin/content', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(getAdminLiveContentStatus());
  });

  app.post('/api/admin/content/quran-bump', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    try {
      const surahNumbers = Array.isArray(req.body?.surahNumbers)
        ? req.body.surahNumbers.map((n: unknown) => Number(n))
        : undefined;
      bumpQuranContentRevision({ surahNumbers, updatedBy: admin.email });
      res.json(getAdminLiveContentStatus());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to bump Quran revision.',
      });
    }
  });

  app.post('/api/admin/content/pronunciation', async (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    try {
      const result = await publishPronunciationDataset({
        datasetVersion: req.body?.datasetVersion,
        sourceLabel: req.body?.sourceLabel,
        notes: req.body?.notes,
        payload: req.body?.payload,
        publishedBy: admin.email,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to publish pronunciation dataset.',
      });
    }
  });

  app.post('/api/admin/content/pronunciation/rollback', (req, res) => {
    const admin = requireAdminMutation(req, res);
    if (!admin) return;
    try {
      const status = rollbackPronunciationDataset({
        targetRevision:
          typeof req.body?.targetRevision === 'number' ? req.body.targetRevision : null,
        useBundled: Boolean(req.body?.useBundled),
        updatedBy: admin.email,
      });
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to roll back pronunciation dataset.',
      });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      deleteUserSession(hashSessionToken(token));
    }
    clearSessionCookie(res, req);
    res.json({ ok: true });
  });

  app.put('/api/auth/profile', (req, res) => {
    const authUser = requireAuth(req, res);
    if (!authUser) return;
    try {
      const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
      const cleanName = rawName.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
      const nameChars = Array.from(cleanName);
      if (nameChars.length < 2 || nameChars.length > 60) {
        res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
        return;
      }

      let nextAvatarUrl: string | null | undefined = undefined;
      const rawAvatar = req.body?.avatarDataUrl;
      if (rawAvatar === null || rawAvatar === '') {
        nextAvatarUrl = null;
      } else if (rawAvatar !== undefined) {
        if (typeof rawAvatar !== 'string') {
          res.status(400).json({ error: 'Invalid profile image payload.' });
          return;
        }
        const trimmedAvatar = rawAvatar.trim();
        if (
          trimmedAvatar.length > 360_000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmedAvatar)
        ) {
          res.status(400).json({
            error: 'Profile image must be a valid JPG, PNG, or WebP photo under 350 KB.',
          });
          return;
        }
        nextAvatarUrl = trimmedAvatar;
      }

      const updatedUser = updateUserProfile(authUser.id, {
        name: cleanName,
        avatarUrl: nextAvatarUrl,
      });
      res.json({ user: updatedUser });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    }
  });

  app.post('/api/auth/change-password', async (req, res) => {
    const authUser = requireAuth(req, res);
    if (!authUser) return;

    try {
      const fullUser = getUserById(authUser.id);
      if (!fullUser) {
        res.status(404).json({ error: 'Account record not found.' });
        return;
      }

      const newPassword = req.body?.newPassword;
      const pwCheck = validatePasswordStrength(newPassword);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }

      if (fullUser.passwordHash && fullUser.passwordSalt) {
        const currentPassword =
          typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
        const ok = await verifyPassword(
          currentPassword,
          fullUser.passwordSalt,
          fullUser.passwordHash
        );
        if (!ok) {
          res.status(401).json({ error: 'Current password is incorrect.' });
          return;
        }
      }

      const { salt, hash } = await hashPassword(newPassword);
      updateUserPassword(fullUser.id, hash, salt);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update password.',
      });
    }
  });

  app.post('/api/auth/password-reset/request', (req, res) => {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.status(501).json({
      error:
        'Automated password-reset emails are not configured on this server (no external email provider configured). If you are signed in, you can change your password in Profile or sign in with Google.',
    });
  });

  app.get('/api/auth/google/url', (req, res) => {
    if (!isGoogleOAuthConfigured()) {
      res.status(503).json({
        error:
          'Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server to enable Google login.',
        callbackUrl: getGoogleCallbackUrl(req),
      });
      return;
    }
    const url = createGoogleAuthorizationUrl(req);
    res.json({ url });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

    if (oauthError) {
      const safeErr = safeJsonForInlineScript({
        type: 'OAUTH_AUTH_ERROR',
        error: `Google sign-in was cancelled or denied (${oauthError}).`,
      });
      res.status(400).send(`<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
        <p>${escapeHtml(`Google sign-in was cancelled (${oauthError}). You may close this window.`)}</p>
        <script>
          if (window.opener) { window.opener.postMessage(${safeErr}, window.location.origin); }
          setTimeout(() => window.close(), 1200);
        </script>
      </body></html>`);
      return;
    }

    const verifiedState = state ? verifyAndConsumeGoogleState(state) : null;
    if (!verifiedState || !code) {
      res.status(400).send(`<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
        <p>Invalid or expired sign-in state. Please close this window and try again.</p>
      </body></html>`);
      return;
    }

    try {
      const profile = await exchangeGoogleCodeForProfile(code, req);
      const user = upsertGoogleUser({
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        email: profile.email,
        name: profile.name,
        googleSub: profile.googleSub,
        avatarUrl: profile.avatarUrl,
      });

      const token = generateSessionToken();
      createUserSession(user.id, hashSessionToken(token));
      setSessionCookie(res, req, token);

      const payload = safeJsonForInlineScript({
        type: 'OAUTH_AUTH_SUCCESS',
        token,
        user,
      });
      const targetOrigin = safeJsonForInlineScript(verifiedState.origin);
      res.send(`<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;text-align:center;">
        <h3>QALB — Sign-in verified</h3>
        <p>Connecting your account...</p>
        <script>
          (function () {
            var payload = ${payload};
            var origin = ${targetOrigin};
            if (window.opener) {
              try {
                window.opener.postMessage(payload, origin);
              } catch (e) {
                window.opener.postMessage(payload, window.location.origin);
              }
            }
            window.close();
          })();
        </script>
      </body></html>`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      const safeErr = safeJsonForInlineScript({ type: 'OAUTH_AUTH_ERROR', error: msg });
      res.status(500).send(`<!doctype html><html><body style="font-family:sans-serif;background:#040B0E;color:#E6F7F8;padding:24px;">
        <p>${escapeHtml(msg)}</p>
        <script>
          if (window.opener) { window.opener.postMessage(${safeErr}, window.location.origin); }
        </script>
      </body></html>`);
    }
  });

  app.get('/api/account/data', (req, res) => {
    const authUser = requireAuth(req, res);
    if (!authUser) return;
    const record = getUserDataSnapshot(authUser.id);
    res.json({
      hasCloudData: Boolean(record),
      snapshot: record?.snapshot ?? null,
      updatedAt: record?.updatedAt ?? null,
    });
  });

  app.put('/api/account/data', (req, res) => {
    const authUser = requireAuth(req, res);
    if (!authUser) return;
    try {
      const snapshot = req.body?.snapshot as UserAccountSnapshot | undefined;
      if (!snapshot || typeof snapshot !== 'object') {
        res.status(400).json({ error: 'Account snapshot payload is required.' });
        return;
      }
      if (snapshot.preferences?.location) {
        validateCoordinates(snapshot.preferences.location);
      }
      const saved = saveUserDataSnapshot(authUser.id, snapshot);
      try {
        syncNodePushSubscriptionsScheduleForOwner(`user:${authUser.id}`, {
          location: saved.snapshot.preferences.location,
          calculationMethod: saved.snapshot.preferences.calculationMethod,
          madhab: saved.snapshot.preferences.madhab,
          settings: extractScheduleSettingsFromPreferences(saved.snapshot.preferences),
        });
      } catch {
        // non-fatal
      }
      res.json({
        snapshot: saved.snapshot,
        updatedAt: saved.updatedAt,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to sync account snapshot.',
      });
    }
  });

  app.post('/api/account/merge', (req, res) => {
    const authUser = requireAuth(req, res);
    if (!authUser) return;
    try {
      const guestSnapshot = req.body?.guestSnapshot as UserAccountSnapshot | undefined;
      const rawStrategy = req.body?.strategy;
      const strategy: AuthMergeStrategy =
        rawStrategy === 'keep_guest' || rawStrategy === 'keep_account'
          ? rawStrategy
          : 'latest';
      if (!guestSnapshot || typeof guestSnapshot !== 'object') {
        res.status(400).json({ error: 'Guest data snapshot is required for merging.' });
        return;
      }
      if (guestSnapshot.preferences?.location) {
        validateCoordinates(guestSnapshot.preferences.location);
      }

      const existing = getUserDataSnapshot(authUser.id);
      const merged = mergeUserAccountSnapshots(
        guestSnapshot,
        existing?.snapshot ?? null,
        strategy
      );
      const saved = saveUserDataSnapshot(authUser.id, merged);
      try {
        syncNodePushSubscriptionsScheduleForOwner(`user:${authUser.id}`, {
          location: saved.snapshot.preferences.location,
          calculationMethod: saved.snapshot.preferences.calculationMethod,
          madhab: saved.snapshot.preferences.madhab,
          settings: extractScheduleSettingsFromPreferences(saved.snapshot.preferences),
        });
      } catch {
        // non-fatal
      }
      res.json({
        snapshot: saved.snapshot,
        updatedAt: saved.updatedAt,
        hadExistingCloudData: Boolean(existing),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to merge guest data into account.',
      });
    }
  });

  app.get('/api/state', (_req, res) => {
    try {
      const preferences = getPreferences();
      const bookmarks = getBookmarks();
      const favorites = getFavorites();
      const readingProgress = getReadingProgress();
      const prayerLogs = getPrayerLogs();
      const tasbih = getTasbihItems();

      ensureConversation('conv-default', 'QALB Conversation');
      const conversations = listConversations();
      const activeConvId = conversations[0]?.id ?? 'conv-default';
      const storedMessages = getChatMessages(activeConvId);
      const chatMessages =
        storedMessages.length > 0
          ? storedMessages
          : [buildWelcomeAssistantMessage(activeConvId)];

      const quizAttempts = getQuizAttempts();
      const learningProgress = getLearningProgress();

      res.json({
        preferences,
        bookmarks,
        favorites,
        readingProgress,
        prayerLogs,
        tasbih,
        conversations,
        activeConversationId: activeConvId,
        chatMessages,
        quizAttempts,
        learningProgress,
      });
    } catch (err) {
      console.error('[GET /api/state] Failed to load application state:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load state',
      });
    }
  });

  app.put('/api/preferences', (req, res) => {
    try {
      const payload = req.body as UserPreferences;
      if (payload?.location) {
        validateCoordinates(payload.location);
      }
      const rawAdj = payload?.hijriAdjustment;
      const hijriAdjustment: -1 | 0 | 1 = rawAdj === -1 || rawAdj === 1 ? rawAdj : 0;
      const appTheme = payload?.appTheme === 'premium-3d' ? 'premium-3d' : 'classic';
      const normalizedPayload: UserPreferences = {
        ...payload,
        appTheme,
        hijriAdjustment,
        adhanSettings: normalizeAdhanSettings(
          payload?.adhanSettings,
          payload?.notifications
        ),
      };
      const updated = savePreferences(normalizedPayload);
      try {
        const scopeId = resolvePushOwnerScope(req, res);
        syncNodePushSubscriptionsScheduleForOwner(scopeId, {
          location: updated.location,
          calculationMethod: updated.calculationMethod,
          madhab: updated.madhab,
          settings: extractScheduleSettingsFromPreferences(updated),
        });
      } catch {
        // non-fatal
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid preferences payload',
      });
    }
  });

  app.post('/api/bookmarks', (req, res) => {
    try {
      const body = req.body as Partial<BookmarkItem>;
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !title) {
        res.status(400).json({ error: 'Bookmark requires id, type, and title.' });
        return;
      }
      if (!ALLOWED_BOOKMARK_TYPES.has(body.type)) {
        res.status(400).json({ error: 'Invalid bookmark type.' });
        return;
      }
      const list = upsertBookmark({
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
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save bookmark',
      });
    }
  });

  app.delete('/api/bookmarks/:id', (req, res) => {
    try {
      const list = deleteBookmark(req.params.id);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to remove bookmark',
      });
    }
  });

  app.post('/api/favorites', (req, res) => {
    try {
      const body = req.body as Partial<FavoriteItem>;
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 120) : '';
      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim().slice(0, 120) : '';
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 240) : '';
      if (!id || !body?.type || !itemId || !title) {
        res.status(400).json({ error: 'Favorite requires id, type, itemId, and title.' });
        return;
      }
      if (!ALLOWED_FAVORITE_TYPES.has(body.type)) {
        res.status(400).json({ error: 'Invalid favorite type.' });
        return;
      }
      const list = upsertFavorite({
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
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save favorite',
      });
    }
  });

  app.delete('/api/favorites/:id', (req, res) => {
    try {
      const list = deleteFavorite(req.params.id);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to remove favorite',
      });
    }
  });

  // Verified Dua & Hadith Reference Library Endpoints
  app.get('/api/duas', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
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

    res.json({
      categories: DUA_CATEGORIES,
      totalCount: VERIFIED_DUAS.length,
      items,
      validation: validateDuaDataset(VERIFIED_DUAS, DUA_CATEGORIES),
    });
  });

  app.get('/api/hadiths', (req, res) => {
    const collection =
      typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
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

    res.json({
      collections: HADITH_COLLECTIONS,
      categories: HADITH_CATEGORIES,
      totalCount: VERIFIED_HADITHS.length,
      items,
      validation: validateHadithDataset(
        VERIFIED_HADITHS,
        HADITH_CATEGORIES,
        HADITH_COLLECTIONS
      ),
    });
  });

  app.put('/api/reading-progress', (req, res) => {
    try {
      const raw = req.body as Partial<ReadingProgress>;
      const surahNumber = Number(raw?.surahNumber);
      const ayahNumber = Number(raw?.ayahNumber);
      const meta = Number.isInteger(surahNumber)
        ? SURAHS_META.find((s) => s.number === surahNumber)
        : undefined;
      if (!meta) {
        res.status(400).json({ error: 'Invalid Surah number (expected 1–114).' });
        return;
      }
      if (!Number.isInteger(ayahNumber) || ayahNumber < 1 || ayahNumber > meta.ayahCount) {
        res.status(400).json({
          error: `Invalid Ayah number for Surah ${meta.nameEnglish} (expected 1–${meta.ayahCount}).`,
        });
        return;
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
      const saved = saveReadingProgress(sanitized);
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save reading progress',
      });
    }
  });

  app.put('/api/prayer-logs', (req, res) => {
    try {
      const raw = req.body as Partial<PrayerLogDay>;
      if (!raw?.dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)) {
        res.status(400).json({ error: 'Invalid dateKey format (expected YYYY-MM-DD).' });
        return;
      }
      const sanitized: PrayerLogDay = {
        dateKey: raw.dateKey,
        fajr: Boolean(raw.fajr),
        dhuhr: Boolean(raw.dhuhr),
        asr: Boolean(raw.asr),
        maghrib: Boolean(raw.maghrib),
        isha: Boolean(raw.isha),
      };
      const logs = savePrayerLogDay(sanitized);
      res.json(logs);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save prayer log',
      });
    }
  });

  app.put('/api/tasbih', (req, res) => {
    try {
      if (!Array.isArray(req.body)) {
        res.status(400).json({ error: 'Tasbih payload must be an array.' });
        return;
      }
      const seenIds = new Set<string>();
      const sanitized: TasbihItem[] = [];
      for (const raw of req.body as Partial<TasbihItem>[]) {
        if (!raw || typeof raw.id !== 'string' || !raw.id.trim() || typeof raw.label !== 'string' || !raw.label.trim()) {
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
          totalLifetime: Math.max(0, Math.min(100_000_000, Math.floor(Number(raw.totalLifetime) || 0))),
          sessionsCompleted: Math.max(0, Math.floor(Number(raw.sessionsCompleted) || 0)),
        });
      }
      const items = saveTasbihItems(sanitized);
      res.json(items);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save tasbih state',
      });
    }
  });

  app.put('/api/learning-progress', (req, res) => {
    try {
      const payload = req.body as LearningProgressState;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Learning progress payload must be an object.' });
        return;
      }
      const saved = saveLearningProgress(payload);
      res.json(saved);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save learning progress',
      });
    }
  });

  app.post('/api/quiz/attempts', (req, res) => {
    try {
      const raw = req.body as Partial<QuizAttempt>;
      const total = Math.floor(Number(raw?.total));
      if (!Number.isFinite(total) || total < 1 || total > 500) {
        res.status(400).json({ error: 'Quiz attempt total must be between 1 and 500.' });
        return;
      }
      const rawScore = Math.floor(Number(raw?.score) || 0);
      const score = Math.max(0, Math.min(total, rawScore));
      const rawCorrect =
        raw?.correctCount !== undefined ? Math.floor(Number(raw.correctCount)) : score;
      const correctCount = Math.max(0, Math.min(total, Number.isFinite(rawCorrect) ? rawCorrect : score));
      const rawIncorrect =
        raw?.incorrectCount !== undefined
          ? Math.floor(Number(raw.incorrectCount))
          : total - correctCount;
      const incorrectCount = Math.max(
        0,
        Math.min(total - correctCount, Number.isFinite(rawIncorrect) ? rawIncorrect : total - correctCount)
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

      const list = saveQuizAttempt(sanitized);
      res.json(list);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to record quiz attempt',
      });
    }
  });

  // Prayer Times & Qibla via Adhan
  app.post('/api/prayers', (req, res) => {
    try {
      const prefs = getPreferences();
      const location = req.body?.location ?? prefs.location;
      const method = req.body?.method ?? prefs.calculationMethod;
      const madhab = req.body?.madhab ?? prefs.madhab;
      const date =
        typeof req.body?.dateIso === 'string' && req.body.dateIso
          ? new Date(req.body.dateIso)
          : undefined;
      const result = calculatePrayerTimes({ location, method, madhab, date });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to calculate prayer times',
      });
    }
  });

  // Verified Quran Endpoints
  app.get('/api/quran/surahs', (_req, res) => {
    res.json(SURAHS_META);
  });

  app.get('/api/quran/offline-core', (_req, res) => {
    try {
      res.json({
        surahs: getLocalCachedOrFallbackSurahs(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load offline core Surahs',
      });
    }
  });

  app.get('/api/quran/surah/:id', async (req, res) => {
    const num = Number(req.params.id);
    if (!Number.isInteger(num) || num < 1 || num > 114) {
      res.status(400).json({ error: 'Invalid Surah number. Expected an integer from 1 to 114.' });
      return;
    }
    try {
      const detail = await getSurahDetail(num);
      res.json(detail);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to fetch verified Surah text',
      });
    }
  });

  app.get('/api/quran/audio/:surah/:ayah', async (req, res) => {
    const surahNum = Number(req.params.surah);
    const ayahNum = Number(req.params.ayah);
    const meta = SURAHS_META.find((s) => s.number === surahNum);

    if (
      !meta ||
      !Number.isInteger(surahNum) ||
      !Number.isInteger(ayahNum) ||
      ayahNum < 1 ||
      ayahNum > meta.ayahCount
    ) {
      res.status(400).json({
        error: `Invalid Surah or Ayah reference (${req.params.surah}:${req.params.ayah}).`,
      });
      return;
    }

    const code = `${String(surahNum).padStart(3, '0')}${String(ayahNum).padStart(3, '0')}`;
    const mirrors = [
      `https://verses.quran.foundation/Alafasy/mp3/${code}.mp3`,
      `https://everyayah.com/data/Alafasy_128kbps/${code}.mp3`,
    ];

    const rawRange =
      typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    const safeRange = /^bytes=\d*-\d*$/i.test(rawRange) ? rawRange : '';

    for (const mirrorUrl of mirrors) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const upstreamHeaders: Record<string, string> = {};
        if (safeRange) upstreamHeaders.Range = safeRange;

        const upstream = await fetch(mirrorUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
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

        const responseHeaders: Record<string, string> = {
          'Content-Type': contentType.includes('audio/') ? contentType : 'audio/mpeg',
          'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
          'Cache-Control': 'public, max-age=86400',
        };
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) {
          responseHeaders['Content-Range'] = contentRange;
        }

        if (req.method === 'HEAD') {
          const contentLength = upstream.headers.get('content-length');
          if (contentLength) {
            responseHeaders['Content-Length'] = contentLength;
          }
          res.status(upstream.status).set(responseHeaders).end();
          return;
        }

        const audioBuffer = Buffer.from(await upstream.arrayBuffer());
        if (audioBuffer.byteLength === 0) {
          continue;
        }
        responseHeaders['Content-Length'] = String(audioBuffer.byteLength);
        res.status(upstream.status).set(responseHeaders).send(audioBuffer);
        return;
      } catch {
        clearTimeout(timeout);
        // try next mirror
      }
    }

    res.status(502).json({
      error: `Unable to stream Quran audio for ${surahNum}:${ayahNum} from recitation mirrors.`,
    });
  });

  // Verified Printed Quran PDF Streaming Proxy (strict allowlisted editions only; zero SSRF/DB changes)
  const handlePrintedQuranFile = async (req: express.Request, res: express.Response) => {
    const editionId = String(req.params.editionId || '').trim();
    const edition = getPrintedQuranEditionById(editionId);
    const upstreamUrl = PRINTED_QURAN_PROXY_ALLOWLIST[editionId];
    if (!edition || edition.availability !== 'downloadable' || (!edition.localPublicAsset && !upstreamUrl)) {
      res.status(404).json({
        error: 'No downloadable verified PDF source is registered for this Printed Quran edition.',
      });
      return;
    }

    const rawRange =
      typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    const safeRange = /^bytes=\d*-\d*$/i.test(rawRange) ? rawRange : '';

    // Serve centrally bundled static PDF directly from public/ (with exact HTTP Range 206 support)
    if (edition.localPublicAsset) {
      const publicRoot = path.resolve(process.cwd(), 'public');
      const relAsset = edition.localPublicAsset.replace(/^\/+/, '');
      const localPath = path.resolve(publicRoot, relAsset);
      if (localPath.startsWith(`${publicRoot}${path.sep}`) && fs.existsSync(localPath)) {
        const stat = fs.statSync(localPath);
        const totalSize = stat.size;
        const baseHeaders: Record<string, string> = {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="${path.basename(localPath)}"`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
        };

        if (safeRange) {
          const match = /^bytes=(\d*)-(\d*)$/i.exec(safeRange);
          const startStr = match?.[1] ?? '';
          const endStr = match?.[2] ?? '';
          let start = startStr ? Number(startStr) : 0;
          let end = endStr ? Number(endStr) : totalSize - 1;
          if (!startStr && endStr) {
            const suffixLen = Number(endStr);
            start = Math.max(0, totalSize - suffixLen);
            end = totalSize - 1;
          }
          if (!Number.isFinite(start) || !Number.isFinite(end) || start >= totalSize || start > end) {
            res.status(416).set({
              ...baseHeaders,
              'Content-Range': `bytes */${totalSize}`,
            }).end();
            return;
          }
          end = Math.min(end, totalSize - 1);
          const chunkLen = end - start + 1;
          const rangeHeaders = {
            ...baseHeaders,
            'Content-Length': String(chunkLen),
            'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          };
          if (req.method === 'HEAD') {
            res.status(206).set(rangeHeaders).end();
            return;
          }
          res.status(206).set(rangeHeaders);
          fs.createReadStream(localPath, { start, end }).pipe(res);
          return;
        }

        const fullHeaders = {
          ...baseHeaders,
          'Content-Length': String(totalSize),
        };
        if (req.method === 'HEAD') {
          res.status(200).set(fullHeaders).end();
          return;
        }
        res.status(200).set(fullHeaders);
        fs.createReadStream(localPath).pipe(res);
        return;
      }
    }

    if (!upstreamUrl) {
      res.status(404).json({
        error: 'Verified static PDF file is missing on server.',
      });
      return;
    }

    const controller = new AbortController();
    const onClose = () => controller.abort();
    req.on('close', onClose);
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const upstreamHeaders: Record<string, string> = {};
      if (safeRange) upstreamHeaders.Range = safeRange;

      const upstream = await fetch(upstreamUrl, {
        method: req.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: upstreamHeaders,
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status === 416 ? 416 : 502).json({
          error: `Verified PDF archive returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (ct && !ct.includes('pdf') && !ct.includes('octet-stream')) {
        res.status(502).json({
          error: 'Upstream archive response was not a valid PDF document.',
        });
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/pdf',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
      };
      const len = upstream.headers.get('content-length');
      if (len) headers['Content-Length'] = len;
      const rangeHeader = upstream.headers.get('content-range');
      if (rangeHeader) headers['Content-Range'] = rangeHeader;

      if (req.method === 'HEAD') {
        res.status(upstream.status).set(headers).end();
        return;
      }

      if (!upstream.body) {
        res.status(502).json({ error: 'Upstream archive returned an empty stream.' });
        return;
      }

      res.status(upstream.status).set(headers);
      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy();
        }
      });
      nodeStream.pipe(res);
    } catch {
      clearTimeout(timeout);
      if (!res.headersSent) {
        res.status(502).json({
          error: 'Unable to reach verified Quran PDF archive right now. Please retry shortly.',
        });
      }
    } finally {
      req.off('close', onClose);
    }
  };

  app.get('/api/printed-quran/file/:editionId', handlePrintedQuranFile);
  app.head('/api/printed-quran/file/:editionId', handlePrintedQuranFile);

  app.get('/api/quran/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length > 160) {
        res.status(400).json({ error: 'Search query must be 160 characters or fewer.' });
        return;
      }
      const results = await searchQuranVerses(q);
      res.json(results);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Search failed',
      });
    }
  });

  // Knowledge Source Registry Endpoint
  app.get('/api/ai/sources', (_req, res) => {
    res.json(listKnowledgeSources());
  });

  // Conversation Management Endpoints
  app.get('/api/ai/conversations', (_req, res) => {
    res.json(listConversations());
  });

  app.post('/api/ai/conversations', (req, res) => {
    try {
      const id = `conv-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const title = rawTitle ? rawTitle.slice(0, 80) : 'New Islamic Inquiry';
      const conv = ensureConversation(id, title);
      const messages = [buildWelcomeAssistantMessage(id)];
      res.json({
        conversation: conv,
        conversations: listConversations(),
        messages,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create conversation.',
      });
    }
  });

  app.get('/api/ai/conversations/:id/messages', (req, res) => {
    try {
      const convId = String(req.params.id || '').trim().slice(0, 100);
      if (!convId) {
        res.status(400).json({ error: 'Conversation id is required.' });
        return;
      }
      const stored = getChatMessages(convId);
      res.json(stored.length > 0 ? stored : [buildWelcomeAssistantMessage(convId)]);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load conversation messages.',
      });
    }
  });

  app.delete('/api/ai/conversations/:id', (req, res) => {
    try {
      const convId = String(req.params.id || '').trim().slice(0, 100);
      if (!convId) {
        res.status(400).json({ error: 'Conversation id is required.' });
        return;
      }
      let remaining = deleteConversation(convId);
      if (remaining.length === 0) {
        ensureConversation('conv-default', 'QALB Conversation');
        remaining = listConversations();
      }
      const nextConvId = remaining[0].id;
      const stored = getChatMessages(nextConvId);
      res.json({
        conversations: remaining,
        activeConversationId: nextConvId,
        messages: stored.length > 0 ? stored : [buildWelcomeAssistantMessage(nextConvId)],
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to delete conversation.',
      });
    }
  });

  // Islamic AI Knowledge Engine (RAG + Gemini + Streaming SSE + Citation Validation)
  const handleAiAsk = async (req: express.Request, res: express.Response, forceStream = false) => {
    if (!checkAiRateLimit(req, res)) return;

    const wantsStream =
      forceStream ||
      req.body?.stream === true ||
      (req.headers.accept || '').toLowerCase().includes('text/event-stream');

    const rawQuestion = req.body?.question;
    if (typeof rawQuestion !== 'string') {
      res.status(400).json({ error: 'Question must be a text string.', retryable: false });
      return;
    }
    const question = rawQuestion.normalize('NFC').trim();
    if (!question) {
      res.status(400).json({ error: 'Please enter a question.', retryable: false });
      return;
    }
    if (question.length > 1500) {
      res.status(400).json({
        error: 'Question is too long (maximum 1,500 characters).',
        retryable: false,
      });
      return;
    }

    const language = (['en', 'bn', 'ar', 'auto'].includes(req.body?.language)
      ? req.body.language
      : 'auto') as 'en' | 'bn' | 'ar' | 'auto';
    const conversationId =
      typeof req.body?.conversationId === 'string' && req.body.conversationId.trim()
        ? req.body.conversationId.trim().slice(0, 100)
        : 'conv-default';
    const requestId =
      typeof req.body?.requestId === 'string' && req.body.requestId.trim()
        ? req.body.requestId.trim().slice(0, 80)
        : `req-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

    const abortController = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded && !res.writableFinished) {
        abortController.abort();
      }
    };
    res.on('close', onClientClose);

    try {
      ensureConversation(conversationId);
      const serverHistory = getChatMessages(conversationId)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));
      const prefs = getPreferences();

      if (wantsStream) {
        res.status(200);
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();

        const sendEvent = (event: string, data: unknown) => {
          if (res.writableEnded || abortController.signal.aborted) return;
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        try {
          const pipeline = await askIslamicAssistantStream({
            question,
            language,
            history: serverHistory,
            preferredMadhab: prefs.madhab,
            signal: abortController.signal,
            onMeta: (meta) => {
              sendEvent('meta', {
                requestId,
                conversationId,
                ...meta,
              });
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

          if (abortController.signal.aborted || res.writableEnded) {
            return;
          }

          updateConversationTitleIfDefault(conversationId, question);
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

          const messages = appendChatMessages([userMsg, assistantMsg], conversationId);
          const conversations = listConversations();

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
          res.end();
        } catch (err) {
          if (abortController.signal.aborted || res.writableEnded) {
            if (!res.writableEnded) res.end();
            return;
          }
          const mapped = mapAiUpstreamError(err, 'chat');
          sendEvent('error', {
            requestId,
            conversationId,
            error: mapped.message,
            code: mapped.code,
            status: mapped.status,
            retryable: mapped.retryable,
            retryAfterSec: mapped.retryAfterSec,
          });
          res.end();
        }
        return;
      }

      const pipeline = await askIslamicAssistant({
        question,
        language,
        history: serverHistory,
        preferredMadhab: prefs.madhab,
        signal: abortController.signal,
      });

      if (abortController.signal.aborted || res.writableEnded) {
        return;
      }

      updateConversationTitleIfDefault(conversationId, question);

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

      const messages = appendChatMessages([userMsg, assistantMsg], conversationId);
      const conversations = listConversations();

      res.json({
        userMsg,
        assistantMsg,
        messages,
        conversations,
        activeConversationId: conversationId,
        metrics: {
          totalMs: pipeline.latencyMs,
          model: pipeline.model,
        },
      });
    } catch (err) {
      if (abortController.signal.aborted || res.writableEnded) {
        if (!res.writableEnded) {
          res.status(499).end();
        }
        return;
      }
      const mapped = mapAiUpstreamError(err, 'chat');
      if (mapped.retryAfterSec) {
        res.setHeader('Retry-After', String(mapped.retryAfterSec));
      }
      res.status(mapped.status).json({
        error: mapped.message,
        code: mapped.code,
        retryable: mapped.retryable,
        retryAfterSec: mapped.retryAfterSec,
      });
    } finally {
      res.off('close', onClientClose);
    }
  };

  app.post('/api/ai/ask', (req, res) => {
    void handleAiAsk(req, res, false);
  });

  app.post('/api/ai/ask/stream', (req, res) => {
    void handleAiAsk(req, res, true);
  });

  app.delete('/api/ai/history', (req, res) => {
    const convId =
      typeof req.query.conversationId === 'string' && req.query.conversationId.trim()
        ? req.query.conversationId.trim().slice(0, 100)
        : 'conv-default';
    clearChatMessages(convId);
    res.json([buildWelcomeAssistantMessage(convId)]);
  });

  // AI-Assisted Islamic Quiz Generator (Gemini)
  app.post('/api/ai/quiz', async (req, res) => {
    if (!checkAiRateLimit(req, res)) return;
    try {
      const rawCategory = req.body?.category ?? 'Basic Islamic Knowledge';
      const rawDifficulty = req.body?.difficulty ?? 'Beginner';
      const rawLanguage = req.body?.language ?? 'en';

      if (typeof rawCategory !== 'string' || !ALLOWED_QUIZ_CATEGORIES.has(rawCategory as QuizCategory)) {
        res.status(400).json({ error: 'Invalid quiz category.' });
        return;
      }
      if (
        typeof rawDifficulty !== 'string' ||
        !ALLOWED_QUIZ_DIFFICULTIES.has(rawDifficulty as QuizDifficulty)
      ) {
        res.status(400).json({ error: 'Invalid quiz difficulty.' });
        return;
      }
      if (typeof rawLanguage !== 'string' || !ALLOWED_QUIZ_LANGUAGES.has(rawLanguage as 'en' | 'bn' | 'ar')) {
        res.status(400).json({ error: 'Invalid quiz language.' });
        return;
      }

      const questions = await generateIslamicQuiz({
        category: rawCategory as QuizCategory,
        difficulty: rawDifficulty as QuizDifficulty,
        language: rawLanguage as 'en' | 'bn' | 'ar',
      });
      res.json({ questions });
    } catch (err) {
      const mapped = mapAiUpstreamError(err, 'quiz');
      if (mapped.retryAfterSec) {
        res.setHeader('Retry-After', String(mapped.retryAfterSec));
      }
      res.status(mapped.status).json({
        error: mapped.message,
        code: mapped.code,
        retryable: mapped.retryable,
        retryAfterSec: mapped.retryAfterSec,
      });
    }
  });

  // Web Push Notifications API (SQLite parity with Cloudflare Worker)
  app.get('/api/push/config', (_req, res) => {
    const vapid = getNodeVapid();
    res.json({
      configured: Boolean(vapid),
      publicKey: vapid ? vapid.publicKey : null,
      cronSchedule: '* * * * *',
    });
  });

  app.get('/api/push/status', (req, res) => {
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const endpointParam = typeof req.query.endpoint === 'string' ? req.query.endpoint.trim() : '';
      const subs = listNodePushSubscriptionsForOwner(scopeId);
      const activeSub =
        (endpointParam ? subs.find((s) => s.endpoint === endpointParam) : undefined) ??
        subs[0] ??
        null;

      const upcomingEvents =
        activeSub && activeSub.enabled
          ? evaluateDueAndNextEvent({
              nowMs: Date.now(),
              location: activeSub.location,
              method: activeSub.calculationMethod,
              madhab: activeSub.madhab,
              settings: activeSub.settings,
              sentDedupeKeys: getNodeRecentDedupeKeys(activeSub.id, Date.now()),
            }).upcomingPreview
          : [];

      res.json({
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
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load push subscription status.',
      });
    }
  });

  app.post('/api/push/subscribe', (req, res) => {
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const body = req.body as {
        subscription?: {
          endpoint?: unknown;
          keys?: { p256dh?: unknown; auth?: unknown };
        };
        location?: UserPreferences['location'];
        calculationMethod?: UserPreferences['calculationMethod'];
        madhab?: UserPreferences['madhab'];
        settings?: Partial<NotificationScheduleSettings>;
      };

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
        res.status(400).json({ error: 'Valid Web Push endpoint URL is required.' });
        return;
      }
      const parsedEndpoint = new URL(endpoint);
      const isLocal = parsedEndpoint.hostname === 'localhost' || parsedEndpoint.hostname === '127.0.0.1';
      if (parsedEndpoint.protocol !== 'https:' && !isLocal) {
        res.status(400).json({ error: 'Push subscription endpoint must use HTTPS.' });
        return;
      }

      const pubBytes = base64UrlDecode(p256dh);
      const authBytes = base64UrlDecode(authSecret);
      if (pubBytes.length !== 65 || pubBytes[0] !== 0x04 || authBytes.length !== 16) {
        res.status(400).json({ error: 'Invalid Web Push subscription encryption keys.' });
        return;
      }

      const prefs = getPreferences();
      const location = body?.location ?? prefs.location;
      validateCoordinates(location);
      const calculationMethod = body?.calculationMethod ?? prefs.calculationMethod;
      const madhab = body?.madhab ?? prefs.madhab;
      const settings = normalizeScheduleSettings({
        ...extractScheduleSettingsFromPreferences(prefs, true),
        ...(body?.settings ?? {}),
      });

      const saved = upsertNodePushSubscription({
        ownerScope: scopeId,
        endpoint,
        p256dh,
        auth: authSecret,
        location: { ...location, timezone: resolveLocationTimezone(location) },
        calculationMethod,
        madhab,
        settings,
        userAgent: String(req.header('user-agent') || ''),
      });

      const upcomingEvents = evaluateDueAndNextEvent({
        nowMs: Date.now(),
        location: saved.location,
        method: saved.calculationMethod,
        madhab: saved.madhab,
        settings: saved.settings,
      }).upcomingPreview;

      res.json({
        ok: true,
        subscribed: saved.enabled,
        timezone: saved.timezone,
        nextDueAtMs: saved.nextDueAtMs,
        nextScheduledIso:
          saved.nextDueAtMs > 0 ? new Date(saved.nextDueAtMs).toISOString() : null,
        upcomingEvents,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save push subscription.',
      });
    }
  });

  app.put('/api/push/settings', (req, res) => {
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const body = req.body as {
        location?: UserPreferences['location'];
        calculationMethod?: UserPreferences['calculationMethod'];
        madhab?: UserPreferences['madhab'];
        settings?: Partial<NotificationScheduleSettings>;
      };
      const prefs = getPreferences();
      const location = body?.location ?? prefs.location;
      validateCoordinates(location);
      const calculationMethod = body?.calculationMethod ?? prefs.calculationMethod;
      const madhab = body?.madhab ?? prefs.madhab;
      const settings = normalizeScheduleSettings(body?.settings);

      const updatedCount = syncNodePushSubscriptionsScheduleForOwner(scopeId, {
        location: { ...location, timezone: resolveLocationTimezone(location) },
        calculationMethod,
        madhab,
        settings,
      });
      const firstSub = listNodePushSubscriptionsForOwner(scopeId)[0] ?? null;

      res.json({
        ok: true,
        updatedCount,
        nextDueAtMs: firstSub?.nextDueAtMs ?? 0,
        nextScheduledIso:
          firstSub && firstSub.nextDueAtMs > 0
            ? new Date(firstSub.nextDueAtMs).toISOString()
            : null,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update push notification schedule.',
      });
    }
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : undefined;
      const removed = removeNodePushSubscription(scopeId, endpoint);
      res.json({ ok: true, removed });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to remove push subscription.',
      });
    }
  });

  app.delete('/api/push/subscription', (req, res) => {
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const endpoint = typeof req.query.endpoint === 'string' ? req.query.endpoint.trim() : undefined;
      const removed = removeNodePushSubscription(scopeId, endpoint);
      res.json({ ok: true, removed });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to remove push subscription.',
      });
    }
  });

  app.post('/api/push/test', async (req, res) => {
    const vapid = getNodeVapid();
    if (!vapid) {
      res.status(503).json({
        error:
          'Web Push VAPID keys are not configured on the backend. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.',
      });
      return;
    }
    try {
      const scopeId = resolvePushOwnerScope(req, res);
      const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : undefined;
      const subs = listNodePushSubscriptionsForOwner(scopeId);
      const targets = endpoint ? subs.filter((s) => s.endpoint === endpoint) : subs;
      if (targets.length === 0) {
        res.status(404).json({ error: 'No registered push subscription found for this device.' });
        return;
      }

      let sent = 0;
      let failed = 0;
      let removedExpired = 0;
      const errors: string[] = [];
      const nowIso = new Date().toISOString();

      for (const sub of targets) {
        const result = await sendWebPushNotification({
          subscription: { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          payload: {
            title: 'QALB — Notification Active',
            body: 'Background Prayer, Azan & Daily Dua alerts are connected to this device.',
            tag: `noor-test-${Date.now()}`,
            url: '?tab=settings&section=notifications',
            category: 'test',
            timestamp: Date.now(),
          },
          vapid,
          ttlSeconds: 300,
          urgency: 'high',
          topic: 'noor-test',
        });

        if (result.ok) {
          sent++;
          markNodePushSent(sub.id, nowIso);
        } else if (result.expired) {
          removedExpired++;
          deleteNodePushSubscriptionById(sub.id);
        } else {
          failed++;
          if (result.error) errors.push(result.error);
          recordNodePushFailure(sub.id, result.error ?? 'Delivery failed', nowIso);
        }
      }

      res.json({ ok: sent > 0, sent, failed, removedExpired, errors });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to send test notification.',
      });
    }
  });

  // Frontend middleware / static serving
  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const disableClientWsPlugin: Plugin = {
      name: 'noor-disable-vite-client-ws',
      enforce: 'post',
      transform(code, id) {
        const cleanId = id.split('?')[0];
        if (
          disableHmr &&
          cleanId.endsWith('/vite/dist/client/client.mjs') &&
          code.includes('transport.connect(createHMRHandler(handleMessage));')
        ) {
          return code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* Vite HMR WebSocket disabled via DISABLE_HMR=true */'
          );
        }
        return null;
      },
    };

    const vite = await createViteServer({
      plugins: disableHmr ? [disableClientWsPlugin] : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const rawBasePath = (process.env.VITE_BASE_PATH || '/').trim();
    const basePath = rawBasePath
      ? `/${rawBasePath.replace(/^\/+|\/+$/g, '')}/`.replace(/\/{2,}/g, '/')
      : '/';
    const basePrefix = basePath === '/' ? '' : basePath.slice(0, -1);

    const revalidateAssets = new Set([
      '/sw.js',
      '/push-sw.js',
      '/manifest.webmanifest',
      '/index.html',
      '/404.html',
      '/install/index.html',
      '/apple-touch-icon.png',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/pwa-maskable-512x512.png',
      '/favicon.ico',
      '/icon.svg',
    ]);

    const staticAssetPattern =
      /\.(?:js|mjs|cjs|css|map|wasm|json|webmanifest|png|jpe?g|webp|gif|svg|ico|mp3|wav|ogg|m4a|pdf|woff2?|ttf|otf|eot)$/i;

    const isStaticAssetRequest = (reqPath: string): boolean => {
      const normalized =
        basePrefix && reqPath.startsWith(`${basePrefix}/`)
          ? reqPath.slice(basePrefix.length)
          : reqPath;
      return (
        normalized.startsWith('/assets/') ||
        normalized.startsWith('/pdfjs/') ||
        normalized.startsWith('/audio/') ||
        staticAssetPattern.test(normalized)
      );
    };

    const staticMiddleware = express.static(distDir, {
      setHeaders(res, filePath) {
        const relPath = `/${path.relative(distDir, filePath).replace(/\\/g, '/')}`;
        if (revalidateAssets.has(relPath)) {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        } else if (relPath.startsWith('/assets/') && !relPath.startsWith('/assets/aistudio/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    });

    app.use(staticMiddleware);
    if (basePrefix) {
      app.use(basePrefix, staticMiddleware);
    }

    app.get('*', (req, res) => {
      if (isStaticAssetRequest(req.path)) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(404).type('text/plain').send('Asset not found');
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const pushSchedulerTimer = setInterval(() => {
    void runNodeScheduledPushTick().catch((err) => {
      console.error('[Node Scheduled Push Error]', err);
    });
  }, 60_000);
  pushSchedulerTimer.unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`QALB server running on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}, checkpointing SQLite and closing...`);
    clearInterval(pushSchedulerTimer);
    closeDatabase();
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();

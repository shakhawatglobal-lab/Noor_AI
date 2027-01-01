import type {
  AdminBootstrapStatus,
  AdminLiveContentStatus,
  AIChatMessage,
  AIConversation,
  AnnouncementUserRecord,
  AppLanguage,
  AppRuntimeConfig,
  AuthConfigResponse,
  AuthMergeStrategy,
  AuthUser,
  BookmarkItem,
  CalculationMethodId,
  DuaCategory,
  DuaItem,
  FavoriteItem,
  HadithCategory,
  HadithCollection,
  HadithItem,
  LearningProgressState,
  LiveContentManifest,
  MadhabId,
  PrayerLogDay,
  PrayerTimesResponse,
  PronunciationDatasetManifest,
  QuizAttempt,
  QuizCategory,
  QuizDifficulty,
  QuizQuestion,
  ReadingProgress,
  SurahDetail,
  SurahMeta,
  TasbihItem,
  UserAccountSnapshot,
  UserLocation,
  UserPreferences,
} from '../types/noor';
import type {
  ReelAdminListResponse,
  ReelAdminSettings,
  ReelCategory,
  ReelDiscoveryJob,
  ReelDiscoverySource,
  ReelDiscoverySourceKind,
  ReelDiscoveryStatusResponse,
  ReelFeedResponse,
  ReelItem,
  ReelReportItem,
  ReelReportReason,
  ReelReportStatus,
  ReelStatus,
  YouTubeDiscoveryRunResponse,
  YouTubeVideoMetadataPreview,
} from '../types/reels';

import { getEffectiveApiBase } from './apiBase';
import { offlineDb } from './offlineDb';
import { reportNetworkOffline, reportNetworkReachable } from './pwa';

export interface KnowledgeSourceSummary {
  sourceId: string;
  sourceType: string;
  title: string;
  authorOrCompiler: string;
  language: string;
  editionOrVersion: string;
  verificationStatus: string;
  authorityRank: number;
  integrityNote: string;
}

export interface HydratedState {
  preferences: UserPreferences;
  bookmarks: BookmarkItem[];
  favorites: FavoriteItem[];
  readingProgress: ReadingProgress;
  prayerLogs: Record<string, PrayerLogDay>;
  tasbih: TasbihItem[];
  conversations: AIConversation[];
  activeConversationId: string;
  chatMessages: AIChatMessage[];
  quizAttempts: QuizAttempt[];
  learningProgress: LearningProgressState;
  announcementStates?: Record<string, AnnouncementUserRecord>;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const apiBase = getEffectiveApiBase();
  return apiBase ? `${apiBase}${normalizedPath}` : normalizedPath;
}

export function getApiOrigin(): string {
  const apiBase = getEffectiveApiBase();
  if (apiBase) {
    try {
      const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      return new URL(apiBase, base).origin;
    } catch {
      // fall back to window origin
    }
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
}

let authTokenMemory: string | null = null;
let guestTokenMemory: string | null = null;
let guestTokenHydrated = false;

export function setApiAuthToken(token: string | null): void {
  authTokenMemory = token;
}

export function getApiAuthToken(): string | null {
  return authTokenMemory;
}

async function ensureGuestTokenLoaded(): Promise<string | null> {
  if (guestTokenMemory || guestTokenHydrated) return guestTokenMemory;
  guestTokenHydrated = true;
  try {
    const stored = await offlineDb.getGuestToken();
    if (stored && typeof stored === 'string' && stored.startsWith('g_') && !guestTokenMemory) {
      guestTokenMemory = stored;
    }
  } catch {
    // ignore storage errors
  }
  return guestTokenMemory;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  retryable: boolean;
  retryAfterSec?: number;

  constructor(
    message: string,
    opts?: { status?: number; code?: string; retryable?: boolean; retryAfterSec?: number }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = opts?.status ?? 500;
    this.code = opts?.code;
    this.retryable = Boolean(opts?.retryable);
    this.retryAfterSec = opts?.retryAfterSec;
  }
}

function parseRetryAfterHeader(res: Response): number | undefined {
  const raw = res.headers.get('retry-after');
  if (!raw) return undefined;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.ceil(num);
  return undefined;
}

async function requestJson<T>(
  url: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<T> {
  const timeoutMs = init?.timeoutMs ?? 15_000;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const guestToken = await ensureGuestTokenLoaded();
    const headers: Record<string, string> = {
      ...((init?.headers as Record<string, string> | undefined) ?? {}),
    };
    if (init?.body !== undefined && !headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (authTokenMemory && !headers.Authorization) {
      headers.Authorization = `Bearer ${authTokenMemory}`;
    }
    if (guestToken && !headers['X-Noor-Guest-Token']) {
      headers['X-Noor-Guest-Token'] = guestToken;
    }

    const res = await fetch(resolveApiUrl(url), {
      ...init,
      headers,
      credentials: 'include',
      signal: init?.signal ?? controller.signal,
    });

    // Receiving any HTTP response confirms network connectivity
    reportNetworkReachable();

    const nextGuestToken = res.headers.get('x-noor-guest-token');
    if (nextGuestToken && nextGuestToken.startsWith('g_') && nextGuestToken !== guestTokenMemory) {
      guestTokenMemory = nextGuestToken;
      void offlineDb.saveGuestToken(nextGuestToken);
    }

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await res.json().catch(() => ({})) : {};

    if (!res.ok) {
      const payload = data as {
        error?: unknown;
        code?: unknown;
        retryable?: unknown;
        retryAfterSec?: unknown;
      };
      const serverErr = typeof payload?.error === 'string' ? payload.error : '';
      const code = typeof payload?.code === 'string' ? payload.code : undefined;
      const retryAfterSec =
        typeof payload?.retryAfterSec === 'number'
          ? payload.retryAfterSec
          : parseRetryAfterHeader(res);
      const retryable =
        typeof payload?.retryable === 'boolean'
          ? payload.retryable
          : res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;

      if (serverErr) {
        throw new ApiError(serverErr, { status: res.status, code, retryable, retryAfterSec });
      }
      if (res.status === 402) {
        throw new ApiError(
          'Service billing or quota limit reached (HTTP 402). Please check the API or hosting billing plan.',
          { status: 402, code, retryable: false }
        );
      }
      if (res.status === 405) {
        throw new ApiError(
          'Backend API endpoint is unavailable on this host (HTTP 405). Check VITE_API_BASE_URL deployment configuration.',
          { status: 405, code, retryable: false }
        );
      }
      throw new ApiError(`Request failed (${res.status})`, {
        status: res.status,
        code,
        retryable,
        retryAfterSec,
      });
    }
    return data as T;
  } catch (err) {
    if (err instanceof TypeError) {
      reportNetworkOffline();
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Network request timed out. Please check your connection and retry.', {
        status: 504,
        code: 'UPSTREAM_TIMEOUT',
        retryable: true,
      });
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export const api = {
  getState: () => requestJson<HydratedState>('/api/state', { timeoutMs: 8000 }),

  savePreferences: (prefs: UserPreferences) =>
    requestJson<UserPreferences>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  addBookmark: (item: BookmarkItem) =>
    requestJson<BookmarkItem[]>('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  removeBookmark: (id: string) =>
    requestJson<BookmarkItem[]>(`/api/bookmarks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  addFavorite: (item: FavoriteItem) =>
    requestJson<FavoriteItem[]>('/api/favorites', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  removeFavorite: (id: string) =>
    requestJson<FavoriteItem[]>(`/api/favorites/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getDuas: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      categories: DuaCategory[];
      totalCount: number;
      items: DuaItem[];
    }>(`/api/duas${suffix}`);
  },

  getHadiths: (params?: { collection?: string; category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.collection) qs.set('collection', params.collection);
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{
      collections: HadithCollection[];
      categories: HadithCategory[];
      totalCount: number;
      items: HadithItem[];
    }>(`/api/hadiths${suffix}`);
  },

  saveReadingProgress: (progress: ReadingProgress) =>
    requestJson<ReadingProgress>('/api/reading-progress', {
      method: 'PUT',
      body: JSON.stringify(progress),
    }),

  savePrayerLogDay: (day: PrayerLogDay) =>
    requestJson<Record<string, PrayerLogDay>>('/api/prayer-logs', {
      method: 'PUT',
      body: JSON.stringify(day),
    }),

  saveTasbih: (items: TasbihItem[]) =>
    requestJson<TasbihItem[]>('/api/tasbih', {
      method: 'PUT',
      body: JSON.stringify(items),
    }),

  getPrayerTimes: (params: {
    location: UserLocation;
    method: CalculationMethodId;
    madhab: MadhabId;
  }) =>
    requestJson<PrayerTimesResponse>('/api/prayers', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  getSurahs: () => requestJson<SurahMeta[]>('/api/quran/surahs'),

  getOfflineCoreSurahs: () =>
    requestJson<{ surahs: SurahDetail[] }>('/api/quran/offline-core', {
      timeoutMs: 8000,
    }),

  getSurahDetail: (surahNumber: number) =>
    requestJson<SurahDetail>(`/api/quran/surah/${surahNumber}`),

  searchQuran: (query: string) =>
    requestJson<{
      surahMatches: SurahMeta[];
      ayahMatches: Array<{
        surahNumber: number;
        surahNameEnglish: string;
        numberInSurah: number;
        english: string;
      }>;
    }>(`/api/quran/search?q=${encodeURIComponent(query)}`),

  getKnowledgeSources: () => requestJson<KnowledgeSourceSummary[]>('/api/ai/sources'),

  createConversation: (title?: string) =>
    requestJson<{
      conversation: AIConversation;
      conversations: AIConversation[];
      messages: AIChatMessage[];
    }>('/api/ai/conversations', {
      method: 'POST',
      body: JSON.stringify(title ? { title } : {}),
    }),

  getConversationMessages: (conversationId: string) =>
    requestJson<AIChatMessage[]>(
      `/api/ai/conversations/${encodeURIComponent(conversationId)}/messages`
    ),

  deleteConversation: (conversationId: string) =>
    requestJson<{
      conversations: AIConversation[];
      activeConversationId: string;
      messages: AIChatMessage[];
    }>(`/api/ai/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    }),

  askAI: (params: {
    question: string;
    language: AppLanguage | 'auto';
    conversationId: string;
    requestId?: string;
    signal?: AbortSignal;
  }) =>
    requestJson<{
      userMsg: AIChatMessage;
      assistantMsg: AIChatMessage;
      messages: AIChatMessage[];
      conversations: AIConversation[];
      activeConversationId: string;
      metrics?: { ttftMs?: number; totalMs?: number; model?: string };
    }>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify({
        question: params.question,
        language: params.language,
        conversationId: params.conversationId,
        requestId: params.requestId,
      }),
      signal: params.signal,
      timeoutMs: 65_000,
    }),

  askAIStream: async (
    params: {
      question: string;
      language: AppLanguage | 'auto';
      conversationId: string;
      requestId?: string;
      signal?: AbortSignal;
    },
    callbacks: {
      onMeta?: (meta: {
        requestId?: string;
        conversationId?: string;
        detectedLanguage: AppLanguage;
        intent: string;
        sourcesCount: number;
      }) => void;
      onDelta?: (delta: {
        requestId?: string;
        conversationId?: string;
        answerDelta: string;
        explanationDelta: string;
      }) => void;
    }
  ): Promise<{
    userMsg: AIChatMessage;
    assistantMsg: AIChatMessage;
    messages: AIChatMessage[];
    conversations: AIConversation[];
    activeConversationId: string;
    metrics?: { ttftMs?: number; totalMs?: number; model?: string };
  }> => {
    const guestToken = await ensureGuestTokenLoaded();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    if (authTokenMemory) {
      headers.Authorization = `Bearer ${authTokenMemory}`;
    }
    if (guestToken) {
      headers['X-Noor-Guest-Token'] = guestToken;
    }

    const STREAM_IDLE_TIMEOUT_MS = 28_000;
    const streamController = new AbortController();
    let idleTimedOut = false;
    let idleTimer: number | null = null;

    const clearIdleTimer = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
    };
    const armIdleTimer = () => {
      clearIdleTimer();
      idleTimer = window.setTimeout(() => {
        idleTimedOut = true;
        streamController.abort();
      }, STREAM_IDLE_TIMEOUT_MS);
    };

    const onCallerAbort = () => {
      streamController.abort();
    };
    if (params.signal?.aborted) {
      streamController.abort();
    } else {
      params.signal?.addEventListener('abort', onCallerAbort, { once: true });
    }

    try {
      armIdleTimer();
      let res: Response;
      try {
        res = await fetch(resolveApiUrl('/api/ai/ask/stream'), {
          method: 'POST',
          headers,
          credentials: 'include',
          signal: streamController.signal,
          body: JSON.stringify({
            question: params.question,
            language: params.language,
            conversationId: params.conversationId,
            requestId: params.requestId,
            stream: true,
          }),
        });
      } catch (err) {
        if (err instanceof TypeError) {
          reportNetworkOffline();
        }
        if (idleTimedOut && !params.signal?.aborted) {
          throw new ApiError('Response stream timed out waiting for server. Please retry.', {
            status: 504,
            code: 'UPSTREAM_TIMEOUT',
            retryable: true,
          });
        }
        throw err;
      }

      reportNetworkReachable();

      const nextGuestToken = res.headers.get('x-noor-guest-token');
      if (nextGuestToken && nextGuestToken.startsWith('g_') && nextGuestToken !== guestTokenMemory) {
        guestTokenMemory = nextGuestToken;
        void offlineDb.saveGuestToken(nextGuestToken);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();

      if (!res.ok) {
        const errData = contentType.includes('application/json')
          ? ((await res.json().catch(() => ({}))) as {
              error?: string;
              code?: string;
              retryable?: boolean;
              retryAfterSec?: number;
            })
          : {};
        throw new ApiError(errData.error || `Request failed (${res.status})`, {
          status: res.status,
          code: errData.code,
          retryable:
            typeof errData.retryable === 'boolean'
              ? errData.retryable
              : res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504,
          retryAfterSec: errData.retryAfterSec ?? parseRetryAfterHeader(res),
        });
      }

      // Fallback cleanly if proxy/runtime returned full JSON instead of SSE
      if (contentType.includes('application/json') || !res.body) {
        return (await res.json()) as {
          userMsg: AIChatMessage;
          assistantMsg: AIChatMessage;
          messages: AIChatMessage[];
          conversations: AIConversation[];
          activeConversationId: string;
          metrics?: { ttftMs?: number; totalMs?: number; model?: string };
        };
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let donePayload: {
        userMsg: AIChatMessage;
        assistantMsg: AIChatMessage;
        messages: AIChatMessage[];
        conversations: AIConversation[];
        activeConversationId: string;
        metrics?: { ttftMs?: number; totalMs?: number; model?: string };
      } | null = null;

      const processEventBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of lines) {
          if (!line || line.startsWith(':')) continue;
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
        if (dataLines.length === 0) return;
        const rawJson = dataLines.join('\n');
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawJson) as Record<string, unknown>;
        } catch {
          return;
        }

        if (eventName === 'meta') {
          callbacks.onMeta?.(
            parsed as {
              requestId?: string;
              conversationId?: string;
              detectedLanguage: AppLanguage;
              intent: string;
              sourcesCount: number;
            }
          );
        } else if (eventName === 'delta') {
          callbacks.onDelta?.(
            parsed as {
              requestId?: string;
              conversationId?: string;
              answerDelta: string;
              explanationDelta: string;
            }
          );
        } else if (eventName === 'done') {
          donePayload = parsed as {
            userMsg: AIChatMessage;
            assistantMsg: AIChatMessage;
            messages: AIChatMessage[];
            conversations: AIConversation[];
            activeConversationId: string;
            metrics?: { ttftMs?: number; totalMs?: number; model?: string };
          };
        } else if (eventName === 'error') {
          throw new ApiError(
            typeof parsed.error === 'string'
              ? parsed.error
              : 'Unable to reach QALB AI assistant right now.',
            {
              status: typeof parsed.status === 'number' ? parsed.status : 503,
              code: typeof parsed.code === 'string' ? parsed.code : undefined,
              retryable: typeof parsed.retryable === 'boolean' ? parsed.retryable : true,
              retryAfterSec:
                typeof parsed.retryAfterSec === 'number' ? parsed.retryAfterSec : undefined,
            }
          );
        }
      };

      try {
        while (true) {
          armIdleTimer();
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let sepIndex = buffer.search(/\r?\n\r?\n/);
          while (sepIndex !== -1) {
            const match = /\r?\n\r?\n/.exec(buffer.slice(sepIndex));
            const sepLen = match ? match[0].length : 2;
            const block = buffer.slice(0, sepIndex);
            buffer = buffer.slice(sepIndex + sepLen);
            if (block.trim()) {
              processEventBlock(block);
            }
            sepIndex = buffer.search(/\r?\n\r?\n/);
          }
        }
        if (buffer.trim()) {
          processEventBlock(buffer);
        }
      } catch (err) {
        if (idleTimedOut && !params.signal?.aborted) {
          throw new ApiError('Response stream stalled before completing. Please retry.', {
            status: 504,
            code: 'UPSTREAM_TIMEOUT',
            retryable: true,
          });
        }
        throw err;
      } finally {
        reader.releaseLock();
      }

      if (!donePayload) {
        throw new ApiError('Response stream ended unexpectedly. Please retry.', {
          status: 503,
          code: 'STREAM_INCOMPLETE',
          retryable: true,
        });
      }

      return donePayload;
    } finally {
      clearIdleTimer();
      params.signal?.removeEventListener('abort', onCallerAbort);
    }
  },

  clearAIHistory: (conversationId: string) =>
    requestJson<AIChatMessage[]>(
      `/api/ai/history?conversationId=${encodeURIComponent(conversationId)}`,
      {
        method: 'DELETE',
      }
    ),

  generateQuiz: (params: {
    category: QuizCategory;
    difficulty: QuizDifficulty;
    language: AppLanguage;
  }) =>
    requestJson<{ questions: QuizQuestion[] }>('/api/ai/quiz', {
      method: 'POST',
      body: JSON.stringify(params),
      timeoutMs: 90_000,
    }),

  saveQuizAttempt: (attempt: QuizAttempt) =>
    requestJson<QuizAttempt[]>('/api/quiz/attempts', {
      method: 'POST',
      body: JSON.stringify(attempt),
    }),

  saveLearningProgress: (progress: LearningProgressState) =>
    requestJson<LearningProgressState>('/api/learning-progress', {
      method: 'PUT',
      body: JSON.stringify(progress),
    }),

  // Optional Accounts & Isolated Cloud Data Sync
  auth: {
    getConfig: () => requestJson<AuthConfigResponse>('/api/auth/config', { timeoutMs: 6000 }),
    getAdminSetupStatus: (email: string) =>
      requestJson<{ canClaimInitialPassword: boolean }>(
        `/api/auth/admin-setup-status?email=${encodeURIComponent(email)}`,
        { timeoutMs: 6000 }
      ),
    me: () =>
      requestJson<{ authenticated: boolean; user: AuthUser | null }>('/api/auth/me', {
        timeoutMs: 6000,
      }),
    register: (params: { email: string; name: string; password: string }) =>
      requestJson<{ user: AuthUser; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    login: (params: { email: string; password: string }) =>
      requestJson<{ user: AuthUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    logout: () =>
      requestJson<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      }),
    changePassword: (params: { currentPassword?: string; newPassword: string }) =>
      requestJson<{ ok: boolean }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    requestPasswordReset: (email: string) =>
      requestJson<{ ok?: boolean; error?: string }>('/api/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    getGoogleUrl: (params?: {
      mode?: 'web' | 'native';
      codeChallenge?: string;
      codeChallengeMethod?: 'S256';
    }) => {
      const qs = new URLSearchParams();
      if (params?.mode === 'native') {
        qs.set('mode', 'native');
        if (params.codeChallenge) qs.set('code_challenge', params.codeChallenge);
        qs.set('code_challenge_method', params.codeChallengeMethod || 'S256');
      }
      const suffix = qs.toString();
      return requestJson<{
        url: string;
        callbackOrigin?: string;
        nonce?: string;
        mode?: 'web' | 'native';
      }>(suffix ? `/api/auth/google/url?${suffix}` : '/api/auth/google/url');
    },
    exchangeNativeGoogleCode: (params: { exchange: string; codeVerifier: string }) =>
      requestJson<{ user: AuthUser; token: string }>('/api/auth/google/native/exchange', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    updateProfile: (params: { name: string; avatarDataUrl?: string | null }) =>
      requestJson<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(params),
      }),
  },

  config: {
    getPublic: () =>
      requestJson<{ config: AppRuntimeConfig }>('/api/config', {
        timeoutMs: 6000,
        cache: 'no-store',
      }),
  },

  content: {
    getManifest: () =>
      requestJson<LiveContentManifest>('/api/content/manifest', {
        timeoutMs: 7000,
        cache: 'no-store',
      }),
    downloadPronunciationDatasetBytes: async (
      downloadPath: string,
      timeoutMs = 25_000
    ): Promise<{ bytes: Uint8Array; sha256Header: string | null; revisionHeader: number | null }> => {
      const safePath =
        downloadPath.startsWith('/api/content/pronunciation')
          ? downloadPath
          : '/api/content/pronunciation';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(resolveApiUrl(safePath), {
          method: 'GET',
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Pronunciation dataset download failed (HTTP ${res.status}).`);
        }
        const buf = await res.arrayBuffer();
        const shaHeader = res.headers.get('x-content-sha256');
        const revRaw = Number(res.headers.get('x-dataset-revision') || 0);
        return {
          bytes: new Uint8Array(buf),
          sha256Header: shaHeader ? shaHeader.trim().toLowerCase() : null,
          revisionHeader: Number.isInteger(revRaw) && revRaw > 0 ? revRaw : null,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  },

  admin: {
    bootstrap: (params: { email: string; name?: string; password: string }) =>
      requestJson<{ user: AuthUser; token: string }>('/api/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    getStatus: () =>
      requestJson<{
        admin: AuthUser;
        bootstrapStatus: AdminBootstrapStatus;
        config: AppRuntimeConfig;
      }>('/api/admin/status', { timeoutMs: 8000, cache: 'no-store' }),
    getConfig: () =>
      requestJson<{ config: AppRuntimeConfig }>('/api/admin/config', {
        timeoutMs: 8000,
        cache: 'no-store',
      }),
    saveConfig: (config: AppRuntimeConfig) =>
      requestJson<{ config: AppRuntimeConfig }>('/api/admin/config', {
        method: 'PUT',
        body: JSON.stringify({ config }),
        cache: 'no-store',
      }),
    resetConfig: () =>
      requestJson<{ config: AppRuntimeConfig }>('/api/admin/config/reset', {
        method: 'POST',
        cache: 'no-store',
      }),
    uploadLogo: (imageDataUrl: string) =>
      requestJson<{ logoUrl: string; config: AppRuntimeConfig }>('/api/admin/logo', {
        method: 'POST',
        body: JSON.stringify({ imageDataUrl }),
      }),
    removeLogo: () =>
      requestJson<{ logoUrl: string; config: AppRuntimeConfig }>('/api/admin/logo', {
        method: 'DELETE',
      }),
    getContentStatus: () =>
      requestJson<AdminLiveContentStatus>('/api/admin/content', {
        timeoutMs: 8000,
        cache: 'no-store',
      }),
    bumpQuranRevision: (surahNumbers?: number[]) =>
      requestJson<AdminLiveContentStatus>('/api/admin/content/quran-bump', {
        method: 'POST',
        body: JSON.stringify(
          surahNumbers && surahNumbers.length > 0 ? { surahNumbers } : {}
        ),
        cache: 'no-store',
      }),
    publishPronunciationDataset: (params: {
      datasetVersion: string;
      sourceLabel?: string;
      notes?: string;
      payload: Record<string, string[]>;
    }) =>
      requestJson<{
        status: AdminLiveContentStatus;
        published: PronunciationDatasetManifest;
      }>('/api/admin/content/pronunciation', {
        method: 'POST',
        body: JSON.stringify(params),
        timeoutMs: 45_000,
        cache: 'no-store',
      }),
    rollbackPronunciationDataset: (params: {
      targetRevision?: number;
      useBundled?: boolean;
    }) =>
      requestJson<AdminLiveContentStatus>('/api/admin/content/pronunciation/rollback', {
        method: 'POST',
        body: JSON.stringify(params),
        cache: 'no-store',
      }),
    reels: {
      list: (params?: { status?: string; category?: string }) => {
        const qs = new URLSearchParams();
        if (params?.status) qs.set('status', params.status);
        if (params?.category) qs.set('category', params.category);
        const query = qs.toString();
        return requestJson<ReelAdminListResponse>(
          `/api/admin/reels${query ? `?${query}` : ''}`,
          { cache: 'no-store' }
        );
      },
      create: (payload: {
        url: string;
        title: string;
        description?: string;
        creatorName?: string;
        creatorUrl?: string;
        thumbnailUrl?: string;
        durationSeconds?: number | null;
        language?: string;
        categorySlug: string;
        isFeatured?: boolean;
        embedSupported?: boolean;
        moderationNote?: string;
      }) =>
        requestJson<{ reel: ReelItem }>('/api/admin/reels', {
          method: 'POST',
          body: JSON.stringify(payload),
          cache: 'no-store',
        }),
      update: (reelId: string, payload: Record<string, unknown>) =>
        requestJson<{ reel: ReelItem }>(`/api/admin/reels/${encodeURIComponent(reelId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
          cache: 'no-store',
        }),
      updateStatus: (
        reelId: string,
        payload: { status?: ReelStatus; isFeatured?: boolean; moderationNote?: string }
      ) =>
        requestJson<{ reel: ReelItem }>(
          `/api/admin/reels/${encodeURIComponent(reelId)}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
            cache: 'no-store',
          }
        ),
      remove: (reelId: string) =>
        requestJson<{ ok: boolean }>(`/api/admin/reels/${encodeURIComponent(reelId)}`, {
          method: 'DELETE',
          cache: 'no-store',
        }),
      listCategories: () =>
        requestJson<{ categories: ReelCategory[] }>('/api/admin/reels/categories', {
          cache: 'no-store',
        }),
      createCategory: (payload: {
        slug: string;
        labelEn: string;
        labelBn?: string;
        labelAr?: string;
        sortOrder?: number;
        isActive?: boolean;
      }) =>
        requestJson<{ category: ReelCategory }>('/api/admin/reels/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
          cache: 'no-store',
        }),
      updateCategory: (
        id: string,
        payload: {
          slug: string;
          labelEn: string;
          labelBn?: string;
          labelAr?: string;
          sortOrder?: number;
          isActive?: boolean;
        }
      ) =>
        requestJson<{ category: ReelCategory }>(
          `/api/admin/reels/categories/${encodeURIComponent(id)}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
            cache: 'no-store',
          }
        ),
      listReports: (status?: string) => {
        const qs = status ? `?status=${encodeURIComponent(status)}` : '';
        return requestJson<{ reports: ReelReportItem[] }>(
          `/api/admin/reels/reports${qs}`,
          { cache: 'no-store' }
        );
      },
      resolveReport: (
        reportId: string,
        payload: {
          status: ReelReportStatus;
          resolutionNote?: string;
          disableReel?: boolean;
        }
      ) =>
        requestJson<{ report: ReelReportItem }>(
          `/api/admin/reels/reports/${encodeURIComponent(reportId)}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
            cache: 'no-store',
          }
        ),
      listSources: () =>
        requestJson<{ sources: ReelDiscoverySource[] }>('/api/admin/reels/sources', {
          cache: 'no-store',
        }),
      createSource: (payload: {
        sourceKind: ReelDiscoverySourceKind;
        label: string;
        queryOrId: string;
        categorySlug: string;
        language?: string;
        maxItemsPerRun?: number;
        isActive?: boolean;
      }) =>
        requestJson<{ source: ReelDiscoverySource }>('/api/admin/reels/sources', {
          method: 'POST',
          body: JSON.stringify(payload),
          cache: 'no-store',
        }),
      toggleSource: (sourceId: string, isActive: boolean) =>
        requestJson<{ source: ReelDiscoverySource }>(
          `/api/admin/reels/sources/${encodeURIComponent(sourceId)}`,
          {
            method: 'PUT',
            body: JSON.stringify({ isActive }),
            cache: 'no-store',
          }
        ),
      deleteSource: (sourceId: string) =>
        requestJson<{ ok: boolean }>(
          `/api/admin/reels/sources/${encodeURIComponent(sourceId)}`,
          { method: 'DELETE', cache: 'no-store' }
        ),
      getSettings: () =>
        requestJson<{ settings: ReelAdminSettings }>('/api/admin/reels/settings', {
          cache: 'no-store',
        }),
      saveSettings: (payload: Partial<ReelAdminSettings>) =>
        requestJson<{ settings: ReelAdminSettings }>('/api/admin/reels/settings', {
          method: 'PUT',
          body: JSON.stringify(payload),
          cache: 'no-store',
        }),
      getDiscoveryStatus: () =>
        requestJson<ReelDiscoveryStatusResponse>('/api/admin/reels/discovery/status', {
          cache: 'no-store',
        }),
      listDiscoveryJobs: () =>
        requestJson<{ jobs: ReelDiscoveryJob[] }>('/api/admin/reels/jobs', {
          cache: 'no-store',
        }),
      runYouTubeDiscovery: (sourceId?: string) =>
        requestJson<YouTubeDiscoveryRunResponse>('/api/admin/reels/discovery/run', {
          method: 'POST',
          body: JSON.stringify(sourceId ? { sourceId } : {}),
          timeoutMs: 30_000,
          cache: 'no-store',
        }),
      lookupYouTube: (urlOrId: string) =>
        requestJson<{ metadata: YouTubeVideoMetadataPreview }>(
          '/api/admin/reels/youtube/lookup',
          {
            method: 'POST',
            body: JSON.stringify({ url: urlOrId }),
            timeoutMs: 12_000,
            cache: 'no-store',
          }
        ),
      testYouTubeConnection: () =>
        requestJson<{
          ok: boolean;
          configured: boolean;
          status: 'connected' | 'not_configured' | 'error';
          message: string;
          quotaUnitsUsed: number;
          checkedAt: string;
        }>('/api/admin/reels/youtube/test-connection', {
          method: 'POST',
          timeoutMs: 12_000,
          cache: 'no-store',
        }),
    },
  },

  reels: {
    getCategories: () =>
      requestJson<{ categories: ReelCategory[] }>('/api/reels/categories', {
        timeoutMs: 8000,
      }),
    getFeed: (params: { category?: string; cursor?: string | null; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params.category) qs.set('category', params.category);
      if (params.cursor) qs.set('cursor', params.cursor);
      if (params.limit) qs.set('limit', String(params.limit));
      const query = qs.toString();
      return requestJson<ReelFeedResponse>(`/api/reels${query ? `?${query}` : ''}`, {
        timeoutMs: 10_000,
      });
    },
    report: (
      reelId: string,
      payload: { reason: ReelReportReason; details?: string }
    ) =>
      requestJson<{ ok: boolean; reportId: string; autoDisabled: boolean }>(
        `/api/reels/${encodeURIComponent(reelId)}/report`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      ),
  },

  account: {
    getData: () =>
      requestJson<{
        hasCloudData: boolean;
        snapshot: UserAccountSnapshot | null;
        updatedAt: string | null;
      }>('/api/account/data'),
    saveData: (snapshot: UserAccountSnapshot) =>
      requestJson<{ snapshot: UserAccountSnapshot; updatedAt: string }>('/api/account/data', {
        method: 'PUT',
        body: JSON.stringify({ snapshot }),
      }),
    mergeGuestData: (params: {
      guestSnapshot: UserAccountSnapshot;
      strategy: AuthMergeStrategy;
    }) =>
      requestJson<{
        snapshot: UserAccountSnapshot;
        updatedAt: string;
        hadExistingCloudData: boolean;
      }>('/api/account/merge', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
    deleteAccount: (params: {
      confirm: 'DELETE';
      currentPassword?: string;
      confirmEmail?: string;
    }) =>
      requestJson<{ ok: boolean; deleted: boolean; alreadyDeleted: boolean }>('/api/account', {
        method: 'DELETE',
        body: JSON.stringify(params),
      }),
  },

  push: {
    getConfig: () =>
      requestJson<{ configured: boolean; publicKey: string | null; cronSchedule: string }>(
        '/api/push/config',
        { timeoutMs: 8000 }
      ),
    getStatus: (endpoint?: string | null) => {
      const qs = endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : '';
      return requestJson<{
        subscribed: boolean;
        subscriptionCount: number;
        currentEndpointRegistered: boolean;
        timezone: string | null;
        nextDueAtMs: number;
        nextScheduledIso: string | null;
        lastSentAt: string | null;
        lastError: string | null;
        failureCount: number;
        upcomingEvents: Array<{
          dedupeKey: string;
          title: string;
          category: 'prayer' | 'dua' | 'ayat';
          formattedTime: string;
          targetIso: string;
          targetMs: number;
        }>;
      }>(`/api/push/status${qs}`, { timeoutMs: 8000 });
    },
    subscribe: (payload: {
      subscription: {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      };
      location: UserLocation;
      calculationMethod: CalculationMethodId;
      madhab: MadhabId;
      settings: {
        enabled: boolean;
        prePrayerReminderEnabled: boolean;
        exactPrayerTimeEnabled: boolean;
        prayers: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>;
        duaReminders: {
          morning: { enabled: boolean; time: string };
          evening: { enabled: boolean; time: string };
          night: { enabled: boolean; time: string };
        };
        ayatReminder?: import('../types/noor').AyatReminderConfig;
        language?: import('../types/noor').AppLanguage;
      };
    }) =>
      requestJson<{
        ok: boolean;
        subscribed: boolean;
        timezone: string;
        nextDueAtMs: number;
        nextScheduledIso: string | null;
        upcomingEvents: Array<{
          dedupeKey: string;
          title: string;
          category: 'prayer' | 'dua' | 'ayat';
          formattedTime: string;
          targetIso: string;
          targetMs: number;
        }>;
      }>('/api/push/subscribe', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateSettings: (payload: {
      location: UserLocation;
      calculationMethod: CalculationMethodId;
      madhab: MadhabId;
      settings: {
        enabled: boolean;
        prePrayerReminderEnabled: boolean;
        exactPrayerTimeEnabled: boolean;
        prayers: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>;
        duaReminders: {
          morning: { enabled: boolean; time: string };
          evening: { enabled: boolean; time: string };
          night: { enabled: boolean; time: string };
        };
        ayatReminder?: import('../types/noor').AyatReminderConfig;
        language?: import('../types/noor').AppLanguage;
      };
    }) =>
      requestJson<{
        ok: boolean;
        updatedCount: number;
        nextDueAtMs: number;
        nextScheduledIso: string | null;
      }>('/api/push/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    unsubscribe: (endpoint?: string | null) =>
      requestJson<{ ok: boolean; removed: number }>('/api/push/unsubscribe', {
        method: 'POST',
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      }),
    sendTest: (endpoint?: string | null) =>
      requestJson<{
        ok: boolean;
        sent: number;
        failed: number;
        removedExpired: number;
        errors: string[];
      }>('/api/push/test', {
        method: 'POST',
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      }),
  },
};

import type {
  AIChatMessage,
  AIConversation,
  AppLanguage,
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
  MadhabId,
  PrayerLogDay,
  PrayerTimesResponse,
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
}

const RAW_API_BASE =
  typeof import.meta !== 'undefined' &&
  typeof import.meta.env?.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalizedPath}` : normalizedPath;
}

export function getApiOrigin(): string {
  if (RAW_API_BASE) {
    try {
      const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      return new URL(RAW_API_BASE, base).origin;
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
      const serverErr =
        typeof (data as { error?: unknown })?.error === 'string'
          ? (data as { error: string }).error
          : '';
      if (serverErr) {
        throw new Error(serverErr);
      }
      if (res.status === 402) {
        throw new Error(
          'Service billing or quota limit reached (HTTP 402). Please check the API or hosting billing plan.'
        );
      }
      if (res.status === 405) {
        throw new Error(
          'Backend API endpoint is unavailable on this host (HTTP 405). Check VITE_API_BASE_URL deployment configuration.'
        );
      }
      throw new Error(`Request failed (${res.status})`);
    }
    return data as T;
  } catch (err) {
    if (err instanceof TypeError) {
      reportNetworkOffline();
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Network request timed out. Please check your connection and retry.');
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
  }) =>
    requestJson<{
      userMsg: AIChatMessage;
      assistantMsg: AIChatMessage;
      messages: AIChatMessage[];
      conversations: AIConversation[];
      activeConversationId: string;
    }>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify(params),
      timeoutMs: 90_000,
    }),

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
    getGoogleUrl: () =>
      requestJson<{ url: string; callbackOrigin?: string }>('/api/auth/google/url'),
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
          category: 'prayer' | 'dua';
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
          category: 'prayer' | 'dua';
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

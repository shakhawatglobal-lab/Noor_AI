import type {
  AIChatMessage,
  AIConversation,
  AppLanguage,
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
  UserLocation,
  UserPreferences,
} from '../types/noor';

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

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getState: () => requestJson<HydratedState>('/api/state'),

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
};

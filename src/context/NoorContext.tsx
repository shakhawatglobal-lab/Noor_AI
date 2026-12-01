import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createDefaultAdhanSettings,
  normalizeAdhanSettings,
} from '../data/adhanCatalog';
import { api } from '../services/api';
import { adhanPlayer, type AdhanPlayerState } from '../services/adhanPlayer';
import {
  getNotificationPermissionState,
  requestPrayerNotificationPermission,
  schedulePrayerNotifications,
  type BrowserNotificationSupport,
} from '../services/prayerNotifications';
import {
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../utils/learningEngine';
import type {
  AIChatMessage,
  AIConversation,
  AdhanSettings,
  BookmarkItem,
  FavoriteItem,
  LearningProgressState,
  MainTab,
  PrayerLogDay,
  PrayerTimesResponse,
  QuizAttempt,
  ReadingProgress,
  TasbihItem,
  ToolId,
  UserPreferences,
} from '../types/noor';

const FALLBACK_PREFS: UserPreferences = {
  language: 'en',
  theme: 'light',
  location: {
    city: 'Dhaka',
    country: 'Bangladesh',
    latitude: 23.8103,
    longitude: 90.4125,
    timezone: 'Asia/Dhaka',
    source: 'preset',
  },
  calculationMethod: 'Karachi',
  madhab: 'Hanafi',
  notifications: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
    islamicEvents: true,
    browserEnabled: false,
    adhanAudio: 'chime',
  },
  adhanSettings: createDefaultAdhanSettings(),
  quranShowArabic: true,
  quranShowBengali: true,
  quranShowEnglish: false,
  quranShowBengaliTranslit: false,
  quranShowEnglishTranslit: false,
  quranArabicSize: 'lg',
  quranBengaliSize: 'md',
  quranEnglishSize: 'md',
  quranTranslitSize: 'md',
  quranLayout: 'comfortable',
  hijriAdjustment: 0,
};

interface NoorContextValue {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  activeTool: ToolId;
  openTool: (tool: ToolId) => void;
  selectedSurahToOpen: number | null;
  openSurah: (surahNumber: number) => void;
  prefilledAiPrompt: string;
  askAiWithPrompt: (prompt: string) => void;
  clearPrefilledAiPrompt: () => void;

  loadingState: boolean;
  stateError: string | null;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  toggleTheme: () => void;

  prayerTimes: PrayerTimesResponse | null;
  prayerLoading: boolean;
  prayerError: string | null;
  refreshPrayerTimes: () => Promise<void>;

  notificationPermission: BrowserNotificationSupport;
  scheduledNotificationCount: number;
  scheduledAdhanCount: number;
  enableBrowserNotifications: () => Promise<BrowserNotificationSupport>;
  adhanPlayerState: AdhanPlayerState;
  updateAdhanSettings: (patch: Partial<AdhanSettings>) => Promise<void>;

  bookmarks: BookmarkItem[];
  toggleBookmark: (item: BookmarkItem) => Promise<void>;
  isBookmarked: (id: string) => boolean;

  favorites: FavoriteItem[];
  toggleFavorite: (item: FavoriteItem) => Promise<void>;
  isFavorited: (id: string) => boolean;

  readingProgress: ReadingProgress;
  updateReadingProgress: (progress: ReadingProgress) => Promise<void>;

  prayerLogs: Record<string, PrayerLogDay>;
  prayerLogError: string | null;
  togglePrayerLogged: (
    dateKey: string,
    prayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
  ) => Promise<void>;

  tasbihItems: TasbihItem[];
  updateTasbihItems: (
    updater: TasbihItem[] | ((prev: TasbihItem[]) => TasbihItem[])
  ) => Promise<void>;

  conversations: AIConversation[];
  setConversations: React.Dispatch<React.SetStateAction<AIConversation[]>>;
  activeConversationId: string;
  setActiveConversationId: React.Dispatch<React.SetStateAction<string>>;
  chatMessages: AIChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<AIChatMessage[]>>;
  startNewConversation: () => Promise<void>;
  selectConversation: (conversationId: string) => Promise<void>;
  removeConversation: (conversationId: string) => Promise<void>;
  clearChat: () => Promise<void>;

  quizAttempts: QuizAttempt[];
  recordQuizAttempt: (attempt: QuizAttempt) => Promise<void>;

  learningProgress: LearningProgressState;
  updateLearningProgress: (
    updater:
      | LearningProgressState
      | ((prev: LearningProgressState) => LearningProgressState)
  ) => Promise<void>;
}

const NoorContext = createContext<NoorContextValue | null>(null);

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocationDateKey(timezone?: string): string {
  if (!timezone) return getTodayDateKey();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // fallback below
  }
  return getTodayDateKey();
}

export function NoorProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [activeTool, setActiveTool] = useState<ToolId>('overview');
  const [selectedSurahToOpen, setSelectedSurahToOpen] = useState<number | null>(null);
  const [prefilledAiPrompt, setPrefilledAiPrompt] = useState('');

  const [loadingState, setLoadingState] = useState(true);
  const [stateError, setStateError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(FALLBACK_PREFS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress>({
    surahNumber: 1,
    ayahNumber: 1,
    surahNameEnglish: 'Al-Fatihah',
    surahNameArabic: 'الفاتحة',
    updatedAt: new Date().toISOString(),
  });
  const [prayerLogs, setPrayerLogs] = useState<Record<string, PrayerLogDay>>({});
  const [prayerLogError, setPrayerLogError] = useState<string | null>(null);
  const [tasbihItems, setTasbihItems] = useState<TasbihItem[]>([]);
  const tasbihItemsRef = useRef<TasbihItem[]>([]);
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>('conv-default');
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningProgressState>(() =>
    createDefaultLearningProgress()
  );
  const learningProgressRef = useRef<LearningProgressState>(learningProgress);

  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResponse | null>(null);
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);

  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationSupport>(() => getNotificationPermissionState());
  const [scheduledNotificationCount, setScheduledNotificationCount] = useState(0);
  const [scheduledAdhanCount, setScheduledAdhanCount] = useState(0);
  const [adhanPlayerState, setAdhanPlayerState] = useState<AdhanPlayerState>(() =>
    adhanPlayer.getState()
  );

  useEffect(() => {
    return adhanPlayer.subscribe(setAdhanPlayerState);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  const refreshPrayerTimesWith = useCallback(async (prefs: UserPreferences) => {
    setPrayerLoading(true);
    setPrayerError(null);
    try {
      const data = await api.getPrayerTimes({
        location: prefs.location,
        method: prefs.calculationMethod,
        madhab: prefs.madhab,
      });
      setPrayerTimes(data);
    } catch (err) {
      setPrayerError(
        err instanceof Error ? err.message : 'Unable to calculate prayer times.'
      );
    } finally {
      setPrayerLoading(false);
    }
  }, []);

  // Initial hydration from SQLite backend
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await api.getState();
        if (!mounted) return;
        setPreferences(data.preferences);
        setBookmarks(data.bookmarks);
        setFavorites(data.favorites ?? []);
        setReadingProgress(data.readingProgress);
        setPrayerLogs(data.prayerLogs);
        tasbihItemsRef.current = data.tasbih;
        setTasbihItems(data.tasbih);
        setConversations(data.conversations ?? []);
        setActiveConversationId(data.activeConversationId ?? 'conv-default');
        setChatMessages(data.chatMessages);
        setQuizAttempts(data.quizAttempts);
        const normalizedLearning = normalizeLearningProgress(data.learningProgress);
        learningProgressRef.current = normalizedLearning;
        setLearningProgress(normalizedLearning);
        await refreshPrayerTimesWith(data.preferences);
      } catch (err) {
        if (!mounted) return;
        setStateError(err instanceof Error ? err.message : 'Unable to connect to Noor AI server.');
      } finally {
        if (mounted) setLoadingState(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshPrayerTimesWith]);

  const refreshPrayerTimes = useCallback(async () => {
    await refreshPrayerTimesWith(preferences);
  }, [preferences, refreshPrayerTimesWith]);

  // Refresh prayer times on visibility return / focus / midnight date rollover
  useEffect(() => {
    if (loadingState) return;
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermissionState());
        void refreshPrayerTimesWith(preferences);
      }
    };
    const handleFocus = () => {
      setNotificationPermission(getNotificationPermissionState());
      void refreshPrayerTimesWith(preferences);
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleFocus);

    const rolloverChecker = setInterval(() => {
      if (prayerTimes?.locationDate) {
        const currentLocDate = getLocationDateKey(prayerTimes.timezone);
        if (currentLocDate !== prayerTimes.locationDate) {
          void refreshPrayerTimesWith(preferences);
        }
      }
    }, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleFocus);
      clearInterval(rolloverChecker);
    };
  }, [
    loadingState,
    preferences,
    prayerTimes?.locationDate,
    prayerTimes?.timezone,
    refreshPrayerTimesWith,
  ]);

  // Schedule deduplicated foreground notifications & full Adhan timers
  useEffect(() => {
    const res = schedulePrayerNotifications(
      prayerTimes,
      preferences.notifications,
      preferences.adhanSettings
    );
    setScheduledNotificationCount(res.scheduledCount);
    setScheduledAdhanCount(res.scheduledAdhanCount);
    return () => {
      res.cleanup();
    };
  }, [prayerTimes, preferences.notifications, preferences.adhanSettings]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const nextNotifications = patch.notifications
        ? { ...preferences.notifications, ...patch.notifications }
        : preferences.notifications;
      const nextAdhanSettings = normalizeAdhanSettings(
        patch.adhanSettings
          ? {
              ...preferences.adhanSettings,
              ...patch.adhanSettings,
              perPrayer: patch.adhanSettings.perPrayer
                ? {
                    ...(preferences.adhanSettings?.perPrayer ??
                      createDefaultAdhanSettings().perPrayer),
                    ...patch.adhanSettings.perPrayer,
                  }
                : preferences.adhanSettings?.perPrayer,
            }
          : preferences.adhanSettings,
        nextNotifications
      );
      const next: UserPreferences = {
        ...preferences,
        ...patch,
        location: patch.location ? { ...patch.location } : preferences.location,
        notifications: nextNotifications,
        adhanSettings: nextAdhanSettings,
      };
      setPreferences(next);
      adhanPlayer.setVolume(nextAdhanSettings.volume);
      adhanPlayer.setMuted(nextAdhanSettings.muted);

      try {
        await api.savePreferences(next);
      } catch (err) {
        if (patch.location) {
          setPrayerError(
            err instanceof Error ? err.message : 'Unable to save location preferences.'
          );
          setPreferences(preferences);
          return;
        }
      }
      if (patch.location || patch.calculationMethod || patch.madhab) {
        await refreshPrayerTimesWith(next);
      }
    },
    [preferences, refreshPrayerTimesWith]
  );

  const updateAdhanSettings = useCallback(
    async (patch: Partial<AdhanSettings>) => {
      const current = normalizeAdhanSettings(
        preferences.adhanSettings,
        preferences.notifications
      );
      const nextAdhan: AdhanSettings = {
        ...current,
        ...patch,
        perPrayer: patch.perPrayer
          ? { ...current.perPrayer, ...patch.perPrayer }
          : current.perPrayer,
      };
      const syncedNotifs = {
        ...preferences.notifications,
        fajr: nextAdhan.perPrayer.fajr.notificationEnabled,
        dhuhr: nextAdhan.perPrayer.dhuhr.notificationEnabled,
        asr: nextAdhan.perPrayer.asr.notificationEnabled,
        maghrib: nextAdhan.perPrayer.maghrib.notificationEnabled,
        isha: nextAdhan.perPrayer.isha.notificationEnabled,
        adhanAudio:
          nextAdhan.playbackMode === 'silent'
            ? ('silent' as const)
            : ('chime' as const),
      };
      await updatePreferences({
        notifications: syncedNotifs,
        adhanSettings: nextAdhan,
      });
    },
    [preferences.adhanSettings, preferences.notifications, updatePreferences]
  );

  const enableBrowserNotifications = useCallback(async () => {
    const status = await requestPrayerNotificationPermission();
    setNotificationPermission(status);
    if (status === 'granted') {
      await updatePreferences({
        notifications: {
          ...preferences.notifications,
          browserEnabled: true,
        },
      });
    } else if (status === 'denied') {
      await updatePreferences({
        notifications: {
          ...preferences.notifications,
          browserEnabled: false,
        },
      });
    }
    return status;
  }, [preferences.notifications, updatePreferences]);

  const toggleTheme = useCallback(() => {
    void updatePreferences({
      theme: preferences.theme === 'dark' ? 'light' : 'dark',
    });
  }, [preferences.theme, updatePreferences]);

  const isBookmarked = useCallback(
    (id: string) => bookmarks.some((b) => b.id === id),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    async (item: BookmarkItem) => {
      const exists = bookmarks.some((b) => b.id === item.id);
      if (exists) {
        setBookmarks((prev) => prev.filter((b) => b.id !== item.id));
        try {
          const updated = await api.removeBookmark(item.id);
          setBookmarks(updated);
        } catch {
          // optimistic kept
        }
      } else {
        setBookmarks((prev) => [item, ...prev]);
        try {
          const updated = await api.addBookmark(item);
          setBookmarks(updated);
        } catch {
          // optimistic kept
        }
      }
    },
    [bookmarks]
  );

  const isFavorited = useCallback(
    (id: string) => favorites.some((f) => f.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (item: FavoriteItem) => {
      const exists = favorites.some((f) => f.id === item.id);
      if (exists) {
        setFavorites((prev) => prev.filter((f) => f.id !== item.id));
        try {
          const updated = await api.removeFavorite(item.id);
          setFavorites(updated);
        } catch {
          // optimistic kept
        }
      } else {
        setFavorites((prev) => [item, ...prev]);
        try {
          const updated = await api.addFavorite(item);
          setFavorites(updated);
        } catch {
          // optimistic kept
        }
      }
    },
    [favorites]
  );

  const updateReadingProgress = useCallback(async (progress: ReadingProgress) => {
    setReadingProgress(progress);
    try {
      await api.saveReadingProgress(progress);
    } catch {
      // optimistic kept
    }
  }, []);

  const togglePrayerLogged = useCallback(
    async (dateKey: string, prayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => {
      setPrayerLogError(null);
      const prevLogs = prayerLogs;
      const existing: PrayerLogDay = prayerLogs[dateKey] ?? {
        dateKey,
        fajr: false,
        dhuhr: false,
        asr: false,
        maghrib: false,
        isha: false,
      };
      const updatedDay: PrayerLogDay = {
        ...existing,
        [prayer]: !existing[prayer],
      };
      setPrayerLogs((prev) => ({ ...prev, [dateKey]: updatedDay }));
      try {
        const logs = await api.savePrayerLogDay(updatedDay);
        setPrayerLogs(logs);
      } catch (err) {
        setPrayerLogs(prevLogs);
        setPrayerLogError(
          err instanceof Error
            ? `Could not save Salah log: ${err.message}`
            : 'Could not save Salah log.'
        );
      }
    },
    [prayerLogs]
  );

  const updateTasbihItems = useCallback(
    async (updater: TasbihItem[] | ((prev: TasbihItem[]) => TasbihItem[])) => {
      const nextSnapshot =
        typeof updater === 'function' ? updater(tasbihItemsRef.current) : updater;
      tasbihItemsRef.current = nextSnapshot;
      setTasbihItems(nextSnapshot);
      try {
        await api.saveTasbih(nextSnapshot);
      } catch {
        // optimistic kept
      }
    },
    []
  );

  const startNewConversation = useCallback(async () => {
    const res = await api.createConversation();
    setConversations(res.conversations);
    setActiveConversationId(res.conversation.id);
    setChatMessages(res.messages);
  }, []);

  const selectConversation = useCallback(async (conversationId: string) => {
    setActiveConversationId(conversationId);
    const msgs = await api.getConversationMessages(conversationId);
    setChatMessages(msgs);
  }, []);

  const removeConversation = useCallback(async (conversationId: string) => {
    const res = await api.deleteConversation(conversationId);
    setConversations(res.conversations);
    setActiveConversationId(res.activeConversationId);
    setChatMessages(res.messages);
  }, []);

  const clearChat = useCallback(async () => {
    const fresh = await api.clearAIHistory(activeConversationId);
    setChatMessages(fresh);
  }, [activeConversationId]);

  const recordQuizAttempt = useCallback(async (attempt: QuizAttempt) => {
    setQuizAttempts((prev) => [attempt, ...prev]);
    try {
      const updated = await api.saveQuizAttempt(attempt);
      setQuizAttempts(updated);
    } catch {
      // optimistic kept
    }
  }, []);

  const updateLearningProgress = useCallback(
    async (
      updater:
        | LearningProgressState
        | ((prev: LearningProgressState) => LearningProgressState)
    ) => {
      const rawNext =
        typeof updater === 'function' ? updater(learningProgressRef.current) : updater;
      const nextSnapshot = normalizeLearningProgress(rawNext);
      learningProgressRef.current = nextSnapshot;
      setLearningProgress(nextSnapshot);
      try {
        const saved = await api.saveLearningProgress(nextSnapshot);
        const normalizedSaved = normalizeLearningProgress(saved);
        learningProgressRef.current = normalizedSaved;
        setLearningProgress(normalizedSaved);
      } catch {
        // optimistic kept
      }
    },
    []
  );

  const openTool = useCallback((tool: ToolId) => {
    setActiveTool(tool);
    setActiveTab('tools');
  }, []);

  const openSurah = useCallback((surahNumber: number) => {
    setSelectedSurahToOpen(surahNumber);
    setActiveTab('quran');
  }, []);

  const askAiWithPrompt = useCallback((prompt: string) => {
    setPrefilledAiPrompt(prompt);
    setActiveTab('assistant');
  }, []);

  const clearPrefilledAiPrompt = useCallback(() => {
    setPrefilledAiPrompt('');
  }, []);

  return (
    <NoorContext.Provider
      value={{
        activeTab,
        setActiveTab,
        activeTool,
        openTool,
        selectedSurahToOpen,
        openSurah,
        prefilledAiPrompt,
        askAiWithPrompt,
        clearPrefilledAiPrompt,
        loadingState,
        stateError,
        preferences,
        updatePreferences,
        toggleTheme,
        prayerTimes,
        prayerLoading,
        prayerError,
        refreshPrayerTimes,
        notificationPermission,
        scheduledNotificationCount,
        scheduledAdhanCount,
        enableBrowserNotifications,
        adhanPlayerState,
        updateAdhanSettings,
        bookmarks,
        toggleBookmark,
        isBookmarked,
        favorites,
        toggleFavorite,
        isFavorited,
        readingProgress,
        updateReadingProgress,
        prayerLogs,
        prayerLogError,
        togglePrayerLogged,
        tasbihItems,
        updateTasbihItems,
        conversations,
        setConversations,
        activeConversationId,
        setActiveConversationId,
        chatMessages,
        setChatMessages,
        startNewConversation,
        selectConversation,
        removeConversation,
        clearChat,
        quizAttempts,
        recordQuizAttempt,
        learningProgress,
        updateLearningProgress,
      }}
    >
      {children}
    </NoorContext.Provider>
  );
}

export function useNoor() {
  const ctx = useContext(NoorContext);
  if (!ctx) {
    throw new Error('useNoor must be used within NoorProvider');
  }
  return ctx;
}

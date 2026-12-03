import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createDefaultAdhanSettings,
  normalizeAdhanSettings,
} from '../data/adhanCatalog';
import { VERIFIED_TASBIH_PRESETS } from '../data/tasbihPresets';
import { api, getApiOrigin, setApiAuthToken } from '../services/api';
import { adhanPlayer, type AdhanPlayerState } from '../services/adhanPlayer';
import { offlineDb } from '../services/offlineDb';
import { seedBundledCoreSurahsOffline } from '../services/offlineQuran';
import {
  getNotificationPermissionState,
  requestPrayerNotificationPermission,
  schedulePrayerNotifications,
  type BrowserNotificationSupport,
} from '../services/prayerNotifications';
import { useOnlineStatus } from '../services/pwa';
import type {
  AIChatMessage,
  AIConversation,
  AdhanSettings,
  AuthConfigResponse,
  AuthMergeStrategy,
  AuthUser,
  BookmarkItem,
  FavoriteItem,
  GuestMergeSummary,
  LearningProgressState,
  MainTab,
  PrayerLogDay,
  PrayerTimesResponse,
  QuizAttempt,
  ReadingProgress,
  SyncStatusMode,
  TasbihItem,
  ToolId,
  UserAccountSnapshot,
  UserPreferences,
} from '../types/noor';
import {
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../utils/learningEngine';
import { calculatePrayerTimesOffline } from '../utils/offlinePrayers';
import {
  DEFAULT_WIDGET_PREFERENCES,
  getRequestedInitialTool,
  isWidgetLaunchMode,
  normalizeWidgetPreferences,
} from '../utils/prayerWidgetUtils';

const FALLBACK_PREFS: UserPreferences = {
  language: 'en',
  theme: 'dark',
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
  widgetPreferences: DEFAULT_WIDGET_PREFERENCES,
  quranShowArabic: true,
  quranShowBengali: true,
  quranShowEnglish: false,
  quranShowBengaliTranslit: true,
  quranShowEnglishTranslit: false,
  quranArabicSize: 'lg',
  quranBengaliSize: 'md',
  quranEnglishSize: 'md',
  quranTranslitSize: 'md',
  quranLayout: 'comfortable',
  hijriAdjustment: 0,
};

const DEFAULT_READING_PROGRESS: ReadingProgress = {
  surahNumber: 1,
  ayahNumber: 1,
  surahNameEnglish: 'Al-Fatihah',
  surahNameArabic: 'الفاتحة',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_TASBIH_LOCAL: TasbihItem[] = VERIFIED_TASBIH_PRESETS.map((item) => ({
  ...item,
}));

const OFFLINE_WELCOME_MESSAGE: AIChatMessage = {
  id: 'welcome-offline',
  conversationId: 'conv-default',
  role: 'assistant',
  language: 'en',
  content:
    'Assalamu Alaikum wa Rahmatullahi wa Barakatuh. Ask about Quran verses, authentic Hadith, Prayer rulings, Zakat, Seerah, or daily Islamic practice.',
  scholarlyDisclaimer:
    'For personal fiqh rulings or complex matters, consult a qualified local scholar.',
  suggestedFollowUps: [
    'What does Ayat al-Kursi (2:255) teach?',
    'How is Zakat on savings and gold calculated?',
    'Share an authentic morning dua from the Sunnah',
  ],
  createdAt: new Date().toISOString(),
};

function sanitizePreferences(raw?: Partial<UserPreferences>): UserPreferences {
  const notifications = {
    ...FALLBACK_PREFS.notifications,
    ...(raw?.notifications ?? {}),
  };
  return {
    ...FALLBACK_PREFS,
    ...(raw ?? {}),
    location: {
      ...FALLBACK_PREFS.location,
      ...(raw?.location ?? {}),
    },
    notifications,
    adhanSettings: normalizeAdhanSettings(raw?.adhanSettings, notifications),
    widgetPreferences: normalizeWidgetPreferences(raw?.widgetPreferences),
  };
}

function summarizeGuestData(snapshot: UserAccountSnapshot): GuestMergeSummary {
  const guestBookmarksCount = snapshot.bookmarks?.length ?? 0;
  const guestFavoritesCount = snapshot.favorites?.length ?? 0;
  const guestPrayerDaysCount = Object.keys(snapshot.prayerLogs ?? {}).length;
  const guestTasbihLifetime = (snapshot.tasbih ?? []).reduce(
    (sum, item) => sum + (Number(item.totalLifetime) || 0),
    0
  );
  const guestQuizCount = snapshot.quizAttempts?.length ?? 0;
  const guestCompletedTopicsCount =
    snapshot.learningProgress?.completedTopicIds?.length ?? 0;

  return {
    guestBookmarksCount,
    guestFavoritesCount,
    guestPrayerDaysCount,
    guestTasbihLifetime,
    guestQuizCount,
    guestCompletedTopicsCount,
    hasMeaningfulGuestData:
      guestBookmarksCount > 0 ||
      guestFavoritesCount > 0 ||
      guestPrayerDaysCount > 0 ||
      guestTasbihLifetime > 0 ||
      guestQuizCount > 0 ||
      guestCompletedTopicsCount > 0,
  };
}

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
  isWidgetMode: boolean;
  enterWidgetMode: () => void;
  exitWidgetMode: (targetTool?: ToolId) => void;

  isOnline: boolean;
  syncStatus: SyncStatusMode;
  lastSyncedAt: string | null;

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

  // Optional Account & Merge State
  authUser: AuthUser | null;
  authConfig: AuthConfigResponse | null;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  pendingMergeSummary: GuestMergeSummary | null;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  loginWithGooglePopup: () => Promise<boolean>;
  logoutAccount: () => Promise<void>;
  confirmGuestMerge: (strategy: AuthMergeStrategy) => Promise<boolean>;
  dismissGuestMergeAndUseCloud: () => Promise<void>;
  syncNow: () => Promise<void>;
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
  const isOnline = useOnlineStatus();

  const initialShortcutTool = useMemo(() => getRequestedInitialTool(), []);
  const [activeTab, setActiveTab] = useState<MainTab>(() =>
    initialShortcutTool ? 'tools' : 'home'
  );
  const [activeTool, setActiveTool] = useState<ToolId>(() =>
    initialShortcutTool ?? 'overview'
  );
  const [selectedSurahToOpen, setSelectedSurahToOpen] = useState<number | null>(null);
  const [prefilledAiPrompt, setPrefilledAiPrompt] = useState('');
  const [isWidgetMode, setIsWidgetMode] = useState<boolean>(() => isWidgetLaunchMode());

  useEffect(() => {
    const onPopState = () => {
      setIsWidgetMode(isWidgetLaunchMode());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [loadingState, setLoadingState] = useState(true);
  const [stateError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusMode>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? 'syncing' : 'offline_local'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(FALLBACK_PREFS);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress>(
    DEFAULT_READING_PROGRESS
  );
  const [prayerLogs, setPrayerLogs] = useState<Record<string, PrayerLogDay>>({});
  const [prayerLogError, setPrayerLogError] = useState<string | null>(null);
  const [tasbihItems, setTasbihItems] = useState<TasbihItem[]>(DEFAULT_TASBIH_LOCAL);
  const tasbihItemsRef = useRef<TasbihItem[]>(DEFAULT_TASBIH_LOCAL);
  const [conversations, setConversations] = useState<AIConversation[]>([
    {
      id: 'conv-default',
      title: 'Noor AI Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [activeConversationId, setActiveConversationId] = useState<string>('conv-default');
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([
    OFFLINE_WELCOME_MESSAGE,
  ]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningProgressState>(() =>
    createDefaultLearningProgress()
  );
  const learningProgressRef = useRef<LearningProgressState>(learningProgress);

  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResponse | null>(() => {
    try {
      return calculatePrayerTimesOffline({
        location: FALLBACK_PREFS.location,
        method: FALLBACK_PREFS.calculationMethod,
        madhab: FALLBACK_PREFS.madhab,
      });
    } catch {
      return null;
    }
  });
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);

  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationSupport>(() => getNotificationPermissionState());
  const [scheduledNotificationCount, setScheduledNotificationCount] = useState(0);
  const [scheduledAdhanCount, setScheduledAdhanCount] = useState(0);
  const [adhanPlayerState, setAdhanPlayerState] = useState<AdhanPlayerState>(() =>
    adhanPlayer.getState()
  );

  // Optional Account State
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const authUserRef = useRef<AuthUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingMergeSummary, setPendingMergeSummary] =
    useState<GuestMergeSummary | null>(null);
  const pendingCloudSnapshotRef = useRef<UserAccountSnapshot | null>(null);

  const stateSnapshotRef = useRef<UserAccountSnapshot>({
    preferences: FALLBACK_PREFS,
    bookmarks: [],
    favorites: [],
    readingProgress: DEFAULT_READING_PROGRESS,
    prayerLogs: {},
    tasbih: DEFAULT_TASBIH_LOCAL,
    quizAttempts: [],
    learningProgress: createDefaultLearningProgress(),
  });

  useEffect(() => {
    stateSnapshotRef.current = {
      preferences,
      bookmarks,
      favorites,
      readingProgress,
      prayerLogs,
      tasbih: tasbihItems,
      quizAttempts,
      learningProgress,
      conversations,
    };
  }, [
    preferences,
    bookmarks,
    favorites,
    readingProgress,
    prayerLogs,
    tasbihItems,
    quizAttempts,
    learningProgress,
    conversations,
  ]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    return adhanPlayer.subscribe(setAdhanPlayerState);
  }, []);

  // Sync Tailwind dark class, lang & RTL direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = preferences.language;
    root.dir = preferences.language === 'ar' ? 'rtl' : 'ltr';
  }, [preferences.theme, preferences.language]);

  const computeLocalPrayers = useCallback((prefs: UserPreferences) => {
    setPrayerLoading(true);
    setPrayerError(null);
    try {
      const data = calculatePrayerTimesOffline({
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

  const applySnapshotToState = useCallback(
    (snapshot: UserAccountSnapshot) => {
      const nextPrefs = sanitizePreferences(snapshot.preferences);
      setPreferences(nextPrefs);
      setBookmarks(Array.isArray(snapshot.bookmarks) ? snapshot.bookmarks : []);
      setFavorites(Array.isArray(snapshot.favorites) ? snapshot.favorites : []);
      setReadingProgress(snapshot.readingProgress ?? DEFAULT_READING_PROGRESS);
      setPrayerLogs(snapshot.prayerLogs ?? {});
      const nextTasbih =
        Array.isArray(snapshot.tasbih) && snapshot.tasbih.length > 0
          ? snapshot.tasbih
          : DEFAULT_TASBIH_LOCAL;
      tasbihItemsRef.current = nextTasbih;
      setTasbihItems(nextTasbih);
      setQuizAttempts(Array.isArray(snapshot.quizAttempts) ? snapshot.quizAttempts : []);
      const normLearning = normalizeLearningProgress(snapshot.learningProgress);
      learningProgressRef.current = normLearning;
      setLearningProgress(normLearning);
      if (Array.isArray(snapshot.conversations) && snapshot.conversations.length > 0) {
        setConversations(snapshot.conversations);
      }
      computeLocalPrayers(nextPrefs);
    },
    [computeLocalPrayers]
  );

  const persistSnapshotLocally = useCallback(
    async (snapshot: UserAccountSnapshot, dirtySync = false) => {
      const envelope = {
        snapshot,
        updatedAt: new Date().toISOString(),
        dirtySync,
      };
      if (authUserRef.current) {
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, envelope);
      } else {
        await offlineDb.saveGuestSnapshot(envelope);
      }
    },
    []
  );

  const syncAccountToCloudIfSignedIn = useCallback(
    async (snapshot: UserAccountSnapshot) => {
      if (!authUserRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline_local');
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
          snapshot,
          updatedAt: new Date().toISOString(),
          dirtySync: true,
        });
        return;
      }
      setSyncStatus('syncing');
      try {
        const res = await api.account.saveData(snapshot);
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
          snapshot: res.snapshot,
          updatedAt: res.updatedAt,
          dirtySync: false,
        });
        setLastSyncedAt(res.updatedAt);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline_local');
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
          snapshot,
          updatedAt: new Date().toISOString(),
          dirtySync: true,
        });
      }
    },
    []
  );

  // Offline-First Instant Hydration + Silent Online Sync
  useEffect(() => {
    let mounted = true;
    (async () => {
      // Phase A: Immediate local hydration from IndexedDB (0 network blocking)
      const [storedSession, storedGuest] = await Promise.all([
        offlineDb.getAuthSession(),
        offlineDb.getGuestSnapshot(),
      ]);

      if (!mounted) return;

      if (storedSession?.token && storedSession?.user) {
        setApiAuthToken(storedSession.token);
        setAuthUser(storedSession.user);
        authUserRef.current = storedSession.user;
        const accountEnv = await offlineDb.getAccountSnapshot(storedSession.user.id);
        if (accountEnv?.snapshot) {
          applySnapshotToState(accountEnv.snapshot);
          setLastSyncedAt(accountEnv.updatedAt);
        } else if (storedGuest?.snapshot) {
          applySnapshotToState(storedGuest.snapshot);
        }
      } else if (storedGuest?.snapshot) {
        applySnapshotToState(storedGuest.snapshot);
      }

      // Immediately release loading lock so UI opens instantaneously offline or online
      setLoadingState(false);

      // Warm pre-bundled offline core Surahs in background
      void seedBundledCoreSurahsOffline();

      // Phase B: Silent online reconciliation
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline_local');
        return;
      }

      try {
        const cfg = await api.auth.getConfig();
        if (mounted) setAuthConfig(cfg);
      } catch {
        // non-fatal
      }

      if (storedSession?.token && storedSession?.user) {
        try {
          const me = await api.auth.me();
          if (!mounted) return;
          if (me.authenticated && me.user) {
            setAuthUser(me.user);
            authUserRef.current = me.user;
            const localEnv = await offlineDb.getAccountSnapshot(me.user.id);
            if (localEnv?.dirtySync && localEnv.snapshot) {
              const saved = await api.account.saveData(localEnv.snapshot);
              await offlineDb.saveAccountSnapshot(me.user.id, {
                snapshot: saved.snapshot,
                updatedAt: saved.updatedAt,
                dirtySync: false,
              });
              setLastSyncedAt(saved.updatedAt);
              setSyncStatus('synced');
            } else {
              const cloud = await api.account.getData();
              if (cloud.snapshot) {
                applySnapshotToState(cloud.snapshot);
                await offlineDb.saveAccountSnapshot(me.user.id, {
                  snapshot: cloud.snapshot,
                  updatedAt: cloud.updatedAt ?? new Date().toISOString(),
                  dirtySync: false,
                });
                setLastSyncedAt(cloud.updatedAt);
              }
              setSyncStatus('synced');
            }
            return;
          }
          // Token expired/invalid on server -> revert cleanly to guest local without clearing guest data
          setApiAuthToken(null);
          setAuthUser(null);
          authUserRef.current = null;
          await offlineDb.clearAuthSession();
        } catch {
          if (mounted) setSyncStatus('offline_local');
          return;
        }
      }

      // Guest online SQLite sync
      try {
        const data = await api.getState();
        if (!mounted) return;
        const serverSnap: UserAccountSnapshot = {
          preferences: sanitizePreferences(data.preferences),
          bookmarks: data.bookmarks ?? [],
          favorites: data.favorites ?? [],
          readingProgress: data.readingProgress ?? DEFAULT_READING_PROGRESS,
          prayerLogs: data.prayerLogs ?? {},
          tasbih: data.tasbih ?? DEFAULT_TASBIH_LOCAL,
          quizAttempts: data.quizAttempts ?? [],
          learningProgress: normalizeLearningProgress(data.learningProgress),
          conversations: data.conversations ?? [],
        };
        applySnapshotToState(serverSnap);
        setConversations(data.conversations ?? []);
        setActiveConversationId(data.activeConversationId ?? 'conv-default');
        setChatMessages(
          Array.isArray(data.chatMessages) && data.chatMessages.length > 0
            ? data.chatMessages
            : [OFFLINE_WELCOME_MESSAGE]
        );
        await offlineDb.saveGuestSnapshot({
          snapshot: serverSnap,
          updatedAt: new Date().toISOString(),
          dirtySync: false,
        });
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
      } catch {
        if (mounted) setSyncStatus('offline_local');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [applySnapshotToState]);

  // Automatic background sync when connectivity returns
  useEffect(() => {
    if (!isOnline) {
      setSyncStatus('offline_local');
      return;
    }
    if (loadingState) return;
    if (authUserRef.current) {
      void syncAccountToCloudIfSignedIn(stateSnapshotRef.current);
    } else {
      setSyncStatus('synced');
    }
  }, [isOnline, loadingState, syncAccountToCloudIfSignedIn]);

  const refreshPrayerTimes = useCallback(async () => {
    computeLocalPrayers(preferences);
  }, [preferences, computeLocalPrayers]);

  // Refresh local prayer times on visibility return / focus / midnight date rollover
  useEffect(() => {
    if (loadingState) return;
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermissionState());
        computeLocalPrayers(preferences);
      }
    };
    const handleFocus = () => {
      setNotificationPermission(getNotificationPermissionState());
      computeLocalPrayers(preferences);
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleFocus);

    const rolloverChecker = setInterval(() => {
      if (prayerTimes?.locationDate) {
        const currentLocDate = getLocationDateKey(prayerTimes.timezone);
        if (currentLocDate !== prayerTimes.locationDate) {
          computeLocalPrayers(preferences);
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
    computeLocalPrayers,
  ]);

  // Schedule foreground notifications & full Adhan timers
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
        widgetPreferences: patch.widgetPreferences
          ? normalizeWidgetPreferences({
              ...preferences.widgetPreferences,
              ...patch.widgetPreferences,
            })
          : normalizeWidgetPreferences(preferences.widgetPreferences),
      };
      setPreferences(next);
      adhanPlayer.setVolume(nextAdhanSettings.volume);
      adhanPlayer.setMuted(nextAdhanSettings.muted);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        preferences: next,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (patch.location || patch.calculationMethod || patch.madhab) {
        computeLocalPrayers(next);
      }

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          await api.savePreferences(next);
        } catch {
          // persisted locally in IndexedDB
        }
      }
    },
    [
      preferences,
      persistSnapshotLocally,
      computeLocalPrayers,
      syncAccountToCloudIfSignedIn,
      isOnline,
    ]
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
      const nextBookmarks = exists
        ? bookmarks.filter((b) => b.id !== item.id)
        : [item, ...bookmarks];
      setBookmarks(nextBookmarks);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        bookmarks: nextBookmarks,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          const updated = exists
            ? await api.removeBookmark(item.id)
            : await api.addBookmark(item);
          setBookmarks(updated);
        } catch {
          // kept locally in IndexedDB
        }
      }
    },
    [bookmarks, persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  const isFavorited = useCallback(
    (id: string) => favorites.some((f) => f.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (item: FavoriteItem) => {
      const exists = favorites.some((f) => f.id === item.id);
      const nextFavorites = exists
        ? favorites.filter((f) => f.id !== item.id)
        : [item, ...favorites];
      setFavorites(nextFavorites);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        favorites: nextFavorites,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          const updated = exists
            ? await api.removeFavorite(item.id)
            : await api.addFavorite(item);
          setFavorites(updated);
        } catch {
          // kept locally in IndexedDB
        }
      }
    },
    [favorites, persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  const updateReadingProgress = useCallback(
    async (progress: ReadingProgress) => {
      setReadingProgress(progress);
      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        readingProgress: progress,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          await api.saveReadingProgress(progress);
        } catch {
          // kept locally in IndexedDB
        }
      }
    },
    [persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  const togglePrayerLogged = useCallback(
    async (dateKey: string, prayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => {
      setPrayerLogError(null);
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
      const nextLogs = { ...prayerLogs, [dateKey]: updatedDay };
      setPrayerLogs(nextLogs);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        prayerLogs: nextLogs,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          const logs = await api.savePrayerLogDay(updatedDay);
          setPrayerLogs(logs);
        } catch {
          // Offline/server-unreachable: preserve local IndexedDB update seamlessly
        }
      }
    },
    [prayerLogs, persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  const updateTasbihItems = useCallback(
    async (updater: TasbihItem[] | ((prev: TasbihItem[]) => TasbihItem[])) => {
      const nextSnapshotItems =
        typeof updater === 'function' ? updater(tasbihItemsRef.current) : updater;
      tasbihItemsRef.current = nextSnapshotItems;
      setTasbihItems(nextSnapshotItems);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        tasbih: nextSnapshotItems,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          await api.saveTasbih(nextSnapshotItems);
        } catch {
          // kept locally in IndexedDB
        }
      }
    },
    [persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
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

  const recordQuizAttempt = useCallback(
    async (attempt: QuizAttempt) => {
      const nextAttempts = [attempt, ...quizAttempts];
      setQuizAttempts(nextAttempts);
      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        quizAttempts: nextAttempts,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          const updated = await api.saveQuizAttempt(attempt);
          setQuizAttempts(updated);
        } catch {
          // kept locally
        }
      }
    },
    [quizAttempts, persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  const updateLearningProgress = useCallback(
    async (
      updater:
        | LearningProgressState
        | ((prev: LearningProgressState) => LearningProgressState)
    ) => {
      const rawNext =
        typeof updater === 'function' ? updater(learningProgressRef.current) : updater;
      const nextLearning = normalizeLearningProgress(rawNext);
      learningProgressRef.current = nextLearning;
      setLearningProgress(nextLearning);

      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        learningProgress: nextLearning,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));

      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      } else if (isOnline) {
        try {
          const saved = await api.saveLearningProgress(nextLearning);
          const normalizedSaved = normalizeLearningProgress(saved);
          learningProgressRef.current = normalizedSaved;
          setLearningProgress(normalizedSaved);
        } catch {
          // kept locally
        }
      }
    },
    [persistSnapshotLocally, syncAccountToCloudIfSignedIn, isOnline]
  );

  // Account Post-Login Lifecycle (checks guest data & offers explicit confirmation merge)
  const completeAuthenticatedSignIn = useCallback(
    async (user: AuthUser, token: string) => {
      setApiAuthToken(token);
      setAuthUser(user);
      authUserRef.current = user;
      await offlineDb.saveAuthSession({
        token,
        user,
        savedAt: new Date().toISOString(),
      });

      const guestEnv = await offlineDb.getGuestSnapshot();
      const currentGuestSnapshot = guestEnv?.snapshot ?? stateSnapshotRef.current;
      const guestSummary = summarizeGuestData(currentGuestSnapshot);

      const cloud = await api.account.getData();
      if (!cloud.hasCloudData) {
        // Brand-new account -> promote guest progress to cloud automatically or if meaningful
        const saved = await api.account.saveData(currentGuestSnapshot);
        await offlineDb.saveAccountSnapshot(user.id, {
          snapshot: saved.snapshot,
          updatedAt: saved.updatedAt,
          dirtySync: false,
        });
        applySnapshotToState(saved.snapshot);
        setLastSyncedAt(saved.updatedAt);
        setSyncStatus('synced');
        return;
      }

      if (guestSummary.hasMeaningfulGuestData && cloud.snapshot) {
        // Store pending cloud snapshot and let user confirm safe merge
        pendingCloudSnapshotRef.current = cloud.snapshot;
        setPendingMergeSummary(guestSummary);
        setSyncStatus('synced');
      } else if (cloud.snapshot) {
        applySnapshotToState(cloud.snapshot);
        await offlineDb.saveAccountSnapshot(user.id, {
          snapshot: cloud.snapshot,
          updatedAt: cloud.updatedAt ?? new Date().toISOString(),
          dirtySync: false,
        });
        setLastSyncedAt(cloud.updatedAt);
        setSyncStatus('synced');
      }
    },
    [applySnapshotToState]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await api.auth.login({ email, password });
        await completeAuthenticatedSignIn(res.user, res.token);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [completeAuthenticatedSignIn]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await api.auth.register({ name, email, password });
        await completeAuthenticatedSignIn(res.user, res.token);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [completeAuthenticatedSignIn]
  );

  const loginWithGooglePopup = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { url, callbackOrigin } = await api.auth.getGoogleUrl();
      const expectedOrigin = callbackOrigin || getApiOrigin();
      const width = 520;
      const height = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      const popup = window.open(
        url,
        'noor_google_oauth',
        `width=${width},height=${height},left=${left},top=${top},popup=yes`
      );
      if (!popup) {
        throw new Error(
          'Popup window was blocked by the browser. Please allow popups for this site and try again.'
        );
      }

      const result = await new Promise<{ token: string; user: AuthUser }>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error('Google sign-in timed out. Please try again.'));
        }, 120_000);

        const pollClosed = window.setInterval(() => {
          if (popup.closed) {
            cleanup();
            reject(new Error('Google sign-in window was closed before completing.'));
          }
        }, 600);

        const onMessage = (event: MessageEvent) => {
          if (event.source !== popup) return;
          if (!expectedOrigin || event.origin !== expectedOrigin) return;
          const payload = event.data as
            | { type: 'OAUTH_AUTH_SUCCESS'; token: string; user: AuthUser }
            | { type: 'OAUTH_AUTH_ERROR'; error: string }
            | undefined;
          if (!payload || typeof payload !== 'object') return;
          if (payload.type === 'OAUTH_AUTH_SUCCESS') {
            if (
              typeof payload.token !== 'string' ||
              !/^[a-f0-9]{64}$/i.test(payload.token) ||
              !payload.user ||
              typeof payload.user.id !== 'string' ||
              typeof payload.user.email !== 'string'
            ) {
              cleanup();
              reject(new Error('Received an invalid sign-in response from server.'));
              return;
            }
            cleanup();
            resolve({ token: payload.token, user: payload.user });
          } else if (payload.type === 'OAUTH_AUTH_ERROR') {
            cleanup();
            reject(new Error(payload.error || 'Google sign-in failed.'));
          }
        };

        const cleanup = () => {
          window.clearTimeout(timer);
          window.clearInterval(pollClosed);
          window.removeEventListener('message', onMessage);
        };

        window.addEventListener('message', onMessage);
      });

      await completeAuthenticatedSignIn(result.user, result.token);
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in unavailable.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, [completeAuthenticatedSignIn]);

  const confirmGuestMerge = useCallback(
    async (strategy: AuthMergeStrategy): Promise<boolean> => {
      if (!authUserRef.current) return false;
      setAuthLoading(true);
      setAuthError(null);
      try {
        const guestEnv = await offlineDb.getGuestSnapshot();
        const guestSnapshot = guestEnv?.snapshot ?? stateSnapshotRef.current;
        const res = await api.account.mergeGuestData({
          guestSnapshot,
          strategy,
        });
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
          snapshot: res.snapshot,
          updatedAt: res.updatedAt,
          dirtySync: false,
        });
        applySnapshotToState(res.snapshot);
        setLastSyncedAt(res.updatedAt);
        setPendingMergeSummary(null);
        pendingCloudSnapshotRef.current = null;
        return true;
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? `Merge failed — your local guest data is still intact: ${err.message}`
            : 'Merge failed — local guest data preserved.'
        );
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [applySnapshotToState]
  );

  const dismissGuestMergeAndUseCloud = useCallback(async () => {
    const cloudSnap = pendingCloudSnapshotRef.current;
    setPendingMergeSummary(null);
    pendingCloudSnapshotRef.current = null;
    if (cloudSnap && authUserRef.current) {
      applySnapshotToState(cloudSnap);
      await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
        snapshot: cloudSnap,
        updatedAt: new Date().toISOString(),
        dirtySync: false,
      });
    }
  }, [applySnapshotToState]);

  const logoutAccount = useCallback(async () => {
    setAuthLoading(true);
    try {
      if (isOnline) {
        await api.auth.logout().catch(() => {});
      }
    } finally {
      setApiAuthToken(null);
      setAuthUser(null);
      authUserRef.current = null;
      setPendingMergeSummary(null);
      pendingCloudSnapshotRef.current = null;
      await offlineDb.clearAuthSession();

      // Switch smoothly back to preserved Guest data WITHOUT erasing any local data
      const guestEnv = await offlineDb.getGuestSnapshot();
      if (guestEnv?.snapshot) {
        applySnapshotToState(guestEnv.snapshot);
      }
      setSyncStatus(isOnline ? 'synced' : 'offline_local');
      setAuthLoading(false);
    }
  }, [isOnline, applySnapshotToState]);

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      setSyncStatus('offline_local');
      return;
    }
    if (authUserRef.current) {
      await syncAccountToCloudIfSignedIn(stateSnapshotRef.current);
    } else {
      await persistSnapshotLocally(stateSnapshotRef.current, false);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');
    }
  }, [isOnline, syncAccountToCloudIfSignedIn, persistSnapshotLocally]);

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

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const enterWidgetMode = useCallback(() => {
    setIsWidgetMode(true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('widget', 'prayer');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const exitWidgetMode = useCallback((targetTool?: ToolId) => {
    setIsWidgetMode(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('widget');
      url.searchParams.delete('mode');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    if (targetTool) {
      setActiveTool(targetTool);
      setActiveTab('tools');
    }
  }, []);

  const value = useMemo<NoorContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      activeTool,
      openTool,
      selectedSurahToOpen,
      openSurah,
      prefilledAiPrompt,
      askAiWithPrompt,
      clearPrefilledAiPrompt,
      isWidgetMode,
      enterWidgetMode,
      exitWidgetMode,
      isOnline,
      syncStatus,
      lastSyncedAt,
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
      authUser,
      authConfig,
      authLoading,
      authError,
      clearAuthError,
      pendingMergeSummary,
      loginWithEmail,
      registerWithEmail,
      loginWithGooglePopup,
      logoutAccount,
      confirmGuestMerge,
      dismissGuestMergeAndUseCloud,
      syncNow,
    }),
    [
      activeTab,
      activeTool,
      openTool,
      selectedSurahToOpen,
      openSurah,
      prefilledAiPrompt,
      askAiWithPrompt,
      clearPrefilledAiPrompt,
      isWidgetMode,
      enterWidgetMode,
      exitWidgetMode,
      isOnline,
      syncStatus,
      lastSyncedAt,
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
      activeConversationId,
      chatMessages,
      startNewConversation,
      selectConversation,
      removeConversation,
      clearChat,
      quizAttempts,
      recordQuizAttempt,
      learningProgress,
      updateLearningProgress,
      authUser,
      authConfig,
      authLoading,
      authError,
      clearAuthError,
      pendingMergeSummary,
      loginWithEmail,
      registerWithEmail,
      loginWithGooglePopup,
      logoutAccount,
      confirmGuestMerge,
      dismissGuestMergeAndUseCloud,
      syncNow,
    ]
  );

  return <NoorContext.Provider value={value}>{children}</NoorContext.Provider>;
}

export function useNoor() {
  const ctx = useContext(NoorContext);
  if (!ctx) {
    throw new Error('useNoor must be used within NoorProvider');
  }
  return ctx;
}

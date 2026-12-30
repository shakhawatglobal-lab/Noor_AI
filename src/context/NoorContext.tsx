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
import {
  APP_ANNOUNCEMENTS,
} from '../data/appUpdates';
import { SURAHS_META } from '../data/surahs';
import { VERIFIED_TASBIH_PRESETS } from '../data/tasbihPresets';
import { api, ApiError, getApiOrigin, setApiAuthToken } from '../services/api';
import { adhanPlayer, type AdhanPlayerState } from '../services/adhanPlayer';
import { scheduleAyatOfTheDayReminders } from '../services/ayatReminderService';
import {
  checkLocationPermission,
  getDeviceCoordinates,
  hasMeaningfulLocationChange,
  isUnresolvedLocationName,
  resolveLocalTimezoneForCoords,
  reverseGeocodeCoordinates,
  watchLocationPermissionChange,
} from '../services/locationService';
import { offlineDb } from '../services/offlineDb';
import {
  checkAndSyncLiveContent,
  seedBundledCoreSurahsOffline,
} from '../services/offlineQuran';
import {
  getNotificationPermissionState,
  getRealNotificationPermissionState,
  schedulePrayerNotifications,
  type BrowserNotificationSupport,
} from '../services/prayerNotifications';
import { scheduleRamadanNotifications } from '../services/ramadanNotifications';
import { subscribeRamadanSettings } from '../services/ramadanStorage';
import {
  DEFAULT_CLIENT_DUA_REMINDERS,
  disableWebPushNotifications,
  enableWebPushNotifications,
  fetchPushNotificationStatus,
  getPushPlatformDiagnostics,
  sendTestPushOrLocalNotification,
  syncWebPushScheduleToServer,
  type PushPlatformDiagnostics,
  type PushSubscriptionStatusView,
} from '../services/pushNotifications';
import { useOnlineStatus, verifyOnlineConnectivity } from '../services/pwa';
import { primeQiblaCompassPermissionFromGesture } from '../services/qiblaCompass';
import type {
  AIChatMessage,
  AIConversation,
  AdhanSettings,
  AnnouncementDeferralRecord,
  AnnouncementTargetRoute,
  AnnouncementUserRecord,
  AppAnnouncement,
  AppFeatureKey,
  AppLanguage,
  AppRuntimeConfig,
  AppThemeId,
  AuthConfigResponse,
  AuthMergeStrategy,
  AuthUser,
  BookmarkItem,
  FavoriteItem,
  GuestMergeSummary,
  LearningProgressState,
  LocationDetectionStatus,
  LocationPermissionState,
  MainTab,
  ObligatoryPrayerKey,
  PrayerLogDay,
  PrayerTimesResponse,
  QuizAttempt,
  QuranSubView,
  ReadingProgress,
  SettingsDeepLinkSection,
  SyncStatusMode,
  TasbihItem,
  ToolId,
  UserAccountSnapshot,
  UserLocation,
  UserPreferences,
} from '../types/noor';
import {
  CONFIG_DEFAULT_THEME_STORAGE_KEY,
  CONFIG_REV_STORAGE_KEY,
  DEFAULT_APP_RUNTIME_CONFIG,
  USER_THEME_OVERRIDE_REV_STORAGE_KEY,
  isFeatureEnabledInConfig,
  isToolEnabledInConfig,
  normalizeAppRuntimeConfig,
  resolveConfigPreferencesPatch,
  resolveEffectiveAppTheme,
  resolveRemoteDefaultAdhanPatch,
  writeCachedBrandingSnapshot,
  type ConfigSyncState,
} from '../utils/appConfig';
import { DEFAULT_APP_THEME, normalizeAppTheme } from '../utils/appTheme';

function readConfigSyncState(): ConfigSyncState {
  const empty: ConfigSyncState = {
    lastAppliedRev: 0,
    lastAppliedDefaultTheme: null,
    userThemeOverrideRev: 0,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return empty;
  }
  try {
    const revRaw = Number(window.localStorage.getItem(CONFIG_REV_STORAGE_KEY) || '0');
    const overrideRaw = Number(
      window.localStorage.getItem(USER_THEME_OVERRIDE_REV_STORAGE_KEY) || '0'
    );
    const themeRaw = window.localStorage.getItem(CONFIG_DEFAULT_THEME_STORAGE_KEY);
    return {
      lastAppliedRev: Number.isFinite(revRaw) && revRaw > 0 ? Math.floor(revRaw) : 0,
      lastAppliedDefaultTheme:
        themeRaw === 'classic' || themeRaw === 'premium-3d' ? themeRaw : null,
      userThemeOverrideRev:
        Number.isFinite(overrideRaw) && overrideRaw > 0 ? Math.floor(overrideRaw) : 0,
    };
  } catch {
    return empty;
  }
}

function writeConfigSyncState(next: {
  lastAppliedRev?: number;
  lastAppliedDefaultTheme?: AppThemeId;
  clearUserThemeOverride?: boolean;
  userThemeOverrideRev?: number;
}): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (typeof next.lastAppliedRev === 'number' && next.lastAppliedRev > 0) {
      window.localStorage.setItem(CONFIG_REV_STORAGE_KEY, String(Math.floor(next.lastAppliedRev)));
    }
    if (next.lastAppliedDefaultTheme) {
      window.localStorage.setItem(
        CONFIG_DEFAULT_THEME_STORAGE_KEY,
        next.lastAppliedDefaultTheme
      );
    }
    if (next.clearUserThemeOverride) {
      window.localStorage.removeItem(USER_THEME_OVERRIDE_REV_STORAGE_KEY);
    } else if (typeof next.userThemeOverrideRev === 'number' && next.userThemeOverrideRev > 0) {
      window.localStorage.setItem(
        USER_THEME_OVERRIDE_REV_STORAGE_KEY,
        String(Math.floor(next.userThemeOverrideRev))
      );
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}
import {
  buildGuestBackupPayload,
  mergeAuxiliaryBackupData,
  mergeGuestBackupIntoSnapshot,
  type GuestBackupMergeStats,
  type QalbGuestBackupPayload,
} from '../utils/guestBackup';
import { navigateToInstallCenter } from '../utils/installRoute';
import {
  createDefaultLearningProgress,
  normalizeLearningProgress,
} from '../utils/learningEngine';
import { calculatePrayerTimesOffline } from '../utils/offlinePrayers';
import { resolveEffectivePrayerSettings } from '../utils/prayerMethodResolver';
import {
  QALB_REBRANDING_ANNOUNCEMENT_ID,
  applyAnnouncementAction,
  getUnreadAnnouncementsCount,
  hasSeenQalbRebrandingAnnouncement,
  markAllAnnouncementsSeenInMap,
  markQalbRebrandingAnnouncementSeen,
  normalizeAnnouncementDeferrals,
  normalizeAnnouncementStates,
  selectNextPopupAnnouncement,
} from '../utils/updateTracker';
import {
  isValidSafeAvatarSrc,
  validateProfileDisplayName,
} from '../utils/profileImage';
import { buildPrayerWidgetPayload } from '../utils/prayerWidgetContract';
import {
  isRunningInNativeContainer,
  parseQalbDeepLink,
  subscribeNativeWidgetDeepLinks,
  syncPrayerWidgetSnapshot,
} from '../services/nativeWidgetBridge';
import {
  clearPendingNativeOAuth,
  formatNativeOAuthErrorMessage,
  generatePkcePair,
  loadPendingNativeOAuth,
  openNativeOAuthBrowser,
  savePendingNativeOAuth,
  subscribeNativeOAuthCallbacks,
  type ParsedNativeOAuthCallback,
} from '../services/nativeOAuth';

type DeepLinkDuaCategory = 'Morning' | 'Evening' | 'Sleep';

const VALID_TABS = new Set<MainTab>([
  'home',
  'quran',
  'assistant',
  'tools',
  'profile',
  'settings',
]);
const VALID_TOOLS = new Set<ToolId>([
  'overview',
  'prayer-times',
  'qibla',
  'nearby-mosques',
  'dua',
  'hadith',
  'tasbih',
  'quiz',
  'zakat',
  'calendar',
]);

const VALID_SETTINGS_SECTIONS = new Set<SettingsDeepLinkSection>([
  'appearance',
  'language',
  'location',
  'hijri',
  'audio',
  'notifications',
  'quran',
  'quran-style',
  'quran-translation',
  'quran-pronunciation',
  'learning',
  'account',
  'storage',
  'whats-new',
  'about',
  'privacy',
  'terms',
  'help',
]);

function getInitialDeepLinkState(): {
  tab: MainTab;
  tool: ToolId;
  duaCategory: DeepLinkDuaCategory | null;
  settingsSection: SettingsDeepLinkSection | null;
  surahNumber: number | null;
  ayahNumber: number | null;
} {
  if (typeof window === 'undefined') {
    return {
      tab: 'home',
      tool: 'overview',
      duaCategory: null,
      settingsSection: null,
      surahNumber: null,
      ayahNumber: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab') as MainTab | null;
  const rawTool = params.get('tool') as ToolId | null;
  const rawCategory = params.get('category');
  const rawSection = params.get('section') as SettingsDeepLinkSection | null;
  const rawWidgetLink = parseQalbDeepLink(
    params.get('deepLink') ?? window.location.href
  );

  const rawSurahNum = Number(params.get('surah') ?? rawWidgetLink?.surahNumber ?? 0);
  const surahMeta =
    Number.isInteger(rawSurahNum) && rawSurahNum >= 1 && rawSurahNum <= 114
      ? SURAHS_META.find((s) => s.number === rawSurahNum)
      : undefined;
  const surahNumber = surahMeta ? surahMeta.number : null;

  const rawAyahNum = Number(params.get('ayah') ?? rawWidgetLink?.ayahNumber ?? 0);
  const ayahNumber =
    surahMeta && Number.isInteger(rawAyahNum) && rawAyahNum >= 1 && rawAyahNum <= surahMeta.ayahCount
      ? rawAyahNum
      : null;

  const tool: ToolId =
    rawTool && VALID_TOOLS.has(rawTool)
      ? rawTool
      : rawWidgetLink?.tool && VALID_TOOLS.has(rawWidgetLink.tool)
        ? rawWidgetLink.tool
        : 'overview';
  const tab: MainTab =
    rawTab && VALID_TABS.has(rawTab)
      ? rawTab
      : surahNumber !== null
        ? 'quran'
        : rawTool && VALID_TOOLS.has(rawTool)
          ? 'tools'
          : rawWidgetLink?.tab && VALID_TABS.has(rawWidgetLink.tab)
            ? rawWidgetLink.tab
            : 'home';
  const duaCategory: DeepLinkDuaCategory | null =
    rawCategory === 'Morning' || rawCategory === 'Evening' || rawCategory === 'Sleep'
      ? rawCategory
      : null;
  const settingsSection: SettingsDeepLinkSection | null =
    rawSection && VALID_SETTINGS_SECTIONS.has(rawSection) ? rawSection : null;
  return { tab, tool, duaCategory, settingsSection, surahNumber, ayahNumber };
}

function getAnnouncementSessionStorageKey(scope: string): string {
  return `noor_wn_session_deferred:${scope || 'guest'}`;
}

function readSessionDeferredIds(scope: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(getAnnouncementSessionStorageKey(scope));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeSessionDeferredId(scope: string, announcementId: string): Set<string> {
  const next = readSessionDeferredIds(scope);
  next.add(announcementId);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(
        getAnnouncementSessionStorageKey(scope),
        JSON.stringify(Array.from(next))
      );
    } catch {
      // ignore storage quota
    }
  }
  return next;
}

const FALLBACK_PREFS: UserPreferences = {
  language: 'en',
  theme: 'dark',
  appTheme: DEFAULT_APP_THEME,
  appThemeIsCustom: false,
  heroAnimationEnabled: true,
  location: {
    city: 'Dhaka',
    country: 'Bangladesh',
    latitude: 23.8103,
    longitude: 90.4125,
    timezone: 'Asia/Dhaka',
    source: 'preset',
  },
  locationAutoMode: true,
  calculationMethod: 'Karachi',
  calculationMethodAutoMode: true,
  madhab: 'Hanafi',
  madhabAutoMode: true,
  notifications: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
    islamicEvents: true,
    browserEnabled: false,
    prePrayerReminderEnabled: true,
    exactPrayerTimeEnabled: true,
    duaReminders: {
      morning: { ...DEFAULT_CLIENT_DUA_REMINDERS.morning },
      evening: { ...DEFAULT_CLIENT_DUA_REMINDERS.evening },
      night: { ...DEFAULT_CLIENT_DUA_REMINDERS.night },
    },
    adhanAudio: 'chime',
  },
  adhanSettings: createDefaultAdhanSettings(),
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
  quranReadingMode: 'verse',
  mushafTranslationMode: 'bn',
  arabicStyle: 'nurani',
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
  const rawNotifs = raw?.notifications;
  const rawDua = rawNotifs?.duaReminders;
  const notifications: UserPreferences['notifications'] = {
    ...FALLBACK_PREFS.notifications,
    ...(rawNotifs ?? {}),
    prePrayerReminderEnabled:
      typeof rawNotifs?.prePrayerReminderEnabled === 'boolean'
        ? rawNotifs.prePrayerReminderEnabled
        : true,
    exactPrayerTimeEnabled:
      typeof rawNotifs?.exactPrayerTimeEnabled === 'boolean'
        ? rawNotifs.exactPrayerTimeEnabled
        : true,
    duaReminders: {
      morning: {
        enabled: rawDua?.morning?.enabled ?? true,
        time: rawDua?.morning?.time || '07:00',
      },
      evening: {
        enabled: rawDua?.evening?.enabled ?? true,
        time: rawDua?.evening?.time || '17:00',
      },
      night: {
        enabled: rawDua?.night?.enabled ?? true,
        time: rawDua?.night?.time || '21:00',
      },
    },
  };
  const mergedLocation: UserLocation = {
    ...FALLBACK_PREFS.location,
    ...(raw?.location ?? {}),
  };
  const effectivePrayer = resolveEffectivePrayerSettings(
    {
      location: mergedLocation,
      calculationMethod: raw?.calculationMethod ?? FALLBACK_PREFS.calculationMethod,
      calculationMethodAutoMode: raw?.calculationMethodAutoMode,
      madhab: raw?.madhab ?? FALLBACK_PREFS.madhab,
      madhabAutoMode: raw?.madhabAutoMode,
    },
    mergedLocation
  );
  const rawAppTheme = raw?.appTheme;
  const hasExplicitRawTheme = rawAppTheme === 'classic' || rawAppTheme === 'premium-3d';
  const resolvedAppThemeIsCustom =
    typeof raw?.appThemeIsCustom === 'boolean'
      ? raw.appThemeIsCustom
      : hasExplicitRawTheme
        ? true
        : false;
  return {
    ...FALLBACK_PREFS,
    ...(raw ?? {}),
    appTheme: hasExplicitRawTheme ? rawAppTheme : DEFAULT_APP_THEME,
    appThemeIsCustom: resolvedAppThemeIsCustom,
    heroAnimationEnabled: raw?.heroAnimationEnabled !== false,
    locationAutoMode: raw?.locationAutoMode !== false,
    quranReadingMode: raw?.quranReadingMode === 'mushaf' ? 'mushaf' : 'verse',
    mushafTranslationMode:
      raw?.mushafTranslationMode === 'en' ||
      raw?.mushafTranslationMode === 'both' ||
      raw?.mushafTranslationMode === 'none'
        ? raw.mushafTranslationMode
        : 'bn',
    arabicStyle: raw?.arabicStyle === 'standard' ? 'standard' : 'nurani',
    quranShowArabic: typeof raw?.quranShowArabic === 'boolean' ? raw.quranShowArabic : true,
    quranShowBengali: typeof raw?.quranShowBengali === 'boolean' ? raw.quranShowBengali : true,
    quranShowEnglish: typeof raw?.quranShowEnglish === 'boolean' ? raw.quranShowEnglish : false,
    quranShowBengaliTranslit:
      typeof raw?.quranShowBengaliTranslit === 'boolean' ? raw.quranShowBengaliTranslit : true,
    quranShowEnglishTranslit:
      typeof raw?.quranShowEnglishTranslit === 'boolean' ? raw.quranShowEnglishTranslit : false,
    location: mergedLocation,
    calculationMethod: effectivePrayer.calculationMethod,
    calculationMethodAutoMode: effectivePrayer.calculationMethodAutoMode,
    madhab: effectivePrayer.madhab,
    madhabAutoMode: effectivePrayer.madhabAutoMode,
    notifications,
    adhanSettings: normalizeAdhanSettings(raw?.adhanSettings, notifications),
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

export interface AIQueuedJob {
  id: string;
  conversationId: string;
  question: string;
  language: AppLanguage | 'auto';
  createdAt: string;
}

export interface AIActiveRequestState {
  requestId: string;
  conversationId: string;
  question: string;
  language: AppLanguage | 'auto';
  streamContent: string;
  streamExplanation: string;
  statusText: string;
  createdAt: string;
}

export interface AIFailedPrompt {
  id: string;
  conversationId: string;
  question: string;
  language: AppLanguage | 'auto';
  error: string;
  retryable: boolean;
  retryAfterSec?: number;
  createdAt: string;
}

export interface OnboardingNotificationOutcome {
  permission: BrowserNotificationSupport;
  subscribedToServer: boolean;
  reason?: string;
  status?: PushSubscriptionStatusView;
}

interface NoorContextValue {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  activeTool: ToolId;
  openTool: (tool: ToolId) => void;
  quranSubView: QuranSubView;
  setQuranSubView: React.Dispatch<React.SetStateAction<QuranSubView>>;
  openNobleQuran: () => void;
  openPrintedQuran: () => void;
  selectedSurahToOpen: number | null;
  openSurah: (surahNumber: number) => void;
  requestedAyahToOpen: { surahNumber: number; ayahNumber: number; token: number } | null;
  openSurahAyah: (surahNumber: number, ayahNumber?: number | null) => void;
  clearRequestedAyahToOpen: () => void;
  prefilledAiPrompt: string;
  askAiWithPrompt: (prompt: string) => void;
  clearPrefilledAiPrompt: () => void;

  isOnline: boolean;
  syncStatus: SyncStatusMode;
  lastSyncedAt: string | null;

  loadingState: boolean;
  stateError: string | null;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  toggleTheme: () => void;
  setAppTheme: (themeId: AppThemeId) => Promise<void>;
  toggleAppTheme: () => void;

  prayerTimes: PrayerTimesResponse | null;
  prayerLoading: boolean;
  prayerError: string | null;
  refreshPrayerTimes: () => Promise<void>;

  locationPermission: LocationPermissionState;
  locationStatus: LocationDetectionStatus;
  locationStatusMessage: string | null;
  locationIsOutdated: boolean;
  locationLastUpdatedAt: string | null;
  refreshAutoLocation: (options?: { userInitiated?: boolean }) => Promise<void>;

  notificationPermission: BrowserNotificationSupport;
  scheduledNotificationCount: number;
  scheduledAdhanCount: number;
  enableBrowserNotifications: () => Promise<BrowserNotificationSupport>;
  enableNotificationsFromOnboarding: () => Promise<OnboardingNotificationOutcome>;
  openNotificationSettings: () => void;
  pushPlatform: PushPlatformDiagnostics;
  pushStatus: PushSubscriptionStatusView | null;
  pushLoading: boolean;
  pushMessage: string | null;
  refreshPushStatus: () => Promise<void>;
  enableWebPush: () => Promise<void>;
  disableWebPush: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  requestedDuaCategory: DeepLinkDuaCategory | null;
  clearRequestedDuaCategory: () => void;
  requestedSettingsSection: SettingsDeepLinkSection | null;
  clearRequestedSettingsSection: () => void;
  openSettingsSection: (section: SettingsDeepLinkSection) => void;
  openWhatsNewCenter: () => void;
  adhanPlayerState: AdhanPlayerState;
  updateAdhanSettings: (patch: Partial<AdhanSettings>) => Promise<void>;

  // Smart App Update & What's New System
  announcementStates: Record<string, AnnouncementUserRecord>;
  announcementDeferrals: Record<string, AnnouncementDeferralRecord>;
  unreadAnnouncementsCount: number;
  pendingPopupAnnouncement: AppAnnouncement | null;
  activeWalkthrough: { announcement: AppAnnouncement; stepIndex: number } | null;
  exploreWhatsNewAnnouncement: (
    announcement: AppAnnouncement,
    options?: { fromPopup?: boolean }
  ) => Promise<void>;
  skipWhatsNewAnnouncement: (announcementId: string) => Promise<void>;
  deferWhatsNewAnnouncement: (announcementId: string) => Promise<void>;
  markAllAnnouncementsSeen: () => Promise<void>;
  advanceWalkthroughStep: () => void;
  finishWalkthrough: () => void;
  navigateAnnouncementRoute: (route: AnnouncementTargetRoute) => void;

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
  aiQueuesByConv: Record<string, AIQueuedJob[]>;
  aiActiveByConv: Record<string, AIActiveRequestState>;
  aiFailedByConv: Record<string, AIFailedPrompt[]>;
  enqueueAiQuestion: (params: {
    question: string;
    language: AppLanguage | 'auto';
    conversationId?: string;
  }) => void;
  retryFailedAiQuestion: (conversationId: string, failedId: string) => void;
  dismissFailedAiQuestion: (conversationId: string, failedId: string) => void;
  cancelAiRequest: (conversationId: string) => void;
  startNewConversation: () => Promise<string>;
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
  deleteAccount: (params: {
    confirm: 'DELETE';
    currentPassword?: string;
    confirmEmail?: string;
  }) => Promise<{ ok: boolean; error?: string; code?: string }>;
  confirmGuestMerge: (strategy: AuthMergeStrategy) => Promise<boolean>;
  dismissGuestMergeAndUseCloud: () => Promise<void>;
  syncNow: () => Promise<void>;

  // Profile Management (Guest & Signed-in)
  profileDisplayName: string;
  hasCustomProfileName: boolean;
  profileAvatarUrl: string | null;
  updateUserProfile: (params: {
    displayName: string;
    avatarDataUrl?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Dynamic Runtime Config & Hidden Server-Verified Admin Control Panel
  appConfig: AppRuntimeConfig;
  isFeatureEnabled: (feature: AppFeatureKey) => boolean;
  isToolEnabled: (tool: ToolId) => boolean;
  adminPanelOpen: boolean;
  openAdminControlPanel: () => void;
  closeAdminControlPanel: () => void;
  applyPublishedAppConfig: (nextConfig: AppRuntimeConfig) => Promise<void>;
  refreshPublicConfig: () => Promise<void>;
  claimInitialAdmin: (params: {
    email: string;
    name?: string;
    password: string;
  }) => Promise<boolean>;
  isOperationsBannerVisible: boolean;
  dismissOperationsBanner: () => void;
  exportGuestBackup: () => Promise<QalbGuestBackupPayload>;
  importAndMergeGuestBackup: (
    payload: QalbGuestBackupPayload,
    options?: { applyPreferences?: boolean }
  ) => Promise<GuestBackupMergeStats>;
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

  const initialDeepLink = useMemo(() => getInitialDeepLinkState(), []);
  const [activeTab, setActiveTab] = useState<MainTab>(() => initialDeepLink.tab);
  const [activeTool, setActiveTool] = useState<ToolId>(() => initialDeepLink.tool);
  const [requestedDuaCategory, setRequestedDuaCategory] = useState<DeepLinkDuaCategory | null>(
    () => initialDeepLink.duaCategory
  );
  const [requestedSettingsSection, setRequestedSettingsSection] =
    useState<SettingsDeepLinkSection | null>(() => initialDeepLink.settingsSection);
  const [quranSubView, setQuranSubView] = useState<QuranSubView>('digital');
  const [selectedSurahToOpen, setSelectedSurahToOpen] = useState<number | null>(
    () => initialDeepLink.surahNumber
  );
  const [requestedAyahToOpen, setRequestedAyahToOpen] = useState<{
    surahNumber: number;
    ayahNumber: number;
    token: number;
  } | null>(() =>
    initialDeepLink.surahNumber && initialDeepLink.ayahNumber
      ? {
          surahNumber: initialDeepLink.surahNumber,
          ayahNumber: initialDeepLink.ayahNumber,
          token: 1,
        }
      : null
  );
  const ayahOpenTokenRef = useRef<number>(1);
  const [prefilledAiPrompt, setPrefilledAiPrompt] = useState('');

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
  const [qalbRebrandingSeen, setQalbRebrandingSeen] = useState<boolean>(() =>
    hasSeenQalbRebrandingAnnouncement()
  );
  const [conversations, setConversations] = useState<AIConversation[]>([
    {
      id: 'conv-default',
      title: 'QALB Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [activeConversationId, setActiveConversationId] = useState<string>('conv-default');
  const activeConversationIdRef = useRef<string>('conv-default');
  const [chatMessages, setChatMessages] = useState<AIChatMessage[]>([
    OFFLINE_WELCOME_MESSAGE,
  ]);
  const conversationCacheRef = useRef<Record<string, AIChatMessage[]>>({});
  const selectNonceRef = useRef<number>(0);

  const [aiQueuesByConv, setAiQueuesByConv] = useState<Record<string, AIQueuedJob[]>>({});
  const [aiActiveByConv, setAiActiveByConv] = useState<Record<string, AIActiveRequestState>>({});
  const [aiFailedByConv, setAiFailedByConv] = useState<Record<string, AIFailedPrompt[]>>({});
  const queuesByConvRef = useRef<Record<string, AIQueuedJob[]>>({});
  const failedByConvRef = useRef<Record<string, AIFailedPrompt[]>>({});
  const runningConvSetRef = useRef<Set<string>>(new Set());
  const abortControllersByConvRef = useRef<Record<string, AbortController>>({});
  const lastSubmittedRef = useRef<Record<string, { text: string; at: number }>>({});

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);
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

  const [locationPermission, setLocationPermission] =
    useState<LocationPermissionState>('unknown');
  const [locationStatus, setLocationStatus] = useState<LocationDetectionStatus>('idle');
  const [locationStatusMessage, setLocationStatusMessage] = useState<string | null>(null);
  const [locationIsOutdated, setLocationIsOutdated] = useState(false);
  const [locationLastUpdatedAt, setLocationLastUpdatedAt] = useState<string | null>(null);
  const locationInFlightRef = useRef<Promise<void> | null>(null);
  const lastGpsFallbackRef = useRef<UserLocation | null>(null);

  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationSupport>(() => getNotificationPermissionState());
  const [scheduledNotificationCount, setScheduledNotificationCount] = useState(0);
  const [scheduledAdhanCount, setScheduledAdhanCount] = useState(0);
  const [pushPlatform, setPushPlatform] = useState<PushPlatformDiagnostics>(() =>
    getPushPlatformDiagnostics()
  );
  const [pushStatus, setPushStatus] = useState<PushSubscriptionStatusView | null>(null);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [adhanPlayerState, setAdhanPlayerState] = useState<AdhanPlayerState>(() =>
    adhanPlayer.getState()
  );

  // Optional Account State
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const authUserRef = useRef<AuthUser | null>(null);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingMergeSummary, setPendingMergeSummary] =
    useState<GuestMergeSummary | null>(null);
  const pendingCloudSnapshotRef = useRef<UserAccountSnapshot | null>(null);

  // Dynamic App Config & Hidden Admin Panel State
  const [appConfig, setAppConfig] = useState<AppRuntimeConfig>(DEFAULT_APP_RUNTIME_CONFIG);
  const appConfigRef = useRef<AppRuntimeConfig>(DEFAULT_APP_RUNTIME_CONFIG);
  const lastConfigRefreshAtRef = useRef<number>(0);
  const configRefreshInFlightRef = useRef<Promise<void> | null>(null);
  const refreshPublicConfigIfDueRef = useRef<() => void>(() => {});
  const activeTabRef = useRef<MainTab>(activeTab);
  const activeToolRef = useRef<ToolId>(activeTool);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);
  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem('qalb_dismissed_banner_id')
        : null;
    } catch {
      return null;
    }
  });

  const [announcementStates, setAnnouncementStates] = useState<
    Record<string, AnnouncementUserRecord>
  >({});
  const announcementStatesRef = useRef<Record<string, AnnouncementUserRecord>>({});
  const [announcementDeferrals, setAnnouncementDeferrals] = useState<
    Record<string, AnnouncementDeferralRecord>
  >({});
  const announcementDeferralsRef = useRef<Record<string, AnnouncementDeferralRecord>>({});
  const [sessionDeferredIds, setSessionDeferredIds] = useState<Set<string>>(() =>
    readSessionDeferredIds('guest')
  );
  const [sessionPopupSettled, setSessionPopupSettled] = useState<boolean>(false);
  const [activeWalkthrough, setActiveWalkthrough] = useState<{
    announcement: AppAnnouncement;
    stepIndex: number;
  } | null>(null);

  const stateSnapshotRef = useRef<UserAccountSnapshot>({
    preferences: FALLBACK_PREFS,
    bookmarks: [],
    favorites: [],
    readingProgress: DEFAULT_READING_PROGRESS,
    prayerLogs: {},
    tasbih: DEFAULT_TASBIH_LOCAL,
    quizAttempts: [],
    learningProgress: createDefaultLearningProgress(),
    announcementStates: {},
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
      announcementStates,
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
    announcementStates,
  ]);

  useEffect(() => {
    authUserRef.current = authUser;
    const scope = authUser ? `user:${authUser.id}` : 'guest';
    setSessionDeferredIds(readSessionDeferredIds(scope));
    let active = true;
    void offlineDb.getAnnouncementDeferrals(scope).then((stored) => {
      if (!active) return;
      const norm = normalizeAnnouncementDeferrals(stored);
      announcementDeferralsRef.current = norm;
      setAnnouncementDeferrals(norm);
    });
    return () => {
      active = false;
    };
  }, [authUser]);

  useEffect(() => {
    return adhanPlayer.subscribe(setAdhanPlayerState);
  }, []);

  // Sync Tailwind dark class, lang, RTL direction, app theme & global Arabic script style on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = preferences.language;
    root.dir = preferences.language === 'ar' ? 'rtl' : 'ltr';
    root.dataset.arabicStyle = preferences.arabicStyle === 'standard' ? 'standard' : 'nurani';
    root.dataset.appTheme = normalizeAppTheme(preferences.appTheme);
  }, [preferences.theme, preferences.language, preferences.arabicStyle, preferences.appTheme]);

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
      const normAnnouncements = normalizeAnnouncementStates(snapshot.announcementStates);
      announcementStatesRef.current = normAnnouncements;
      setAnnouncementStates(normAnnouncements);
      stateSnapshotRef.current = {
        ...stateSnapshotRef.current,
        ...snapshot,
        preferences: nextPrefs,
        tasbih: nextTasbih,
        learningProgress: normLearning,
        announcementStates: normAnnouncements,
      };
      if (nextPrefs.location.updatedAt) {
        setLocationLastUpdatedAt(nextPrefs.location.updatedAt);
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

  const exportGuestBackup = useCallback(async (): Promise<QalbGuestBackupPayload> => {
    return buildGuestBackupPayload(stateSnapshotRef.current);
  }, []);

  const syncAccountToCloudIfSignedIn = useCallback(
    async (snapshot: UserAccountSnapshot) => {
      if (!authUserRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const reachable = await verifyOnlineConnectivity();
        if (!reachable) {
          setSyncStatus('offline_local');
          await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
            snapshot,
            updatedAt: new Date().toISOString(),
            dirtySync: true,
          });
          return;
        }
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
      } catch (err) {
        const isOfflineNet =
          err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
        setSyncStatus(isOfflineNet ? 'offline_local' : 'sync_error');
        await offlineDb.saveAccountSnapshot(authUserRef.current.id, {
          snapshot,
          updatedAt: new Date().toISOString(),
          dirtySync: true,
        });
      }
    },
    []
  );

  const importAndMergeGuestBackup = useCallback(
    async (
      payload: QalbGuestBackupPayload,
      options?: { applyPreferences?: boolean }
    ): Promise<GuestBackupMergeStats> => {
      const applyPreferences = options?.applyPreferences ?? false;
      const { mergedSnapshot, partialStats } = mergeGuestBackupIntoSnapshot(
        stateSnapshotRef.current,
        payload,
        { applyPreferences }
      );
      applySnapshotToState(mergedSnapshot);
      await persistSnapshotLocally(mergedSnapshot, Boolean(authUserRef.current));
      const auxStats = await mergeAuxiliaryBackupData(payload, { applyPreferences });
      if (authUserRef.current) {
        void syncAccountToCloudIfSignedIn(mergedSnapshot);
      }
      return {
        ...partialStats,
        ...auxStats,
      };
    },
    [applySnapshotToState, persistSnapshotLocally, syncAccountToCloudIfSignedIn]
  );

  // Offline-First Instant Hydration + Silent Online Sync
  useEffect(() => {
    let mounted = true;
    (async () => {
      // Phase A: Immediate local hydration from IndexedDB (0 network blocking)
      const [storedSession, storedGuest, storedLastGps, storedConfig] = await Promise.all([
        offlineDb.getAuthSession(),
        offlineDb.getGuestSnapshot(),
        offlineDb.getLastGpsLocation(),
        offlineDb.getAppConfig(),
      ]);

      if (!mounted) return;
      const hydratedConfig = normalizeAppRuntimeConfig(storedConfig ?? DEFAULT_APP_RUNTIME_CONFIG);
      appConfigRef.current = hydratedConfig;
      setAppConfig(hydratedConfig);
      if (storedConfig) {
        writeCachedBrandingSnapshot(hydratedConfig);
      }

      if (storedLastGps && Number.isFinite(storedLastGps.latitude) && Number.isFinite(storedLastGps.longitude)) {
        lastGpsFallbackRef.current = storedLastGps;
      }

      const configSyncStateA = readConfigSyncState();
      const hasCachedServerConfig = Boolean(storedConfig);

      const withHydratedGpsFallback = (snap: UserAccountSnapshot): UserAccountSnapshot => {
        const sanitized = sanitizePreferences(snap.preferences);
        const configPatchA = hasCachedServerConfig
          ? resolveConfigPreferencesPatch(hydratedConfig, sanitized, configSyncStateA).patch
          : {};
        const resolvedAppTheme = resolveEffectiveAppTheme(
          configPatchA.appTheme ?? sanitized.appTheme,
          hydratedConfig
        );
        const adhanPatchA = hasCachedServerConfig
          ? resolveRemoteDefaultAdhanPatch(hydratedConfig, sanitized.adhanSettings)
          : null;
        const basePrefs: UserPreferences = {
          ...sanitized,
          ...configPatchA,
          appTheme: resolvedAppTheme,
          ...(adhanPatchA
            ? {
                adhanSettings: normalizeAdhanSettings(
                  { ...sanitized.adhanSettings, ...adhanPatchA },
                  sanitized.notifications
                ),
              }
            : {}),
        };
        if (
          basePrefs.locationAutoMode !== false &&
          basePrefs.location.source === 'preset' &&
          lastGpsFallbackRef.current
        ) {
          const gpsLoc = lastGpsFallbackRef.current;
          const effective = resolveEffectivePrayerSettings(basePrefs, gpsLoc);
          return {
            ...snap,
            preferences: {
              ...basePrefs,
              location: gpsLoc,
              calculationMethod: effective.calculationMethod,
              calculationMethodAutoMode: effective.calculationMethodAutoMode,
              madhab: effective.madhab,
              madhabAutoMode: effective.madhabAutoMode,
            },
          };
        }
        return {
          ...snap,
          preferences: basePrefs,
        };
      };

      const storedAvatarScope = storedSession?.user
        ? `user:${storedSession.user.id}`
        : 'guest';
      const storedAvatar = await offlineDb.getProfileAvatar(storedAvatarScope);
      if (!mounted) return;

      if (storedSession?.token && storedSession?.user) {
        setApiAuthToken(storedSession.token);
        setAuthUser(storedSession.user);
        authUserRef.current = storedSession.user;
        const accountEnv = await offlineDb.getAccountSnapshot(storedSession.user.id);
        const initialAccountSnap = accountEnv?.snapshot;
        const avatarWasRemoved = Boolean(
          initialAccountSnap?.preferences?.profile?.avatarRemoved
        );
        const resolvedAvatar =
          storedAvatar && isValidSafeAvatarSrc(storedAvatar)
            ? storedAvatar
            : !avatarWasRemoved && isValidSafeAvatarSrc(storedSession.user.avatarUrl)
              ? storedSession.user.avatarUrl
              : null;
        setProfileAvatarUrl(resolvedAvatar);

        if (initialAccountSnap) {
          applySnapshotToState(withHydratedGpsFallback(initialAccountSnap));
          setLastSyncedAt(accountEnv.updatedAt);
        } else if (storedGuest?.snapshot) {
          applySnapshotToState(withHydratedGpsFallback(storedGuest.snapshot));
        } else {
          applySnapshotToState({
            ...stateSnapshotRef.current,
            preferences: sanitizePreferences({
              ...FALLBACK_PREFS,
              appTheme: resolveEffectiveAppTheme(hydratedConfig.themes.defaultTheme, hydratedConfig),
              appThemeIsCustom: false,
              theme: hydratedConfig.themes.defaultColorMode,
              language: hydratedConfig.themes.defaultLanguage,
              location: lastGpsFallbackRef.current ?? FALLBACK_PREFS.location,
            }),
          });
        }
      } else {
        setProfileAvatarUrl(
          storedAvatar && isValidSafeAvatarSrc(storedAvatar) ? storedAvatar : null
        );
        if (storedGuest?.snapshot) {
          applySnapshotToState(withHydratedGpsFallback(storedGuest.snapshot));
        } else {
          applySnapshotToState({
            ...stateSnapshotRef.current,
            preferences: sanitizePreferences({
              ...FALLBACK_PREFS,
              appTheme: resolveEffectiveAppTheme(hydratedConfig.themes.defaultTheme, hydratedConfig),
              appThemeIsCustom: false,
              theme: hydratedConfig.themes.defaultColorMode,
              language: hydratedConfig.themes.defaultLanguage,
              location: lastGpsFallbackRef.current ?? FALLBACK_PREFS.location,
            }),
          });
        }
      }

      // Immediately release loading lock so UI opens instantaneously offline or online
      setLoadingState(false);

      // Warm pre-bundled offline core Surahs in background
      void seedBundledCoreSurahsOffline();

      // Phase B: Silent online reconciliation (verify actual reachability rather than trusting stale navigator.onLine)
      const reachable = await verifyOnlineConnectivity();
      if (!mounted) return;
      if (!reachable) {
        setSyncStatus('offline_local');
        return;
      }

      let pendingConfigPrefsPatch: Partial<UserPreferences> = {};
      let freshServerConfig: AppRuntimeConfig | null = null;
      try {
        const [cfgRes, pubCfgRes] = await Promise.allSettled([
          api.auth.getConfig(),
          api.config.getPublic(),
        ]);
        if (mounted && cfgRes.status === 'fulfilled') {
          setAuthConfig(cfgRes.value);
        }
        if (mounted && pubCfgRes.status === 'fulfilled' && pubCfgRes.value?.config) {
          const freshConfig = normalizeAppRuntimeConfig(pubCfgRes.value.config);
          freshServerConfig = freshConfig;
          appConfigRef.current = freshConfig;
          setAppConfig(freshConfig);
          writeCachedBrandingSnapshot(freshConfig);
          void offlineDb.saveAppConfig(freshConfig);

          const curPrefs = stateSnapshotRef.current.preferences;
          const configSync = resolveConfigPreferencesPatch(
            freshConfig,
            curPrefs,
            readConfigSyncState()
          );
          pendingConfigPrefsPatch = configSync.patch;
          const adhanPatchFresh = resolveRemoteDefaultAdhanPatch(
            freshConfig,
            curPrefs.adhanSettings
          );

          if (Object.keys(configSync.patch).length > 0 || adhanPatchFresh) {
            const nextPrefs = sanitizePreferences({
              ...curPrefs,
              ...configSync.patch,
              ...(adhanPatchFresh
                ? {
                    adhanSettings: normalizeAdhanSettings(
                      { ...curPrefs.adhanSettings, ...adhanPatchFresh },
                      curPrefs.notifications
                    ),
                  }
                : {}),
            });
            const nextSnap: UserAccountSnapshot = {
              ...stateSnapshotRef.current,
              preferences: nextPrefs,
            };
            setPreferences(nextPrefs);
            stateSnapshotRef.current = nextSnap;
            await persistSnapshotLocally(nextSnap, Boolean(authUserRef.current));
          }

          writeConfigSyncState({
            lastAppliedRev: configSync.nextLastAppliedRev,
            lastAppliedDefaultTheme: configSync.nextLastAppliedDefaultTheme,
            clearUserThemeOverride: configSync.clearUserThemeOverride,
          });
          lastConfigRefreshAtRef.current = Date.now();
          // Non-blocking background check for verified Quran/pronunciation live content updates
          void checkAndSyncLiveContent();
        }
      } catch {
        // non-fatal
      }

      const overlayConfigPrefsPatch = (
        snap: UserAccountSnapshot
      ): { snapshot: UserAccountSnapshot; changed: boolean } => {
        if (!freshServerConfig) {
          return { snapshot: snap, changed: false };
        }
        const incomingPrefs = sanitizePreferences(snap.preferences);
        const overlayPatchResult = resolveConfigPreferencesPatch(
          freshServerConfig,
          incomingPrefs,
          readConfigSyncState()
        );
        const mergedPatch: Partial<UserPreferences> = { ...overlayPatchResult.patch };
        if (
          pendingConfigPrefsPatch.theme !== undefined &&
          freshServerConfig.themes.forcedKeys.includes('theme')
        ) {
          mergedPatch.theme = pendingConfigPrefsPatch.theme;
        }
        if (
          pendingConfigPrefsPatch.language !== undefined &&
          freshServerConfig.themes.forcedKeys.includes('language')
        ) {
          mergedPatch.language = pendingConfigPrefsPatch.language;
        }
        const adhanPatchOverlay = resolveRemoteDefaultAdhanPatch(
          freshServerConfig,
          incomingPrefs.adhanSettings
        );
        const keys = Object.keys(mergedPatch) as Array<keyof UserPreferences>;
        const changed = keys.some((k) => mergedPatch[k] !== incomingPrefs[k]) || Boolean(adhanPatchOverlay);
        if (!changed) {
          return { snapshot: snap, changed: false };
        }
        return {
          snapshot: {
            ...snap,
            preferences: sanitizePreferences({
              ...incomingPrefs,
              ...mergedPatch,
              ...(adhanPatchOverlay
                ? {
                    adhanSettings: normalizeAdhanSettings(
                      { ...incomingPrefs.adhanSettings, ...adhanPatchOverlay },
                      incomingPrefs.notifications
                    ),
                  }
                : {}),
            }),
          },
          changed: true,
        };
      };

      const preserveActiveGpsLocation = (serverSnap: UserAccountSnapshot): UserAccountSnapshot => {
        const currentPrefs = stateSnapshotRef.current.preferences;
        const incomingPrefs = sanitizePreferences(serverSnap.preferences);
        if (
          currentPrefs.locationAutoMode !== false &&
          currentPrefs.location.source === 'gps' &&
          incomingPrefs.location.source !== 'gps'
        ) {
          const effective = resolveEffectivePrayerSettings(incomingPrefs, currentPrefs.location);
          return {
            ...serverSnap,
            preferences: {
              ...incomingPrefs,
              location: currentPrefs.location,
              locationAutoMode: true,
              calculationMethod: effective.calculationMethod,
              calculationMethodAutoMode: effective.calculationMethodAutoMode,
              madhab: effective.madhab,
              madhabAutoMode: effective.madhabAutoMode,
            },
          };
        }
        return {
          ...serverSnap,
          preferences: incomingPrefs,
        };
      };

      if (storedSession?.token && storedSession?.user) {
        try {
          const pendingProfile = await offlineDb.getPendingProfileSync(storedSession.user.id);
          if (pendingProfile) {
            try {
              const profRes = await api.auth.updateProfile({
                name: pendingProfile.name,
                avatarDataUrl: pendingProfile.avatarDataUrl,
              });
              await offlineDb.savePendingProfileSync(storedSession.user.id, null);
              await offlineDb.saveAuthSession({
                token: storedSession.token,
                user: profRes.user,
                savedAt: new Date().toISOString(),
              });
            } catch {
              // retry later if transient error
            }
          }

          const me = await api.auth.me();
          if (!mounted) return;
          if (me.authenticated && me.user) {
            setAuthUser(me.user);
            authUserRef.current = me.user;
            const nextSafeAvatar = isValidSafeAvatarSrc(me.user.avatarUrl)
              ? me.user.avatarUrl
              : null;
            setProfileAvatarUrl(nextSafeAvatar);
            await offlineDb.saveProfileAvatar(`user:${me.user.id}`, nextSafeAvatar);
            await offlineDb.saveAuthSession({
              token: storedSession.token,
              user: me.user,
              savedAt: new Date().toISOString(),
            });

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
                const gpsMerged = preserveActiveGpsLocation(cloud.snapshot);
                const { snapshot: mergedSnap, changed: configChanged } =
                  overlayConfigPrefsPatch(gpsMerged);
                applySnapshotToState(mergedSnap);
                if (configChanged) {
                  try {
                    const synced = await api.account.saveData(mergedSnap);
                    await offlineDb.saveAccountSnapshot(me.user.id, {
                      snapshot: synced.snapshot,
                      updatedAt: synced.updatedAt,
                      dirtySync: false,
                    });
                    setLastSyncedAt(synced.updatedAt);
                  } catch {
                    await offlineDb.saveAccountSnapshot(me.user.id, {
                      snapshot: mergedSnap,
                      updatedAt: cloud.updatedAt ?? new Date().toISOString(),
                      dirtySync: true,
                    });
                    setLastSyncedAt(cloud.updatedAt);
                  }
                } else {
                  await offlineDb.saveAccountSnapshot(me.user.id, {
                    snapshot: mergedSnap,
                    updatedAt: cloud.updatedAt ?? new Date().toISOString(),
                    dirtySync: false,
                  });
                  setLastSyncedAt(cloud.updatedAt);
                }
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
          const fallbackGuestAvatar = await offlineDb.getProfileAvatar('guest');
          if (mounted) {
            setProfileAvatarUrl(
              fallbackGuestAvatar && isValidSafeAvatarSrc(fallbackGuestAvatar)
                ? fallbackGuestAvatar
                : null
            );
          }
        } catch (err) {
          if (mounted) {
            const isNetErr = err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
            setSyncStatus(isNetErr ? 'offline_local' : 'sync_error');
          }
          return;
        }
      }

      // Guest online SQLite sync (preserve dirty offline guest profile prefs first if any)
      try {
        if (storedGuest?.dirtySync && storedGuest.snapshot?.preferences) {
          await api.savePreferences(sanitizePreferences(storedGuest.snapshot.preferences)).catch(() => {});
        }
        const data = await api.getState();
        if (!mounted) return;
        const rawServerSnap = preserveActiveGpsLocation({
          preferences: sanitizePreferences(data.preferences),
          bookmarks: data.bookmarks ?? [],
          favorites: data.favorites ?? [],
          readingProgress: data.readingProgress ?? DEFAULT_READING_PROGRESS,
          prayerLogs: data.prayerLogs ?? {},
          tasbih: data.tasbih ?? DEFAULT_TASBIH_LOCAL,
          quizAttempts: data.quizAttempts ?? [],
          learningProgress: normalizeLearningProgress(data.learningProgress),
          conversations: data.conversations ?? [],
          announcementStates: normalizeAnnouncementStates(
            data.announcementStates && Object.keys(data.announcementStates).length > 0
              ? data.announcementStates
              : stateSnapshotRef.current.announcementStates
          ),
        });
        const { snapshot: serverSnap, changed: guestConfigChanged } =
          overlayConfigPrefsPatch(rawServerSnap);
        applySnapshotToState(serverSnap);
        if (guestConfigChanged) {
          void api.savePreferences(serverSnap.preferences).catch(() => {});
        }
        const hydratedConvId = data.activeConversationId ?? 'conv-default';
        const hydratedMessages =
          Array.isArray(data.chatMessages) && data.chatMessages.length > 0
            ? data.chatMessages
            : [OFFLINE_WELCOME_MESSAGE];
        conversationCacheRef.current[hydratedConvId] = hydratedMessages;
        setConversations(data.conversations ?? []);
        activeConversationIdRef.current = hydratedConvId;
        setActiveConversationId(hydratedConvId);
        setChatMessages(hydratedMessages);
        await offlineDb.saveGuestSnapshot({
          snapshot: serverSnap,
          updatedAt: new Date().toISOString(),
          dirtySync: guestConfigChanged,
        });
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
      } catch (err) {
        if (mounted) {
          const isNetErr = err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
          setSyncStatus(isNetErr ? 'offline_local' : 'sync_error');
        }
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
      const currentUser = authUserRef.current;
      void (async () => {
        const pendingProfile = await offlineDb.getPendingProfileSync(currentUser.id);
        if (pendingProfile) {
          try {
            const profRes = await api.auth.updateProfile({
              name: pendingProfile.name,
              avatarDataUrl: pendingProfile.avatarDataUrl,
            });
            await offlineDb.savePendingProfileSync(currentUser.id, null);
            setAuthUser(profRes.user);
            authUserRef.current = profRes.user;
            const session = await offlineDb.getAuthSession();
            if (session?.token) {
              await offlineDb.saveAuthSession({
                token: session.token,
                user: profRes.user,
                savedAt: new Date().toISOString(),
              });
            }
            const nextSafeAvatar = isValidSafeAvatarSrc(profRes.user.avatarUrl)
              ? profRes.user.avatarUrl
              : null;
            setProfileAvatarUrl(nextSafeAvatar);
            await offlineDb.saveProfileAvatar(`user:${profRes.user.id}`, nextSafeAvatar);
          } catch {
            // keep pending for next retry
          }
        }
        await syncAccountToCloudIfSignedIn(stateSnapshotRef.current);
      })();
    } else {
      void (async () => {
        const guestEnv = await offlineDb.getGuestSnapshot();
        if (guestEnv?.dirtySync && guestEnv.snapshot) {
          try {
            await api.savePreferences(sanitizePreferences(guestEnv.snapshot.preferences));
            await offlineDb.saveGuestSnapshot({
              ...guestEnv,
              dirtySync: false,
            });
          } catch {
            // ignore transient failure
          }
        }
        setSyncStatus('synced');
      })();
    }
  }, [isOnline, loadingState, syncAccountToCloudIfSignedIn]);

  const refreshPrayerTimes = useCallback(async () => {
    computeLocalPrayers(preferences);
  }, [preferences, computeLocalPrayers]);

  // Refresh local prayer times & throttled live config on visibility return / focus / midnight date rollover
  useEffect(() => {
    if (loadingState) return;
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermissionState());
        computeLocalPrayers(preferences);
        refreshPublicConfigIfDueRef.current();
      }
    };
    const handleFocus = () => {
      setNotificationPermission(getNotificationPermissionState());
      computeLocalPrayers(preferences);
      refreshPublicConfigIfDueRef.current();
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

  // Schedule native Android AlarmManager offline alarms (7 days ahead) or web/PWA foreground timers
  useEffect(() => {
    const res = schedulePrayerNotifications(
      prayerTimes,
      preferences.notifications,
      preferences.adhanSettings,
      {
        location: preferences.location,
        calculationMethod: preferences.calculationMethod,
        madhab: preferences.madhab,
        language: preferences.language,
      }
    );
    setScheduledNotificationCount(res.scheduledCount);
    setScheduledAdhanCount(res.scheduledAdhanCount);
    return () => {
      res.cleanup();
    };
  }, [
    prayerTimes,
    preferences.notifications,
    preferences.adhanSettings,
    preferences.location,
    preferences.calculationMethod,
    preferences.madhab,
    preferences.language,
    notificationPermission,
  ]);

  // Schedule deduplicated foreground Ramadan notifications & re-sync on settings change
  useEffect(() => {
    let current = scheduleRamadanNotifications({
      preferences,
      adminRamadan: appConfig.ramadan,
    });
    const unsubscribe = subscribeRamadanSettings(() => {
      current.cleanup();
      current = scheduleRamadanNotifications({
        preferences,
        adminRamadan: appConfig.ramadan,
      });
    }, appConfig.ramadan?.defaultImsakMinutesBeforeFajr ?? 10);
    return () => {
      unsubscribe();
      current.cleanup();
    };
  }, [
    preferences,
    appConfig.ramadan,
    prayerTimes?.locationDate,
  ]);

  // Schedule Ayat of the Day reminders (native Android AlarmManager or web/PWA timer)
  useEffect(() => {
    const res = scheduleAyatOfTheDayReminders({ preferences });
    return () => {
      res.cleanup();
    };
  }, [
    preferences.notifications.ayatReminder,
    preferences.notifications.browserEnabled,
    preferences.language,
    preferences.location.timezone,
    notificationPermission,
  ]);

  // Synchronize QALB's canonical prayer widget payload (IndexedDB + iOS App Group / Android SharedPreferences)
  useEffect(() => {
    if (loadingState) return;
    try {
      const payload = buildPrayerWidgetPayload({
        preferences,
        currentPrayerTimes: prayerTimes,
      });
      void syncPrayerWidgetSnapshot(payload);
    } catch {
      // Never allow widget sync errors to interrupt prayer display or user state
    }
  }, [
    loadingState,
    prayerTimes,
    preferences.location,
    preferences.calculationMethod,
    preferences.calculationMethodAutoMode,
    preferences.madhab,
    preferences.madhabAutoMode,
    preferences.hijriAdjustment,
    preferences.language,
    preferences.theme,
  ]);

  const openSurahAyah = useCallback((surahNumber: number, ayahNumber?: number | null) => {
    const surahMeta = SURAHS_META.find((s) => s.number === Math.floor(surahNumber));
    if (!surahMeta) return;
    const validAyah =
      typeof ayahNumber === 'number' &&
      Number.isInteger(ayahNumber) &&
      ayahNumber >= 1 &&
      ayahNumber <= surahMeta.ayahCount
        ? ayahNumber
        : null;
    setQuranSubView('digital');
    setSelectedSurahToOpen(surahMeta.number);
    if (validAyah !== null) {
      ayahOpenTokenRef.current += 1;
      setRequestedAyahToOpen({
        surahNumber: surahMeta.number,
        ayahNumber: validAyah,
        token: ayahOpenTokenRef.current,
      });
    } else {
      setRequestedAyahToOpen(null);
    }
    setActiveTab('quran');
  }, []);

  const clearRequestedAyahToOpen = useCallback(() => {
    setRequestedAyahToOpen(null);
  }, []);

  // Listen for native widget & Ayat notification deep links (qalb://home, qalb://prayer-times, qalb://quran?surah=2&ayah=255)
  useEffect(() => {
    return subscribeNativeWidgetDeepLinks((target) => {
      if (target.tab === 'quran' && target.surahNumber) {
        openSurahAyah(target.surahNumber, target.ayahNumber ?? null);
        return;
      }
      setActiveTab(target.tab);
      if (target.tool && VALID_TOOLS.has(target.tool)) {
        setActiveTool(target.tool);
      }
    });
  }, [openSurahAyah]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const currentPrefs = stateSnapshotRef.current.preferences;
      const nextNotifications = patch.notifications
        ? { ...currentPrefs.notifications, ...patch.notifications }
        : currentPrefs.notifications;
      const nextAdhanSettings = normalizeAdhanSettings(
        patch.adhanSettings
          ? {
              ...currentPrefs.adhanSettings,
              ...patch.adhanSettings,
              perPrayer: patch.adhanSettings.perPrayer
                ? {
                    ...(currentPrefs.adhanSettings?.perPrayer ??
                      createDefaultAdhanSettings().perPrayer),
                    ...patch.adhanSettings.perPrayer,
                  }
                : currentPrefs.adhanSettings?.perPrayer,
            }
          : currentPrefs.adhanSettings,
        nextNotifications
      );

      const nextLocation = patch.location ? { ...patch.location } : currentPrefs.location;
      const nextCalcAutoMode =
        typeof patch.calculationMethodAutoMode === 'boolean'
          ? patch.calculationMethodAutoMode
          : patch.calculationMethod !== undefined
            ? false
            : currentPrefs.calculationMethodAutoMode !== false;
      const nextMadhabAutoMode =
        typeof patch.madhabAutoMode === 'boolean'
          ? patch.madhabAutoMode
          : patch.madhab !== undefined
            ? false
            : currentPrefs.madhabAutoMode !== false;

      const effectivePrayer = resolveEffectivePrayerSettings(
        {
          location: nextLocation,
          calculationMethod: patch.calculationMethod ?? currentPrefs.calculationMethod,
          calculationMethodAutoMode: nextCalcAutoMode,
          madhab: patch.madhab ?? currentPrefs.madhab,
          madhabAutoMode: nextMadhabAutoMode,
        },
        nextLocation
      );

      const next: UserPreferences = {
        ...currentPrefs,
        ...patch,
        appTheme:
          patch.appTheme !== undefined
            ? normalizeAppTheme(patch.appTheme)
            : normalizeAppTheme(currentPrefs.appTheme),
        location: nextLocation,
        calculationMethod: effectivePrayer.calculationMethod,
        calculationMethodAutoMode: effectivePrayer.calculationMethodAutoMode,
        madhab: effectivePrayer.madhab,
        madhabAutoMode: effectivePrayer.madhabAutoMode,
        notifications: nextNotifications,
        adhanSettings: nextAdhanSettings,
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

      const prayerSettingsChanged =
        Boolean(patch.location) ||
        next.calculationMethod !== currentPrefs.calculationMethod ||
        next.madhab !== currentPrefs.madhab ||
        patch.calculationMethod !== undefined ||
        patch.madhab !== undefined ||
        patch.calculationMethodAutoMode !== undefined ||
        patch.madhabAutoMode !== undefined;

      if (prayerSettingsChanged) {
        computeLocalPrayers(next);
      }
      if (patch.location && patch.location.source !== 'gps' && patch.locationAutoMode === false) {
        setLocationStatus('ready');
        setLocationStatusMessage(null);
        setLocationIsOutdated(false);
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

      if (
        isOnline &&
        (prayerSettingsChanged || patch.notifications || patch.adhanSettings)
      ) {
        void syncWebPushScheduleToServer(next).then((synced) => {
          if (synced) {
            void fetchPushNotificationStatus().then(setPushStatus).catch(() => {});
          }
        });
      }
    },
    [
      persistSnapshotLocally,
      computeLocalPrayers,
      syncAccountToCloudIfSignedIn,
      isOnline,
    ]
  );

  const refreshAutoLocation = useCallback(
    async (options?: { userInitiated?: boolean }) => {
      if (locationInFlightRef.current) {
        return locationInFlightRef.current;
      }

      const task = (async () => {
        const userInitiated = Boolean(options?.userInitiated);
        setLocationStatus('detecting');
        setLocationStatusMessage(
          userInitiated
            ? 'Detecting your current GPS location...'
            : 'Updating local location & prayer times...'
        );

        const coordsRes = await getDeviceCoordinates();
        if (!coordsRes.ok) {
          if (coordsRes.reason === 'permission_denied') {
            setLocationPermission('denied');
            setLocationStatus('permission_denied');
          } else if (coordsRes.reason === 'unsupported') {
            setLocationPermission('unsupported');
            setLocationStatus('unavailable');
          } else if (coordsRes.reason === 'timeout') {
            setLocationStatus('timeout');
          } else {
            setLocationStatus('gps_disabled');
          }
          setLocationStatusMessage(coordsRes.message);
          setLocationIsOutdated(true);
          return;
        }

        setLocationPermission('granted');
        const currentPrefs = stateSnapshotRef.current.preferences;
        const currentLoc = currentPrefs.location;
        const fallbackRef = lastGpsFallbackRef.current ?? currentLoc;
        const meaningfulMove = hasMeaningfulLocationChange(
          currentLoc,
          coordsRes.latitude,
          coordsRes.longitude,
          0.3
        );

        const provisionalTz = resolveLocalTimezoneForCoords(
          coordsRes.latitude,
          coordsRes.longitude
        );

        // Immediately recalculate local prayer times using detected coordinates before reverse-geocode completes
        if (meaningfulMove || userInitiated) {
          const provisionalLocation: UserLocation = {
            ...currentLoc,
            latitude: coordsRes.latitude,
            longitude: coordsRes.longitude,
            timezone: provisionalTz,
            source: 'gps',
            accuracyMeters: coordsRes.accuracyMeters,
          };
          const provisionalEffective = resolveEffectivePrayerSettings(
            currentPrefs,
            provisionalLocation
          );
          computeLocalPrayers({
            ...currentPrefs,
            location: provisionalLocation,
            calculationMethod: provisionalEffective.calculationMethod,
            madhab: provisionalEffective.madhab,
          });
        }

        const needsReverseGeocode =
          meaningfulMove ||
          userInitiated ||
          isUnresolvedLocationName(currentLoc.city, currentLoc.country);

        if (!needsReverseGeocode) {
          const updatedAt = new Date().toISOString();
          setLocationLastUpdatedAt(updatedAt);
          setLocationIsOutdated(false);
          setLocationStatus('ready');
          setLocationStatusMessage(null);
          return;
        }

        setLocationStatus('geocoding');
        setLocationStatusMessage('Resolving neighborhood & city name...');

        const geo = await reverseGeocodeCoordinates(
          coordsRes.latitude,
          coordsRes.longitude,
          currentPrefs.language ?? 'en',
          fallbackRef,
          typeof navigator === 'undefined' ? true : navigator.onLine
        );

        const finalTz = resolveLocalTimezoneForCoords(
          coordsRes.latitude,
          coordsRes.longitude,
          geo.timezone
        );

        const nowIso = new Date().toISOString();
        const resolvedLocation: UserLocation = {
          area: geo.area,
          city: geo.city,
          country: geo.country,
          countryCode: geo.countryCode,
          latitude: coordsRes.latitude,
          longitude: coordsRes.longitude,
          timezone: finalTz,
          source: 'gps',
          accuracyMeters: coordsRes.accuracyMeters,
          updatedAt: nowIso,
        };

        lastGpsFallbackRef.current = resolvedLocation;
        await offlineDb.saveLastGpsLocation(resolvedLocation);
        await updatePreferences({
          location: resolvedLocation,
          locationAutoMode: true,
        });

        setLocationLastUpdatedAt(nowIso);
        setLocationIsOutdated(Boolean(geo.outdated));

        if (!geo.resolved) {
          setLocationStatus('offline_cached');
          setLocationStatusMessage(
            'Local prayer times calculated for GPS coordinates · Connect online to resolve neighborhood name.'
          );
        } else if (geo.outdated) {
          setLocationStatus('offline_cached');
          setLocationStatusMessage(
            'Prayer times updated from GPS · Using cached area name while offline.'
          );
        } else {
          setLocationStatus('ready');
          setLocationStatusMessage(null);
        }
      })();

      locationInFlightRef.current = task;
      try {
        await task;
      } finally {
        if (locationInFlightRef.current === task) {
          locationInFlightRef.current = null;
        }
      }
    },
    [computeLocalPrayers, updatePreferences]
  );

  // Automatic permission inspection + background GPS detection after hydration
  useEffect(() => {
    if (loadingState) return;
    let active = true;

    const initLocation = async () => {
      const perm = await checkLocationPermission();
      if (!active) return;
      setLocationPermission(perm);

      const autoEnabled = stateSnapshotRef.current.preferences.locationAutoMode !== false;
      if (!autoEnabled) {
        setLocationStatus('ready');
        setLocationIsOutdated(false);
        return;
      }

      if (perm === 'granted') {
        void refreshAutoLocation({ userInitiated: false });
      } else if (perm === 'denied') {
        setLocationStatus('permission_denied');
        setLocationIsOutdated(true);
        setLocationStatusMessage(
          'Location access is blocked. Allow location in browser/device settings or select a city manually.'
        );
      } else if (perm === 'unsupported') {
        setLocationStatus('unavailable');
        setLocationIsOutdated(true);
        setLocationStatusMessage(
          'Automatic GPS is unavailable on this browser. Select a city manually.'
        );
      } else {
        // 'prompt' or 'unknown': show clear explanation, and auto-trigger once on first launch
        const alreadyPrompted = await offlineDb.getGpsPromptAttempted();
        if (!active) return;
        setLocationStatus('permission_prompt');
        setLocationStatusMessage(
          'Enable location access so QALB can automatically detect your area and calculate exact local Salah times.'
        );
        if (!alreadyPrompted) {
          await offlineDb.markGpsPromptAttempted();
          if (active) {
            void refreshAutoLocation({ userInitiated: false });
          }
        }
      }
    };

    void initLocation();

    const stopWatching = watchLocationPermissionChange((nextPerm) => {
      if (!active) return;
      setLocationPermission(nextPerm);
      if (nextPerm === 'granted') {
        if (stateSnapshotRef.current.preferences.locationAutoMode !== false) {
          void refreshAutoLocation({ userInitiated: false });
        }
      } else if (nextPerm === 'denied') {
        setLocationStatus('permission_denied');
        setLocationIsOutdated(true);
        setLocationStatusMessage(
          'Location permission is disabled. Enable it in site/device settings or choose a city manually.'
        );
      }
    });

    return () => {
      active = false;
      stopWatching();
    };
  }, [loadingState, refreshAutoLocation]);

  // If device reconnects online and GPS location still has unresolved area name, resolve it automatically
  useEffect(() => {
    if (!isOnline || loadingState) return;
    const loc = stateSnapshotRef.current.preferences.location;
    if (loc.source === 'gps' && isUnresolvedLocationName(loc.city, loc.country)) {
      void (async () => {
        const geo = await reverseGeocodeCoordinates(
          loc.latitude,
          loc.longitude,
          stateSnapshotRef.current.preferences.language ?? 'en',
          loc,
          true
        );
        if (geo.resolved) {
          const updatedLoc: UserLocation = {
            ...loc,
            area: geo.area,
            city: geo.city,
            country: geo.country,
            countryCode: geo.countryCode,
            timezone: resolveLocalTimezoneForCoords(loc.latitude, loc.longitude, geo.timezone),
            updatedAt: new Date().toISOString(),
          };
          lastGpsFallbackRef.current = updatedLoc;
          await offlineDb.saveLastGpsLocation(updatedLoc);
          await updatePreferences({ location: updatedLoc, locationAutoMode: true });
          setLocationIsOutdated(false);
          setLocationStatus('ready');
          setLocationStatusMessage(null);
        }
      })();
    }
  }, [isOnline, loadingState, updatePreferences]);

  const updateAdhanSettings = useCallback(
    async (patch: Partial<AdhanSettings>) => {
      const currentPrefs = stateSnapshotRef.current.preferences;
      const current = normalizeAdhanSettings(
        currentPrefs.adhanSettings,
        currentPrefs.notifications
      );
      const nextAdhan: AdhanSettings = {
        ...current,
        ...patch,
        ...(patch.defaultTrackId !== undefined && patch.defaultTrackIdIsCustom === undefined
          ? { defaultTrackIdIsCustom: true }
          : {}),
        perPrayer: patch.perPrayer
          ? { ...current.perPrayer, ...patch.perPrayer }
          : current.perPrayer,
      };
      const syncedNotifs = {
        ...currentPrefs.notifications,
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
    [updatePreferences]
  );

  const refreshPushStatus = useCallback(async () => {
    const realPermission = await getRealNotificationPermissionState();
    setNotificationPermission(realPermission);
    setPushPlatform(getPushPlatformDiagnostics());
    if (!isOnline) return;
    try {
      const nextStatus = await fetchPushNotificationStatus();
      setPushStatus(nextStatus);
    } catch {
      // keep existing status when network unavailable
    }
  }, [isOnline]);

  useEffect(() => {
    if (loadingState) return;
    void refreshPushStatus();
  }, [loadingState, authUser?.id, refreshPushStatus]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const syncPermissionOnResume = () => {
      if (document.visibilityState === 'visible') {
        void getRealNotificationPermissionState().then((perm) => {
          setNotificationPermission(perm);
          setPushPlatform(getPushPlatformDiagnostics());
        });
      }
    };
    window.addEventListener('focus', syncPermissionOnResume);
    document.addEventListener('visibilitychange', syncPermissionOnResume);
    return () => {
      window.removeEventListener('focus', syncPermissionOnResume);
      document.removeEventListener('visibilitychange', syncPermissionOnResume);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const payload = event.data as
        | {
            type?: string;
            data?: {
              url?: string;
              category?: string;
              duaCategory?: DeepLinkDuaCategory;
              surahNumber?: number;
              ayahNumber?: number;
              verseId?: string;
            };
          }
        | undefined;
      if (!payload || typeof payload.type !== 'string') return;

      if (payload.type === 'NOOR_NOTIFICATION_NAVIGATE') {
        const data = payload.data ?? {};
        if (data.category === 'ayat' || typeof data.surahNumber === 'number') {
          const parsedUrl = typeof data.url === 'string' ? parseQalbDeepLink(data.url) : null;
          const surahNum =
            typeof data.surahNumber === 'number' ? data.surahNumber : parsedUrl?.surahNumber;
          const ayahNum =
            typeof data.ayahNumber === 'number' ? data.ayahNumber : parsedUrl?.ayahNumber;
          if (typeof surahNum === 'number' && surahNum >= 1 && surahNum <= 114) {
            openSurahAyah(surahNum, ayahNum ?? null);
            return;
          }
        }
        if (typeof data.url === 'string') {
          const parsedUrl = parseQalbDeepLink(data.url);
          if (parsedUrl?.tab === 'quran' && parsedUrl.surahNumber) {
            openSurahAyah(parsedUrl.surahNumber, parsedUrl.ayahNumber ?? null);
            return;
          }
        }
        if (data.duaCategory === 'Morning' || data.duaCategory === 'Evening' || data.duaCategory === 'Sleep') {
          setActiveTab('tools');
          setActiveTool('dua');
          setRequestedDuaCategory(data.duaCategory);
          return;
        }
        if (typeof data.url === 'string' && data.url.includes('section=notifications')) {
          setActiveTab('settings');
          setRequestedSettingsSection('notifications');
          return;
        }
        if (data.category === 'dua') {
          setActiveTab('tools');
          setActiveTool('dua');
          return;
        }
        if (data.category === 'prayer') {
          setActiveTab('tools');
          setActiveTool('prayer-times');
        }
      } else if (payload.type === 'NOOR_PUSH_SUBSCRIPTION_CHANGED') {
        void syncWebPushScheduleToServer(stateSnapshotRef.current.preferences).then(() =>
          refreshPushStatus()
        );
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [refreshPushStatus, openSurahAyah]);

  const enableWebPush = useCallback(async () => {
    setPushLoading(true);
    setPushMessage(null);
    try {
      const result = await enableWebPushNotifications(stateSnapshotRef.current.preferences);
      setNotificationPermission(result.permission);
      setPushPlatform(getPushPlatformDiagnostics());

      if (result.permission === 'granted') {
        await updatePreferences({
          notifications: {
            ...stateSnapshotRef.current.preferences.notifications,
            browserEnabled: true,
          },
        });
      } else if (result.permission === 'denied') {
        await updatePreferences({
          notifications: {
            ...stateSnapshotRef.current.preferences.notifications,
            browserEnabled: false,
          },
        });
      }

      if (result.subscribedToServer && result.status) {
        setPushStatus(result.status);
        setPushMessage(
          'Push notifications enabled. Prayer & Daily Dua schedules synced to this device.'
        );
      } else if (result.reason === 'ios_needs_home_screen') {
        setPushMessage(
          'On iPhone/iPad, tap Share → Add to Home Screen first, then open QALB from your Home Screen icon to enable Web Push.'
        );
      } else if (result.reason === 'ios_too_old') {
        setPushMessage('Web Push on iPhone/iPad requires iOS / iPadOS 16.4 or newer.');
      } else if (result.reason === 'permission_denied') {
        setPushMessage(
          'Notifications are blocked. Enable them in your device settings.'
        );
      } else if (result.reason === 'native_unavailable') {
        setPushMessage(
          'Native notification permission requires an updated QALB Android build.'
        );
      } else if (result.reason === 'native_no_background_scheduler') {
        setPushMessage(
          'Device permission granted. Closed-app background Adhan scheduling is not configured in the Android app yet.'
        );
      } else if (result.reason === 'unsupported_browser') {
        setPushMessage('Notifications are not supported in this browser.');
      } else if (result.reason === 'vapid_unconfigured') {
        setPushMessage(
          'Notification permission granted for open-app alerts. Backend VAPID keys are not configured yet for closed-app background push.'
        );
      } else if (result.reason === 'permission_dismissed') {
        setPushMessage('Notification permission was not enabled.');
      } else {
        setPushMessage('Notification permission enabled; background push registration unavailable in this browser.');
      }
    } finally {
      setPushLoading(false);
    }
  }, [updatePreferences]);

  const disableWebPush = useCallback(async () => {
    setPushLoading(true);
    setPushMessage(null);
    try {
      await disableWebPushNotifications();
      await updatePreferences({
        notifications: {
          ...stateSnapshotRef.current.preferences.notifications,
          browserEnabled: false,
        },
      });
      await refreshPushStatus();
      setPushMessage('Prayer & Daily Dua notifications paused for this device.');
    } finally {
      setPushLoading(false);
    }
  }, [updatePreferences, refreshPushStatus]);

  const sendTestNotification = useCallback(async () => {
    setPushLoading(true);
    setPushMessage(null);
    try {
      const res = await sendTestPushOrLocalNotification();
      setPushMessage(res.message);
      await refreshPushStatus();
    } finally {
      setPushLoading(false);
    }
  }, [refreshPushStatus]);

  const enableBrowserNotifications = useCallback(async () => {
    setPushLoading(true);
    try {
      const result = await enableWebPushNotifications(stateSnapshotRef.current.preferences);
      setNotificationPermission(result.permission);
      setPushPlatform(getPushPlatformDiagnostics());
      const latestNotifs = stateSnapshotRef.current.preferences.notifications;
      if (result.permission === 'granted') {
        await updatePreferences({
          notifications: {
            ...latestNotifs,
            browserEnabled: true,
          },
        });
        if (result.status) setPushStatus(result.status);
      } else if (result.permission === 'denied') {
        await updatePreferences({
          notifications: {
            ...latestNotifs,
            browserEnabled: false,
          },
        });
      }
      return result.permission;
    } finally {
      setPushLoading(false);
    }
  }, [updatePreferences]);

  const enableNotificationsFromOnboarding = useCallback(async (): Promise<OnboardingNotificationOutcome> => {
    const currentPrefs = stateSnapshotRef.current.preferences;
    const currentAdhan = normalizeAdhanSettings(
      currentPrefs.adhanSettings,
      currentPrefs.notifications
    );
    const nextPerPrayer = { ...currentAdhan.perPrayer };
    (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as ObligatoryPrayerKey[]).forEach((key) => {
      nextPerPrayer[key] = {
        ...nextPerPrayer[key],
        notificationEnabled: true,
        adhanEnabled: true,
        reminderMinutesBefore:
          nextPerPrayer[key].reminderMinutesBefore > 0
            ? nextPerPrayer[key].reminderMinutesBefore
            : 5,
      };
    });
    const existingDua = currentPrefs.notifications.duaReminders ?? DEFAULT_CLIENT_DUA_REMINDERS;
    const nextDuaReminders = {
      morning: { enabled: true, time: existingDua.morning?.time || '07:00' },
      evening: { enabled: true, time: existingDua.evening?.time || '17:00' },
      night: { enabled: true, time: existingDua.night?.time || '21:00' },
    };
    const targetAdhanSettings: AdhanSettings = {
      ...currentAdhan,
      globalEnabled: true,
      playbackMode: currentAdhan.playbackMode === 'silent' ? 'full_adhan' : currentAdhan.playbackMode,
      perPrayer: nextPerPrayer,
    };
    const targetNotifications: UserPreferences['notifications'] = {
      ...currentPrefs.notifications,
      browserEnabled: true,
      fajr: true,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
      prePrayerReminderEnabled: true,
      exactPrayerTimeEnabled: true,
      duaReminders: nextDuaReminders,
      adhanAudio:
        targetAdhanSettings.playbackMode === 'silent'
          ? ('silent' as const)
          : currentPrefs.notifications.adhanAudio === 'silent'
            ? ('chime' as const)
            : currentPrefs.notifications.adhanAudio,
    };
    const targetPrefs: UserPreferences = {
      ...currentPrefs,
      notifications: targetNotifications,
      adhanSettings: targetAdhanSettings,
    };

    setPushLoading(true);
    setPushMessage(null);
    try {
      // Request permission BEFORE any await updatePreferences(...) so browser user gesture activation is preserved
      const result = await enableWebPushNotifications(targetPrefs);
      setNotificationPermission(result.permission);
      setPushPlatform(getPushPlatformDiagnostics());

      if (result.permission === 'granted') {
        await updatePreferences({
          notifications: targetNotifications,
          adhanSettings: targetAdhanSettings,
        });
      } else if (result.permission === 'denied') {
        await updatePreferences({
          notifications: {
            ...currentPrefs.notifications,
            browserEnabled: false,
          },
        });
      }

      if (result.subscribedToServer && result.status) {
        setPushStatus(result.status);
        setPushMessage(
          'Notifications enabled! All 5 daily prayers, 5-min pre-prayer reminders, Adhan alerts, and Morning/Evening/Night Duas are active.'
        );
      } else if (result.reason === 'ios_needs_home_screen') {
        setPushMessage(
          'On iPhone/iPad, tap Share → Add to Home Screen first, then open QALB from your Home Screen icon to enable notifications.'
        );
      } else if (result.reason === 'ios_too_old') {
        setPushMessage('Web Push on iPhone/iPad requires iOS / iPadOS 16.4 or newer.');
      } else if (result.reason === 'permission_denied') {
        setPushMessage(
          'Notifications are blocked. Enable them in your device settings.'
        );
      } else if (result.reason === 'native_unavailable') {
        setPushMessage(
          'Native notification permission requires an updated QALB Android build.'
        );
      } else if (result.reason === 'native_no_background_scheduler') {
        setPushMessage(
          'Device permission granted. Closed-app background Adhan scheduling is not configured in the Android app yet.'
        );
      } else if (result.reason === 'unsupported_browser') {
        setPushMessage('Notifications are not supported in this browser.');
      } else if (result.reason === 'vapid_unconfigured') {
        setPushMessage(
          'Browser permission granted for open-app alerts. Closed-app background push requires backend VAPID keys.'
        );
      } else if (result.reason === 'permission_dismissed') {
        setPushMessage('Notification permission was not enabled.');
      } else if (result.permission === 'granted') {
        setPushMessage(
          'Browser notifications enabled for open-app prayer & Dua alerts; background push registration unavailable in this browser.'
        );
      }

      return {
        permission: result.permission,
        subscribedToServer: result.subscribedToServer,
        reason: result.reason,
        status: result.status,
      };
    } finally {
      setPushLoading(false);
    }
  }, [updatePreferences]);

  const openSettingsSection = useCallback((section: SettingsDeepLinkSection) => {
    setRequestedSettingsSection(section);
    setActiveTab('settings');
  }, []);

  const openWhatsNewCenter = useCallback(() => {
    setRequestedSettingsSection('whats-new');
    setActiveTab('settings');
  }, []);

  const openNotificationSettings = useCallback(() => {
    setRequestedSettingsSection('notifications');
    setActiveTab('settings');
  }, []);

  const toggleTheme = useCallback(() => {
    const currentTheme = stateSnapshotRef.current.preferences.theme;
    void updatePreferences({
      theme: currentTheme === 'dark' ? 'light' : 'dark',
    });
  }, [updatePreferences]);

  const setAppTheme = useCallback(
    async (themeId: AppThemeId) => {
      const normalized = normalizeAppTheme(themeId);
      const effective = resolveEffectiveAppTheme(normalized, appConfigRef.current);
      writeConfigSyncState({
        userThemeOverrideRev: appConfigRef.current.overrideRevision,
      });
      await updatePreferences({
        appTheme: effective,
        appThemeIsCustom: true,
      });
    },
    [updatePreferences]
  );

  const toggleAppTheme = useCallback(() => {
    const cfg = appConfigRef.current;
    const currentAppTheme = normalizeAppTheme(stateSnapshotRef.current.preferences.appTheme);
    const candidate: AppThemeId = currentAppTheme === 'premium-3d' ? 'classic' : 'premium-3d';
    const next = resolveEffectiveAppTheme(candidate, cfg);
    writeConfigSyncState({
      userThemeOverrideRev: cfg.overrideRevision,
    });
    void updatePreferences({
      appTheme: next,
      appThemeIsCustom: true,
    });
  }, [updatePreferences]);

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

  const syncConversationMessages = useCallback(
    (conversationId: string, messages: AIChatMessage[]) => {
      conversationCacheRef.current[conversationId] = messages;
      if (activeConversationIdRef.current === conversationId) {
        setChatMessages(messages);
      }
    },
    []
  );

  const pumpConversationQueue = useCallback(
    async (conversationId: string) => {
      if (runningConvSetRef.current.has(conversationId)) return;
      runningConvSetRef.current.add(conversationId);

      try {
        while (true) {
          const queue = queuesByConvRef.current[conversationId] ?? [];
          if (queue.length === 0) break;

          const [job, ...rest] = queue;
          queuesByConvRef.current = {
            ...queuesByConvRef.current,
            [conversationId]: rest,
          };
          setAiQueuesByConv((prev) => ({
            ...prev,
            [conversationId]: rest,
          }));

          const controller = new AbortController();
          abortControllersByConvRef.current[conversationId] = controller;

          setAiActiveByConv((prev) => ({
            ...prev,
            [conversationId]: {
              requestId: job.id,
              conversationId,
              question: job.question,
              language: job.language,
              streamContent: '',
              streamExplanation: '',
              statusText: 'Retrieving verified Islamic sources...',
              createdAt: job.createdAt,
            },
          }));

          try {
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
              const reachable = await verifyOnlineConnectivity();
              if (!reachable) {
                throw new ApiError(
                  'You appear to be offline. Reconnect and tap Retry to send your saved question.',
                  { status: 503, code: 'OFFLINE', retryable: true }
                );
              }
            }

            let receivedVisibleDelta = false;
            let doneRes: Awaited<ReturnType<typeof api.askAIStream>>;

            try {
              doneRes = await api.askAIStream(
                {
                  question: job.question,
                  language: job.language,
                  conversationId,
                  requestId: job.id,
                  signal: controller.signal,
                },
                {
                  onMeta: (meta) => {
                    setAiActiveByConv((prev) => {
                      const current = prev[conversationId];
                      if (!current || current.requestId !== job.id) return prev;
                      const statusText =
                        meta.sourcesCount > 0
                          ? `Grounded in ${meta.sourcesCount} verified source${meta.sourcesCount > 1 ? 's' : ''} · Streaming answer...`
                          : 'Preparing educational response...';
                      return {
                        ...prev,
                        [conversationId]: { ...current, statusText },
                      };
                    });
                  },
                  onDelta: (delta) => {
                    if (delta.answerDelta || delta.explanationDelta) {
                      receivedVisibleDelta = true;
                    }
                    setAiActiveByConv((prev) => {
                      const current = prev[conversationId];
                      if (!current || current.requestId !== job.id) return prev;
                      return {
                        ...prev,
                        [conversationId]: {
                          ...current,
                          statusText: 'Streaming answer...',
                          streamContent: current.streamContent + (delta.answerDelta || ''),
                          streamExplanation:
                            current.streamExplanation + (delta.explanationDelta || ''),
                        },
                      };
                    });
                  },
                }
              );
            } catch (streamErr) {
              const abortedByUser =
                controller.signal.aborted ||
                (streamErr instanceof DOMException && streamErr.name === 'AbortError') ||
                (streamErr instanceof ApiError && streamErr.code === 'REQUEST_ABORTED');

              const streamApiErr = streamErr instanceof ApiError ? streamErr : null;
              const canFallbackToJsonAsk =
                !abortedByUser &&
                !receivedVisibleDelta &&
                streamApiErr?.code !== 'OFFLINE' &&
                streamApiErr?.code !== 'RATE_LIMITED' &&
                streamApiErr?.status !== 429 &&
                streamApiErr?.status !== 400 &&
                streamApiErr?.status !== 402 &&
                streamApiErr?.status !== 403 &&
                streamApiErr?.status !== 405 &&
                (streamApiErr?.code === 'STREAM_INCOMPLETE' ||
                  streamApiErr?.retryable === true ||
                  streamErr instanceof TypeError);

              if (!canFallbackToJsonAsk) {
                throw streamErr;
              }

              setAiActiveByConv((prev) => {
                const current = prev[conversationId];
                if (!current || current.requestId !== job.id) return prev;
                return {
                  ...prev,
                  [conversationId]: {
                    ...current,
                    statusText: 'Switching to standard response mode...',
                  },
                };
              });

              doneRes = await api.askAI({
                question: job.question,
                language: job.language,
                conversationId,
                requestId: job.id,
                signal: controller.signal,
              });
            }

            const nextMessages = Array.isArray(doneRes?.messages) ? doneRes.messages : [];
            syncConversationMessages(conversationId, nextMessages);
            if (Array.isArray(doneRes?.conversations)) {
              setConversations(doneRes.conversations);
            }
          } catch (err) {
            const isUserAbort =
              controller.signal.aborted ||
              (err instanceof DOMException && err.name === 'AbortError') ||
              (err instanceof ApiError && err.code === 'REQUEST_ABORTED');

            if (!isUserAbort) {
              const apiErr = err instanceof ApiError ? err : null;
              const message =
                err instanceof Error && err.message
                  ? err.message
                  : 'Unable to reach QALB AI assistant right now. Please try again.';
              const failedItem: AIFailedPrompt = {
                id: `fail-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                conversationId,
                question: job.question,
                language: job.language,
                error: message,
                retryable: apiErr ? apiErr.retryable : true,
                retryAfterSec: apiErr?.retryAfterSec,
                createdAt: new Date().toISOString(),
              };
              const nextFailedList = [...(failedByConvRef.current[conversationId] ?? []), failedItem];
              failedByConvRef.current = {
                ...failedByConvRef.current,
                [conversationId]: nextFailedList,
              };
              setAiFailedByConv((prev) => ({
                ...prev,
                [conversationId]: nextFailedList,
              }));
            }
          } finally {
            if (abortControllersByConvRef.current[conversationId] === controller) {
              delete abortControllersByConvRef.current[conversationId];
            }
            setAiActiveByConv((prev) => {
              if (!prev[conversationId] || prev[conversationId].requestId !== job.id) {
                return prev;
              }
              const next = { ...prev };
              delete next[conversationId];
              return next;
            });
          }
        }
      } finally {
        runningConvSetRef.current.delete(conversationId);
        // Check if another job slipped in right before deletion
        if ((queuesByConvRef.current[conversationId] ?? []).length > 0) {
          void pumpConversationQueue(conversationId);
        }
      }
    },
    [syncConversationMessages]
  );

  const enqueueAiQuestion = useCallback(
    (params: { question: string; language: AppLanguage | 'auto'; conversationId?: string }) => {
      const trimmed = params.question.normalize('NFC').trim();
      if (!trimmed) return;
      const convId = params.conversationId || activeConversationIdRef.current || 'conv-default';

      // Guard rapid accidental double-taps (< 400ms identical prompt in same chat)
      const now = Date.now();
      const lastSub = lastSubmittedRef.current[convId];
      if (lastSub && lastSub.text === trimmed && now - lastSub.at < 400) {
        return;
      }
      lastSubmittedRef.current[convId] = { text: trimmed, at: now };

      const job: AIQueuedJob = {
        id: `req-${now}-${Math.random().toString(36).slice(2, 8)}`,
        conversationId: convId,
        question: trimmed,
        language: params.language,
        createdAt: new Date(now).toISOString(),
      };

      const nextQueue = [...(queuesByConvRef.current[convId] ?? []), job];
      queuesByConvRef.current = {
        ...queuesByConvRef.current,
        [convId]: nextQueue,
      };
      setAiQueuesByConv((prev) => ({
        ...prev,
        [convId]: nextQueue,
      }));

      void pumpConversationQueue(convId);
    },
    [pumpConversationQueue]
  );

  const retryFailedAiQuestion = useCallback(
    (conversationId: string, failedId: string) => {
      const list = failedByConvRef.current[conversationId] ?? [];
      const target = list.find((f) => f.id === failedId);
      if (!target) return;
      const nextList = list.filter((f) => f.id !== failedId);
      failedByConvRef.current = {
        ...failedByConvRef.current,
        [conversationId]: nextList,
      };
      setAiFailedByConv((prev) => ({
        ...prev,
        [conversationId]: nextList,
      }));
      enqueueAiQuestion({
        question: target.question,
        language: target.language,
        conversationId,
      });
    },
    [enqueueAiQuestion]
  );

  const dismissFailedAiQuestion = useCallback((conversationId: string, failedId: string) => {
    const list = failedByConvRef.current[conversationId] ?? [];
    const nextList = list.filter((f) => f.id !== failedId);
    failedByConvRef.current = {
      ...failedByConvRef.current,
      [conversationId]: nextList,
    };
    setAiFailedByConv((prev) => ({
      ...prev,
      [conversationId]: nextList,
    }));
  }, []);

  const cancelAiRequest = useCallback((conversationId: string) => {
    queuesByConvRef.current = {
      ...queuesByConvRef.current,
      [conversationId]: [],
    };
    setAiQueuesByConv((prev) => ({
      ...prev,
      [conversationId]: [],
    }));
    const controller = abortControllersByConvRef.current[conversationId];
    if (controller) {
      controller.abort();
    }
  }, []);

  const startNewConversation = useCallback(async (): Promise<string> => {
    const res = await api.createConversation();
    conversationCacheRef.current[res.conversation.id] = res.messages;
    setConversations(res.conversations);
    activeConversationIdRef.current = res.conversation.id;
    setActiveConversationId(res.conversation.id);
    setChatMessages(res.messages);
    return res.conversation.id;
  }, []);

  const selectConversation = useCallback(async (conversationId: string) => {
    const nonce = ++selectNonceRef.current;
    activeConversationIdRef.current = conversationId;
    setActiveConversationId(conversationId);

    const cached = conversationCacheRef.current[conversationId];
    if (cached && cached.length > 0) {
      setChatMessages(cached);
    }

    const msgs = await api.getConversationMessages(conversationId);
    conversationCacheRef.current[conversationId] = msgs;
    if (selectNonceRef.current === nonce && activeConversationIdRef.current === conversationId) {
      setChatMessages(msgs);
    }
  }, []);

  const removeConversation = useCallback(
    async (conversationId: string) => {
      cancelAiRequest(conversationId);
      const nextFailed = { ...failedByConvRef.current };
      delete nextFailed[conversationId];
      failedByConvRef.current = nextFailed;
      setAiFailedByConv((prev) => {
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });
      delete conversationCacheRef.current[conversationId];

      const res = await api.deleteConversation(conversationId);
      conversationCacheRef.current[res.activeConversationId] = res.messages;
      setConversations(res.conversations);
      activeConversationIdRef.current = res.activeConversationId;
      setActiveConversationId(res.activeConversationId);
      setChatMessages(res.messages);
    },
    [cancelAiRequest]
  );

  const clearChat = useCallback(async () => {
    const convId = activeConversationIdRef.current;
    cancelAiRequest(convId);
    const nextFailed = { ...failedByConvRef.current };
    delete nextFailed[convId];
    failedByConvRef.current = nextFailed;
    setAiFailedByConv((prev) => {
      const next = { ...prev };
      delete next[convId];
      return next;
    });
    const fresh = await api.clearAIHistory(convId);
    syncConversationMessages(convId, fresh);
  }, [cancelAiRequest, syncConversationMessages]);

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
      const nextSafeAvatar = isValidSafeAvatarSrc(user.avatarUrl) ? user.avatarUrl : null;
      setProfileAvatarUrl(nextSafeAvatar);
      await offlineDb.saveProfileAvatar(`user:${user.id}`, nextSafeAvatar);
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
        // Brand-new account -> promote guest progress cleanly (preserve guest avatar if account has none)
        const guestAvatar = await offlineDb.getProfileAvatar('guest');
        let syncedUser = user;
        if (!nextSafeAvatar && guestAvatar && isValidSafeAvatarSrc(guestAvatar)) {
          try {
            const profRes = await api.auth.updateProfile({
              name: user.name,
              avatarDataUrl: guestAvatar,
            });
            syncedUser = profRes.user;
            setAuthUser(syncedUser);
            authUserRef.current = syncedUser;
            setProfileAvatarUrl(
              isValidSafeAvatarSrc(syncedUser.avatarUrl) ? syncedUser.avatarUrl : null
            );
            await offlineDb.saveProfileAvatar(
              `user:${syncedUser.id}`,
              isValidSafeAvatarSrc(syncedUser.avatarUrl) ? syncedUser.avatarUrl : null
            );
            await offlineDb.saveAuthSession({
              token,
              user: syncedUser,
              savedAt: new Date().toISOString(),
            });
          } catch {
            // non-fatal
          }
        }
        const saved = await api.account.saveData(currentGuestSnapshot);
        await offlineDb.saveAccountSnapshot(syncedUser.id, {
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
        const cfg = appConfigRef.current;
        const syncPatch = resolveConfigPreferencesPatch(
          cfg,
          cloud.snapshot.preferences,
          readConfigSyncState()
        );
        const mergedCloudSnap: UserAccountSnapshot =
          Object.keys(syncPatch.patch).length > 0
            ? {
                ...cloud.snapshot,
                preferences: sanitizePreferences({
                  ...cloud.snapshot.preferences,
                  ...syncPatch.patch,
                }),
              }
            : cloud.snapshot;
        applySnapshotToState(mergedCloudSnap);
        await offlineDb.saveAccountSnapshot(user.id, {
          snapshot: mergedCloudSnap,
          updatedAt: cloud.updatedAt ?? new Date().toISOString(),
          dirtySync: Object.keys(syncPatch.patch).length > 0,
        });
        if (Object.keys(syncPatch.patch).length > 0) {
          void api.account.saveData(mergedCloudSnap).catch(() => {});
        }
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

  const nativeOAuthInFlightRef = useRef<{
    nonce: string;
    resolve: (cb: ParsedNativeOAuthCallback) => void;
  } | null>(null);

  const loginWithGooglePopup = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    setAuthError(null);

    if (isRunningInNativeContainer()) {
      let timer: number | null = null;
      try {
        const pkce = await generatePkcePair();
        const res = await api.auth.getGoogleUrl({
          mode: 'native',
          codeChallenge: pkce.codeChallenge,
          codeChallengeMethod: pkce.codeChallengeMethod,
        });
        if (!res.nonce || !/^[a-f0-9]{48}$/i.test(res.nonce)) {
          throw new Error('Server did not return a valid native sign-in nonce.');
        }

        const expectedNonce = res.nonce;
        savePendingNativeOAuth({
          nonce: expectedNonce,
          codeVerifier: pkce.codeVerifier,
          createdAt: Date.now(),
        });

        const callbackPromise = new Promise<ParsedNativeOAuthCallback>((resolve, reject) => {
          timer = window.setTimeout(() => {
            if (nativeOAuthInFlightRef.current?.nonce === expectedNonce) {
              nativeOAuthInFlightRef.current = null;
            }
            clearPendingNativeOAuth();
            reject(new Error('Google sign-in timed out. Please try again.'));
          }, 180_000);

          nativeOAuthInFlightRef.current = {
            nonce: expectedNonce,
            resolve,
          };
        });

        await openNativeOAuthBrowser(res.url);
        const callback = await callbackPromise;

        if (!callback.ok) {
          clearPendingNativeOAuth();
          throw new Error(formatNativeOAuthErrorMessage(callback.error));
        }

        const exchanged = await api.auth.exchangeNativeGoogleCode({
          exchange: callback.exchange,
          codeVerifier: pkce.codeVerifier,
        });
        clearPendingNativeOAuth();
        await completeAuthenticatedSignIn(exchanged.user, exchanged.token);
        return true;
      } catch (err) {
        clearPendingNativeOAuth();
        setAuthError(err instanceof Error ? err.message : 'Google sign-in unavailable.');
        return false;
      } finally {
        if (timer !== null) {
          window.clearTimeout(timer);
        }
        nativeOAuthInFlightRef.current = null;
        setAuthLoading(false);
      }
    }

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

  // Single native Android OAuth callback dispatcher (handles both warm in-flight promises and cold WebView resume)
  useEffect(() => {
    if (!isRunningInNativeContainer()) return;
    return subscribeNativeOAuthCallbacks((callback) => {
      const inFlight = nativeOAuthInFlightRef.current;
      if (inFlight && inFlight.nonce.toLowerCase() === callback.nonce.toLowerCase()) {
        nativeOAuthInFlightRef.current = null;
        inFlight.resolve(callback);
        return;
      }

      const pending = loadPendingNativeOAuth();
      if (!pending || pending.nonce.toLowerCase() !== callback.nonce.toLowerCase()) {
        return;
      }
      if (!callback.ok) {
        clearPendingNativeOAuth();
        setAuthError(formatNativeOAuthErrorMessage(callback.error));
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      setAuthError(null);
      void api.auth
        .exchangeNativeGoogleCode({
          exchange: callback.exchange,
          codeVerifier: pending.codeVerifier,
        })
        .then(async (exchanged) => {
          clearPendingNativeOAuth();
          await completeAuthenticatedSignIn(exchanged.user, exchanged.token);
        })
        .catch((err) => {
          clearPendingNativeOAuth();
          setAuthError(
            err instanceof Error ? err.message : 'Google sign-in could not be completed.'
          );
        })
        .finally(() => {
          setAuthLoading(false);
        });
    });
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

  const claimInitialAdmin = useCallback(
    async (params: { email: string; name?: string; password: string }): Promise<boolean> => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await api.admin.bootstrap(params);
        await completeAuthenticatedSignIn(res.user, res.token);
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to complete initial admin setup.');
        return false;
      } finally {
        setAuthLoading(false);
      }
    },
    [completeAuthenticatedSignIn]
  );

  const logoutAccount = useCallback(async () => {
    setAdminPanelOpen(false);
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

      // Switch smoothly back to preserved Guest data WITHOUT leaking previous account theme/prefs
      const [guestEnv, guestAvatar] = await Promise.all([
        offlineDb.getGuestSnapshot(),
        offlineDb.getProfileAvatar('guest'),
      ]);
      setProfileAvatarUrl(
        guestAvatar && isValidSafeAvatarSrc(guestAvatar) ? guestAvatar : null
      );
      const activeCfg = appConfigRef.current;
      if (guestEnv?.snapshot) {
        const cfgPatch = resolveConfigPreferencesPatch(
          activeCfg,
          guestEnv.snapshot.preferences,
          readConfigSyncState()
        );
        const nextGuestSnap =
          Object.keys(cfgPatch.patch).length > 0
            ? {
                ...guestEnv.snapshot,
                preferences: sanitizePreferences({
                  ...guestEnv.snapshot.preferences,
                  ...cfgPatch.patch,
                }),
              }
            : guestEnv.snapshot;
        applySnapshotToState(nextGuestSnap);
      } else {
        applySnapshotToState({
          ...stateSnapshotRef.current,
          preferences: sanitizePreferences({
            ...FALLBACK_PREFS,
            appTheme: resolveEffectiveAppTheme(activeCfg.themes.defaultTheme, activeCfg),
            appThemeIsCustom: false,
            theme: activeCfg.themes.defaultColorMode,
            language: activeCfg.themes.defaultLanguage,
          }),
          bookmarks: [],
          favorites: [],
          readingProgress: DEFAULT_READING_PROGRESS,
          prayerLogs: {},
          tasbih: DEFAULT_TASBIH_LOCAL,
          quizAttempts: [],
          learningProgress: createDefaultLearningProgress(),
          announcementStates: {},
        });
      }
      setSessionPopupSettled(false);
      setActiveWalkthrough(null);
      setSyncStatus(isOnline ? 'synced' : 'offline_local');
      setAuthLoading(false);
    }
  }, [isOnline, applySnapshotToState]);

  const deleteAccount = useCallback(
    async (params: {
      confirm: 'DELETE';
      currentPassword?: string;
      confirmEmail?: string;
    }): Promise<{ ok: boolean; error?: string; code?: string }> => {
      const currentUser = authUserRef.current;
      if (!currentUser) {
        return { ok: false, error: 'You are not currently signed in.' };
      }
      setAuthError(null);
      setAuthLoading(true);
      try {
        await api.account.deleteAccount(params);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to delete account right now. Please try again.';
        const code =
          err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
            ? err.code
            : undefined;
        setAuthLoading(false);
        return { ok: false, error: message, code };
      }

      // Account deleted on server: clear ONLY account-scoped session & profile cache,
      // preserving all guest snapshot data, guest token, offline Quran, PDFs, and Adhan audio.
      const deletedUserId = currentUser.id;
      setAdminPanelOpen(false);
      setApiAuthToken(null);
      setAuthUser(null);
      authUserRef.current = null;
      setPendingMergeSummary(null);
      pendingCloudSnapshotRef.current = null;

      await Promise.all([
        offlineDb.clearAuthSession(),
        offlineDb.saveProfileAvatar(deletedUserId, null).catch(() => {}),
        offlineDb.savePendingProfileSync(deletedUserId, null).catch(() => {}),
      ]);

      const [guestEnv, guestAvatar] = await Promise.all([
        offlineDb.getGuestSnapshot(),
        offlineDb.getProfileAvatar('guest'),
      ]);
      setProfileAvatarUrl(
        guestAvatar && isValidSafeAvatarSrc(guestAvatar) ? guestAvatar : null
      );
      if (guestEnv?.snapshot) {
        applySnapshotToState(guestEnv.snapshot);
      } else {
        applySnapshotToState({
          ...stateSnapshotRef.current,
          preferences: sanitizePreferences(FALLBACK_PREFS),
          bookmarks: [],
          favorites: [],
          readingProgress: DEFAULT_READING_PROGRESS,
          prayerLogs: {},
          tasbih: DEFAULT_TASBIH_LOCAL,
          quizAttempts: [],
          learningProgress: createDefaultLearningProgress(),
          announcementStates: {},
        });
      }
      setSessionPopupSettled(false);
      setActiveWalkthrough(null);
      setSyncStatus(isOnline ? 'synced' : 'offline_local');
      setAuthLoading(false);
      return { ok: true };
    },
    [isOnline, applySnapshotToState]
  );

  const updateUserProfile = useCallback(
    async (params: {
      displayName: string;
      avatarDataUrl?: string | null;
    }): Promise<{ ok: boolean; error?: string }> => {
      const nameResult = validateProfileDisplayName(params.displayName);
      if (!nameResult.ok) {
        return { ok: false, error: nameResult.error };
      }
      const validName = nameResult.value;

      if (
        params.avatarDataUrl !== undefined &&
        params.avatarDataUrl !== null &&
        !isValidSafeAvatarSrc(params.avatarDataUrl)
      ) {
        return {
          ok: false,
          error: 'Profile image format is invalid. Please upload a JPG, PNG, or WebP photo.',
        };
      }

      const now = new Date().toISOString();
      const prevUser = authUserRef.current;
      const prevPrefs = stateSnapshotRef.current.preferences;
      const prevAvatar = profileAvatarUrl;
      const nextAvatarRemoved =
        params.avatarDataUrl === null
          ? true
          : typeof params.avatarDataUrl === 'string'
            ? false
            : prevPrefs.profile?.avatarRemoved;

      const nextPrefs: UserPreferences = {
        ...prevPrefs,
        profile: {
          displayName: validName,
          customized: true,
          avatarRemoved: nextAvatarRemoved,
          updatedAt: now,
        },
      };
      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        preferences: nextPrefs,
      };

      setPreferences(nextPrefs);
      stateSnapshotRef.current = nextSnapshot;

      const scope = prevUser ? `user:${prevUser.id}` : 'guest';
      if (params.avatarDataUrl !== undefined) {
        const nextSafeAvatar = params.avatarDataUrl ?? null;
        setProfileAvatarUrl(nextSafeAvatar);
        await offlineDb.saveProfileAvatar(scope, nextSafeAvatar);
      }

      if (!prevUser) {
        const online = isOnline && (await verifyOnlineConnectivity());
        await persistSnapshotLocally(nextSnapshot, !online);
        if (online) {
          try {
            await api.savePreferences(nextPrefs);
          } catch {
            await persistSnapshotLocally(nextSnapshot, true);
          }
        }
        return { ok: true };
      }

      // Signed-in account profile update (optimistic local save + server sync)
      const optimisticUser: AuthUser = {
        ...prevUser,
        name: validName,
        avatarUrl:
          params.avatarDataUrl !== undefined
            ? (params.avatarDataUrl ?? undefined)
            : prevUser.avatarUrl,
      };
      setAuthUser(optimisticUser);
      authUserRef.current = optimisticUser;
      const existingSession = await offlineDb.getAuthSession();
      if (existingSession?.token) {
        await offlineDb.saveAuthSession({
          token: existingSession.token,
          user: optimisticUser,
          savedAt: now,
        });
      }
      await persistSnapshotLocally(nextSnapshot, true);

      const reachable = isOnline && (await verifyOnlineConnectivity());
      if (!reachable) {
        await offlineDb.savePendingProfileSync(prevUser.id, {
          name: validName,
          avatarDataUrl: params.avatarDataUrl,
          updatedAt: now,
        });
        setSyncStatus('offline_local');
        return { ok: true };
      }

      setSyncStatus('syncing');
      try {
        const res = await api.auth.updateProfile({
          name: validName,
          avatarDataUrl: params.avatarDataUrl,
        });
        await offlineDb.savePendingProfileSync(prevUser.id, null);
        setAuthUser(res.user);
        authUserRef.current = res.user;
        const confirmedAvatar = isValidSafeAvatarSrc(res.user.avatarUrl)
          ? res.user.avatarUrl
          : null;
        setProfileAvatarUrl(confirmedAvatar);
        await offlineDb.saveProfileAvatar(`user:${res.user.id}`, confirmedAvatar);
        if (existingSession?.token) {
          await offlineDb.saveAuthSession({
            token: existingSession.token,
            user: res.user,
            savedAt: new Date().toISOString(),
          });
        }
        await syncAccountToCloudIfSignedIn(nextSnapshot);
        return { ok: true };
      } catch (err) {
        const isNetErr =
          err instanceof TypeError ||
          (err instanceof ApiError && err.retryable) ||
          (typeof navigator !== 'undefined' && !navigator.onLine);
        if (isNetErr) {
          await offlineDb.savePendingProfileSync(prevUser.id, {
            name: validName,
            avatarDataUrl: params.avatarDataUrl,
            updatedAt: now,
          });
          setSyncStatus('offline_local');
          return { ok: true };
        }
        // Revert optimistic update on strict server validation failure (4xx)
        setPreferences(prevPrefs);
        stateSnapshotRef.current = {
          ...stateSnapshotRef.current,
          preferences: prevPrefs,
        };
        setAuthUser(prevUser);
        authUserRef.current = prevUser;
        setProfileAvatarUrl(prevAvatar);
        await offlineDb.saveProfileAvatar(scope, prevAvatar);
        if (existingSession?.token) {
          await offlineDb.saveAuthSession({
            token: existingSession.token,
            user: prevUser,
            savedAt: new Date().toISOString(),
          });
        }
        await persistSnapshotLocally(
          { ...stateSnapshotRef.current, preferences: prevPrefs },
          false
        );
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to save profile changes.',
        };
      }
    },
    [
      isOnline,
      profileAvatarUrl,
      persistSnapshotLocally,
      syncAccountToCloudIfSignedIn,
    ]
  );

  const profileDisplayName = useMemo(() => {
    if (authUser) {
      return authUser.name.trim() || preferences.profile?.displayName?.trim() || authUser.email;
    }
    return preferences.profile?.displayName?.trim() || 'Guest Companion';
  }, [authUser, preferences.profile?.displayName]);

  const hasCustomProfileName = useMemo(
    () => Boolean(authUser) || Boolean(preferences.profile?.displayName?.trim()),
    [authUser, preferences.profile?.displayName]
  );

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      const reachable = await verifyOnlineConnectivity();
      if (!reachable) {
        setSyncStatus('offline_local');
        return;
      }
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
    if (tool === 'qibla') {
      void primeQiblaCompassPermissionFromGesture();
    }
    setActiveTool(tool);
    setActiveTab('tools');
  }, []);

  const openNobleQuran = useCallback(() => {
    setSelectedSurahToOpen(null);
    setRequestedAyahToOpen(null);
    setQuranSubView('digital');
    setActiveTab('quran');
  }, []);

  const openSurah = useCallback((surahNumber: number) => {
    setRequestedAyahToOpen(null);
    setQuranSubView('digital');
    setSelectedSurahToOpen(surahNumber);
    setActiveTab('quran');
  }, []);

  const openPrintedQuran = useCallback(() => {
    setSelectedSurahToOpen(null);
    setRequestedAyahToOpen(null);
    setQuranSubView('printed');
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

  const clearRequestedDuaCategory = useCallback(() => {
    setRequestedDuaCategory(null);
  }, []);

  const clearRequestedSettingsSection = useCallback(() => {
    setRequestedSettingsSection(null);
  }, []);

  const navigateAnnouncementRoute = useCallback(
    (route: AnnouncementTargetRoute) => {
      if (route.kind === 'tab') {
        setActiveTab(route.tab);
      } else if (route.kind === 'settings') {
        openSettingsSection(route.section);
      } else if (route.kind === 'tool') {
        openTool(route.tool);
      } else if (route.kind === 'quran') {
        if (route.subView === 'printed') {
          openPrintedQuran();
        } else if (typeof route.surahNumber === 'number') {
          openSurah(route.surahNumber);
        } else {
          openNobleQuran();
        }
      } else if (route.kind === 'assistant') {
        if (route.prompt) {
          askAiWithPrompt(route.prompt);
        } else {
          setActiveTab('assistant');
        }
      } else if (route.kind === 'install') {
        navigateToInstallCenter();
      }
    },
    [openSettingsSection, openTool, openPrintedQuran, openSurah, openNobleQuran, askAiWithPrompt]
  );

  const persistAnnouncementStatesMap = useCallback(
    async (nextMap: Record<string, AnnouncementUserRecord>) => {
      announcementStatesRef.current = nextMap;
      setAnnouncementStates(nextMap);
      const nextSnapshot: UserAccountSnapshot = {
        ...stateSnapshotRef.current,
        announcementStates: nextMap,
      };
      stateSnapshotRef.current = nextSnapshot;
      await persistSnapshotLocally(nextSnapshot, Boolean(authUserRef.current));
      if (authUserRef.current) {
        await syncAccountToCloudIfSignedIn(nextSnapshot);
      }
    },
    [persistSnapshotLocally, syncAccountToCloudIfSignedIn]
  );

  const exploreWhatsNewAnnouncement = useCallback(
    async (announcement: AppAnnouncement, options?: { fromPopup?: boolean }) => {
      if (announcement.id === QALB_REBRANDING_ANNOUNCEMENT_ID) {
        markQalbRebrandingAnnouncementSeen();
        setQalbRebrandingSeen(true);
      }
      if (options?.fromPopup) {
        setSessionPopupSettled(true);
      }
      const nextMap = applyAnnouncementAction(
        announcementStatesRef.current,
        announcement.id,
        'explored'
      );
      await persistAnnouncementStatesMap(nextMap);
      navigateAnnouncementRoute(announcement.targetRoute);
      if (announcement.walkthroughSteps && announcement.walkthroughSteps.length > 0) {
        setActiveWalkthrough({ announcement, stepIndex: 0 });
      }
    },
    [persistAnnouncementStatesMap, navigateAnnouncementRoute]
  );

  const skipWhatsNewAnnouncement = useCallback(
    async (announcementId: string) => {
      setSessionPopupSettled(true);
      const nextMap = applyAnnouncementAction(
        announcementStatesRef.current,
        announcementId,
        'skipped'
      );
      await persistAnnouncementStatesMap(nextMap);
    },
    [persistAnnouncementStatesMap]
  );

  const deferWhatsNewAnnouncement = useCallback(async (announcementId: string) => {
    setSessionPopupSettled(true);
    const scope = authUserRef.current ? `user:${authUserRef.current.id}` : 'guest';
    const nextSessionSet = writeSessionDeferredId(scope, announcementId);
    setSessionDeferredIds(nextSessionSet);

    const prev = announcementDeferralsRef.current;
    const prevRec = prev[announcementId];
    const nextDeferrals: Record<string, AnnouncementDeferralRecord> = {
      ...prev,
      [announcementId]: {
        deferredAt: new Date().toISOString(),
        deferCount: (prevRec?.deferCount ?? 0) + 1,
      },
    };
    announcementDeferralsRef.current = nextDeferrals;
    setAnnouncementDeferrals(nextDeferrals);
    await offlineDb.saveAnnouncementDeferrals(scope, nextDeferrals);
  }, []);

  const markAllAnnouncementsSeen = useCallback(async () => {
    const { nextStates, changed } = markAllAnnouncementsSeenInMap(
      APP_ANNOUNCEMENTS,
      announcementStatesRef.current
    );
    if (changed) {
      await persistAnnouncementStatesMap(nextStates);
    }
  }, [persistAnnouncementStatesMap]);

  const finishWalkthrough = useCallback(() => {
    setActiveWalkthrough(null);
  }, []);

  const advanceWalkthroughStep = useCallback(() => {
    const curr = activeWalkthrough;
    if (!curr) return;
    const steps = curr.announcement.walkthroughSteps ?? [];
    const currentStep = steps[curr.stepIndex];
    const nextIndex = curr.stepIndex + 1;
    if (nextIndex >= steps.length) {
      setActiveWalkthrough(null);
      return;
    }
    const nextStep = steps[nextIndex];
    if (nextStep?.actionRoute) {
      navigateAnnouncementRoute(nextStep.actionRoute);
    } else if (currentStep?.actionRoute) {
      navigateAnnouncementRoute(currentStep.actionRoute);
    }
    setActiveWalkthrough({
      ...curr,
      stepIndex: nextIndex,
    });
  }, [activeWalkthrough, navigateAnnouncementRoute]);

  const unreadAnnouncementsCount = useMemo(
    () => getUnreadAnnouncementsCount(APP_ANNOUNCEMENTS, announcementStates),
    [announcementStates]
  );

  const pendingPopupAnnouncement = useMemo(
    () =>
      loadingState
        ? null
        : selectNextPopupAnnouncement({
            announcements: APP_ANNOUNCEMENTS,
            states: announcementStates,
            deferrals: announcementDeferrals,
            sessionDeferredIds,
            sessionPopupSettled,
            rebrandingSeen: qalbRebrandingSeen,
          }),
    [
      loadingState,
      announcementStates,
      announcementDeferrals,
      sessionDeferredIds,
      sessionPopupSettled,
      qalbRebrandingSeen,
    ]
  );

  // Enforce runtime feature/tool gating & revoke admin panel access immediately when unauthorized
  useEffect(() => {
    if (!authUser?.isAdmin && adminPanelOpen) {
      setAdminPanelOpen(false);
    }
  }, [authUser?.isAdmin, adminPanelOpen]);

  useEffect(() => {
    if (typeof document !== 'undefined' && appConfig.branding.appName) {
      document.title = `${appConfig.branding.appName} — ${appConfig.branding.tagline}`;
    }
  }, [appConfig.branding.appName, appConfig.branding.tagline]);

  useEffect(() => {
    if (activeTab === 'quran' && !isFeatureEnabledInConfig(appConfig, 'quran')) {
      setActiveTab('home');
    } else if (activeTab === 'assistant' && !isFeatureEnabledInConfig(appConfig, 'assistant')) {
      setActiveTab('home');
    } else if (activeTab === 'tools' && !isFeatureEnabledInConfig(appConfig, 'tools')) {
      setActiveTab('home');
    } else if (
      activeTab === 'tools' &&
      activeTool !== 'overview' &&
      !isToolEnabledInConfig(appConfig, activeTool)
    ) {
      setActiveTool('overview');
    }
  }, [appConfig, activeTab, activeTool]);

  const isFeatureEnabled = useCallback(
    (feature: AppFeatureKey) => isFeatureEnabledInConfig(appConfig, feature),
    [appConfig]
  );

  const isToolEnabled = useCallback(
    (tool: ToolId) => isToolEnabledInConfig(appConfig, tool),
    [appConfig]
  );

  const openAdminControlPanel = useCallback(() => {
    if (authUserRef.current?.isAdmin) {
      setAdminPanelOpen(true);
    }
  }, []);

  const closeAdminControlPanel = useCallback(() => {
    setAdminPanelOpen(false);
  }, []);

  const applyPublishedAppConfig = useCallback(
    async (nextConfig: AppRuntimeConfig) => {
      const normalized = normalizeAppRuntimeConfig(nextConfig);
      appConfigRef.current = normalized;
      setAppConfig(normalized);
      writeCachedBrandingSnapshot(normalized);
      await offlineDb.saveAppConfig(normalized);

      const curPrefs = stateSnapshotRef.current.preferences;
      const configSync = resolveConfigPreferencesPatch(
        normalized,
        curPrefs,
        readConfigSyncState()
      );

      writeConfigSyncState({
        lastAppliedRev: configSync.nextLastAppliedRev,
        lastAppliedDefaultTheme: configSync.nextLastAppliedDefaultTheme,
        clearUserThemeOverride: configSync.clearUserThemeOverride,
      });

      const adhanPatchPublished = resolveRemoteDefaultAdhanPatch(
        normalized,
        curPrefs.adhanSettings
      );
      if (Object.keys(configSync.patch).length > 0 || adhanPatchPublished) {
        await updatePreferences({
          ...configSync.patch,
          ...(adhanPatchPublished
            ? {
                adhanSettings: normalizeAdhanSettings(
                  { ...curPrefs.adhanSettings, ...adhanPatchPublished },
                  curPrefs.notifications
                ),
              }
            : {}),
        });
      }
    },
    [updatePreferences]
  );

  const refreshPublicConfig = useCallback(async () => {
    if (configRefreshInFlightRef.current) {
      return configRefreshInFlightRef.current;
    }
    const run = (async () => {
      try {
        const res = await api.config.getPublic();
        if (res?.config) {
          lastConfigRefreshAtRef.current = Date.now();
          await applyPublishedAppConfig(res.config);
          if (
            activeTabRef.current !== 'quran' &&
            !(activeTabRef.current === 'tools' && activeToolRef.current === 'tasbih')
          ) {
            void checkAndSyncLiveContent();
          }
        }
      } catch {
        // Keep existing cached config silently
      } finally {
        configRefreshInFlightRef.current = null;
      }
    })();
    configRefreshInFlightRef.current = run;
    return run;
  }, [applyPublishedAppConfig]);

  useEffect(() => {
    refreshPublicConfigIfDueRef.current = () => {
      const CONFIG_REFRESH_THROTTLE_MS = 20 * 60 * 1000; // 20 minutes (within 15–30 min window)
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (
        activeTabRef.current === 'quran' ||
        (activeTabRef.current === 'tools' && activeToolRef.current === 'tasbih')
      ) {
        return;
      }
      if (configRefreshInFlightRef.current) return;
      if (Date.now() - lastConfigRefreshAtRef.current < CONFIG_REFRESH_THROTTLE_MS) {
        return;
      }
      void refreshPublicConfig();
    };
  }, [refreshPublicConfig]);

  const dismissOperationsBanner = useCallback(() => {
    const id = appConfig.operations.bannerId || 'banner-1';
    setDismissedBannerId(id);
    try {
      window.localStorage.setItem('qalb_dismissed_banner_id', id);
    } catch {
      // ignore
    }
  }, [appConfig.operations.bannerId]);

  const isOperationsBannerVisible = useMemo(() => {
    if (!appConfig.operations.bannerEnabled) return false;
    if (!appConfig.operations.bannerTitle && !appConfig.operations.bannerMessage) return false;
    return dismissedBannerId !== (appConfig.operations.bannerId || 'banner-1');
  }, [appConfig.operations, dismissedBannerId]);

  const value = useMemo<NoorContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      activeTool,
      openTool,
      quranSubView,
      setQuranSubView,
      openNobleQuran,
      openPrintedQuran,
      selectedSurahToOpen,
      openSurah,
      requestedAyahToOpen,
      openSurahAyah,
      clearRequestedAyahToOpen,
      prefilledAiPrompt,
      askAiWithPrompt,
      clearPrefilledAiPrompt,
      isOnline,
      syncStatus,
      lastSyncedAt,
      loadingState,
      stateError,
      preferences,
      updatePreferences,
      toggleTheme,
      setAppTheme,
      toggleAppTheme,
      prayerTimes,
      prayerLoading,
      prayerError,
      refreshPrayerTimes,
      locationPermission,
      locationStatus,
      locationStatusMessage,
      locationIsOutdated,
      locationLastUpdatedAt,
      refreshAutoLocation,
      notificationPermission,
      scheduledNotificationCount,
      scheduledAdhanCount,
      enableBrowserNotifications,
      enableNotificationsFromOnboarding,
      openNotificationSettings,
      pushPlatform,
      pushStatus,
      pushLoading,
      pushMessage,
      refreshPushStatus,
      enableWebPush,
      disableWebPush,
      sendTestNotification,
      requestedDuaCategory,
      clearRequestedDuaCategory,
      requestedSettingsSection,
      clearRequestedSettingsSection,
      openSettingsSection,
      openWhatsNewCenter,
      adhanPlayerState,
      updateAdhanSettings,
      announcementStates,
      announcementDeferrals,
      unreadAnnouncementsCount,
      pendingPopupAnnouncement,
      activeWalkthrough,
      exploreWhatsNewAnnouncement,
      skipWhatsNewAnnouncement,
      deferWhatsNewAnnouncement,
      markAllAnnouncementsSeen,
      advanceWalkthroughStep,
      finishWalkthrough,
      navigateAnnouncementRoute,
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
      aiQueuesByConv,
      aiActiveByConv,
      aiFailedByConv,
      enqueueAiQuestion,
      retryFailedAiQuestion,
      dismissFailedAiQuestion,
      cancelAiRequest,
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
      deleteAccount,
      confirmGuestMerge,
      dismissGuestMergeAndUseCloud,
      syncNow,
      profileDisplayName,
      hasCustomProfileName,
      profileAvatarUrl,
      updateUserProfile,
      appConfig,
      isFeatureEnabled,
      isToolEnabled,
      adminPanelOpen,
      openAdminControlPanel,
      closeAdminControlPanel,
      applyPublishedAppConfig,
      refreshPublicConfig,
      claimInitialAdmin,
      isOperationsBannerVisible,
      dismissOperationsBanner,
      exportGuestBackup,
      importAndMergeGuestBackup,
    }),
    [
      activeTab,
      activeTool,
      openTool,
      quranSubView,
      openNobleQuran,
      openPrintedQuran,
      selectedSurahToOpen,
      openSurah,
      requestedAyahToOpen,
      openSurahAyah,
      clearRequestedAyahToOpen,
      prefilledAiPrompt,
      askAiWithPrompt,
      clearPrefilledAiPrompt,
      isOnline,
      syncStatus,
      lastSyncedAt,
      loadingState,
      stateError,
      preferences,
      updatePreferences,
      toggleTheme,
      setAppTheme,
      toggleAppTheme,
      prayerTimes,
      prayerLoading,
      prayerError,
      refreshPrayerTimes,
      locationPermission,
      locationStatus,
      locationStatusMessage,
      locationIsOutdated,
      locationLastUpdatedAt,
      refreshAutoLocation,
      notificationPermission,
      scheduledNotificationCount,
      scheduledAdhanCount,
      enableBrowserNotifications,
      enableNotificationsFromOnboarding,
      openNotificationSettings,
      pushPlatform,
      pushStatus,
      pushLoading,
      pushMessage,
      refreshPushStatus,
      enableWebPush,
      disableWebPush,
      sendTestNotification,
      requestedDuaCategory,
      clearRequestedDuaCategory,
      requestedSettingsSection,
      clearRequestedSettingsSection,
      openSettingsSection,
      openWhatsNewCenter,
      adhanPlayerState,
      updateAdhanSettings,
      announcementStates,
      announcementDeferrals,
      unreadAnnouncementsCount,
      pendingPopupAnnouncement,
      activeWalkthrough,
      exploreWhatsNewAnnouncement,
      skipWhatsNewAnnouncement,
      deferWhatsNewAnnouncement,
      markAllAnnouncementsSeen,
      advanceWalkthroughStep,
      finishWalkthrough,
      navigateAnnouncementRoute,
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
      aiQueuesByConv,
      aiActiveByConv,
      aiFailedByConv,
      enqueueAiQuestion,
      retryFailedAiQuestion,
      dismissFailedAiQuestion,
      cancelAiRequest,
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
      deleteAccount,
      confirmGuestMerge,
      dismissGuestMergeAndUseCloud,
      syncNow,
      profileDisplayName,
      hasCustomProfileName,
      profileAvatarUrl,
      updateUserProfile,
      appConfig,
      isFeatureEnabled,
      isToolEnabled,
      adminPanelOpen,
      openAdminControlPanel,
      closeAdminControlPanel,
      applyPublishedAppConfig,
      refreshPublicConfig,
      claimInitialAdmin,
      isOperationsBannerVisible,
      dismissOperationsBanner,
      exportGuestBackup,
      importAndMergeGuestBackup,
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

export type MainTab = 'home' | 'quran' | 'assistant' | 'tools' | 'profile' | 'settings';
export type QuranSubView = 'digital' | 'printed';
export type ArabicDisplayStyle = 'nurani' | 'standard';

export type ToolId =
  | 'overview'
  | 'prayer-times'
  | 'qibla'
  | 'nearby-mosques'
  | 'dua'
  | 'hadith'
  | 'tasbih'
  | 'quiz'
  | 'zakat'
  | 'calendar'
  | 'ramadan'
  | 'reels';

export type AppLanguage = 'en' | 'bn' | 'ar';
export type ThemeMode = 'light' | 'dark';
export type AppThemeId = 'classic' | 'premium-3d';

export type CalculationMethodId =
  | 'MuslimWorldLeague'
  | 'NorthAmerica'
  | 'Egyptian'
  | 'UmmAlQura'
  | 'Karachi'
  | 'Dubai'
  | 'Singapore'
  | 'Tehran'
  | 'Turkey'
  | 'MoonsightingCommittee'
  | 'Kuwait'
  | 'Qatar';

export type MadhabId = 'Shafi' | 'Hanafi';

export type LocationPermissionState =
  | 'granted'
  | 'prompt'
  | 'denied'
  | 'unsupported'
  | 'unknown';

export type LocationDetectionStatus =
  | 'idle'
  | 'checking'
  | 'detecting'
  | 'geocoding'
  | 'ready'
  | 'permission_prompt'
  | 'permission_denied'
  | 'gps_disabled'
  | 'timeout'
  | 'unavailable'
  | 'offline_cached';

export interface UserLocation {
  area?: string;
  city: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  source?: 'preset' | 'gps' | 'manual';
  accuracyMeters?: number;
  updatedAt?: string;
}

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';
export type QuranLayoutMode = 'comfortable' | 'compact';
export type QuranReadingMode = 'verse' | 'mushaf';
export type MushafTranslationMode = 'bn' | 'en' | 'both' | 'none';

export type ObligatoryPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type AdhanAudioMode = 'full_adhan' | 'chime' | 'silent';

export interface PrayerAudioSetting {
  notificationEnabled: boolean;
  adhanEnabled: boolean;
  adhanTrackId: string; // 'default' or specific AdhanTrack.id
  reminderMinutesBefore: 0 | 5 | 10 | 15;
}

export interface AdhanSettings {
  globalEnabled: boolean;
  playbackMode: AdhanAudioMode;
  defaultTrackId: string;
  defaultTrackIdIsCustom?: boolean;
  volume: number; // 0..100 (in-app audio element volume)
  muted: boolean;
  perPrayer: Record<ObligatoryPrayerKey, PrayerAudioSetting>;
}

export interface AdhanTrack {
  id: string;
  title: string;
  titleBengali: string;
  titleArabic: string;
  reciter: string;
  style: string;
  styleTag: string;
  locationLabel: string;
  description: string;
  durationSec: number;
  fileSizeBytes: number;
  fileSizeLabel: string;
  url: string;
  licenseName: string;
  licenseUrl: string;
  sourceUrl: string;
  attributionNote: string;
  supportsFajrTathweeb: boolean;
}

export interface DuaReminderSlot {
  enabled: boolean;
  time: string; // HH:MM in 24-hour local time
}

export interface DuaRemindersConfig {
  morning: DuaReminderSlot;
  evening: DuaReminderSlot;
  night: DuaReminderSlot;
}

export type AyatReminderFrequency = 'daily' | 'few_per_week';
export type AyatReminderPeriod = 'morning' | 'afternoon' | 'evening' | 'custom';

export interface AyatReminderConfig {
  enabled: boolean;
  frequency: AyatReminderFrequency;
  period: AyatReminderPeriod;
  time: string; // HH:MM in 24-hour local time
  daysOfWeek?: number[]; // 0=Sun..6=Sat for 'few_per_week'
  language?: AppLanguage | 'app';
  quietHoursEnabled?: boolean;
  quietHoursStart?: string; // HH:MM 24-hour local time
  quietHoursEnd?: string; // HH:MM 24-hour local time
}

export interface UserPreferences {
  language: AppLanguage;
  theme: ThemeMode;
  appTheme?: AppThemeId;
  appThemeIsCustom?: boolean;
  heroAnimationEnabled?: boolean;
  location: UserLocation;
  locationAutoMode?: boolean;
  calculationMethod: CalculationMethodId;
  calculationMethodAutoMode?: boolean;
  madhab: MadhabId;
  madhabAutoMode?: boolean;
  notifications: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
    islamicEvents: boolean;
    browserEnabled?: boolean;
    prePrayerReminderEnabled?: boolean;
    exactPrayerTimeEnabled?: boolean;
    duaReminders?: DuaRemindersConfig;
    ayatReminder?: AyatReminderConfig;
    adhanAudio?: 'silent' | 'chime';
  };
  adhanSettings?: AdhanSettings;
  quranShowArabic: boolean;
  quranShowBengali: boolean;
  quranShowEnglish: boolean;
  quranShowBengaliTranslit: boolean;
  quranShowEnglishTranslit: boolean;
  quranArabicSize: FontScale;
  quranBengaliSize: 'sm' | 'md' | 'lg';
  quranEnglishSize: 'sm' | 'md' | 'lg';
  quranTranslitSize: 'sm' | 'md' | 'lg';
  quranLayout: QuranLayoutMode;
  quranReadingMode?: QuranReadingMode;
  mushafTranslationMode?: MushafTranslationMode;
  arabicStyle?: ArabicDisplayStyle;
  hijriAdjustment?: -1 | 0 | 1;
  profile?: UserProfilePreferences;
}

export interface UserProfilePreferences {
  displayName?: string;
  customized?: boolean;
  avatarRemoved?: boolean;
  updatedAt?: string;
}

export interface SurahMeta {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  meaningEnglish: string;
  nameBengali: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
  juzStart: number;
}

export interface AyahItem {
  number: number; // global ayah number 1..6236
  numberInSurah: number;
  arabic: string;
  english: string;
  bengali: string;
  transliterationEnglish: string;
  transliterationBengali?: string;
  tafsir?: string;
  audioUrl: string;
}

export interface SurahDetail {
  meta: SurahMeta;
  ayahs: AyahItem[];
  source: string;
  hasVerifiedBengaliTranslit: boolean;
  bengaliTranslitNote?: string;
  contentRevision?: number;
}

export interface PrayerTimeEntry {
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  nameArabic: string;
  nameBengali: string;
  timeIso: string;
  formattedTime: string;
  isNext: boolean;
}

export interface PrayerTimesResponse {
  dateIso: string;
  locationDate: string;
  locationDateFormatted: string;
  timezone: string;
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: string;
  qiblaDirection: number;
  currentPrayerStatus: string;
  nextPrayer: PrayerTimeEntry;
  sunrise: PrayerTimeEntry;
  prayers: PrayerTimeEntry[];
}

export interface PrayerLogDay {
  dateKey: string;
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
}

export type BookmarkType = 'ayah' | 'dua' | 'hadith' | 'ai_answer';

export interface BookmarkItem {
  id: string;
  type: BookmarkType;
  title: string;
  subtitle: string;
  arabic?: string;
  translation?: string;
  reference?: string;
  createdAt: string;
}

export type FavoriteType = 'dua' | 'hadith' | 'ayah';

export interface FavoriteItem {
  id: string;
  type: FavoriteType;
  itemId: string;
  title: string;
  subtitle: string;
  arabic?: string;
  translation?: string;
  reference?: string;
  createdAt: string;
}

export interface ReadingProgress {
  surahNumber: number;
  ayahNumber: number;
  surahNameEnglish: string;
  surahNameArabic: string;
  updatedAt: string;
}

export type CitationVerificationStatus =
  | 'verified_retrieved'
  | 'valid_reference_unverified_text'
  | 'unverified_or_invalid';

export interface AIQuranReference {
  surahAndAyah: string;
  surahNumber?: number;
  ayahNumber?: number;
  arabicText?: string;
  translationText?: string;
  sourceTitle?: string;
  verificationStatus?: CitationVerificationStatus;
  summary: string;
}

export interface AIHadithReference {
  collectionAndNumber: string;
  gradingOrStatus: string;
  arabicText?: string;
  narrator?: string;
  sourceTitle?: string;
  verificationStatus?: CitationVerificationStatus;
  summary: string;
}

export interface AISourceCitationMeta {
  sourceId: string;
  title: string;
  sourceType: string;
  verificationStatus: string;
}

export interface AIConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIChatMessage {
  id: string;
  conversationId?: string;
  role: 'user' | 'assistant';
  content: string;
  explanation?: string;
  language: AppLanguage | 'auto';
  intent?: string;
  quranReferences?: AIQuranReference[];
  hadithReferences?: AIHadithReference[];
  madhabNotes?: string;
  sourcesUsed?: AISourceCitationMeta[];
  scholarlyDisclaimer?: string;
  suggestedFollowUps?: string[];
  createdAt: string;
}

export type DuaCategory =
  | 'Morning'
  | 'Evening'
  | 'Upon Waking'
  | 'Sleep'
  | 'Prayer'
  | 'After Salah'
  | 'Before Eating'
  | 'After Eating'
  | 'Entering & Leaving Home'
  | 'Entering & Leaving Mosque'
  | 'Travel'
  | 'Protection'
  | 'Forgiveness & Repentance'
  | 'Illness & Healing'
  | 'Guidance & Istikhara'
  | 'Knowledge'
  | 'Family'
  | 'Ramadan & Fasting'
  | 'Daily life';

export type DuaVerificationStatus =
  | 'quranic'
  | 'authentic_hadith'
  | 'recognized_source'
  | 'general_supplication'
  | 'partially_verified'
  | 'unverified';

export interface DuaItem {
  id: string;
  category: DuaCategory;
  title: string;
  titleBengali: string;
  titleArabic: string;
  arabic: string;
  transliteration: string;
  transliterationBengali?: string;
  english: string;
  bengali: string;
  source: string;
  reference: string;
  contextOfUse: string;
  contextOfUseBengali?: string;
  verificationStatus: DuaVerificationStatus;
  sourceType: 'quran' | 'hadith' | 'classical_compilation';
  provenance: string;
  audioRef?: string;
}

export type HadithCollection =
  | 'Sahih al-Bukhari'
  | 'Sahih Muslim'
  | "Jami' at-Tirmidhi"
  | 'Sunan Abi Dawud'
  | "Sunan an-Nasa'i"
  | 'Sunan Ibn Majah'
  | 'Riyad as-Salihin';

export type HadithCategory =
  | 'Faith & Sincerity'
  | 'Prayer & Worship'
  | 'Character & Manners'
  | 'Charity & Kindness'
  | 'Knowledge'
  | 'Family & Community'
  | 'Dua & Dhikr'
  | 'Repentance & Patience';

export type HadithAuthenticityGrade =
  | 'Sahih (Authentic)'
  | 'Hasan (Sound)'
  | 'Hasan Sahih'
  | 'Weak (Daif)'
  | 'Grade Not Verified';

export type HadithVerificationStatus =
  | 'verified_primary'
  | 'verified_secondary_compilation'
  | 'partially_verified'
  | 'unverified';

export interface HadithItem {
  id: string;
  collection: HadithCollection;
  book: string;
  chapter: string;
  hadithNumber: string;
  crossReferences?: string;
  category: HadithCategory;
  authenticity: HadithAuthenticityGrade;
  gradingScholarOrSource: string;
  verificationStatus: HadithVerificationStatus;
  provenance: string;
  narrator: string;
  arabic: string;
  english: string;
  bengali: string;
  note: string;
}

export interface TasbihItem {
  id: string;
  label: string;
  arabic: string;
  bengali: string;
  meaning: string;
  transliteration?: string;
  source?: string;
  reference?: string;
  recommendedCount?: number;
  recommendedCountNote?: string;
  isPreset?: boolean;
  count: number;
  target: number;
  totalLifetime: number;
  sessionsCompleted?: number;
  lastCompletedAt?: string;
}

export interface TasbihSessionRecord {
  id: string;
  dhikrId: string;
  label: string;
  arabic: string;
  count: number;
  target: number;
  completedAt: string;
}

export type LearningCategoryId =
  | 'aqeedah'
  | 'salah'
  | 'quran'
  | 'hadith'
  | 'seerah'
  | 'manners'
  | 'ramadan'
  | 'zakat_hajj'
  | 'history';

export type LearningDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface LearningCategoryMeta {
  id: LearningCategoryId;
  titleEn: string;
  titleBn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleBn: string;
  subtitleAr: string;
}

export interface LearningTopicSection {
  headingEn: string;
  headingBn: string;
  headingAr: string;
  bodyEn: string;
  bodyBn: string;
  bodyAr: string;
  arabicQuote?: string;
  quoteSource?: string;
}

export interface LearningTopic {
  id: string;
  categoryId: LearningCategoryId;
  difficulty: LearningDifficulty;
  estimatedMinutes: number;
  titleEn: string;
  titleBn: string;
  titleAr: string;
  summaryEn: string;
  summaryBn: string;
  summaryAr: string;
  keyTakeawaysEn: string[];
  keyTakeawaysBn: string[];
  keyTakeawaysAr: string[];
  sections: LearningTopicSection[];
  primarySources: string[];
  scholarlyDifferenceNoteEn?: string;
  scholarlyDifferenceNoteBn?: string;
  scholarlyDifferenceNoteAr?: string;
}

export interface TopicProgressRecord {
  topicId: string;
  status: 'not_started' | 'in_progress' | 'completed';
  lastSectionIndex: number;
  totalSections: number;
  lastVisitedAt: string;
  completedAt?: string;
}

export interface LearningProgressState {
  completedTopicIds: string[];
  topicProgress: Record<string, TopicProgressRecord>;
  lastTopicId?: string;
  updatedAt: string;
}

export type QuizCategory =
  | LearningCategoryId
  | 'Islamic History'
  | 'Quran'
  | 'Hadith'
  | 'Seerah'
  | 'Basic Islamic Knowledge';

export type QuizDifficulty = LearningDifficulty | 'Scholar';

export type QuizQuestionType = 'mcq' | 'boolean';

export interface QuizQuestion {
  id: string;
  categoryId?: LearningCategoryId;
  category: QuizCategory;
  topicId?: string;
  difficulty: QuizDifficulty;
  type?: QuizQuestionType;
  question: string;
  questionBn?: string;
  questionAr?: string;
  options: string[];
  optionsBn?: string[];
  optionsAr?: string[];
  correctIndex: number;
  explanation: string;
  explanationBn?: string;
  explanationAr?: string;
  sourceReference: string;
  scholarlyDifferenceNote?: string;
  scholarlyDifferenceNoteBn?: string;
  scholarlyDifferenceNoteAr?: string;
  isAiGenerated?: boolean;
}

export interface QuizAttempt {
  id: string;
  category: string;
  categoryId?: LearningCategoryId | 'all';
  topicId?: string;
  topicTitle?: string;
  difficulty: string;
  score: number;
  total: number;
  correctCount?: number;
  incorrectCount?: number;
  isAiGenerated: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  authProvider: 'email' | 'google';
  avatarUrl?: string;
  hasPassword?: boolean;
  role?: 'admin' | 'user';
  isAdmin?: boolean;
  createdAt: string;
}

export type AuthMergeStrategy = 'keep_guest' | 'keep_account' | 'latest';

export type AppFeatureKey =
  | 'quran'
  | 'printed-quran'
  | 'assistant'
  | 'tools'
  | 'learning'
  | 'quiz'
  | 'adhan'
  | 'offline-sync';

export type AppConfigToolKey = Exclude<ToolId, 'overview'>;

export type AppConfigOverrideKey = 'appTheme' | 'theme' | 'language';

export type AppTasbihMode = 'classic' | '3d';

export interface AppBrandingConfig {
  appName: string;
  tagline: string;
  arabicMark: string;
  logoUrl: string;
  attributionText: string;
}

export interface AppThemesConfig {
  defaultTheme: AppThemeId;
  defaultColorMode: ThemeMode;
  defaultLanguage: AppLanguage;
  enabledThemes: Record<AppThemeId, boolean>;
  forcedKeys: AppConfigOverrideKey[];
}

export interface AppTasbihConfig {
  enabledModes: Record<AppTasbihMode, boolean>;
  defaultMode: AppTasbihMode;
  targetPresets: number[];
  allowCustomDhikr: boolean;
}

export interface AppBannerCtaRoute {
  kind: 'none' | 'tab' | 'tool' | 'settings';
  tab?: MainTab;
  tool?: ToolId;
  settingsSection?: SettingsDeepLinkSection;
}

export interface AppOperationsConfig {
  bannerEnabled: boolean;
  bannerTone: 'info' | 'emerald' | 'amber';
  bannerTitle: string;
  bannerMessage: string;
  bannerCtaLabel: string;
  bannerCtaRoute: AppBannerCtaRoute;
  bannerId: string;
}

export interface AppContentVersionsConfig {
  quranRevision: number;
  quranSurahRevisions: Record<string, number>;
  pronunciationVersion: string;
  pronunciationRevision: number;
  pronunciationHasRemote: boolean;
  pronunciationSha256?: string;
}

export interface PronunciationDatasetManifest {
  hasRemoteDataset: boolean;
  version: string;
  revision: number;
  surahCount: number;
  ayahCount: number;
  byteSize: number;
  sha256: string;
  sourceLabel?: string;
  notes?: string;
  publishedAt: string;
  downloadUrl?: string;
}

export interface LiveContentManifest {
  quranRevision: number;
  quranSurahRevisions: Record<string, number>;
  updatedAt: string;
  pronunciation: PronunciationDatasetManifest;
}

export interface PronunciationDatasetRevisionSummary {
  revision: number;
  version: string;
  surahCount: number;
  ayahCount: number;
  byteSize: number;
  sha256: string;
  chunkCount: number;
  sourceLabel?: string;
  notes?: string;
  isActive: boolean;
  publishedAt: string;
  publishedBy?: string;
}

export interface AdminLiveContentStatus {
  manifest: LiveContentManifest;
  previousPronunciationRevision: number | null;
  history: PronunciationDatasetRevisionSummary[];
  clientDownloadTrackingAvailable: boolean;
  storageBackend: 'd1-chunked' | 'sqlite-chunked';
}

export interface AppRamadanConfig {
  /** Optional official YYYY-MM-DD start date (1 Ramadan) set by Admin / moon sighting */
  officialStartDate?: string;
  /** True when officialStartDate is officially confirmed; false = expected */
  isConfirmed: boolean;
  /** Ramadan length (29 or 30 days) once confirmed */
  lengthDays: 29 | 30;
  /** Optional short moon-sighting/source note */
  note?: string;
  /** Default Imsak precaution minutes before Fajr (0..30) */
  defaultImsakMinutesBeforeFajr: number;
}

export type AppUpdatePolicyMode = 'none' | 'recommended' | 'mandatory';

export interface AppUpdateRemoteConfig {
  enabled: boolean;
  mode: AppUpdatePolicyMode;
  /** Minimum Android versionCode required (0 disables remote floor check) */
  minRequiredVersionCode: number;
  /** Latest published Android versionCode on Google Play (0 = Play Core only) */
  latestVersionCode: number;
  /** Optional display version name (e.g., "3.1.0") */
  latestVersionName?: string;
  /** Optional short popup heading */
  title?: string;
  /** Optional short popup message */
  message?: string;
  /** Validated official Google Play Store listing URL */
  playStoreUrl?: string;
}

export interface AppRuntimeConfig {
  version: number;
  overrideRevision: number;
  updatedAt: string;
  updatedBy?: string;
  branding: AppBrandingConfig;
  themes: AppThemesConfig;
  features: Record<AppFeatureKey, boolean>;
  tools: Record<AppConfigToolKey, boolean>;
  tasbih: AppTasbihConfig;
  operations: AppOperationsConfig;
  defaultAdhanId?: string;
  ramadan?: AppRamadanConfig;
  appUpdate?: AppUpdateRemoteConfig;
  contentVersions?: AppContentVersionsConfig;
}

export interface AdminBootstrapStatus {
  adminEmailConfigured: boolean;
  envPasscodeConfigured: boolean;
  canClaimInitialPassword: boolean;
}

export type AnnouncementCategory =
  | 'new_feature'
  | 'ui_update'
  | 'improvement'
  | 'bug_fix'
  | 'important_notice'
  | 'app_update';

export type AnnouncementStatus = 'unseen' | 'seen' | 'skipped' | 'explored';

export type SettingsDeepLinkSection =
  | 'appearance'
  | 'language'
  | 'location'
  | 'hijri'
  | 'audio'
  | 'notifications'
  | 'quran'
  | 'quran-style'
  | 'quran-translation'
  | 'quran-pronunciation'
  | 'learning'
  | 'account'
  | 'storage'
  | 'whats-new'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'help';

export type AnnouncementTargetRoute =
  | { kind: 'tab'; tab: MainTab }
  | { kind: 'settings'; section: SettingsDeepLinkSection }
  | { kind: 'tool'; tool: ToolId }
  | { kind: 'quran'; subView: QuranSubView; surahNumber?: number }
  | { kind: 'assistant'; prompt?: string }
  | { kind: 'install' };

export interface LocalizedTextMap {
  en: string;
  bn: string;
  ar: string;
}

export interface LocalizedListMap {
  en: string[];
  bn: string[];
  ar: string[];
}

export interface AnnouncementWalkthroughStep {
  id: string;
  targetSelector?: string;
  title: LocalizedTextMap;
  description: LocalizedTextMap;
  actionRoute?: AnnouncementTargetRoute;
  actionLabel?: LocalizedTextMap;
}

export interface AppAnnouncement {
  id: string;
  version: string;
  category: AnnouncementCategory;
  title: LocalizedTextMap;
  description: LocalizedTextMap;
  highlights: LocalizedListMap;
  releaseDate: string;
  image?: string;
  targetRoute: AnnouncementTargetRoute;
  targetLabel: LocalizedTextMap;
  walkthroughSteps?: AnnouncementWalkthroughStep[];
  active: boolean;
  autoPopup: boolean;
  priority: number;
}

export interface AnnouncementUserRecord {
  status: AnnouncementStatus;
  firstSeenAt?: string;
  updatedAt: string;
  exploredAt?: string;
  skippedAt?: string;
}

export interface AnnouncementDeferralRecord {
  deferredAt: string;
  deferCount: number;
}

export interface UserAccountSnapshot {
  preferences: UserPreferences;
  bookmarks: BookmarkItem[];
  favorites: FavoriteItem[];
  readingProgress: ReadingProgress;
  prayerLogs: Record<string, PrayerLogDay>;
  tasbih: TasbihItem[];
  quizAttempts: QuizAttempt[];
  learningProgress: LearningProgressState;
  conversations?: AIConversation[];
  announcementStates?: Record<string, AnnouncementUserRecord>;
}

export interface GuestMergeSummary {
  guestBookmarksCount: number;
  guestFavoritesCount: number;
  guestPrayerDaysCount: number;
  guestTasbihLifetime: number;
  guestQuizCount: number;
  guestCompletedTopicsCount: number;
  hasMeaningfulGuestData: boolean;
}

export type SyncStatusMode = 'synced' | 'offline_local' | 'syncing' | 'sync_error';

export interface AuthConfigResponse {
  googleOAuthConfigured: boolean;
  callbackUrl: string;
  passwordResetEmailConfigured: boolean;
}





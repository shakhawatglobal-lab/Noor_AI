export type MainTab = 'home' | 'quran' | 'assistant' | 'tools' | 'profile';

export type ToolId =
  | 'overview'
  | 'prayer-times'
  | 'qibla'
  | 'dua'
  | 'hadith'
  | 'tasbih'
  | 'quiz'
  | 'zakat'
  | 'calendar';

export type AppLanguage = 'en' | 'bn' | 'ar';
export type ThemeMode = 'light' | 'dark';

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

export interface UserLocation {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  source?: 'preset' | 'gps' | 'manual';
}

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';
export type QuranLayoutMode = 'comfortable' | 'compact';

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
  durationSec: number;
  fileSizeLabel: string;
  url: string;
  licenseName: string;
  licenseUrl: string;
  sourceUrl: string;
  attributionNote: string;
  supportsFajrTathweeb: boolean;
}

export interface UserPreferences {
  language: AppLanguage;
  theme: ThemeMode;
  location: UserLocation;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  notifications: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
    islamicEvents: boolean;
    browserEnabled?: boolean;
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

export interface DuaItem {
  id: string;
  category: 'Morning' | 'Evening' | 'Sleep' | 'Travel' | 'Protection' | 'Family' | 'Prayer' | 'Daily life';
  title: string;
  titleBengali: string;
  arabic: string;
  transliteration: string;
  english: string;
  bengali: string;
  source: string;
}

export interface HadithItem {
  id: string;
  collection: 'Sahih al-Bukhari' | 'Sahih Muslim' | 'Riyad as-Salihin' | "Jami' at-Tirmidhi" | 'Sunan Abi Dawud';
  hadithNumber: string;
  category: 'Faith & Sincerity' | 'Prayer & Worship' | 'Character & Manners' | 'Charity & Kindness' | 'Knowledge' | 'Family & Community';
  authenticity: 'Sahih (Authentic)' | 'Hasan (Sound)';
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
  count: number;
  target: number;
  totalLifetime: number;
}

export type QuizCategory =
  | 'Islamic History'
  | 'Quran'
  | 'Hadith'
  | 'Seerah'
  | 'Basic Islamic Knowledge';

export type QuizDifficulty = 'Beginner' | 'Intermediate' | 'Scholar';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  difficulty: QuizDifficulty;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceReference: string;
  isAiGenerated?: boolean;
}

export interface QuizAttempt {
  id: string;
  category: string;
  difficulty: string;
  score: number;
  total: number;
  isAiGenerated: boolean;
  createdAt: string;
}

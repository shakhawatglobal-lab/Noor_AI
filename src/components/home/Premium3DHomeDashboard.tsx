import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  CalendarDays,
  Check,
  ChevronRight,
  Compass,
  MapPin,
  Moon,
  Play,
  RotateCw,
  Send,
  Sparkles,
  Star,
  User,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { HijriDateInfo, IslamicEventItem } from '../../data/islamicEvents';
import type { VERIFIED_DUAS } from '../../data/duas';
import type { VERIFIED_HADITHS } from '../../data/hadiths';
import { getTranslations } from '../../i18n/translations';
import type {
  AppLanguage,
  LocationDetectionStatus,
  ObligatoryPrayerKey,
  PrayerLogDay,
  PrayerTimesResponse,
  ToolId,
} from '../../types/noor';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  getPeriodLocalizedLabel,
  type PrayerCardResolvedState,
  type PrayerEnvironmentPeriod,
  type PrayerEnvironmentSceneMeta,
  type PrayerEnvironmentState,
} from '../../utils/prayerEnvironment';
import {
  AiScholarIconSvg,
  DuasIconSvg,
  HadithIconSvg,
  HijriMoonIconSvg,
  LearningIconSvg,
  MushafPdfIconSvg,
  QiblaIconSvg,
  QuranIconSvg,
  SalahIconSvg,
  SettingsGearIconSvg,
  TasbihIconSvg,
  ZakatIconSvg,
} from './DashboardFeatureIcons';
import { PrayerCircularRing } from './PrayerCircularRing';

interface TimelinePrayerItem {
  key: string;
  name: string;
  nameArabic: string;
  nameBengali: string;
  formattedTime: string;
  isNext: boolean;
  isSunrise: boolean;
}

interface DailyVerseItem {
  surahNumber: number;
  ayahNumber: number;
  reference: string;
  arabic: string;
  english: string;
  bengali: string;
}

interface Premium3DHomeDashboardProps {
  lang: AppLanguage;
  now: Date;
  countdown: string;
  greetingText: string;
  displayedPeriod: PrayerEnvironmentPeriod;
  displayedMeta: PrayerEnvironmentSceneMeta;
  prayerEnv: PrayerEnvironmentState;
  isPreviewMode: boolean;
  previewPeriod: PrayerEnvironmentPeriod | null;
  setPreviewPeriod: React.Dispatch<React.SetStateAction<PrayerEnvironmentPeriod | null>>;
  prayerTimes: PrayerTimesResponse | null;
  prayerError: string | null;
  prayerLogError: string | null;
  refreshPrayerTimes: () => Promise<void>;
  todayKey: string;
  todayLog: PrayerLogDay;
  completedCount: number;
  togglePrayerLogged: (dateKey: string, prayer: ObligatoryPrayerKey) => Promise<void>;
  cycleMetrics: {
    elapsedPercent: number;
    remainingPercent: number;
    currentActiveKey: ObligatoryPrayerKey | null;
  };
  prayerCardStates: Record<PrayerEnvironmentPeriod, PrayerCardResolvedState>;
  timelinePrayers: TimelinePrayerItem[];
  nightAnchors: { lastThird: string; midnight: string };
  hijriToday: HijriDateInfo;
  hijriDisplay: string;
  nextPrayerPrimary: string;
  nextPrayerEnglish: string;
  nextPrayerArabic: string;
  locationDisplay: string;
  isDetectingLocation: boolean;
  showLocationNotice: boolean;
  locationStatus: LocationDetectionStatus;
  locationStatusMessage: string | null;
  refreshAutoLocation: (options?: { userInitiated?: boolean }) => Promise<void>;
  activeAlertsOn: boolean;
  dailyVerse: DailyVerseItem;
  dailyHadith: (typeof VERIFIED_HADITHS)[number];
  dailyDua: (typeof VERIFIED_DUAS)[number];
  nextReminder: IslamicEventItem;
  verseBookmarkId: string;
  verseBookmarked: boolean;
  totalTasbihCount: number;
  aiQuestion: string;
  setAiQuestion: React.Dispatch<React.SetStateAction<string>>;
  handleQuickAiSubmit: (e: React.FormEvent) => void;
  openTool: (tool: ToolId) => void;
}

const SKY_GRADIENT_BY_PERIOD: Record<
  PrayerEnvironmentPeriod,
  { light: string; dark: string; imgFilter: string }
> = {
  fajr: {
    light: 'linear-gradient(180deg, #1E549F 0%, #3E8CE2 48%, #9EC9FA 82%, #D7C2DC 100%)',
    dark: 'linear-gradient(180deg, #07193B 0%, #10326A 48%, #1C4B86 84%, #2B456F 100%)',
    imgFilter: 'brightness(0.95) saturate(1.06)',
  },
  sunrise: {
    light: 'linear-gradient(180deg, #276EC4 0%, #5BAEF2 45%, #F4B99B 86%, #FAD6A5 100%)',
    dark: 'linear-gradient(180deg, #0A1E47 0%, #193F77 45%, #513D65 86%, #6F4B58 100%)',
    imgFilter: 'brightness(1) saturate(1.08)',
  },
  dhuhr: {
    light: 'linear-gradient(180deg, #217CE0 0%, #52B4F9 52%, #A6E0FC 88%, #DCEEFB 100%)',
    dark: 'linear-gradient(180deg, #09224E 0%, #134482 50%, #1C5B99 86%, #244F7C 100%)',
    imgFilter: 'brightness(1.02) saturate(1.02)',
  },
  asr: {
    light: 'linear-gradient(180deg, #2974CC 0%, #59A8EB 48%, #F5BE96 86%, #FAD1AE 100%)',
    dark: 'linear-gradient(180deg, #0A1E46 0%, #194378 50%, #3C4D78 85%, #4A4462 100%)',
    imgFilter: 'brightness(1) saturate(1.06)',
  },
  maghrib: {
    light: 'linear-gradient(180deg, #245CB3 0%, #5A82CE 42%, #EA9A8D 82%, #F6C39A 100%)',
    dark: 'linear-gradient(180deg, #09173A 0%, #1A2D64 46%, #4F3261 84%, #6D3D58 100%)',
    imgFilter: 'brightness(0.94) saturate(1.12)',
  },
  isha: {
    light: 'linear-gradient(180deg, #163C82 0%, #2B66B8 46%, #5998D8 84%, #82A6C8 100%)',
    dark: 'linear-gradient(180deg, #050F28 0%, #0B224C 46%, #133A6E 84%, #1A3C60 100%)',
    imgFilter: 'brightness(0.82) contrast(1.06) saturate(0.95)',
  },
};

function PremiumPrayerOrbIcon({ prayerKey }: { prayerKey: string }) {
  if (prayerKey === 'fajr') {
    return (
      <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
        <path
          d="M16 7.5 C12 10 9.2 13.5 9.2 17.5 H22.8 C22.8 13.5 20 10 16 7.5 Z"
          fill="currentColor"
        />
        <rect x="8" y="18.2" width="16" height="4.8" rx="1.6" fill="currentColor" opacity="0.92" />
        <circle cx="16" cy="5.5" r="1.4" fill="#FDE047" />
      </svg>
    );
  }
  if (prayerKey === 'sunrise') {
    return (
      <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
        <circle cx="16" cy="17" r="6" fill="#FBBF24" />
        <path
          d="M16 6V8.5M8.5 9.5L10.3 11.3M23.5 9.5L21.7 11.3M5.5 17H8M24 17H26.5"
          stroke="#F59E0B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M7 22H25" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (prayerKey === 'dhuhr') {
    return (
      <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
        <circle cx="16" cy="16" r="6.2" fill="#F59E0B" />
        <path
          d="M16 4.5V7M16 25V27.5M4.5 16H7M25 16H27.5M7.8 7.8L9.6 9.6M22.4 22.4L24.2 24.2M24.2 7.8L22.4 9.6M9.6 22.4L7.8 24.2"
          stroke="#F59E0B"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (prayerKey === 'asr') {
    return (
      <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
        <path d="M9.5 18.5A6.5 6.5 0 0 1 22.5 18.5" fill="#F97316" />
        <path d="M6.5 21.5H25.5" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M10 24.5H22" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (prayerKey === 'maghrib') {
    return (
      <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
        <path d="M9 17.5A7 7 0 0 1 23 17.5" fill="#FB7185" />
        <path d="M6 20.5H26" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M9.5 23.8H22.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className="h-5 w-5 sm:h-6 sm:w-6" fill="none">
      <path
        d="M19.5 7.2A8.2 8.2 0 1 0 24.6 21.4A6.5 6.5 0 1 1 19.5 7.2Z"
        fill="#EEF2FF"
      />
      <circle cx="22.5" cy="10.5" r="1.4" fill="#FDE047" />
    </svg>
  );
}

export function Premium3DHomeDashboard(props: Premium3DHomeDashboardProps) {
  const {
    preferences,
    readingProgress,
    openSurah,
    openNobleQuran,
    openPrintedQuran,
    setActiveTab,
    toggleBookmark,
    isOnline,
    authUser,
    quizAttempts,
  } = useNoor();

  const {
    lang,
    now,
    countdown,
    greetingText,
    displayedPeriod,
    displayedMeta,
    prayerEnv,
    isPreviewMode,
    previewPeriod,
    setPreviewPeriod,
    prayerTimes,
    prayerError,
    prayerLogError,
    refreshPrayerTimes,
    todayKey,
    todayLog,
    completedCount,
    togglePrayerLogged,
    cycleMetrics,
    prayerCardStates,
    timelinePrayers,
    nightAnchors,
    hijriToday,
    hijriDisplay,
    nextPrayerPrimary,
    nextPrayerEnglish,
    nextPrayerArabic,
    locationDisplay,
    isDetectingLocation,
    showLocationNotice,
    locationStatus,
    locationStatusMessage,
    refreshAutoLocation,
    activeAlertsOn,
    dailyVerse,
    dailyHadith,
    dailyDua,
    nextReminder,
    verseBookmarkId,
    verseBookmarked,
    totalTasbihCount,
    aiQuestion,
    setAiQuestion,
    handleQuickAiSubmit,
    openTool,
  } = props;

  const t = getTranslations(lang);
  const isDarkTheme = preferences.theme === 'dark';
  const skySpec = SKY_GRADIENT_BY_PERIOD[displayedPeriod] ?? SKY_GRADIENT_BY_PERIOD.fajr;

  const primaryQuickCards = [
    {
      id: 'quran',
      label: t.nav.quran,
      surface:
        'bg-gradient-to-br from-[#FFFDF2]/95 via-[#FEF7DC]/88 to-[#FCEFC2]/88 dark:from-[#1A2D46]/92 dark:to-[#13213A]/95 border-amber-200/80 dark:border-amber-400/25',
      orb: 'from-amber-400 to-orange-500 shadow-amber-500/35',
      icon: QuranIconSvg,
      onClick: () => openNobleQuran(),
    },
    {
      id: 'ai',
      label: t.nav.assistant,
      surface:
        'bg-gradient-to-br from-[#F3F8FF]/95 via-[#E8F2FF]/88 to-[#DFECFF]/88 dark:from-[#15284E]/92 dark:to-[#101F3F]/95 border-sky-200/85 dark:border-sky-400/25',
      orb: 'from-sky-400 to-indigo-600 shadow-sky-500/35',
      icon: AiScholarIconSvg,
      onClick: () => setActiveTab('assistant'),
    },
    {
      id: 'tools',
      label: t.nav.tools,
      surface:
        'bg-gradient-to-br from-[#F0FBFF]/95 via-[#E3F5FE]/88 to-[#D8EEFC]/88 dark:from-[#122D4F]/92 dark:to-[#0C213E]/95 border-cyan-200/85 dark:border-cyan-400/25',
      orb: 'from-cyan-400 to-blue-600 shadow-cyan-500/35',
      icon: SettingsGearIconSvg,
      onClick: () => openTool('overview'),
    },
    {
      id: 'qibla',
      label: t.home.qiblaLabel,
      surface:
        'bg-gradient-to-br from-[#EFFDF6]/95 via-[#E2FAEE]/88 to-[#D7F5E7]/88 dark:from-[#112F46]/92 dark:to-[#0C2338]/95 border-emerald-200/85 dark:border-emerald-400/25',
      orb: 'from-emerald-400 to-teal-600 shadow-emerald-500/35',
      icon: QiblaIconSvg,
      onClick: () => openTool('qibla'),
    },
  ];

  const sanctuaryToolboxItems = [
    {
      id: 'printed-pdf',
      label: 'Mushaf PDF',
      gradient: 'from-teal-400 to-cyan-600',
      icon: MushafPdfIconSvg,
      onClick: () => openPrintedQuran(),
    },
    {
      id: 'tasbih',
      label: t.home.tasbihLabel,
      gradient: 'from-[#0F1B3D] to-[#1E3A7A]',
      icon: TasbihIconSvg,
      onClick: () => openTool('tasbih'),
    },
    {
      id: 'zakat',
      label: t.home.zakatLabel,
      gradient: 'from-lime-400 to-emerald-600',
      icon: ZakatIconSvg,
      onClick: () => openTool('zakat'),
    },
    {
      id: 'dua',
      label: t.home.duaLabel,
      gradient: 'from-sky-400 to-cyan-600',
      icon: DuasIconSvg,
      onClick: () => openTool('dua'),
    },
    {
      id: 'hadith',
      label: t.home.hadithLabel,
      gradient: 'from-amber-400 to-orange-500',
      icon: HadithIconSvg,
      onClick: () => openTool('hadith'),
    },
    {
      id: 'calendar',
      label: t.home.calendarLabel,
      gradient: 'from-violet-500 to-purple-700',
      icon: HijriMoonIconSvg,
      onClick: () => openTool('calendar'),
    },
    {
      id: 'quiz',
      label: 'Learning',
      gradient: 'from-fuchsia-500 to-pink-600',
      icon: LearningIconSvg,
      onClick: () => openTool('quiz'),
    },
    {
      id: 'prayers',
      label: 'Salah',
      gradient: 'from-orange-400 to-amber-500',
      icon: SalahIconSvg,
      onClick: () => openTool('prayer-times'),
    },
  ];

  const fajrOrbColors = [
    'from-amber-100 to-orange-200 dark:from-amber-500/25 dark:to-orange-600/30 text-amber-600',
    'from-sky-100 to-amber-100 dark:from-sky-500/25 dark:to-amber-500/25 text-amber-500',
    'from-cyan-100 to-sky-200 dark:from-cyan-500/25 dark:to-sky-600/30 text-orange-500',
    'from-rose-100 to-amber-100 dark:from-rose-500/25 dark:to-orange-600/30 text-rose-500',
    'from-indigo-400 to-blue-700 text-indigo-100',
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN: SCENIC MOSQUE HERO + FROSTED PRAYER DOCK + HIJRI & QURAN BANNERS + GLASS TILES */}
        <div className="lg:col-span-6 space-y-4">
          {/* 1. SCENIC SKY + REAL EXTRACTED MOSQUE HERO WITH FROSTED 6-PRAYER DECK */}
          <section
            aria-label={`Noor Premium 3D Prayer Hero (${displayedMeta.labelEnglish}${isPreviewMode ? ' · Preview Mode' : ''})`}
            className="relative rounded-[28px] overflow-hidden border border-white/75 dark:border-cyan-400/28 shadow-[0_24px_56px_-18px_rgba(8,40,86,0.52)]"
          >
            {/* Sky Horizon + Mosque Scenery Stage */}
            <div
              className="relative overflow-hidden transition-all duration-700"
              style={{
                background: isDarkTheme ? skySpec.dark : skySpec.light,
              }}
            >
              {/* Soft sunlight & horizon glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -left-10 h-56 w-56 rounded-full bg-white/25 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-10 right-6 h-48 w-48 rounded-full bg-cyan-200/22 blur-3xl"
              />

              {/* Subtle stars when night/dawn or dark mode */}
              {(displayedMeta.isDarkSky || isDarkTheme) && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-55"
                  style={{
                    backgroundImage:
                      'radial-gradient(1.5px 1.5px at 14% 22%, #fff 80%, transparent), radial-gradient(1.2px 1.2px at 28% 14%, #bae6fd 80%, transparent), radial-gradient(1.6px 1.6px at 66% 18%, #fef08a 80%, transparent), radial-gradient(1.2px 1.2px at 84% 30%, #fff 80%, transparent), radial-gradient(1.4px 1.4px at 48% 10%, #e0f2fe 80%, transparent)',
                  }}
                />
              )}

              {/* Foreground Text, Preview Controls, Countdown & Progress Ring */}
              <div className="relative z-20 px-3.5 pt-3.5 sm:px-5 sm:pt-4">
                {prayerError && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300/80 bg-rose-950/75 px-3 py-2 text-xs text-rose-100 backdrop-blur-md">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{prayerError}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshPrayerTimes()}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/30 px-2.5 py-1 font-semibold hover:bg-rose-500/45 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCw className="h-3 w-3" />
                      {t.assistant.retryLast}
                    </button>
                  </div>
                )}

                {/* Top Reference Row: Preview/Live Mode Pill & Utility Action Orbs */}
                {isPreviewMode ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/85 dark:bg-[#0B2349]/85 backdrop-blur-md border border-white/90 dark:border-cyan-300/35 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#0C1E38] dark:text-cyan-100 shadow-md">
                      <span className="h-4 w-4 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white inline-flex items-center justify-center shrink-0">
                        <Play className="h-2.5 w-2.5 fill-current ml-0.5" />
                      </span>
                      <span className="truncate">
                        Preview Mode · {getPeriodLocalizedLabel(displayedMeta, lang)}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => setPreviewPeriod(null)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0C3764] via-[#0B5A91] to-[#087CA7] text-white border border-cyan-300/65 px-3 py-1.5 text-[11px] sm:text-xs font-bold shadow-[0_0_20px_rgba(34,211,238,0.5)] hover:brightness-110 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCw className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Return to Live</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openTool('prayer-times')}
                      aria-label="Prayer alerts and Adhan notifications"
                      className="relative h-9 w-9 rounded-full bg-white/25 hover:bg-white/35 border border-white/45 text-white flex items-center justify-center backdrop-blur-md shadow-sm cursor-pointer transition-all"
                    >
                      {activeAlertsOn ? (
                        <Bell className="h-4 w-4 text-amber-200" />
                      ) : (
                        <BellOff className="h-4 w-4" />
                      )}
                      {activeAlertsOn && (
                        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-sky-900/40" />
                      )}
                    </button>

                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#092047]/55 border border-white/30 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md shadow-sm max-w-[230px]">
                      <Sparkles className="h-3 w-3 text-amber-300 shrink-0" />
                      <span className="truncate">{greetingText}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      aria-label={t.nav.profile}
                      className="h-9 px-2.5 rounded-full bg-white/25 hover:bg-white/35 border border-white/45 text-white text-xs font-semibold inline-flex items-center gap-1 backdrop-blur-md shadow-sm cursor-pointer transition-all"
                    >
                      <User className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline max-w-[70px] truncate">
                        {authUser ? authUser.name.split(' ')[0] : t.nav.profile}
                      </span>
                    </button>
                  </div>
                )}

                {/* Countdown & Right Circular Progress Ring */}
                <div className="mt-3 sm:mt-4 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="inline-flex items-baseline gap-1.5 sm:gap-2 flex-wrap justify-center sm:justify-start">
                      <span className="text-sm sm:text-base font-bold text-white drop-shadow-[0_1px_6px_rgba(6,24,60,0.45)]">
                        {nextPrayerPrimary}
                      </span>
                      <span className="text-xs font-medium text-white/90">
                        · {t.home.nextPrayer}
                      </span>
                      {nextPrayerArabic && lang !== 'ar' && (
                        <span className="font-arabic text-base sm:text-lg leading-none text-amber-300 drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]">
                          {nextPrayerArabic}
                        </span>
                      )}
                    </div>

                    <h1 className="font-mono-num mt-0.5 text-[34px] sm:text-[42px] font-bold tracking-tight leading-none text-white drop-shadow-[0_3px_14px_rgba(7,28,64,0.48)]">
                      {countdown}
                    </h1>

                    {/* Reference Dark Navy Location Capsule with Cyan Refresh Button */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <div className="inline-flex items-center gap-1 rounded-full bg-[#092047]/88 border border-cyan-300/35 pl-3 pr-1 py-1 text-white shadow-[0_8px_20px_-8px_rgba(6,24,60,0.65)] max-w-full backdrop-blur-md">
                        <button
                          type="button"
                          onClick={() => openTool('prayer-times')}
                          title={locationDisplay}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:text-cyan-200 transition-colors cursor-pointer min-w-0 max-w-[180px] sm:max-w-[230px]"
                        >
                          <MapPin className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                          <span className="truncate">{locationDisplay}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void refreshAutoLocation({ userInitiated: true })}
                          disabled={isDetectingLocation}
                          aria-label="Refresh GPS location"
                          title={isDetectingLocation ? 'Detecting location...' : 'Detect GPS location'}
                          className="h-6 w-6 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 hover:brightness-110 text-white inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60 shadow-sm transition-all"
                        >
                          <RotateCw className={`h-3 w-3 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                        </button>
                      </div>

                      <span className="text-[11px] font-semibold text-white/90 drop-shadow-[0_1px_4px_rgba(6,24,60,0.5)]">
                        {isPreviewMode
                          ? `${getPeriodLocalizedLabel(displayedMeta, lang)} · Live: ${getPeriodLocalizedLabel(prayerEnv, lang)}`
                          : getPeriodLocalizedLabel(prayerEnv, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Right 3D Circular Cycle Ring */}
                  <div className="rounded-full p-0.5 bg-white/15 backdrop-blur-md shadow-[0_10px_28px_-8px_rgba(6,24,60,0.45)] border border-white/30">
                    <PrayerCircularRing
                      progressPercent={cycleMetrics.elapsedPercent}
                      remainingPercent={cycleMetrics.remainingPercent}
                      nextPrayerName={nextPrayerEnglish}
                      heroTone="dark"
                    />
                  </div>
                </div>
              </div>

              {/* Extracted Real Mosque, Sunset Sky, Birds, Palm Trees & Lake Reflection */}
              <div className="relative z-10 -mt-3 sm:-mt-4 w-full overflow-hidden">
                <img
                  src={resolvePublicAsset('assets/themes/noor-premium-mosque.webp')}
                  alt="Sunset mosque over reflective water"
                  data-testid="premium-mosque-hero-img"
                  className="w-full h-[178px] sm:h-[222px] lg:h-[212px] object-cover object-bottom select-none pointer-events-none transition-[filter] duration-700"
                  style={{ filter: skySpec.imgFilter }}
                />
                {isDarkTheme && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#06183D]/35 via-transparent to-[#08193B]/65"
                  />
                )}
              </div>
            </div>

            {/* Translucent Frosted 6-Prayer Glass Dock overlapping shoreline */}
            <div className="relative z-20 -mt-9 sm:-mt-11 px-2.5 sm:px-3.5 pb-3.5">
              <div
                aria-label={t.home.salahTimetable}
                className="noor-p3d-prayer-dock rounded-[22px] p-2.5 sm:p-3 space-y-2.5"
              >
                {/* 6 Side-by-Side 3D Prayer Orbs (Active slot carries Cyan Glow Frame) */}
                <div className="grid grid-cols-6 gap-1 sm:gap-1.5 items-stretch">
                  {timelinePrayers.map((p, idx) => {
                    const slotKey = p.key as PrayerEnvironmentPeriod;
                    const cardState = prayerCardStates[slotKey];
                    const isDone = cardState?.isLoggedCompleted ?? false;
                    const isActivePeriod = cardState?.isActivePeriod ?? false;
                    const isNextPrayer = cardState?.isNextPrayer ?? false;
                    const isSelectedPreview = previewPeriod === slotKey;

                    const label =
                      lang === 'bn'
                        ? p.nameBengali
                        : lang === 'ar'
                          ? p.nameArabic
                          : p.name;
                    const compactTime = p.formattedTime.replace(/\s?(AM|PM)$/i, '');

                    // Match reference image highlight: selected preview OR active prayer window
                    const isHighlighted = isSelectedPreview || (!previewPeriod && (isActivePeriod || (isNextPrayer && !Object.values(prayerCardStates).some((s) => s.isActivePeriod))));

                    const orbStyle =
                      idx === 0
                        ? 'from-teal-300 via-cyan-500 to-sky-700 text-white'
                        : p.key === 'isha'
                          ? 'from-indigo-400 via-blue-600 to-indigo-800 text-white'
                          : fajrOrbColors[Math.min(idx - 1, fajrOrbColors.length - 1)];

                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() =>
                          setPreviewPeriod((prev) => (prev === slotKey ? null : slotKey))
                        }
                        aria-pressed={isSelectedPreview}
                        aria-current={isActivePeriod ? 'time' : undefined}
                        aria-label={`${label} at ${p.formattedTime}${
                          isActivePeriod ? ' (Active)' : isNextPrayer ? ' (Next)' : ''
                        }`}
                        className={`relative min-w-0 rounded-[16px] px-0.5 sm:px-1 py-1.5 sm:py-2 flex flex-col items-center justify-between gap-1 text-center transition-all duration-150 cursor-pointer select-none active:scale-95 ${
                          isHighlighted
                            ? 'bg-gradient-to-b from-[#22D3EE] via-[#0EA5E9] to-[#0284C7] text-white border border-cyan-200/80 shadow-[0_10px_24px_-6px_rgba(14,165,233,0.75),inset_0_1.5px_0_rgba(255,255,255,0.6)] ring-2 ring-cyan-300/60 -translate-y-0.5'
                            : 'hover:bg-white/65 dark:hover:bg-sky-400/10 rounded-[16px]'
                        }`}
                      >
                        {isDone && (
                          <Check
                            aria-hidden="true"
                            className={`absolute top-1 right-1 h-2.5 w-2.5 stroke-[3] ${
                              isHighlighted ? 'text-emerald-200' : 'text-emerald-500'
                            }`}
                          />
                        )}
                        <span
                          className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full shadow-[0_6px_14px_-6px_rgba(15,23,42,0.28),inset_0_1.5px_0_rgba(255,255,255,0.85)] ${
                            isHighlighted
                              ? 'bg-white/25 text-white border border-white/50'
                              : `bg-gradient-to-br ${orbStyle} border border-white/80 dark:border-sky-300/20`
                          }`}
                        >
                          <PremiumPrayerOrbIcon prayerKey={p.key} />
                        </span>
                        <span
                          className={`text-[9.5px] sm:text-[11px] font-bold tracking-[-0.02em] leading-tight truncate max-w-full ${
                            isHighlighted ? 'text-white' : 'text-[#0C1E38] dark:text-sky-100'
                          }`}
                        >
                          {label}
                        </span>
                        <span
                          className={`font-mono-num text-[10px] sm:text-[11.5px] font-bold tracking-tight leading-none ${
                            isHighlighted ? 'text-cyan-50' : 'text-[#335070] dark:text-sky-200'
                          }`}
                        >
                          {compactTime}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Night Anchors: Last 1/3 Night & Midnight */}
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  <div className="rounded-full bg-white/85 dark:bg-[#0D2148]/90 border border-white dark:border-sky-400/25 px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[10.5px] sm:text-xs shadow-[0_4px_12px_-6px_rgba(14,116,184,0.25),inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <CalendarDays className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300 shrink-0" />
                    <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                      Last 1/3 night:
                    </span>
                    <span className="font-mono-num font-bold text-[#0284C7] dark:text-cyan-300 shrink-0">
                      {nightAnchors.lastThird}
                    </span>
                  </div>
                  <div className="rounded-full bg-white/85 dark:bg-[#0D2148]/90 border border-white dark:border-sky-400/25 px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[10.5px] sm:text-xs shadow-[0_4px_12px_-6px_rgba(14,116,184,0.25),inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <Moon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                    <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                      Midnight:
                    </span>
                    <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-300 shrink-0">
                      {nightAnchors.midnight}
                    </span>
                  </div>
                </div>

                {/* Integrated 5-Prayer Salah Check-in & Method Row */}
                <div className="pt-1 border-t border-sky-200/60 dark:border-sky-400/18 flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    <span className="h-6 w-6 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                      <Star className="h-3 w-3 fill-current" />
                    </span>
                    {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as ObligatoryPrayerKey[]).map(
                      (key, idx) => {
                        const isDone = Boolean(todayLog[key]);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void togglePrayerLogged(todayKey, key)}
                            aria-label={`Mark ${key} prayer completed`}
                            className={`h-6 w-6 rounded-full font-mono-num text-[10.5px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                              isDone
                                ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm'
                                : 'bg-white/80 dark:bg-sky-900/40 text-[#496584] dark:text-sky-200 border border-sky-200/80 dark:border-sky-400/20'
                            }`}
                          >
                            {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : idx + 1}
                          </button>
                        );
                      }
                    )}
                    <span className="font-mono-num text-[11px] font-bold text-[#355272] dark:text-sky-200 ml-0.5">
                      {completedCount}/5
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openTool('prayer-times')}
                    className="rounded-full bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/35 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-cyan-200 cursor-pointer transition-colors"
                  >
                    {prayerTimes?.method ?? preferences.calculationMethod} · Track →
                  </button>
                </div>

                {prayerLogError && (
                  <p className="text-xs text-rose-600 dark:text-rose-300">{prayerLogError}</p>
                )}
              </div>
            </div>
          </section>

          {showLocationNotice && (
            <div
              role="status"
              className={`rounded-2xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 backdrop-blur-md ${
                isDetectingLocation || locationStatus === 'permission_prompt'
                  ? 'border-sky-300/70 dark:border-sky-400/30 bg-sky-50/90 dark:bg-[#0D2142] text-sky-900 dark:text-sky-100'
                  : 'border-amber-300/80 dark:border-amber-400/35 bg-amber-50/90 dark:bg-amber-950/35 text-amber-900 dark:text-amber-100'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
                {isDetectingLocation ? (
                  <RotateCw className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300 animate-spin" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                )}
                <span className="leading-snug">
                  {locationStatusMessage ?? 'Location may be outdated — tap Retry GPS or choose a city.'}
                </span>
              </span>
              {!isDetectingLocation && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void refreshAutoLocation({ userInitiated: true })}
                    className="rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-600 cursor-pointer whitespace-nowrap"
                  >
                    {locationStatus === 'permission_prompt' ? 'Enable GPS' : 'Retry GPS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openTool('prayer-times')}
                    className="rounded-lg border border-sky-300 dark:border-sky-400/30 bg-white dark:bg-[#0A1830] px-2.5 py-1 text-[11px] font-medium text-[#0C1E38] dark:text-sky-100 cursor-pointer whitespace-nowrap"
                  >
                    Manual City
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. SIGNATURE HIJRI & MOON EMERALD-TEAL-TO-NAVY BANNER */}
          <button
            type="button"
            onClick={() => openTool('calendar')}
            className="noor-p3d-hijri-banner relative w-full rounded-[22px] p-3.5 sm:p-4 text-left text-white overflow-hidden flex items-center justify-between gap-3 cursor-pointer hover:brightness-105 active:scale-[0.99] transition-all"
          >
            {/* Right Islamic Mandala Filigree */}
            <svg
              aria-hidden="true"
              viewBox="0 0 160 160"
              className="pointer-events-none absolute ltr:-right-4 rtl:-left-4 top-1/2 -translate-y-1/2 h-36 w-36 text-cyan-300/35"
              fill="none"
            >
              <circle cx="80" cy="80" r="68" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="80" cy="80" r="50" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
              {Array.from({ length: 12 }).map((_, i) => (
                <path
                  key={i}
                  transform={`rotate(${i * 30} 80 80)`}
                  d="M80 12 L90 46 L80 62 L70 46 Z"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              ))}
            </svg>

            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <div className="h-[62px] min-w-[94px] sm:min-w-[108px] rounded-2xl bg-white/14 backdrop-blur-md border border-white/25 px-3 flex flex-col items-center justify-center text-center shadow-inner shrink-0">
                <span className="font-mono-num text-2xl font-bold leading-none">
                  {hijriToday.day}
                </span>
                <span className="text-[11px] font-medium text-emerald-50/95 truncate max-w-[96px] mt-1">
                  {hijriToday.monthName}
                </span>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-sm sm:text-base font-bold text-white truncate">
                  {prayerTimes?.locationDateFormatted ?? now.toDateString()}
                </p>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-100">
                  <span>Hijri &amp; Moon</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </p>
              </div>
            </div>
          </button>

          {/* 3. SIGNATURE CONTINUE READING 3D QURAN BANNER */}
          <div className="noor-p3d-quran-banner relative w-full rounded-[22px] p-3 sm:p-3.5 text-white overflow-hidden flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={resolvePublicAsset('assets/themes/noor-premium-quran-book.webp')}
                alt=""
                className="h-14 w-24 sm:h-16 sm:w-28 object-contain shrink-0 drop-shadow-[0_6px_14px_rgba(4,16,38,0.55)]"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-100">
                  {t.home.continueQuran}
                </p>
                <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  {readingProgress.surahNameEnglish}
                </h3>
                <p className="font-mono-num text-[11px] text-sky-100/90 truncate">
                  Ayah {readingProgress.ayahNumber} · Surah {readingProgress.surahNumber}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openSurah(readingProgress.surahNumber)}
              className="min-h-[40px] rounded-full bg-white hover:bg-cyan-50 text-[#09274D] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(4,20,48,0.6),inset_0_-2px_0_rgba(14,165,233,0.2)] cursor-pointer shrink-0 transition-all active:scale-95"
            >
              <Play className="h-3.5 w-3.5 fill-sky-500 text-sky-500" />
              <span>Resume</span>
            </button>
          </div>

          {/* 4. SIGNATURE 4-UP PASTEL-TINTED FROSTED QUICK ACCESS GLASS TILES */}
          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {primaryQuickCards.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className={`noor-p3d-glass-tile ${tile.surface} group rounded-[20px] p-2.5 sm:p-3 flex flex-col items-center justify-between gap-2 text-center hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer`}
                >
                  <span
                    className={`h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-gradient-to-br ${tile.orb} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
                  </span>
                  <span className="inline-flex items-center justify-center gap-0.5 text-[11px] sm:text-xs font-bold text-[#0C1E38] dark:text-sky-50 truncate max-w-full">
                    <span className="truncate">{tile.label}</span>
                    <ChevronRight className="h-3 w-3 text-sky-500/80 shrink-0 hidden sm:inline rtl:rotate-180" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: SANCTUARY TOOLS + STATS + QUICK AI + DAILY SPIRITUAL REFLECTIONS */}
        <div className="lg:col-span-6 space-y-4">
          {/* 5. ALL SANCTUARY TOOLS & STATS 3D GLASS DECK */}
          <section aria-label={t.home.dailyTools} className="noor-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/30">
                  <Compass className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-[#0C1E38] dark:text-white">
                    {t.home.dailyTools}
                  </h2>
                  <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                    {totalTasbihCount.toLocaleString()} Total Dhikr · {quizAttempts.length} Quizzes · {completedCount}/5 Salah
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openTool('overview')}
                className="text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0"
              >
                All Tools →
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {sanctuaryToolboxItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="group rounded-2xl border border-white/80 dark:border-sky-400/20 bg-white/60 dark:bg-[#0D2148]/70 p-2.5 flex flex-col items-center gap-1.5 text-center shadow-sm hover:-translate-y-0.5 hover:border-sky-300 transition-all cursor-pointer"
                  >
                    <span
                      className={`h-10 w-10 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#0C1E38] dark:text-sky-100 leading-tight line-clamp-1 max-w-full">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. QUICK AI SCHOLAR ASK PANEL */}
          <section className="noor-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 via-cyan-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-500/30 shrink-0">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0C1E38] dark:text-white">
                    {t.home.askAiTitle}
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    {t.assistant.subtitle}
                  </p>
                </div>
              </div>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-300 shrink-0">
                  <WifiOff className="h-3.5 w-3.5" />
                  {t.status.offline}
                </span>
              )}
            </div>

            <form onSubmit={handleQuickAiSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder={t.home.askAiPlaceholder}
                aria-label={t.home.askAiTitle}
                className="flex-1 min-h-[44px] rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-white/80 dark:bg-[#09152B] px-3.5 py-2 text-sm text-[#0C1E38] dark:text-white placeholder:text-[#6B85A3] focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={!aiQuestion.trim()}
                className="noor-btn-3d inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>{t.home.askAiButton}</span>
              </button>
            </form>
          </section>

          {/* 7. DAILY SPIRITUAL REFLECTIONS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="noor-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    {t.home.quranReflection}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">
                    {dailyVerse.reference}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openSurah(dailyVerse.surahNumber)}
                    className="min-h-[38px] px-2 text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {t.home.openQuran} →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void toggleBookmark({
                        id: verseBookmarkId,
                        type: 'ayah',
                        title: dailyVerse.reference,
                        subtitle: 'Daily Quran Reflection',
                        arabic: dailyVerse.arabic,
                        translation: lang === 'bn' ? dailyVerse.bengali : dailyVerse.english,
                        reference: dailyVerse.reference,
                        createdAt: new Date().toISOString(),
                      })
                    }
                    aria-label="Bookmark daily verse"
                    className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      verseBookmarked
                        ? 'border-sky-400 bg-sky-500/15 text-sky-600 dark:text-cyan-300'
                        : 'border-sky-200 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4] hover:border-sky-400'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${verseBookmarked ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>
              <p className="font-arabic text-xl sm:text-2xl text-right text-[#0C1E38] dark:text-white">
                {dailyVerse.arabic}
              </p>
              <p className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                {lang === 'bn' ? dailyVerse.bengali : dailyVerse.english}
              </p>
            </article>

            <article className="noor-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-300">
                    {t.home.hadithReflection}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
                    {dailyHadith.collection} · {dailyHadith.hadithNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('hadith')}
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.hadithLabel} →
                </button>
              </div>
              <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
                {dailyHadith.arabic}
              </p>
              <p className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                {lang === 'bn' ? dailyHadith.bengali : dailyHadith.english}
              </p>
            </article>

            <article className="noor-card p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                    Daily Authentic Dua · {dailyDua.category}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
                    {lang === 'bn'
                      ? dailyDua.titleBengali
                      : lang === 'ar'
                        ? dailyDua.titleArabic
                        : dailyDua.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('dua')}
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.duaLabel} →
                </button>
              </div>
              <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
                {dailyDua.arabic}
              </p>
              <p className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${lang === 'bn' ? 'font-bengali' : ''}`}>
                {lang === 'bn' ? dailyDua.bengali : dailyDua.english}
              </p>
            </article>

            <article className="noor-card p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                    Islamic Reminder &amp; Hijri Milestone
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-white mt-1">
                    {lang === 'bn'
                      ? nextReminder.titleBengali
                      : lang === 'ar'
                        ? nextReminder.titleArabic
                        : nextReminder.title}
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5">
                    {nextReminder.hijriLabel} · {nextReminder.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.calendarLabel} →
                </button>
              </div>
              <p className="text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6]">
                {nextReminder.description}
              </p>
              <div className="pt-2.5 border-t border-sky-200/60 dark:border-sky-400/18 flex items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                <span>Today: {hijriDisplay}</span>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="font-semibold text-amber-600 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  Moon &amp; Events
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  Layers,
  MapPin,
  Moon,
  Plus,
  RotateCw,
  Send,
  Settings,
  Sparkles,
  Star,
  Sun,
  SunMoon,
  WifiOff,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { VERIFIED_DUAS } from '../../data/duas';
import { VERIFIED_HADITHS } from '../../data/hadiths';
import {
  getHijriDate,
  ISLAMIC_EVENTS,
  type HijriDateInfo,
  type IslamicEventItem,
} from '../../data/islamicEvents';
import { getTranslations } from '../../i18n/translations';
import { formatLocationLabel } from '../../services/locationService';
import type { AppLanguage, ObligatoryPrayerKey, PrayerTimesResponse } from '../../types/noor';
import { countEnabledThemes, resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  getPeriodLocalizedLabel,
  resolvePrayerCardStates,
  resolvePreviewHeroState,
  type PrayerEnvironmentPeriod,
} from '../../utils/prayerEnvironment';
import {
  AiScholarIconSvg,
  BanglaQuran3dIcon,
  DuasIconSvg,
  HadithIconSvg,
  LearningIconSvg,
  NearbyMosquesIconSvg,
  QiblaIconSvg,
  QuranIconSvg,
  SalahIconSvg,
  SettingsGearIconSvg,
  TasbihIconSvg,
  ZakatIconSvg,
} from './DashboardFeatureIcons';
import {
  DynamicMosqueSkyBackdrop,
  MosqueHeroIllustration,
} from './DynamicMosqueScene';
import { PrayerCircularRing } from './PrayerCircularRing';
import { Premium3DHomeDashboard } from './Premium3DHomeDashboard';
import { RamadanHomeCountdownCard } from './RamadanHomeCountdownCard';
import { UserAvatar } from '../profile/UserAvatar';
import { useHeroAnimationState } from '../../utils/heroSceneTransition';
import { HeroDiagnosticsOverlay } from './HeroDiagnosticsOverlay';

const DAILY_VERSES = [
  {
    surahNumber: 94,
    ayahNumber: 5,
    reference: 'Surah Ash-Sharh 94:5–6',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    english: 'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    bengali: 'নিশ্চয়ই কষ্টের সাথেই স্বস্তি রয়েছে। নিশ্চয়ই কষ্টের সাথেই স্বস্তি রয়েছে।',
  },
  {
    surahNumber: 2,
    ayahNumber: 286,
    reference: 'Surah Al-Baqarah 2:286',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    english: 'Allah does not charge a soul except [with that within] its capacity.',
    bengali: 'আল্লাহ কোনো ব্যক্তিকে তার সাধ্যের অতিরিক্ত দায়িত্ব অর্পণ করেন না।',
  },
  {
    surahNumber: 13,
    ayahNumber: 28,
    reference: 'Surah Ar-Ra’d 13:28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    bengali: 'জেনে রেখো, আল্লাহর স্মরণেই অন্তরসমূহ প্রশান্তি লাভ করে।',
  },
];

function formatCountdownMs(diffMs: number): string {
  const clamped = Math.max(0, diffMs);
  const totalSec = Math.floor(clamped / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getHourInTimezone(date: Date, timeZone?: string): number {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hour12: false,
    }).format(date);
    const parsed = Number(hourStr);
    if (Number.isFinite(parsed)) return parsed % 24;
  } catch {
    // fallback below
  }
  return date.getHours();
}

function getDynamicGreeting(hour: number, lang: AppLanguage): string {
  if (lang === 'ar') {
    if (hour >= 4 && hour < 12) return 'السلام عليكم · صباح مبارك';
    if (hour >= 12 && hour < 17) return 'السلام عليكم · طاب يومكم';
    if (hour >= 17 && hour < 20) return 'السلام عليكم · مساء النور';
    return 'السلام عليكم · ليلة طيبة';
  }
  if (lang === 'bn') {
    if (hour >= 4 && hour < 12) return 'আসসালামু আলাইকুম · শুভ সকাল';
    if (hour >= 12 && hour < 17) return 'আসসালামু আলাইকুম · শুভ অপরাহ্ণ';
    if (hour >= 17 && hour < 20) return 'আসসালামু আলাইকুম · শুভ সন্ধ্যা';
    return 'আসসালামু আলাইকুম · শুভ রাত্রি';
  }
  if (hour >= 4 && hour < 12) return 'Assalamu Alaikum · Blessed Morning';
  if (hour >= 12 && hour < 17) return 'Assalamu Alaikum · Peaceful Day';
  if (hour >= 17 && hour < 20) return 'Assalamu Alaikum · Serene Evening';
  return 'Assalamu Alaikum · Blessed Night';
}

function formatClockInTz(ms: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
      .format(new Date(ms))
      .replace(/\s?(AM|PM)$/i, '');
  } catch {
    const d = new Date(ms);
    const h = d.getHours() % 12 || 12;
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

function computeNightAnchors(prayerTimes: PrayerTimesResponse | null): {
  lastThird: string;
  midnight: string;
} {
  if (!prayerTimes) {
    return { lastThird: '--:--', midnight: '--:--' };
  }
  const byKey = new Map<string, number>();
  for (const p of prayerTimes.prayers) {
    const ms = new Date(p.timeIso).getTime();
    if (Number.isFinite(ms)) byKey.set(p.key, ms);
  }
  const maghribMs = byKey.get('maghrib');
  const fajrMsRaw = byKey.get('fajr');
  if (!maghribMs || !fajrMsRaw) {
    return { lastThird: '--:--', midnight: '--:--' };
  }
  const nextFajrMs = fajrMsRaw <= maghribMs ? fajrMsRaw + 86_400_000 : fajrMsRaw;
  const nightDuration = nextFajrMs - maghribMs;
  const midnightMs = maghribMs + nightDuration / 2;
  const lastThirdMs = nextFajrMs - nightDuration / 3;

  return {
    lastThird: formatClockInTz(lastThirdMs, prayerTimes.timezone),
    midnight: formatClockInTz(midnightMs, prayerTimes.timezone),
  };
}

function computePrayerCycleMetrics(
  prayerTimes: PrayerTimesResponse | null,
  nowMs: number
): {
  elapsedPercent: number;
  remainingPercent: number;
  currentActiveKey: ObligatoryPrayerKey | null;
} {
  if (!prayerTimes || !prayerTimes.nextPrayer?.timeIso) {
    return {
      elapsedPercent: 0,
      remainingPercent: 100,
      currentActiveKey: null,
    };
  }

  const byKey = new Map<string, number>();
  for (const p of prayerTimes.prayers) {
    const ms = new Date(p.timeIso).getTime();
    if (Number.isFinite(ms)) byKey.set(p.key, ms);
  }

  const fajrMs = byKey.get('fajr') ?? 0;
  const sunriseMs = prayerTimes.sunrise?.timeIso
    ? new Date(prayerTimes.sunrise.timeIso).getTime()
    : 0;
  const dhuhrMs = byKey.get('dhuhr') ?? 0;
  const asrMs = byKey.get('asr') ?? 0;
  const maghribMs = byKey.get('maghrib') ?? 0;
  const ishaMs = byKey.get('isha') ?? 0;
  const nextMs = new Date(prayerTimes.nextPrayer.timeIso).getTime();

  let prevMs = fajrMs;
  let currentActiveKey: ObligatoryPrayerKey | null = null;

  if (fajrMs && nowMs < fajrMs) {
    prevMs = ishaMs ? ishaMs - 86_400_000 : fajrMs - 8 * 3_600_000;
    currentActiveKey = 'isha';
  } else if (dhuhrMs && nowMs < dhuhrMs) {
    prevMs = fajrMs;
    currentActiveKey = sunriseMs && nowMs >= sunriseMs ? null : 'fajr';
  } else if (asrMs && nowMs < asrMs) {
    prevMs = dhuhrMs;
    currentActiveKey = 'dhuhr';
  } else if (maghribMs && nowMs < maghribMs) {
    prevMs = asrMs;
    currentActiveKey = 'asr';
  } else if (ishaMs && nowMs < ishaMs) {
    prevMs = maghribMs;
    currentActiveKey = 'maghrib';
  } else {
    prevMs = ishaMs || nowMs - 3_600_000;
    currentActiveKey = 'isha';
  }

  const totalWindowMs = Math.max(60_000, nextMs - prevMs);
  const elapsedMs = Math.max(0, Math.min(totalWindowMs, nowMs - prevMs));
  const elapsedPercent = Math.max(0, Math.min(100, Math.round((elapsedMs / totalWindowMs) * 100)));
  const remainingPercent = Math.max(0, 100 - elapsedPercent);

  return {
    elapsedPercent,
    remainingPercent,
    currentActiveKey,
  };
}

function getNextIslamicReminder(hijri: HijriDateInfo): IslamicEventItem {
  const currentScore = hijri.month * 31 + hijri.day;
  const sorted = [...ISLAMIC_EVENTS].sort(
    (a, b) => a.hijriMonth * 31 + a.hijriDay - (b.hijriMonth * 31 + b.hijriDay)
  );
  const upcoming = sorted.find((ev) => ev.hijriMonth * 31 + ev.hijriDay >= currentScore);
  return upcoming ?? sorted[0];
}

function PrayerCelestialIcon({
  prayerKey,
  compact = false,
}: {
  prayerKey: string;
  compact?: boolean;
}) {
  const wrapClass = compact
    ? 'flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_5px_-2px_rgba(15,23,42,0.22)]'
    : 'flex h-8 w-8 items-center justify-center rounded-full';
  const svgClass = compact ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-5 w-5';

  if (prayerKey === 'fajr') {
    return (
      <span className={`${wrapClass} bg-sky-100 dark:bg-sky-500/20`}>
        <svg viewBox="0 0 24 24" className={svgClass} fill="none">
          <path
            d="M15.5 6.5A5.5 5.5 0 1 0 18 16.8A4.4 4.4 0 1 1 15.5 6.5Z"
            fill="#0EA5E9"
          />
          <path
            d="M6.5 16.5H17.5C19 16.5 20 15.4 20 14C20 12.7 19 11.7 17.7 11.6C17.2 9.6 15.4 8.2 13.3 8.2C10.9 8.2 9 10 8.8 12.3C7.4 12.5 6.3 13.6 6.3 15C6.3 15.9 6.7 16.5 7.5 16.5"
            fill="#7DD3FC"
          />
        </svg>
      </span>
    );
  }
  if (prayerKey === 'sunrise') {
    return (
      <span className={`${wrapClass} bg-orange-100 dark:bg-orange-500/20`}>
        <svg viewBox="0 0 24 24" className={svgClass} fill="none">
          <path d="M7 15A5 5 0 0 1 17 15" fill="#F97316" />
          <path d="M5 17H19M8 19.5H16" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 6V8M7.5 8.5L9 10M16.5 8.5L15 10" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (prayerKey === 'dhuhr') {
    return (
      <span className={`${wrapClass} bg-amber-100 dark:bg-amber-500/20`}>
        <svg viewBox="0 0 24 24" className={svgClass} fill="none">
          <circle cx="12" cy="12" r="4.5" fill="#F59E0B" />
          <path
            d="M12 3.5V5.5M12 18.5V20.5M3.5 12H5.5M18.5 12H20.5M6 6L7.4 7.4M16.6 16.6L18 18M18 6L16.6 7.4M7.4 16.6L6 18"
            stroke="#F59E0B"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  if (prayerKey === 'asr') {
    return (
      <span className={`${wrapClass} bg-violet-100 dark:bg-violet-500/20`}>
        <svg viewBox="0 0 24 24" className={svgClass} fill="none">
          <circle cx="15" cy="9" r="3.4" fill="#FBBF24" />
          <path
            d="M6.5 17.5H16.8C18.3 17.5 19.5 16.3 19.5 14.8C19.5 13.4 18.4 12.2 17 12.1C16.4 9.8 14.4 8.2 12 8.2C9.3 8.2 7.1 10.3 7 13C5.6 13.2 4.5 14.4 4.5 15.8C4.5 16.8 5.4 17.5 6.5 17.5Z"
            fill="#A78BFA"
          />
        </svg>
      </span>
    );
  }
  if (prayerKey === 'maghrib') {
    return (
      <span className={`${wrapClass} bg-amber-100/90 dark:bg-orange-500/20`}>
        <svg viewBox="0 0 24 24" className={svgClass} fill="none">
          <path d="M7.5 14A4.5 4.5 0 0 1 16.5 14" fill="#FB923C" />
          <path d="M4.5 16.5H19.5M7 19.2H17" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 7.5V10.5M12 10.5L10.3 9M12 10.5L13.7 9" stroke="#EA580C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`${wrapClass} bg-indigo-100 dark:bg-indigo-500/25`}>
      <svg viewBox="0 0 24 24" className={svgClass} fill="none">
        <path
          d="M15.2 5.8A6.5 6.5 0 1 0 19.2 16.8A5.2 5.2 0 1 1 15.2 5.8Z"
          fill="#312E81"
          className="dark:fill-indigo-300"
        />
        <circle cx="17.2" cy="8.2" r="1" fill="#FBBF24" />
      </svg>
    </span>
  );
}

export function HomeDashboard() {
  const {
    preferences,
    prayerTimes,
    prayerError,
    prayerLogError,
    refreshPrayerTimes,
    readingProgress,
    openSurah,
    openNobleQuran,
    openPrintedQuran,
    openTool,
    setActiveTab,
    askAiWithPrompt,
    prayerLogs,
    togglePrayerLogged,
    tasbihItems,
    quizAttempts,
    toggleBookmark,
    isBookmarked,
    isOnline,
    authUser,
    notificationPermission,
    locationStatus,
    locationStatusMessage,
    locationIsOutdated,
    refreshAutoLocation,
    toggleTheme,
    toggleAppTheme,
    unreadAnnouncementsCount,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    appConfig,
    isFeatureEnabled,
    isToolEnabled,
  } = useNoor();

  const canSwitchAppTheme = countEnabledThemes(appConfig) >= 2;
  const brandName = appConfig.branding.appName || 'QALB';
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);

  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

  const [aiQuestion, setAiQuestion] = useState('');
  const [countdown, setCountdown] = useState('--:--:--');
  const [now, setNow] = useState<Date>(() => new Date());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [previewPeriod, setPreviewPeriod] = useState<PrayerEnvironmentPeriod | null>(null);
  const refreshedForIsoRef = useRef<string | null>(null);

  const todayKey = getLocationDateKey(prayerTimes?.timezone ?? preferences.location.timezone);
  const todayLog = prayerLogs[todayKey] ?? {
    dateKey: todayKey,
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
  };

  useEffect(() => {
    const syncClock = () => {
      const current = new Date();
      setNow(current);
      setNowMs(current.getTime());
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    const timer = setInterval(syncClock, 60_000);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', syncClock);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', syncClock);
    };
  }, []);

  useEffect(() => {
    const targetIso = prayerTimes?.nextPrayer?.timeIso;
    if (!targetIso) {
      setCountdown('--:--:--');
      return;
    }

    const updateTimer = () => {
      const currentMs = Date.now();
      setNowMs(currentMs);
      const targetMs = new Date(targetIso).getTime();
      const diff = targetMs - currentMs;
      if (diff <= 0) {
        setCountdown('00:00:00');
        if (refreshedForIsoRef.current !== targetIso) {
          refreshedForIsoRef.current = targetIso;
          void refreshPrayerTimes();
        }
        return;
      }
      setCountdown(formatCountdownMs(diff));
    };

    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [prayerTimes?.nextPrayer?.timeIso, refreshPrayerTimes]);

  const hijriToday = useMemo(
    () => getHijriDate(now, preferences.hijriAdjustment ?? 0),
    [now, preferences.hijriAdjustment]
  );

  const cycleMetrics = useMemo(
    () => computePrayerCycleMetrics(prayerTimes, nowMs),
    [prayerTimes, nowMs]
  );

  const {
    realEnv: prayerEnv,
    displayedPeriod,
    displayedMeta,
    isPreviewMode,
  } = useMemo(
    () => resolvePreviewHeroState(prayerTimes, nowMs, previewPeriod),
    [prayerTimes, nowMs, previewPeriod]
  );

  useEffect(() => {
    if (!previewPeriod) return;
    const timeoutId = window.setTimeout(() => {
      setPreviewPeriod(null);
    }, 20_000);
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [previewPeriod]);

  const prayerCardStates = useMemo(
    () => resolvePrayerCardStates(prayerTimes, nowMs, todayLog),
    [prayerTimes, nowMs, todayLog]
  );

  const nightAnchors = useMemo(
    () => computeNightAnchors(prayerTimes),
    [prayerTimes]
  );

  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  const dailyVerse = DAILY_VERSES[dayIndex % DAILY_VERSES.length];
  const dailyHadith = VERIFIED_HADITHS[dayIndex % VERIFIED_HADITHS.length];
  const dailyDua = VERIFIED_DUAS[dayIndex % VERIFIED_DUAS.length];
  const nextReminder = useMemo(() => getNextIslamicReminder(hijriToday), [hijriToday]);

  const completedCount = [
    todayLog.fajr,
    todayLog.dhuhr,
    todayLog.asr,
    todayLog.maghrib,
    todayLog.isha,
  ].filter(Boolean).length;

  const totalTasbihCount = useMemo(
    () => tasbihItems.reduce((sum, item) => sum + (Number(item.totalLifetime) || 0), 0),
    [tasbihItems]
  );

  const verseBookmarkId = `ayah-${dailyVerse.surahNumber}-${dailyVerse.ayahNumber}`;
  const verseBookmarked = isBookmarked(verseBookmarkId);

  const nextPrayerPrimary = prayerTimes?.nextPrayer
    ? lang === 'bn'
      ? prayerTimes.nextPrayer.nameBengali
      : lang === 'ar'
        ? prayerTimes.nextPrayer.nameArabic
        : prayerTimes.nextPrayer.name
    : '--';
  const nextPrayerEnglish = prayerTimes?.nextPrayer?.name ?? '--';
  const nextPrayerArabic = prayerTimes?.nextPrayer?.nameArabic ?? '';

  const activeLocation = prayerTimes?.location ?? preferences.location;
  const locationInfo = formatLocationLabel(activeLocation);
  const locationDisplay = locationInfo.displayFull;
  const isDetectingLocation =
    locationStatus === 'detecting' || locationStatus === 'geocoding';
  const showLocationNotice =
    isDetectingLocation ||
    locationStatus === 'permission_prompt' ||
    locationStatus === 'permission_denied' ||
    locationStatus === 'gps_disabled' ||
    locationStatus === 'timeout' ||
    locationStatus === 'unavailable' ||
    locationStatus === 'offline_cached' ||
    locationIsOutdated;

  const locationHour = getHourInTimezone(
    now,
    prayerTimes?.timezone ?? preferences.location.timezone
  );
  const greetingText = getDynamicGreeting(locationHour, lang);

  const activeAlertsOn =
    notificationPermission === 'granted' || Boolean(preferences.adhanSettings?.globalEnabled);

  const hijriDisplay =
    lang === 'bn'
      ? hijriToday.formattedBengali
      : lang === 'ar'
        ? hijriToday.formattedArabic
        : hijriToday.formatted;

  const timelinePrayers = useMemo(() => {
    const raw = prayerTimes?.prayers ?? [];
    const byKey = new Map(raw.map((p) => [p.key, p]));
    const ordered: Array<{
      key: string;
      name: string;
      nameArabic: string;
      nameBengali: string;
      formattedTime: string;
      isNext: boolean;
      isSunrise: boolean;
    }> = [];

    const fajr = byKey.get('fajr');
    if (fajr) ordered.push({ ...fajr, isSunrise: false });

    if (prayerTimes?.sunrise) {
      ordered.push({
        key: 'sunrise',
        name: t.home.sunrise,
        nameArabic: prayerTimes.sunrise.nameArabic,
        nameBengali: prayerTimes.sunrise.nameBengali,
        formattedTime: prayerTimes.sunrise.formattedTime,
        isNext: false,
        isSunrise: true,
      });
    }

    for (const k of ['dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      const p = byKey.get(k);
      if (p) ordered.push({ ...p, isSunrise: false });
    }
    return ordered;
  }, [prayerTimes, t.home.sunrise]);

  const handleQuickAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiQuestion.trim();
    if (!trimmed) return;
    setAiQuestion('');
    askAiWithPrompt(trimmed);
  };

  const rawShortcuts = [
    {
      id: 'quran-read',
      label: t.nav.quran,
      gradient: 'from-emerald-400 to-green-600',
      icon: QuranIconSvg,
      onClick: () => openNobleQuran(),
    },
    {
      id: 'printed-pdf',
      label: 'বাংলা কুরআন',
      gradient: 'from-emerald-700 to-teal-900',
      icon: BanglaQuran3dIcon,
      fullBleedIcon: true,
      onClick: () => openPrintedQuran(),
    },
    {
      id: 'tasbih',
      label: t.home.tasbihLabel,
      gradient: 'from-[#0F1B3D] to-[#1E2F6B]',
      icon: TasbihIconSvg,
      onClick: () => openTool('tasbih'),
    },
    {
      id: 'qibla',
      label: t.home.qiblaLabel,
      gradient: 'from-sky-100 to-indigo-200 dark:from-sky-200/95 dark:to-indigo-300/95',
      icon: QiblaIconSvg,
      onClick: () => openTool('qibla'),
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
      id: 'nearby-mosques',
      label: t.home.nearbyMosquesLabel,
      gradient: 'from-[#0B4F4A] via-teal-700 to-emerald-600',
      icon: NearbyMosquesIconSvg,
      onClick: () => openTool('nearby-mosques'),
    },
    {
      id: 'ai',
      label: t.nav.assistant,
      gradient: 'from-blue-500 to-indigo-600',
      icon: AiScholarIconSvg,
      onClick: () => setActiveTab('assistant'),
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
    {
      id: 'settings',
      label: t.nav.settings,
      gradient: 'from-amber-300 to-yellow-500',
      icon: SettingsGearIconSvg,
      onClick: () => setActiveTab('settings'),
    },
  ];

  const toolsHubEnabled = isFeatureEnabled('tools');
  const quickShortcuts = rawShortcuts.filter((item) => {
    switch (item.id) {
      case 'quran-read':
        return isFeatureEnabled('quran');
      case 'printed-pdf':
        return isFeatureEnabled('quran') && isFeatureEnabled('printed-quran');
      case 'ai':
        return isFeatureEnabled('assistant');
      case 'quiz':
        return toolsHubEnabled && isToolEnabled('quiz') && (isFeatureEnabled('learning') || isFeatureEnabled('quiz'));
      case 'prayers':
        return toolsHubEnabled && isToolEnabled('prayer-times');
      case 'tasbih':
        return toolsHubEnabled && isToolEnabled('tasbih');
      case 'qibla':
        return toolsHubEnabled && isToolEnabled('qibla');
      case 'zakat':
        return toolsHubEnabled && isToolEnabled('zakat');
      case 'dua':
        return toolsHubEnabled && isToolEnabled('dua');
      case 'hadith':
        return toolsHubEnabled && isToolEnabled('hadith');
      case 'nearby-mosques':
        return toolsHubEnabled && isToolEnabled('nearby-mosques');
      default:
        return true;
    }
  });

  const classicHeroRef = useRef<HTMLElement | null>(null);
  const classicHeroAnimState = useHeroAnimationState(
    preferences.heroAnimationEnabled !== false,
    classicHeroRef
  );
  const classicHeroAnimated = classicHeroAnimState.active;

  if (preferences.appTheme === 'premium-3d') {
    return (
      <Premium3DHomeDashboard
        lang={lang}
        now={now}
        countdown={countdown}
        greetingText={greetingText}
        displayedPeriod={displayedPeriod}
        displayedMeta={displayedMeta}
        prayerEnv={prayerEnv}
        isPreviewMode={isPreviewMode}
        previewPeriod={previewPeriod}
        setPreviewPeriod={setPreviewPeriod}
        prayerTimes={prayerTimes}
        prayerError={prayerError}
        prayerLogError={prayerLogError}
        refreshPrayerTimes={refreshPrayerTimes}
        todayKey={todayKey}
        todayLog={todayLog}
        completedCount={completedCount}
        togglePrayerLogged={togglePrayerLogged}
        cycleMetrics={cycleMetrics}
        prayerCardStates={prayerCardStates}
        timelinePrayers={timelinePrayers}
        nightAnchors={nightAnchors}
        hijriToday={hijriToday}
        hijriDisplay={hijriDisplay}
        nextPrayerPrimary={nextPrayerPrimary}
        nextPrayerEnglish={nextPrayerEnglish}
        nextPrayerArabic={nextPrayerArabic}
        locationDisplay={locationDisplay}
        isDetectingLocation={isDetectingLocation}
        showLocationNotice={showLocationNotice}
        locationStatus={locationStatus}
        locationStatusMessage={locationStatusMessage}
        refreshAutoLocation={refreshAutoLocation}
        activeAlertsOn={activeAlertsOn}
        dailyVerse={dailyVerse}
        dailyHadith={dailyHadith}
        dailyDua={dailyDua}
        nextReminder={nextReminder}
        verseBookmarkId={verseBookmarkId}
        verseBookmarked={verseBookmarked}
        totalTasbihCount={totalTasbihCount}
        aiQuestion={aiQuestion}
        setAiQuestion={setAiQuestion}
        handleQuickAiSubmit={handleQuickAiSubmit}
        openTool={openTool}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (MOBILE FULL HERO + PRAYER SCHEDULE + ICON GRID) */}
        <div className="lg:col-span-6 space-y-5">
          {/* 1. DYNAMIC TIME-AWARE 3D MOSQUE PRAYER HERO CARD */}
          <section
            ref={classicHeroRef}
            aria-label={`QALB Prayer Hero (${displayedMeta.labelEnglish}${isPreviewMode ? ' · Preview Mode' : ''})`}
            className={`relative rounded-[28px] overflow-hidden border shadow-[0_22px_52px_-20px_rgba(8,22,48,0.45)] transition-colors duration-[2400ms] ease-in-out ${
              displayedMeta.isDarkSky
                ? 'border-sky-300/20'
                : 'border-sky-300/50 shadow-[0_20px_50px_-24px_rgba(2,132,199,0.34)]'
            }`}
          >
            {/* Dynamic Sky, Sun/Moon, Stars & Atmosphere Stage */}
            <div className="relative overflow-hidden">
              <DynamicMosqueSkyBackdrop period={displayedPeriod} animated={classicHeroAnimated} />

              {/* Top Controls & Next Prayer Header */}
              <div className="relative z-10 px-3.5 pt-3.5 sm:px-6 sm:pt-5">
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

                {/* Integrated Home Hero Header: QALB Brand + Greeting + Compact Global Controls */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-hero-ui-obstacle="true"
                    data-testid="home-profile-chip"
                    onClick={() => setActiveTab('profile')}
                    aria-label={`${brandName} · ${t.nav.profile}`}
                    title={profileDisplayName}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-start group cursor-pointer"
                  >
                    <span className="h-9 w-9 rounded-xl bg-[#FDFBF7]/95 border border-[#D9B664]/50 p-0.5 flex items-center justify-center overflow-hidden shadow-sm shrink-0 transition-transform group-hover:scale-[1.04]">
                      <img
                        src={brandLogoSrc}
                        alt={brandName}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fallbackApplied) return;
                          e.currentTarget.dataset.fallbackApplied = '1';
                          e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
                        }}
                        className="h-full w-full object-cover rounded-[9px]"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-display text-[17px] font-bold tracking-[0.03em] leading-tight whitespace-nowrap ${
                            displayedMeta.isDarkSky
                              ? 'text-[#FDFBF7] drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]'
                              : 'text-[#0B4F4A]'
                          }`}
                        >
                          {brandName}
                        </span>
                        {(profileAvatarUrl || hasCustomProfileName || authUser) && (
                          <UserAvatar
                            size="xs"
                            src={profileAvatarUrl}
                            name={profileDisplayName}
                            showInitials={hasCustomProfileName}
                            className="ring-1 ring-[#D9B664]/50 shrink-0"
                          />
                        )}
                      </div>
                      <p
                        className={`text-[11px] font-medium truncate leading-tight mt-0.5 ${
                          displayedMeta.isDarkSky
                            ? 'text-white/80'
                            : 'text-[#2C5250]'
                        }`}
                      >
                        {hasCustomProfileName || authUser
                          ? `${greetingText} · ${profileDisplayName.split(' ')[0]}`
                          : greetingText}
                      </p>
                    </div>
                  </button>

                  <div data-hero-ui-obstacle="true" className="flex items-center gap-0.5 shrink-0">
                    {canSwitchAppTheme && (
                      <button
                        type="button"
                        onClick={toggleAppTheme}
                        data-testid="home-app-theme-toggle"
                        aria-label="Switch app theme"
                        title="Switch app theme (Classic / 3D Glass)"
                        className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          displayedMeta.isDarkSky
                            ? 'text-white/85 hover:bg-white/15 hover:text-white'
                            : 'text-[#0B4F4A] hover:bg-[#0B4F4A]/10'
                        }`}
                      >
                        <Layers className="h-[18px] w-[18px]" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label={
                        preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
                      }
                      title={
                        preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
                      }
                      className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        displayedMeta.isDarkSky
                          ? 'text-amber-200 hover:bg-white/15 hover:text-amber-100'
                          : 'text-[#0B4F4A] hover:bg-[#0B4F4A]/10'
                      }`}
                    >
                      {preferences.theme === 'dark' ? (
                        <Sun className="h-[18px] w-[18px]" />
                      ) : (
                        <Moon className="h-[18px] w-[18px]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openTool('prayer-times')}
                      aria-label="Prayer alerts and Adhan notifications"
                      title="Prayer alerts & Adhan settings"
                      className={`relative h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        displayedMeta.isDarkSky
                          ? activeAlertsOn
                            ? 'text-amber-300 hover:bg-white/15'
                            : 'text-white/80 hover:bg-white/15'
                          : activeAlertsOn
                            ? 'text-amber-600 hover:bg-[#0B4F4A]/10'
                            : 'text-[#0B4F4A] hover:bg-[#0B4F4A]/10'
                      }`}
                    >
                      {activeAlertsOn ? (
                        <Bell className="h-[18px] w-[18px]" />
                      ) : (
                        <BellOff className="h-[18px] w-[18px]" />
                      )}
                      {activeAlertsOn && (
                        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      aria-label={t.nav.openSettings}
                      title={t.nav.openSettings}
                      data-testid="home-settings-btn"
                      className={`relative h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        displayedMeta.isDarkSky
                          ? 'text-white/85 hover:bg-white/15 hover:text-white'
                          : 'text-[#0B4F4A] hover:bg-[#0B4F4A]/10'
                      }`}
                    >
                      <Settings className="h-[18px] w-[18px]" />
                      {unreadAnnouncementsCount > 0 && (
                        <span
                          aria-label={`${unreadAnnouncementsCount} unread updates`}
                          className="absolute top-0.5 right-0.5 h-4 min-w-[16px] rounded-full bg-[#0B4F4A] dark:bg-emerald-500 px-1 text-[9px] font-bold text-white flex items-center justify-center tabular-nums"
                        >
                          {unreadAnnouncementsCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Manual Scene Preview Mode Indicator + Return to Live Control */}
                {isPreviewMode && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md shadow-sm transition-colors ${
                      displayedMeta.isDarkSky
                        ? 'bg-[#08152B]/70 border-cyan-300/40 text-cyan-100'
                        : 'bg-white/90 border-sky-300/80 text-[#0C1E38]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
                      <span className="truncate">
                        Preview Mode · {getPeriodLocalizedLabel(displayedMeta, lang)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPeriod(null)}
                      className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        displayedMeta.isDarkSky
                          ? 'bg-cyan-400/20 border border-cyan-300/45 text-cyan-100 hover:bg-cyan-400/35'
                          : 'bg-sky-600 text-white hover:bg-sky-700'
                      }`}
                    >
                      Return to Live
                    </button>
                  </div>
                )}

                {/* Center Countdown + Right Circular Ring */}
                <div className="mt-4 flex items-center justify-between gap-2 sm:gap-3">
                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div
                      data-hero-ui-obstacle="true"
                      className="inline-flex sm:flex items-baseline gap-1.5 sm:gap-2 flex-wrap justify-center sm:justify-start"
                    >
                      <span
                        className={`text-sm sm:text-base font-bold transition-colors duration-[2400ms] ease-in-out ${
                          displayedMeta.isDarkSky ? 'text-sky-200' : 'text-[#0369A1]'
                        }`}
                      >
                        {nextPrayerPrimary}
                      </span>
                      <span
                        className={`text-xs font-medium transition-colors duration-[2400ms] ease-in-out ${
                          displayedMeta.isDarkSky ? 'text-white/80' : 'text-[#365374]'
                        }`}
                      >
                        · {t.home.nextPrayer}
                      </span>
                      {nextPrayerArabic && lang !== 'ar' && (
                        <span
                          className={`font-arabic text-base sm:text-lg leading-none transition-colors duration-[2400ms] ease-in-out ${
                            displayedMeta.isDarkSky ? 'text-amber-300' : 'text-amber-600'
                          }`}
                        >
                          {nextPrayerArabic}
                        </span>
                      )}
                    </div>

                    <h1
                      data-hero-ui-obstacle="true"
                      className={`font-mono-num w-fit mx-auto sm:mx-0 mt-1 text-[34px] sm:text-[44px] font-bold tracking-tight leading-none transition-colors duration-[2400ms] ease-in-out ${
                        displayedMeta.isDarkSky
                          ? 'text-white drop-shadow-[0_2px_10px_rgba(4,12,28,0.45)]'
                          : 'text-[#0C1E38]'
                      }`}
                    >
                      {countdown}
                    </h1>

                    {/* Location Selector Pill + Atmosphere Period Hint */}
                    <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <div
                        data-hero-ui-obstacle="true"
                        className="inline-flex items-center gap-1 rounded-full bg-[#0E1E38]/92 border border-sky-300/30 pl-3 pr-1.5 py-1 text-white shadow-md max-w-full"
                      >
                        <button
                          type="button"
                          onClick={() => openTool('prayer-times')}
                          title={locationDisplay}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:text-sky-200 transition-colors cursor-pointer min-w-0 max-w-[165px] sm:max-w-[210px]"
                        >
                          <Plus className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                          <span className="truncate">{locationDisplay}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void refreshAutoLocation({ userInitiated: true })}
                          disabled={isDetectingLocation}
                          aria-label="Refresh GPS location"
                          title={isDetectingLocation ? 'Detecting location...' : 'Detect GPS location'}
                          className="h-6 w-6 rounded-full bg-sky-500 hover:bg-sky-400 text-white inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          <RotateCw className={`h-3 w-3 ${isDetectingLocation ? 'animate-spin' : ''}`} />
                        </button>
                      </div>

                      <span
                        data-hero-ui-obstacle="true"
                        className={`text-[11px] font-semibold tracking-tight transition-colors duration-[2400ms] ease-in-out ${
                          displayedMeta.isDarkSky
                            ? 'text-white/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]'
                            : 'text-[#1F3E62]'
                        }`}
                      >
                        {isPreviewMode
                          ? `${getPeriodLocalizedLabel(displayedMeta, lang)} · Live: ${getPeriodLocalizedLabel(prayerEnv, lang)}`
                          : getPeriodLocalizedLabel(prayerEnv, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Right: Cycle Ring */}
                  <div data-hero-ui-obstacle="true" className="shrink-0">
                    <PrayerCircularRing
                      progressPercent={cycleMetrics.elapsedPercent}
                      remainingPercent={cycleMetrics.remainingPercent}
                      nextPrayerName={nextPrayerEnglish}
                      heroTone={displayedMeta.isDarkSky ? 'dark' : 'light'}
                    />
                  </div>
                </div>
              </div>

              {/* 3D Layered Mosque Skyline Artwork */}
              <div className="relative z-10 -mt-1 sm:-mt-2">
                <MosqueHeroIllustration period={displayedPeriod} animated={classicHeroAnimated} />
              </div>
            </div>

            {import.meta.env.DEV && (
              <HeroDiagnosticsOverlay
                themeLabel="classic"
                animState={classicHeroAnimState}
              />
            )}

            {/* Salah Progress Track Bar Directly Below Mosque Base */}
            <div className="relative z-10 bg-white/95 dark:bg-[#0E1E3A]/96 border-t border-sky-200/70 dark:border-sky-400/20 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="h-7 w-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <Star className="h-3.5 w-3.5 fill-current" />
                </span>
                {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as ObligatoryPrayerKey[]).map(
                  (key, idx) => {
                    const isDone = Boolean(todayLog[key]);
                    const isCurrentWindow = prayerEnv.activeObligatoryKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void togglePrayerLogged(todayKey, key)}
                        aria-label={`Mark ${key} prayer completed`}
                        className={`h-6 w-6 rounded-full font-mono-num text-[11px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                          isDone
                            ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm scale-105'
                            : isCurrentWindow
                              ? 'bg-[#0F2347] dark:bg-sky-500 text-white ring-2 ring-sky-400/60 shadow-sm'
                              : 'bg-sky-100/80 dark:bg-sky-900/40 text-[#496584] dark:text-sky-200/80 hover:bg-sky-200/80'
                        }`}
                      >
                        {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : idx + 1}
                      </button>
                    );
                  }
                )}
                <span className="ml-1 font-mono-num text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
                  {completedCount}/5
                </span>
              </div>

              <button
                type="button"
                onClick={() => openTool('prayer-times')}
                className="min-h-[32px] rounded-full border border-sky-200 dark:border-sky-400/30 bg-sky-50/90 dark:bg-sky-500/15 px-3 text-[11px] sm:text-xs font-semibold text-[#0C1E38] dark:text-sky-100 hover:border-sky-400 transition-colors cursor-pointer whitespace-nowrap shadow-[0_2px_6px_-2px_rgba(2,132,199,0.2)]"
              >
                Track progress
              </button>
            </div>

            {/* Integrated Date Header + Compact Side-by-Side 3D 6-Column Prayer Strip + Night Anchors */}
            <div
              aria-label={t.home.salahTimetable}
              className="relative z-10 bg-gradient-to-b from-white/98 to-[#F3F8FE]/98 dark:from-[#0C1B35]/98 dark:to-[#081328]/98 border-t border-sky-200/65 dark:border-sky-400/18 px-2 sm:px-4 pt-2.5 pb-3.5 space-y-2.5"
            >
              {/* Hijri & Gregorian Date Header */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 px-1 text-[11px] sm:text-xs">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                  <span className="font-semibold text-sky-700 dark:text-sky-300 truncate">
                    {hijriDisplay}
                  </span>
                  <span aria-hidden="true" className="text-amber-500 font-bold">
                    ·
                  </span>
                  <span className="text-[#496584] dark:text-[#98B4D4] truncate">
                    {prayerTimes?.locationDateFormatted ?? now.toDateString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="text-[11px] sm:text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer shrink-0"
                >
                  {t.home.calendarLabel} →
                </button>
              </div>

              {/* Single-Row Side-by-Side 3D 6-Column Prayer Strip (Mobile + Desktop) */}
              <div className="grid grid-cols-6 gap-1 sm:gap-1.5 items-stretch">
                {timelinePrayers.map((p) => {
                  const slotKey = p.key as PrayerEnvironmentPeriod;
                  const cardState = prayerCardStates[slotKey];
                  const isDone = cardState?.isLoggedCompleted ?? false;
                  const isActivePeriod = cardState?.isActivePeriod ?? false;
                  const isNextPrayer = cardState?.isNextPrayer ?? false;
                  const isPassed = cardState?.isPassed ?? false;
                  const isSelectedPreview = previewPeriod === slotKey;

                  const label =
                    lang === 'bn'
                      ? p.nameBengali
                      : lang === 'ar'
                        ? p.nameArabic
                        : p.name;
                  const compactTime = p.formattedTime.replace(/\s?(AM|PM)$/i, '');

                  if (p.isSunrise) {
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() =>
                          setPreviewPeriod((prev) => (prev === slotKey ? null : slotKey))
                        }
                        aria-pressed={isSelectedPreview}
                        aria-label={`${label} at ${p.formattedTime}${
                          isActivePeriod
                            ? ' (Current sunrise window · non-obligatory)'
                            : ' (Sunrise · non-obligatory)'
                        }${isSelectedPreview ? ' · Preview active' : ' · Tap to preview sunrise scene'}`}
                        className={`relative min-w-0 min-h-[76px] sm:min-h-[86px] rounded-[14px] sm:rounded-2xl px-0.5 sm:px-1.5 py-1.5 sm:py-2 flex flex-col items-center justify-between gap-0.5 text-center transition-all duration-150 cursor-pointer select-none active:translate-y-[1.5px] ${
                          isActivePeriod
                            ? `bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 text-white border border-amber-300 border-b-[3px] border-b-orange-800 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.42),0_10px_20px_-8px_rgba(234,88,12,0.65)] ${
                                isSelectedPreview
                                  ? 'ring-2 ring-cyan-300 -translate-y-0.5'
                                  : '-translate-y-0.5'
                              }`
                            : isSelectedPreview
                              ? 'bg-gradient-to-b from-cyan-50 via-white to-orange-50 dark:from-cyan-500/20 dark:to-orange-950/35 border border-cyan-400 border-b-[3px] border-b-cyan-600 ring-2 ring-cyan-400/50 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_10px_20px_-8px_rgba(34,211,238,0.55)] -translate-y-0.5'
                              : isPassed
                                ? 'border border-orange-200/80 dark:border-orange-400/20 border-b-[2.5px] border-b-orange-200 dark:border-b-orange-900/60 bg-gradient-to-b from-orange-50/70 to-amber-50/45 dark:from-orange-950/20 dark:to-orange-950/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_4px_10px_-6px_rgba(234,88,12,0.25)] opacity-80 hover:opacity-100 hover:-translate-y-0.5'
                                : 'border border-orange-300/80 dark:border-orange-400/30 border-b-[3px] border-b-orange-300 dark:border-b-orange-800/70 bg-gradient-to-b from-white via-orange-50/85 to-amber-100/75 dark:from-orange-950/35 dark:to-orange-950/15 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_6px_14px_-7px_rgba(234,88,12,0.3)] hover:-translate-y-0.5'
                        }`}
                      >
                        <span
                          className={`text-[7.5px] sm:text-[8.5px] font-extrabold uppercase tracking-tight leading-none truncate max-w-full ${
                            isSelectedPreview
                              ? isActivePeriod
                                ? 'text-cyan-100'
                                : 'text-cyan-700 dark:text-cyan-300'
                              : isActivePeriod
                                ? 'text-amber-100'
                                : 'text-orange-600/85 dark:text-orange-300/85'
                          }`}
                        >
                          {isSelectedPreview
                            ? isActivePeriod
                              ? 'Now·Prev'
                              : 'Preview'
                            : isActivePeriod
                              ? 'Now'
                              : 'Sun'}
                        </span>
                        <span
                          className={`text-[9.5px] sm:text-[11px] font-bold tracking-[-0.025em] leading-tight truncate max-w-full ${
                            isActivePeriod ? 'text-white' : 'text-[#0C1E38] dark:text-sky-100'
                          }`}
                        >
                          {label}
                        </span>
                        <PrayerCelestialIcon prayerKey={p.key} compact />
                        <span
                          className={`font-mono-num text-[10.5px] sm:text-[12.5px] font-bold tracking-tight leading-none ${
                            isActivePeriod ? 'text-white' : 'text-[#0C1E38] dark:text-white'
                          }`}
                        >
                          {compactTime}
                        </span>
                      </button>
                    );
                  }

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
                        isActivePeriod
                          ? ' (Active prayer period)'
                          : isNextPrayer
                            ? ' (Next prayer)'
                            : isPassed
                              ? ' (Passed)'
                              : ''
                      }${isDone ? ' (Logged)' : ''}${
                        isSelectedPreview ? ' · Preview active' : ' · Tap to preview scene'
                      }`}
                      className={`relative min-w-0 min-h-[76px] sm:min-h-[86px] rounded-[14px] sm:rounded-2xl px-0.5 sm:px-1.5 py-1.5 sm:py-2 flex flex-col items-center justify-between gap-0.5 text-center transition-all duration-150 cursor-pointer select-none active:translate-y-[1.5px] ${
                        isActivePeriod
                          ? `bg-gradient-to-b from-[#1B3A6B] via-[#10264A] to-[#08152B] dark:from-sky-400 dark:via-sky-500 dark:to-blue-700 text-white border border-sky-300/60 border-b-[3.5px] border-b-[#030A18] dark:border-b-blue-900 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.32),0_12px_22px_-8px_rgba(10,25,52,0.72)] ${
                              isSelectedPreview
                                ? 'ring-2 ring-cyan-300 -translate-y-0.5'
                                : '-translate-y-0.5'
                            }`
                          : isSelectedPreview
                            ? 'bg-gradient-to-b from-cyan-50 via-white to-sky-100/90 dark:from-cyan-500/25 dark:to-[#0F2449] border border-cyan-400 border-b-[3.5px] border-b-cyan-600 ring-2 ring-cyan-400/50 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_10px_20px_-8px_rgba(34,211,238,0.58)] -translate-y-0.5'
                            : isNextPrayer
                              ? 'bg-gradient-to-b from-white via-sky-50 to-sky-100/95 dark:from-sky-500/22 dark:to-[#10254B] border border-sky-400 border-b-[3.5px] border-b-sky-600 dark:border-b-sky-500 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_8px_18px_-8px_rgba(14,165,233,0.48)] hover:-translate-y-0.5'
                              : isPassed
                                ? `bg-gradient-to-b from-white/95 via-[#F4F8FD] to-[#E6EFFA] dark:from-[#0E1E3A]/85 dark:to-[#091429]/95 border border-sky-200/80 dark:border-sky-400/18 border-b-[2.5px] border-b-sky-200/95 dark:border-b-[#050C1C] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_10px_-6px_rgba(15,23,42,0.2)] ${
                                    isDone ? 'opacity-92' : 'opacity-78'
                                  } hover:opacity-100 hover:-translate-y-0.5`
                                : 'bg-gradient-to-b from-white via-[#F6FAFF] to-[#E7F1FC] dark:from-[#12264B] dark:to-[#0B1933] border border-sky-200/90 dark:border-sky-400/25 border-b-[3px] border-b-sky-300/80 dark:border-b-[#050D1E] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98),0_6px_14px_-6px_rgba(2,132,199,0.24)] hover:border-sky-400 hover:-translate-y-0.5'
                      }`}
                    >
                      {isDone && (
                        <Check
                          aria-hidden="true"
                          className={`absolute top-1 right-1 h-2.5 w-2.5 stroke-[3] ${
                            isActivePeriod ? 'text-emerald-300' : 'text-emerald-500'
                          }`}
                        />
                      )}
                      <span
                        className={`text-[7.5px] sm:text-[8.5px] font-extrabold uppercase tracking-tight leading-none truncate max-w-full ${
                          isSelectedPreview
                            ? isActivePeriod
                              ? 'text-cyan-200'
                              : 'text-cyan-700 dark:text-cyan-300'
                            : isActivePeriod
                              ? 'text-sky-200'
                              : isNextPrayer
                                ? 'text-sky-600 dark:text-sky-300'
                                : 'text-transparent select-none'
                        }`}
                      >
                        {isSelectedPreview
                          ? isActivePeriod
                            ? 'Now·Prev'
                            : 'Prev'
                          : isActivePeriod
                            ? 'Active'
                            : isNextPrayer
                              ? 'Next'
                              : '·'}
                      </span>
                      <span
                        className={`text-[9.5px] sm:text-[11px] font-bold tracking-[-0.025em] leading-tight truncate max-w-full ${
                          isActivePeriod ? 'text-white' : 'text-[#0C1E38] dark:text-sky-100'
                        }`}
                      >
                        {label}
                      </span>
                      <PrayerCelestialIcon prayerKey={p.key} compact />
                      <span
                        className={`font-mono-num text-[10.5px] sm:text-[12.5px] font-bold tracking-tight leading-none ${
                          isActivePeriod ? 'text-white' : 'text-[#0C1E38] dark:text-white'
                        }`}
                      >
                        {compactTime}
                      </span>
                    </button>
                  );
                })}
              </div>

              {prayerLogError && (
                <p className="text-xs text-rose-600 dark:text-rose-300">{prayerLogError}</p>
              )}

              {/* Astronomical Night Anchors: Last 1/3 of Night & Midnight */}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
                <div className="rounded-full bg-white dark:bg-[#0D1E3B] border border-sky-200/85 dark:border-sky-400/20 border-b-2 border-b-sky-200 dark:border-b-[#050C1C] px-2 sm:px-3 py-1.5 flex items-center justify-center gap-1 text-[10.5px] sm:text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_3px_8px_-5px_rgba(2,132,199,0.22)]">
                  <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                    Last 1/3 night:
                  </span>
                  <span className="font-mono-num font-bold text-sky-600 dark:text-sky-300 shrink-0">
                    {nightAnchors.lastThird}
                  </span>
                </div>
                <div className="rounded-full bg-white dark:bg-[#0D1E3B] border border-sky-200/85 dark:border-sky-400/20 border-b-2 border-b-sky-200 dark:border-b-[#050C1C] px-2 sm:px-3 py-1.5 flex items-center justify-center gap-1 text-[10.5px] sm:text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_3px_8px_-5px_rgba(2,132,199,0.22)]">
                  <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                    Midnight:
                  </span>
                  <span className="font-mono-num font-bold text-sky-600 dark:text-sky-300 shrink-0">
                    {nightAnchors.midnight}
                  </span>
                </div>
              </div>

              {/* Method + Cycle Progress Footer */}
              <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#496584] dark:text-[#98B4D4]">
                <button
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  className="font-medium text-sky-700 dark:text-sky-300 hover:underline cursor-pointer truncate"
                >
                  {prayerTimes?.method ?? preferences.calculationMethod} ·{' '}
                  {prayerTimes?.madhab ?? preferences.madhab}
                </button>
                <span className="font-mono-num shrink-0">
                  {cycleMetrics.remainingPercent}% left
                </span>
              </div>
            </div>
          </section>

          {showLocationNotice && (
            <div
              role="status"
              className={`rounded-2xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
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
                  {locationStatusMessage ??
                    'Location may be outdated — tap Retry GPS or choose a city.'}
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

          <RamadanHomeCountdownCard
            now={now}
            lang={lang}
            onExplore={() => openTool('ramadan')}
          />

          {/* 3. COLORFUL CIRCULAR ICON GRID CARD (Reference Match) */}
          <section aria-label={t.home.dailyTools} className="noor-card p-4 sm:p-5">
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-y-4 gap-x-2">
              {quickShortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="group flex flex-col items-center gap-1.5 text-center cursor-pointer rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <span
                      className={`h-12 w-12 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center shadow-md transition-transform group-hover:scale-108 ${
                        item.fullBleedIcon ? 'overflow-hidden ring-1 ring-[#D9B664]/45' : ''
                      }`}
                    >
                      <Icon className={item.fullBleedIcon ? 'h-full w-full' : 'h-8 w-8'} />
                    </span>
                    <span className="text-[11px] font-medium text-[#0C1E38] dark:text-sky-100 leading-tight line-clamp-1 max-w-full">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (DAY & NIGHT ROUTINE HEADER + RESUME QURAN + AI + DAILY SPIRITUAL CARDS) */}
        <div className="lg:col-span-6 space-y-5">
          {/* 4. SIGNATURE DAY & NIGHT ROUTINE BANNER CARD */}
          <section className="noor-card overflow-hidden">
            <div className="noor-routine-header px-4 sm:px-5 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-white">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0">
                  <SunMoon className="h-5 w-5 text-amber-200" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                    Day &amp; Night Routine
                  </h2>
                  <p className="text-xs text-white/90 truncate">
                    {prayerTimes?.currentPrayerStatus ?? 'Your companion on the journey of faith'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openTool('dua')}
                className="min-h-[36px] rounded-full bg-white/20 hover:bg-white/30 px-2.5 sm:px-3 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <span>Open Duas</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Continue Quran Card */}
              {isFeatureEnabled('quran') && (
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-400/20 bg-emerald-50/55 dark:bg-emerald-950/20 p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        {t.home.continueQuran}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-white mt-0.5 truncate">
                        {readingProgress.surahNameEnglish}
                      </h3>
                      <p className="font-mono-num text-xs text-[#496584] dark:text-[#98B4D4]">
                        Ayah {readingProgress.ayahNumber} · Surah {readingProgress.surahNumber}
                      </p>
                    </div>
                    <span className="font-arabic text-xl text-emerald-700 dark:text-emerald-300 shrink-0">
                      {readingProgress.surahNameArabic}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSurah(readingProgress.surahNumber)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/25 hover:brightness-105 cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>{t.home.openQuran}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Quick Spiritual Metrics Card */}
              <div className="rounded-2xl border border-violet-200/80 dark:border-violet-400/20 bg-violet-50/55 dark:bg-violet-950/20 p-4 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                    Sanctuary Stats
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-white/85 dark:bg-[#0D1E3B] p-2.5 border border-violet-200/60 dark:border-violet-400/20">
                      <p className="font-mono-num text-lg font-bold text-violet-700 dark:text-violet-300">
                        {totalTasbihCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] truncate">
                        Total Dhikr
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/85 dark:bg-[#0D1E3B] p-2.5 border border-amber-200/60 dark:border-amber-400/20">
                      <p className="font-mono-num text-lg font-bold text-amber-600 dark:text-amber-300">
                        {quizAttempts.length}
                      </p>
                      <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] truncate">
                        Quizzes Done
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('tasbih')}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-violet-500/25 hover:brightness-105 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Open Digital Tasbih</span>
                </button>
              </div>
            </div>
          </section>

          {/* 5. QUICK AI SCHOLAR ASK PANEL */}
          {isFeatureEnabled('assistant') && (
            <section className="noor-card p-4 sm:p-5 space-y-3 border-blue-200/80 dark:border-blue-400/20">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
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
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-sky-400/25 bg-sky-50/50 dark:bg-[#09152B] px-3.5 py-2 text-sm text-[#0C1E38] dark:text-white placeholder:text-[#6B85A3] focus:outline-none focus:border-sky-500"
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
          )}

          {/* 6. DAILY SPIRITUAL REFLECTIONS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Daily Quran Verse */}
            <article className="noor-card p-4 sm:p-5 space-y-3 border-emerald-200/80 dark:border-emerald-400/20">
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
                    className="min-h-[38px] px-2 text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer whitespace-nowrap"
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
                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      verseBookmarked
                        ? 'border-sky-400 bg-sky-500/15 text-sky-600 dark:text-sky-300'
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
              <p
                className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyVerse.bengali : dailyVerse.english}
              </p>
            </article>

            {/* Daily Hadith */}
            <article className="noor-card p-4 sm:p-5 space-y-3 border-amber-200/80 dark:border-amber-400/20">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-300">
                    {t.home.hadithReflection}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
                    {dailyHadith.collection} · {dailyHadith.hadithNumber} ·{' '}
                    {dailyHadith.authenticity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('hadith')}
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.hadithLabel} →
                </button>
              </div>

              <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
                {dailyHadith.arabic}
              </p>
              <p
                className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyHadith.bengali : dailyHadith.english}
              </p>
            </article>

            {/* Daily Authentic Dua */}
            <article className="noor-card p-4 sm:p-5 space-y-3 border-cyan-200/80 dark:border-cyan-400/20">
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
                        : dailyDua.title}{' '}
                    · {dailyDua.reference}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('dua')}
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.duaLabel} →
                </button>
              </div>

              <p className="font-arabic text-lg sm:text-xl text-right text-[#0C1E38] dark:text-white line-clamp-3">
                {dailyDua.arabic}
              </p>
              <p
                className={`text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6] ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyDua.bengali : dailyDua.english}
              </p>
            </article>

            {/* Islamic Reminder / Hijri Milestone */}
            <article className="noor-card p-4 sm:p-5 flex flex-col justify-between gap-3 border-violet-200/80 dark:border-violet-400/20">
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
                  className="min-h-[38px] text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.calendarLabel} →
                </button>
              </div>

              <p className="text-sm leading-relaxed text-[#334E6D] dark:text-[#B9CEE6]">
                {nextReminder.description}
              </p>

              <div className="pt-2.5 border-t border-sky-100 dark:border-sky-400/15 flex items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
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

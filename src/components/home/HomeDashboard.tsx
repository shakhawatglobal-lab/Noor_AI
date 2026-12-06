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
  HelpCircle,
  MapPin,
  Plus,
  RotateCw,
  Send,
  Sparkles,
  Star,
  SunMoon,
  User,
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

function PrayerCelestialIcon({ prayerKey }: { prayerKey: string }) {
  if (prayerKey === 'fajr') {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 dark:bg-sky-500/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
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
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-500/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path d="M7 15A5 5 0 0 1 17 15" fill="#F97316" />
          <path d="M5 17H19M8 19.5H16" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 6V8M7.5 8.5L9 10M16.5 8.5L15 10" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (prayerKey === 'dhuhr') {
    return (
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-500/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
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
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-500/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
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
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100/90 dark:bg-orange-500/20">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path d="M7.5 14A4.5 4.5 0 0 1 16.5 14" fill="#FB923C" />
          <path d="M4.5 16.5H19.5M7 19.2H17" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 7.5V10.5M12 10.5L10.3 9M12 10.5L13.7 9" stroke="#EA580C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-500/25">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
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

function MosqueHeroIllustration() {
  return (
    <svg
      viewBox="0 0 560 190"
      className="w-full h-auto block select-none pointer-events-none"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="noorDomeOrange" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="noorWallCream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E6F1F8" />
        </linearGradient>
        <linearGradient id="noorWallDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B365D" />
          <stop offset="100%" stopColor="#0F2342" />
        </linearGradient>
        <linearGradient id="noorArchBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>

      {/* Distant Desert Hills */}
      <path
        d="M0 142 Q95 104 205 130 T400 120 T560 132 V190 H0 Z"
        className="fill-[#EFE3BA] dark:fill-[#13294B]"
      />
      <path
        d="M0 156 Q140 128 280 148 T560 142 V190 H0 Z"
        className="fill-[#E4D39D] dark:fill-[#0E203D]"
      />

      {/* Olive Green Bushes & Trees Behind Courtyard */}
      <g className="fill-[#6B8E23] dark:fill-[#155E59]">
        <circle cx="48" cy="158" r="24" />
        <circle cx="88" cy="154" r="26" />
        <circle cx="242" cy="138" r="24" />
        <circle cx="272" cy="144" r="20" />
        <circle cx="515" cy="152" r="28" />
        <circle cx="546" cy="160" r="22" />
      </g>

      {/* Flying Birds in Sky */}
      <g className="stroke-[#1E3A5F] dark:stroke-sky-200/75" strokeWidth="1.4" fill="none" strokeLinecap="round">
        <path d="M210 24 Q214 19 218 24 Q222 19 226 24" />
        <path d="M236 16 Q240 11 244 16 Q248 11 252 16" />
        <path d="M262 32 Q265 28 268 32 Q271 28 274 32" />
        <path d="M286 20 Q290 15 294 20 Q298 15 302 20" />
        <path d="M248 44 Q251 40 254 44 Q257 40 260 44" />
      </g>

      {/* Left Minaret */}
      <g>
        <rect x="64" y="66" width="22" height="122" className="fill-[#F6FAFD] dark:fill-[#183358]" />
        <rect x="60" y="96" width="30" height="6" rx="2" fill="#0EA5E9" />
        <rect x="62" y="132" width="26" height="5" rx="2" fill="#0EA5E9" />
        <path d="M64 66 C64 52 86 52 86 66 Z" fill="url(#noorDomeOrange)" />
        <line x1="75" y1="43" x2="75" y2="55" stroke="#0284C7" strokeWidth="2" />
        <circle cx="75" cy="41" r="2.2" fill="#F59E0B" />
      </g>

      {/* Right Minaret */}
      <g>
        <rect x="464" y="54" width="24" height="134" className="fill-[#F6FAFD] dark:fill-[#183358]" />
        <rect x="460" y="88" width="32" height="6" rx="2" fill="#0EA5E9" />
        <rect x="462" y="128" width="28" height="5" rx="2" fill="#0EA5E9" />
        <path d="M464 54 C464 38 488 38 488 54 Z" fill="url(#noorDomeOrange)" />
        <line x1="476" y1="29" x2="476" y2="42" stroke="#0284C7" strokeWidth="2" />
        <circle cx="476" cy="27" r="2.4" fill="#F59E0B" />
      </g>

      {/* Grand Warm Amber/Orange Mosque Dome */}
      <g>
        <path
          d="M328 118 C328 62 432 62 432 118 Z"
          fill="url(#noorDomeOrange)"
        />
        <line x1="380" y1="48" x2="380" y2="70" stroke="#0284C7" strokeWidth="2.4" />
        <circle cx="380" cy="46" r="3" fill="#F59E0B" />
        {/* Drum base under main dome */}
        <rect x="334" y="114" width="92" height="18" className="fill-[#FFFFFF] dark:fill-[#1A355C]" />
        <g fill="#0EA5E9">
          <rect x="346" y="118" width="7" height="10" rx="3.5" />
          <rect x="362" y="118" width="7" height="10" rx="3.5" />
          <rect x="378" y="118" width="7" height="10" rx="3.5" />
          <rect x="394" y="118" width="7" height="10" rx="3.5" />
          <rect x="410" y="118" width="7" height="10" rx="3.5" />
        </g>
      </g>

      {/* Secondary Right Courtyard Portal */}
      <g>
        <rect x="296" y="102" width="78" height="88" rx="3" className="fill-[#F3F9FD] dark:fill-[#162F54] stroke-[#0EA5E9]/35" />
        <path
          d="M310 188 V136 C310 116 360 116 360 136 V188 Z"
          fill="url(#noorArchBlue)"
          opacity="0.9"
        />
        <path
          d="M318 188 V142 C318 126 352 126 352 142 V188 Z"
          className="fill-[#E0F2FE] dark:fill-[#0F2442]"
        />
      </g>

      {/* Left Wing Colonnade */}
      <g>
        <rect x="24" y="142" width="104" height="48" className="fill-[#FFFFFF] dark:fill-[#152D50] stroke-[#0EA5E9]/25" />
        {[34, 58, 82, 106].map((x) => (
          <path
            key={x}
            d={`M${x} 184 V160 C${x} 150 ${x + 12} 150 ${x + 12} 160 V184 Z`}
            fill="#F97316"
            opacity="0.88"
          />
        ))}
      </g>

      {/* Grand Central Islamic Arch Gateway */}
      <g>
        <rect
          x="126"
          y="78"
          width="98"
          height="112"
          rx="2"
          className="fill-[#FFFFFF] dark:fill-[#1A355C] stroke-[#0284C7]/40"
          strokeWidth="1.5"
        />
        <rect x="132" y="84" width="86" height="106" fill="none" stroke="#0EA5E9" strokeWidth="1.5" strokeOpacity="0.45" />
        <path
          d="M140 190 V126 C140 94 210 94 210 126 V190 Z"
          fill="url(#noorArchBlue)"
        />
        <path
          d="M148 190 V134 C148 108 202 108 202 134 V190 Z"
          className="fill-[#EBF7FD] dark:fill-[#0E2240]"
        />
        {/* Wooden / Amber Sanctuary Door */}
        <path
          d="M163 190 V156 C163 142 187 142 187 156 V190 Z"
          fill="#EA580C"
        />
        {/* Arch Rosette Star */}
        <circle cx="175" cy="116" r="6" fill="#FBBF24" />
      </g>

      {/* Right Courtyard Arcade */}
      <g>
        <rect x="292" y="138" width="210" height="52" className="fill-[#FFFFFF] dark:fill-[#152D50] stroke-[#0EA5E9]/25" />
        <rect x="292" y="134" width="210" height="5" fill="#0EA5E9" opacity="0.75" />
        {[304, 326, 348, 370, 392, 414, 436, 458, 480].map((x) => (
          <path
            key={x}
            d={`M${x} 186 V158 C${x} 148 ${x + 12} 148 ${x + 12} 158 V186 Z`}
            fill={x % 44 === 0 ? '#0EA5E9' : '#FB923C'}
            opacity="0.9"
          />
        ))}
      </g>
    </svg>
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
    openTool,
    setActiveTab,
    setQuranSubView,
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
  } = useNoor();

  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

  const [aiQuestion, setAiQuestion] = useState('');
  const [countdown, setCountdown] = useState('--:--:--');
  const [now, setNow] = useState<Date>(() => new Date());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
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

  const quickShortcuts = [
    {
      id: 'quran-read',
      label: t.nav.quran,
      gradient: 'from-emerald-400 to-green-600',
      icon: QuranIconSvg,
      onClick: () => openSurah(readingProgress.surahNumber),
    },
    {
      id: 'printed-pdf',
      label: 'Mushaf PDF',
      gradient: 'from-teal-400 to-cyan-600',
      icon: MushafPdfIconSvg,
      onClick: () => {
        setQuranSubView('printed');
        setActiveTab('quran');
      },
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
      id: 'calendar',
      label: t.home.calendarLabel,
      gradient: 'from-violet-500 to-purple-700',
      icon: HijriMoonIconSvg,
      onClick: () => openTool('calendar'),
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

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (MOBILE FULL HERO + PRAYER SCHEDULE + ICON GRID) */}
        <div className="lg:col-span-6 space-y-5">
          {/* 1. ILLUSTRATED MOSQUE PRAYER HERO CARD (Reference Match) */}
          <section
            aria-label="Noor AI Prayer Hero"
            className="noor-hero-sky rounded-[28px] overflow-hidden"
          >
            {/* Top Controls & Next Prayer Header */}
            <div className="px-4 pt-4 sm:px-6 sm:pt-5">
              {prayerError && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-950/70 px-3 py-2 text-xs text-rose-800 dark:text-rose-100">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{prayerError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshPrayerTimes()}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold hover:bg-rose-500/30 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCw className="h-3 w-3" />
                    {t.assistant.retryLast}
                  </button>
                </div>
              )}

              {/* Top Utility Row: Notification Bell + Greeting Badge + Profile/Tools */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  aria-label="Prayer alerts and Adhan notifications"
                  title="Prayer alerts & Adhan settings"
                  className={`relative h-10 w-10 rounded-full flex items-center justify-center border transition-all cursor-pointer shadow-sm ${
                    activeAlertsOn
                      ? 'bg-white/95 dark:bg-[#11274C] border-amber-300/70 dark:border-amber-400/40 text-amber-500'
                      : 'bg-white/90 dark:bg-[#11274C] border-sky-200/80 dark:border-sky-400/25 text-sky-700 dark:text-sky-200'
                  }`}
                >
                  {activeAlertsOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                  {activeAlertsOn && (
                    <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#11274C]" />
                  )}
                </button>

                <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#0C1E38]/90 dark:bg-white/12 px-3.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md shadow-sm">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  <span className="truncate max-w-[220px]">{greetingText}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    aria-label={t.nav.profile}
                    className="h-10 px-3 rounded-full bg-white/92 dark:bg-[#11274C] border border-sky-200/80 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 inline-flex items-center gap-1.5 shadow-sm hover:border-sky-400 transition-colors cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                    <span className="max-w-[78px] truncate">
                      {authUser ? authUser.name.split(' ')[0] : t.nav.profile}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTool('overview')}
                    aria-label="Open all Islamic tools"
                    className="h-10 w-10 rounded-full bg-white/92 dark:bg-[#11274C] border border-sky-200/80 dark:border-sky-400/25 text-[#0C1E38] dark:text-sky-100 inline-flex items-center justify-center shadow-sm hover:border-sky-400 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="h-4 w-4 text-indigo-600 dark:text-sky-300" />
                  </button>
                </div>
              </div>

              {/* Center Countdown + Right Circular Ring & Crescent Streak Badge */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <div className="inline-flex sm:flex items-baseline gap-2 flex-wrap justify-center sm:justify-start">
                    <span className="text-sm sm:text-base font-bold text-[#0284C7] dark:text-sky-300">
                      {nextPrayerPrimary}
                    </span>
                    <span className="text-xs font-medium text-[#496584] dark:text-sky-200/80">
                      · {t.home.nextPrayer}
                    </span>
                    {nextPrayerArabic && lang !== 'ar' && (
                      <span className="font-arabic text-base sm:text-lg text-amber-600 dark:text-amber-300 leading-none">
                        {nextPrayerArabic}
                      </span>
                    )}
                  </div>

                  <h1 className="font-mono-num mt-1 text-[38px] sm:text-[44px] font-bold tracking-tight leading-none text-[#0C1E38] dark:text-white">
                    {countdown}
                  </h1>

                  {/* Dark Pill Location Selector + Refresh GPS */}
                  <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#132338] dark:bg-[#081226]/95 border border-sky-400/25 pl-3 pr-1.5 py-1 text-white shadow-md max-w-full">
                    <button
                      type="button"
                      onClick={() => openTool('prayer-times')}
                      title={locationDisplay}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold hover:text-sky-200 transition-colors cursor-pointer min-w-0 max-w-[190px]"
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
                </div>

                {/* Right: Cycle Ring */}
                <PrayerCircularRing
                  progressPercent={cycleMetrics.elapsedPercent}
                  remainingPercent={cycleMetrics.remainingPercent}
                  nextPrayerName={nextPrayerEnglish}
                />
              </div>
            </div>

            {/* Illustrated Mosque Skyline Artwork */}
            <div className="-mt-2 sm:-mt-3">
              <MosqueHeroIllustration />
            </div>

            {/* Salah Progress Track Bar Directly Below Mosque Base */}
            <div className="bg-white/95 dark:bg-[#0E1E3A]/95 border-t border-sky-200/70 dark:border-sky-400/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="h-7 w-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <Star className="h-3.5 w-3.5 fill-current" />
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
                        className={`h-6 w-6 rounded-full font-mono-num text-[11px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                          isDone
                            ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm scale-105'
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
                className="min-h-[34px] rounded-full border border-sky-200 dark:border-sky-400/30 bg-sky-50/90 dark:bg-sky-500/15 px-3.5 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 hover:border-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                Track progress
              </button>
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

          {/* 2. DATE BAR + 6-COLUMN CELESTIAL PRAYER SCHEDULE + MIDNIGHT / LAST 1/3 NIGHT */}
          <section aria-label={t.home.salahTimetable} className="noor-card p-4 sm:p-5 space-y-4">
            {/* Hijri & Gregorian Date Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-sky-700 dark:text-sky-300">{hijriDisplay}</span>
                <span aria-hidden="true" className="text-amber-500 font-bold">
                  ·
                </span>
                <span className="text-[#496584] dark:text-[#98B4D4]">
                  {prayerTimes?.locationDateFormatted ?? now.toDateString()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openTool('calendar')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer"
              >
                {t.home.calendarLabel} →
              </button>
            </div>

            {/* 6-Column Prayer Strip with Colorful Celestial Icons */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {timelinePrayers.map((p) => {
                const isObligatory = !p.isSunrise;
                const prayerKey = p.key as ObligatoryPrayerKey;
                const isDone = isObligatory ? Boolean(todayLog[prayerKey]) : false;
                const label =
                  lang === 'bn'
                    ? p.nameBengali
                    : lang === 'ar'
                      ? p.nameArabic
                      : p.name;
                const compactTime = p.formattedTime.replace(/\s?(AM|PM)$/i, '');

                const cardContent = (
                  <>
                    {isDone && (
                      <Check
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 h-3 w-3 text-emerald-500 stroke-[3]"
                      />
                    )}
                    <span className="text-[11px] font-semibold truncate max-w-full text-[#0C1E38] dark:text-sky-100">
                      {label}
                    </span>
                    <PrayerCelestialIcon prayerKey={p.key} />
                    <span className="font-mono-num text-[13px] font-bold text-[#0C1E38] dark:text-white leading-none">
                      {compactTime}
                    </span>
                  </>
                );

                if (p.isSunrise) {
                  return (
                    <div
                      key={p.key}
                      className="relative rounded-2xl border border-orange-200/70 dark:border-orange-400/20 bg-orange-50/50 dark:bg-orange-950/15 px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center"
                    >
                      {cardContent}
                    </div>
                  );
                }

                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => void togglePrayerLogged(todayKey, prayerKey)}
                    aria-pressed={isDone}
                    aria-label={`${label} at ${p.formattedTime}${p.isNext ? ' (Next prayer)' : ''}${isDone ? ' (Logged)' : ''}`}
                    className={`relative min-h-[88px] rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                      p.isNext
                        ? 'bg-gradient-to-b from-sky-50 to-white dark:from-sky-500/25 dark:to-[#11284E] border-2 border-sky-400 dark:border-sky-400 shadow-[0_10px_24px_-12px_rgba(14,165,233,0.45)]'
                        : 'border border-sky-100 dark:border-sky-400/15 bg-sky-50/45 dark:bg-[#0B1830]/80 hover:border-sky-300 dark:hover:border-sky-400/40'
                    }`}
                  >
                    {cardContent}
                  </button>
                );
              })}
            </div>

            {prayerLogError && (
              <p className="text-xs text-rose-600 dark:text-rose-300">{prayerLogError}</p>
            )}

            {/* Astronomical Night Anchors: Last 1/3 of Night & Midnight */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-2xl bg-sky-50/75 dark:bg-[#0C1B36] border border-sky-200/70 dark:border-sky-400/15 px-3 py-2 flex items-center justify-center gap-1.5 text-xs">
                <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                  Last 1/3 night:
                </span>
                <span className="font-mono-num font-bold text-sky-600 dark:text-sky-300">
                  {nightAnchors.lastThird}
                </span>
              </div>
              <div className="rounded-2xl bg-sky-50/75 dark:bg-[#0C1B36] border border-sky-200/70 dark:border-sky-400/15 px-3 py-2 flex items-center justify-center gap-1.5 text-xs">
                <span className="font-semibold text-[#0C1E38] dark:text-sky-100 truncate">
                  Midnight:
                </span>
                <span className="font-mono-num font-bold text-sky-600 dark:text-sky-300">
                  {nightAnchors.midnight}
                </span>
              </div>
            </div>

            {/* Method + Cycle Progress Footer */}
            <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#496584] dark:text-[#98B4D4]">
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
          </section>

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
                      className={`h-12 w-12 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center shadow-md transition-transform group-hover:scale-108`}
                    >
                      <Icon className="h-8 w-8" />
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
            <div className="noor-routine-header px-5 py-4 flex items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0">
                  <SunMoon className="h-5 w-5 text-amber-200" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold tracking-tight text-white">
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
                className="min-h-[36px] rounded-full bg-white/20 hover:bg-white/30 px-3 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <span>Open Duas</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Continue Quran Card */}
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

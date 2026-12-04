import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  BookOpen,
  Calculator,
  Calendar,
  Check,
  Clock,
  Compass,
  HandHeart,
  HelpCircle,
  MapPin,
  RotateCw,
  Send,
  Settings,
  Sparkles,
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
import { resolvePublicAsset } from '../../utils/assetUrl';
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

  const obligatoryPrayers = (prayerTimes?.prayers ?? []).filter(
    (p): p is (typeof p) & { key: ObligatoryPrayerKey } => p.key !== 'sunrise'
  );

  const handleQuickAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiQuestion.trim();
    if (!trimmed) return;
    setAiQuestion('');
    askAiWithPrompt(trimmed);
  };

  return (
    <div className="relative -mx-4 -mt-5 -mb-24 px-4 pt-4 pb-24 sm:-mx-6 sm:px-6 lg:-my-8 lg:py-8 min-h-full noor-ref-backdrop text-slate-100 overflow-x-hidden">
      {/* Subtle Dark Islamic Geometric Pattern Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 noor-ref-bg-pattern opacity-95"
      />

      <div className="relative z-10 mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PRIMARY REFERENCE DASHBOARD CONTAINER (Exact Blueprint Match) */}
        <section
          aria-label="Noor AI Prayer Dashboard"
          className="lg:col-span-5 lg:sticky lg:top-24 w-full max-w-[440px] mx-auto lg:max-w-none"
        >
          <div className="noor-ref-outer-shell p-3.5 sm:p-4">
            {/* MAIN PRAYER CARD — VIOLET & ASTRAL BLUEPRINT */}
            <div className="noor-ref-card-border">
              <div className="noor-ref-card-core">
                {/* Faint Islamic Star & Diamond Geometric Pattern Overlay */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 noor-ref-card-pattern opacity-95"
                />

                {/* 4 Thin L-Shaped Corner Brackets */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 border-t-[1.5px] border-l-[1.5px] border-violet-400/75 rounded-tl-[6px]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-3 h-3.5 w-3.5 border-t-[1.5px] border-r-[1.5px] border-amber-400/75 rounded-tr-[6px]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 h-3.5 w-3.5 border-b-[1.5px] border-l-[1.5px] border-cyan-400/80 rounded-bl-[6px]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 h-3.5 w-3.5 border-b-[1.5px] border-r-[1.5px] border-emerald-400/75 rounded-br-[6px]"
                />

                <div className="relative z-10 px-4 py-4 sm:px-5 sm:py-5">
                  {prayerError && (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-950/70 px-3 py-2 text-xs text-rose-100">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{prayerError}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void refreshPrayerTimes()}
                        className="inline-flex items-center gap-1 rounded-md bg-rose-500/25 px-2.5 py-1 font-semibold hover:bg-rose-500/35 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCw className="h-3 w-3" />
                        {t.assistant.retryLast}
                      </button>
                    </div>
                  )}

                  {/* 1. Header Row inside Main Prayer Card */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="h-8 w-8 rounded-xl bg-[#05141A] border border-cyan-400/40 shadow-[0_0_14px_-2px_rgba(34,211,238,0.45)] flex items-center justify-center p-0.5 overflow-hidden">
                        <img
                          src={resolvePublicAsset('icon.svg')}
                          alt="Noor AI"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <span className="text-sm sm:text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
                        {t.appName}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => openTool('prayer-times')}
                        title={locationDisplay}
                        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-slate-300/90 hover:text-cyan-200 transition-colors cursor-pointer min-w-0 max-w-[185px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg px-1"
                      >
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isDetectingLocation
                              ? 'text-cyan-300 animate-pulse'
                              : locationIsOutdated
                                ? 'text-amber-400'
                                : 'text-cyan-400'
                          }`}
                        />
                        <span className="truncate">{locationDisplay}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void refreshAutoLocation({ userInitiated: true })}
                        disabled={isDetectingLocation}
                        aria-label="Refresh GPS location"
                        title={
                          isDetectingLocation
                            ? 'Detecting location...'
                            : 'Detect or refresh GPS location'
                        }
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-[#071524]/90 text-cyan-300 hover:border-cyan-400/60 hover:text-cyan-100 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <RotateCw
                          className={`h-3.5 w-3.5 ${isDetectingLocation ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* 2. Next Prayer Two-Column Section */}
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-400">
                        {t.home.nextPrayer}
                      </p>

                      <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                        <h1 className="font-display text-[30px] sm:text-[34px] font-bold leading-none tracking-tight text-white">
                          {nextPrayerPrimary}
                        </h1>
                        {nextPrayerArabic && lang !== 'ar' && (
                          <span className="font-arabic text-xl sm:text-2xl leading-none text-[#E5BA63]">
                            {nextPrayerArabic}
                          </span>
                        )}
                      </div>

                      <p className="font-mono-num mt-2 text-[30px] sm:text-[34px] font-medium tracking-[0.06em] leading-none text-slate-100">
                        {countdown}
                      </p>

                      <p className="mt-2 text-xs text-slate-300/80 truncate">
                        {prayerTimes?.currentPrayerStatus ?? 'Calculating schedule...'}
                      </p>
                    </div>

                    <PrayerCircularRing
                      progressPercent={cycleMetrics.elapsedPercent}
                      remainingPercent={cycleMetrics.remainingPercent}
                      nextPrayerName={nextPrayerEnglish}
                    />
                  </div>

                  {/* 3. Five Daily Prayer Time Cards Row (Horizontal inside Card) */}
                  <div
                    role="group"
                    aria-label={t.home.salahTimetable}
                    className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2"
                  >
                    {obligatoryPrayers.map((p) => {
                      const prayerKey = p.key;
                      const isDone = Boolean(todayLog[prayerKey]);
                      const label =
                        lang === 'bn'
                          ? p.nameBengali
                          : lang === 'ar'
                            ? p.nameArabic
                            : p.name;
                      const compactTime = p.formattedTime.replace(/\s?(AM|PM)$/i, '');

                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => void togglePrayerLogged(todayKey, prayerKey)}
                          aria-pressed={isDone}
                          aria-label={`${label} at ${p.formattedTime}${p.isNext ? ' (Next prayer)' : ''}${isDone ? ' (Logged)' : ''}`}
                          className={`relative min-h-[62px] sm:min-h-[66px] rounded-xl px-1 py-2 sm:px-2 sm:py-2.5 flex flex-col items-center justify-center text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                            p.isNext
                              ? 'border-[1.5px] border-cyan-400 bg-gradient-to-b from-cyan-500/24 via-teal-500/14 to-cyan-950/35 shadow-[0_0_16px_-2px_rgba(34,211,238,0.55)] text-white'
                              : 'border border-white/12 bg-[#0A132C]/72 text-slate-200 hover:border-cyan-400/40'
                          }`}
                        >
                          {isDone && (
                            <Check
                              aria-hidden="true"
                              className="absolute top-1 right-1 h-2.5 w-2.5 text-emerald-400 stroke-[3]"
                            />
                          )}
                          <span className="text-[11px] sm:text-xs font-medium leading-tight truncate w-full">
                            {label}
                          </span>
                          <span className="font-mono-num mt-1 text-[13px] sm:text-[15px] font-bold tracking-tight text-white leading-none">
                            {compactTime}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 4. Prayer Information & Progress Bar Footer Section */}
                  <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                      <div className="inline-flex items-center gap-1.5 min-w-0">
                        <Clock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span className="text-slate-300/85 whitespace-nowrap">Prayer Time:</span>
                        <span className="font-mono-num font-bold text-white whitespace-nowrap">
                          {prayerTimes?.nextPrayer?.formattedTime ?? '--:--'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openTool('prayer-times')}
                        className="inline-flex items-center gap-1.5 min-w-0 text-teal-300/95 hover:text-cyan-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md px-1"
                      >
                        <span className="truncate">
                          {prayerTimes?.method ?? preferences.calculationMethod} ·{' '}
                          {prayerTimes?.madhab ?? preferences.madhab}
                        </span>
                        {/* Small Cyan 8-point Islamic Star Emblem */}
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                          className="shrink-0 text-cyan-300 drop-shadow-[0_0_6px_rgba(34,211,238,0.5)]"
                        >
                          <rect
                            x="5"
                            y="5"
                            width="14"
                            height="14"
                            rx="1"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <rect
                            x="5"
                            y="5"
                            width="14"
                            height="14"
                            rx="1"
                            transform="rotate(45 12 12)"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
                        </svg>
                      </button>
                    </div>

                    {/* Full-Width Gradient Progress Bar */}
                    <div
                      role="progressbar"
                      aria-valuenow={cycleMetrics.elapsedPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Current prayer interval progress"
                      className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/12"
                    >
                      <div
                        style={{
                          transform: `scaleX(${Math.max(0.02, cycleMetrics.elapsedPercent / 100)})`,
                        }}
                        className="h-full w-full origin-left rtl:origin-right rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-400 transition-transform duration-700 ease-out"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300/80">
                      <span className="truncate">
                        {t.home.sunrise} (Shuruq) ·{' '}
                        <span className="font-mono-num text-slate-200">
                          {prayerTimes?.sunrise?.formattedTime ?? '--:--'}
                        </span>
                      </span>
                      <span className="font-mono-num shrink-0">
                        {cycleMetrics.remainingPercent}% left
                      </span>
                    </div>
                  </div>

                  {prayerLogError && (
                    <p className="mt-2 text-xs text-rose-300">{prayerLogError}</p>
                  )}
                </div>
              </div>
            </div>

            {showLocationNotice && (
              <div
                role="status"
                className={`mt-3 rounded-xl border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                  isDetectingLocation || locationStatus === 'permission_prompt'
                    ? 'border-cyan-400/30 bg-[#061326]/90 text-cyan-100'
                    : 'border-amber-400/35 bg-amber-950/35 text-amber-100'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
                  {isDetectingLocation ? (
                    <RotateCw className="h-3.5 w-3.5 shrink-0 text-cyan-300 animate-spin" />
                  ) : (
                    <MapPin
                      className={`h-3.5 w-3.5 shrink-0 ${
                        locationStatus === 'permission_prompt'
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                      }`}
                    />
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
                      className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
                    >
                      {locationStatus === 'permission_prompt' ? 'Enable GPS' : 'Retry GPS'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openTool('prayer-times')}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                    >
                      Manual City
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 5. QUICK ACCESS SECTION (4 Icons inside Outer Dashboard Container) */}
            <nav
              aria-label={t.home.dailyTools}
              className="mt-3.5 pt-2.5 px-1 grid grid-cols-4 gap-2"
            >
              <button
                type="button"
                onClick={() => openSurah(readingProgress.surahNumber)}
                className="group flex min-h-[44px] flex-col items-center gap-1.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl"
              >
                <span className="flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-2xl bg-[#071524] border border-cyan-400/35 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)] group-hover:border-cyan-300/75 group-hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)] transition-all">
                  <BookOpen className="h-5 w-5 text-cyan-300 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-medium text-slate-300/90 group-hover:text-white truncate max-w-full">
                  {t.nav.quran}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openTool('qibla')}
                className="group flex min-h-[44px] flex-col items-center gap-1.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl"
              >
                <span className="flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-2xl bg-[#071524] border border-cyan-400/35 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)] group-hover:border-cyan-300/75 group-hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)] transition-all">
                  <Compass className="h-5 w-5 text-cyan-300 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-medium text-slate-300/90 group-hover:text-white truncate max-w-full">
                  {t.home.qiblaLabel}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openTool('tasbih')}
                className="group flex min-h-[44px] flex-col items-center gap-1.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl"
              >
                <span className="flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-2xl bg-[#071524] border border-cyan-400/35 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)] group-hover:border-cyan-300/75 group-hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)] transition-all">
                  <Sparkles className="h-5 w-5 text-cyan-300 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-medium text-slate-300/90 group-hover:text-white truncate max-w-full">
                  {t.home.tasbihLabel}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openTool('prayer-times')}
                className="group flex min-h-[44px] flex-col items-center gap-1.5 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl"
              >
                <span className="flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-2xl bg-[#071524] border border-cyan-400/35 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)] group-hover:border-cyan-300/75 group-hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)] transition-all">
                  <Settings className="h-5 w-5 text-cyan-300 stroke-[1.75]" />
                </span>
                <span className="text-[11px] font-medium text-slate-300/90 group-hover:text-white truncate max-w-full">
                  Prayer Settings
                </span>
              </button>
            </nav>
          </div>
        </section>

        {/* SECONDARY NOOR AI SANCTUARY MODULES (Dark Midnight Glass, Preserving All Existing Home Features) */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-5">
          {/* Hijri Date, Greeting, Today's Prayer Count & Quick Account Controls */}
          <div className="noor-ref-subpanel px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-cyan-200 truncate">
                {greetingText}
                {authUser ? ` (${authUser.name.split(' ')[0]})` : ''}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300/80">
                <span className="font-semibold text-amber-300">{hijriDisplay}</span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span>{prayerTimes?.locationDateFormatted ?? now.toDateString()}</span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="font-mono-num text-emerald-300">
                  {completedCount}/5 {t.home.salahDone}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openTool('prayer-times')}
                aria-label="Prayer alerts and Adhan notifications"
                title="Prayer alerts & Adhan settings"
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  activeAlertsOn
                    ? 'border-violet-400/45 bg-violet-500/15 text-violet-300'
                    : 'border-cyan-400/20 bg-[#071524] text-slate-300 hover:border-cyan-400/50'
                }`}
              >
                {activeAlertsOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                aria-label={t.nav.profile}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-[#071524] px-3 py-2 text-xs font-semibold text-cyan-100 hover:border-cyan-400/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <User className="h-4 w-4 text-cyan-300 shrink-0" />
                <span>{authUser ? authUser.name.split(' ')[0] : t.nav.profile}</span>
              </button>
            </div>
          </div>

          {/* Resume Quran + Quick AI Scholar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <div className="noor-ref-subpanel noor-ref-subpanel-interactive md:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-cyan-300">
                    {t.home.continueQuran}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-1 truncate">
                    {readingProgress.surahNameEnglish}
                  </h2>
                  <p className="font-mono-num text-xs text-slate-300/80 mt-0.5">
                    Ayah {readingProgress.ayahNumber} · Surah {readingProgress.surahNumber}
                  </p>
                </div>
                <span className="font-arabic text-2xl text-amber-300 shrink-0">
                  {readingProgress.surahNameArabic}
                </span>
              </div>

              <button
                type="button"
                onClick={() => openSurah(readingProgress.surahNumber)}
                className="noor-btn-3d inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>{t.home.openQuran}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="noor-ref-subpanel md:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-violet-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t.home.askAiTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-300/80 mt-1">
                    {t.assistant.subtitle}
                  </p>
                </div>
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 shrink-0">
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
                  className="flex-1 min-h-[44px] rounded-xl border border-violet-400/30 bg-[#04091B] px-3.5 py-2 text-sm text-cyan-50 placeholder:text-slate-400/70 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!aiQuestion.trim()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(139,92,246,0.55)] hover:brightness-110 disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap transition-all"
                >
                  <Send className="h-4 w-4" />
                  <span>{t.home.askAiButton}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Sanctuary Tools Strip (Duas, Hadith, Zakat, Calendar, Quiz + Lifetime Tasbih) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {[
              {
                id: 'dua' as const,
                label: t.home.duaLabel,
                meta: dailyDua.category,
                icon: HandHeart,
              },
              {
                id: 'hadith' as const,
                label: t.home.hadithLabel,
                meta: `${VERIFIED_HADITHS.length} Sahih`,
                icon: BookOpen,
              },
              {
                id: 'zakat' as const,
                label: t.home.zakatLabel,
                meta: '2.5% Nisab',
                icon: Calculator,
              },
              {
                id: 'calendar' as const,
                label: t.home.calendarLabel,
                meta: hijriToday.monthName,
                icon: Calendar,
              },
              {
                id: 'quiz' as const,
                label: 'Quiz & Learning',
                meta:
                  quizAttempts.length > 0
                    ? `${quizAttempts.length} completed`
                    : `${totalTasbihCount.toLocaleString()} Dhikr`,
                icon: HelpCircle,
              },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => openTool(tool.id)}
                  className="noor-ref-subpanel noor-ref-subpanel-interactive px-3 py-2.5 text-left flex items-center gap-2.5 cursor-pointer min-h-[56px]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-[#071524] text-cyan-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-white truncate">
                      {tool.label}
                    </span>
                    <span className="block text-[11px] text-slate-300/75 truncate">
                      {tool.meta}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Daily Quran Verse, Hadith, Dua & Islamic Reminder */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Daily Quran Verse */}
            <article className="noor-ref-subpanel p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-cyan-300">
                    {t.home.quranReflection}
                  </p>
                  <p className="text-xs text-slate-300/75 mt-0.5">{dailyVerse.reference}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openSurah(dailyVerse.surahNumber)}
                    className="min-h-[38px] px-2 text-xs font-semibold text-cyan-300 hover:underline cursor-pointer whitespace-nowrap"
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
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                        : 'border-cyan-400/20 text-slate-300 hover:border-cyan-400/45'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${verseBookmarked ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              <p className="font-arabic text-xl sm:text-2xl text-right text-cyan-50">
                {dailyVerse.arabic}
              </p>
              <p
                className={`text-sm leading-relaxed text-slate-300 ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyVerse.bengali : dailyVerse.english}
              </p>
            </article>

            {/* Daily Hadith */}
            <article className="noor-ref-subpanel p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-emerald-300">
                    {t.home.hadithReflection}
                  </p>
                  <p className="text-xs text-slate-300/75 mt-0.5 truncate">
                    {dailyHadith.collection} · {dailyHadith.hadithNumber} ·{' '}
                    {dailyHadith.authenticity}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('hadith')}
                  className="min-h-[38px] text-xs font-semibold text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.hadithLabel} →
                </button>
              </div>

              <p className="font-arabic text-lg sm:text-xl text-right text-cyan-50 line-clamp-3">
                {dailyHadith.arabic}
              </p>
              <p
                className={`text-sm leading-relaxed text-slate-300 ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyHadith.bengali : dailyHadith.english}
              </p>
            </article>

            {/* Daily Authentic Dua */}
            <article className="noor-ref-subpanel p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-violet-300">
                    Daily Authentic Dua · {dailyDua.category}
                  </p>
                  <p className="text-xs text-slate-300/75 mt-0.5 truncate">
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
                  className="min-h-[38px] text-xs font-semibold text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.duaLabel} →
                </button>
              </div>

              <p className="font-arabic text-lg sm:text-xl text-right text-cyan-50 line-clamp-3">
                {dailyDua.arabic}
              </p>
              <p
                className={`text-sm leading-relaxed text-slate-300 ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {lang === 'bn' ? dailyDua.bengali : dailyDua.english}
              </p>
            </article>

            {/* Islamic Reminder / Hijri Milestone */}
            <article className="noor-ref-subpanel p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-amber-300">
                    Islamic Reminder &amp; Hijri Calendar
                  </p>
                  <h3 className="font-display text-lg font-bold text-white mt-1">
                    {lang === 'bn'
                      ? nextReminder.titleBengali
                      : lang === 'ar'
                        ? nextReminder.titleArabic
                        : nextReminder.title}
                  </h3>
                  <p className="text-xs text-slate-300/75 mt-0.5">
                    {nextReminder.hijriLabel} · {nextReminder.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="min-h-[38px] text-xs font-semibold text-cyan-300 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {t.home.calendarLabel} →
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-300">{nextReminder.description}</p>

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-slate-300/80">
                <span>Today: {hijriDisplay}</span>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="font-semibold text-amber-300 hover:underline cursor-pointer"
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

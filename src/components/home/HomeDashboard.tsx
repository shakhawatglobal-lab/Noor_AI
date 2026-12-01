import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calculator,
  Calendar,
  Check,
  Compass,
  HelpCircle,
  MapPin,
  RotateCw,
  Send,
  Sparkles,
  Sunrise,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { VERIFIED_DUAS } from '../../data/duas';
import { VERIFIED_HADITHS } from '../../data/hadiths';
import { getHijriDate } from '../../data/islamicEvents';
import { ResilientImage, SectionHeader, SurfaceCard } from '../ui/CommonUI';

const HERO_IMAGE = '/src/assets/images/noor_courtyard_hero_1796078824626.jpg';
const QURAN_IMAGE = '/src/assets/images/quran_study_desk_1796078825358.jpg';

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
    bookmarks,
    toggleBookmark,
    isBookmarked,
    learningProgress,
  } = useNoor();

  const [aiQuestion, setAiQuestion] = useState('');
  const [countdown, setCountdown] = useState('--:--:--');
  const [now, setNow] = useState<Date>(() => new Date());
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

  // Live clock for midnight rollover & visibility return
  useEffect(() => {
    const syncClock = () => setNow(new Date());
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

  // Self-updating countdown with zero-transition refresh
  useEffect(() => {
    const targetIso = prayerTimes?.nextPrayer?.timeIso;
    if (!targetIso) {
      setCountdown('--:--:--');
      return;
    }
    const update = () => {
      const diffMs = new Date(targetIso).getTime() - Date.now();
      setCountdown(formatCountdownMs(diffMs));
      if (diffMs <= 0 && refreshedForIsoRef.current !== targetIso) {
        refreshedForIsoRef.current = targetIso;
        void refreshPrayerTimes();
      }
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [prayerTimes?.nextPrayer?.timeIso, refreshPrayerTimes]);

  const activeTimezone = prayerTimes?.timezone ?? preferences.location.timezone;
  const gregorianFormatted = useMemo(() => {
    try {
      return now.toLocaleDateString('en-US', {
        timeZone: activeTimezone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return now.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }, [now, activeTimezone]);

  const hijri = useMemo(
    () =>
      getHijriDate(
        now,
        preferences.hijriAdjustment ?? 0,
        activeTimezone
      ),
    [now, preferences.hijriAdjustment, activeTimezone]
  );

  const dayIndex = Number(todayKey.slice(-2)) || now.getDate();
  const dailyVerse = DAILY_VERSES[dayIndex % DAILY_VERSES.length];
  const dailyHadith = VERIFIED_HADITHS[dayIndex % VERIFIED_HADITHS.length];
  const dailyDua = VERIFIED_DUAS[dayIndex % VERIFIED_DUAS.length];

  const trackedCount = [
    todayLog.fajr,
    todayLog.dhuhr,
    todayLog.asr,
    todayLog.maghrib,
    todayLog.isha,
  ].filter(Boolean).length;

  const handleQuickAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuestion.trim()) return;
    askAiWithPrompt(aiQuestion.trim());
    setAiQuestion('');
  };

  const quickTools = [
    {
      id: 'qibla' as const,
      label: 'Qibla',
      sub: prayerTimes ? `${prayerTimes.qiblaDirection}°` : 'Compass',
      icon: Compass,
      action: () => openTool('qibla'),
    },
    {
      id: 'tasbih' as const,
      label: 'Tasbih',
      sub: 'Dhikr counter',
      icon: RotateCw,
      action: () => openTool('tasbih'),
    },
    {
      id: 'prayer-times' as const,
      label: 'Prayer Tracker',
      sub: `${trackedCount}/5 today`,
      icon: Check,
      action: () => openTool('prayer-times'),
    },
    {
      id: 'quiz' as const,
      label: 'Learn & Quiz',
      sub: `${learningProgress.completedTopicIds.length}/27 lessons`,
      icon: HelpCircle,
      action: () => openTool('quiz'),
    },
    {
      id: 'zakat' as const,
      label: 'Zakat',
      sub: 'Calculator',
      icon: Calculator,
      action: () => openTool('zakat'),
    },
    {
      id: 'calendar' as const,
      label: 'Calendar',
      sub: `${hijri.monthName}`,
      icon: Calendar,
      action: () => openTool('calendar'),
    },
  ];

  const dailyVerseBookmarkId = `ayah-${dailyVerse.surahNumber}-${dailyVerse.ayahNumber}`;

  return (
    <div className="space-y-8">
      {/* Date, Hijri & Location Context Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{prayerTimes?.locationDateFormatted ?? gregorianFormatted}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0D4A38] dark:text-emerald-300 font-semibold">
              {hijri.formatted}
            </span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0D261E] dark:text-[#ECF3EF] text-balance">
            Peace be upon you, seeker of knowledge
          </h1>
        </div>

        <button
          type="button"
          onClick={() => openTool('prayer-times')}
          className="self-start sm:self-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF] hover:border-[#0D4A38] dark:hover:border-emerald-500 transition-colors cursor-pointer"
        >
          <MapPin className="h-4 w-4 text-[#0D4A38] dark:text-emerald-400 shrink-0" />
          <span className="truncate max-w-[220px]">
            {preferences.location.city}, {preferences.location.country}
          </span>
        </button>
      </section>

      {(prayerError || prayerLogError) && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300/70 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{prayerError ?? prayerLogError}</span>
        </div>
      )}

      {/* Hero Split: Prayer Times Sanctuary + AI Question & Continue Quran */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dominant Visual Anchor: Prayer Time & Countdown Hero */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-[#DCE2DC] dark:border-[#1D352B] min-h-[300px] flex flex-col justify-between">
          <ResilientImage
            src={HERO_IMAGE}
            alt="Serene contemporary Islamic courtyard at golden dawn"
            fallbackTitle="Noor AI Prayer Sanctuary"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#051B14]/95 via-[#07261C]/72 to-[#07261C]/45" />

          <div className="relative z-10 p-6 sm:p-8 flex flex-col justify-between h-full gap-5 text-white">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-emerald-200/90">
                  Next Obligatory Prayer · {preferences.calculationMethod} ·{' '}
                  {prayerTimes?.timezone ?? preferences.location.timezone ?? 'Local'}
                </p>
                <div className="mt-1 flex items-baseline gap-3">
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
                    {prayerTimes?.nextPrayer?.name ?? 'Calculating'}
                  </h2>
                  {prayerTimes?.nextPrayer && (
                    <span className="font-arabic text-xl text-emerald-200">
                      {prayerTimes.nextPrayer.nameArabic}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-emerald-100/85">
                  Starts at{' '}
                  <span className="font-mono-num font-semibold text-white">
                    {prayerTimes?.nextPrayer?.formattedTime ?? '--:--'}
                  </span>
                </p>
                {prayerTimes?.currentPrayerStatus && (
                  <p className="mt-1 text-xs text-emerald-200/85">
                    {prayerTimes.currentPrayerStatus}
                  </p>
                )}
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs text-emerald-200/85">Time remaining</p>
                <p className="mt-0.5 font-mono-num text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                  {countdown}
                </p>
                {prayerTimes?.sunrise && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-amber-200/90">
                    <Sunrise className="h-3.5 w-3.5" />
                    <span>
                      Sunrise (Fajr ends):{' '}
                      <span className="font-mono-num font-semibold">
                        {prayerTimes.sunrise.formattedTime}
                      </span>
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* 5 Obligatory Prayers Schedule Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-4 border-t border-white/15">
              {(prayerTimes?.prayers ?? []).map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  className={`rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    p.isNext
                      ? 'bg-emerald-500/30 ring-1 ring-emerald-300/60'
                      : 'bg-white/8 hover:bg-white/15'
                  }`}
                >
                  <p className="text-[11px] font-medium text-emerald-100/80 truncate">
                    {p.name}
                  </p>
                  <p className="mt-0.5 font-mono-num text-xs font-semibold text-white whitespace-nowrap">
                    {p.formattedTime}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: AI Islamic Question Input + Continue Quran Reading */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* AI Islamic Question Card */}
          <SurfaceCard className="p-5 sm:p-6 flex-1 flex flex-col justify-between islamic-lattice">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
                  Gemini-Powered Guidance · EN / বাংলা / العربية
                </span>
                <Sparkles className="h-4 w-4 text-[#0D4A38] dark:text-emerald-400 shrink-0" />
              </div>
              <h2 className="mt-2 font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                Ask an Islamic Question
              </h2>
              <p className="mt-1 text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                Receive structured answers grounded in verified Quran and Hadith references.
              </p>
            </div>

            <form onSubmit={handleQuickAiSubmit} className="mt-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ask in English, বাংলা, or العربية..."
                  aria-label="Ask an Islamic question"
                  className="flex-1 min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3.5 text-sm text-[#0D261E] dark:text-[#ECF3EF] placeholder:text-[#788B83] focus:outline-none focus:ring-2 focus:ring-[#0D4A38] dark:focus:ring-emerald-400"
                />
                <button
                  type="submit"
                  aria-label="Send question to Noor AI"
                  className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#0D4A38] hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Ask</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  'Virtue of Surah Al-Mulk',
                  'যাকাত ফরজ হওয়ার শর্ত',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => askAiWithPrompt(sample)}
                    className="text-xs text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    Try: {sample}
                  </button>
                ))}
              </div>
            </form>
          </SurfaceCard>

          {/* Continue Quran Reading Card */}
          <SurfaceCard className="p-5 flex items-center gap-4">
            <div className="h-20 w-20 rounded-xl overflow-hidden shrink-0 border border-[#E4E8E3] dark:border-[#1D352B]">
              <ResilientImage
                src={QURAN_IMAGE}
                alt="Open Noble Quran on wooden rehal stand"
                fallbackTitle="Quran"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8]">
                Continue Quran Reading · {bookmarks.length} saved
              </p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <h3 className="font-display text-lg font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate">
                  {readingProgress.surahNameEnglish}
                </h3>
                <span className="font-arabic text-base text-[#0D4A38] dark:text-emerald-300 shrink-0">
                  {readingProgress.surahNameArabic}
                </span>
              </div>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] font-mono-num">
                Surah {readingProgress.surahNumber} · Ayah {readingProgress.ayahNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSurah(readingProgress.surahNumber)}
              aria-label="Resume Quran reading"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300 hover:bg-[#DFECE2] dark:hover:bg-[#1E3E31] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </SurfaceCard>
        </div>
      </section>

      {/* Quick Access Tools + Daily Salah Tracker */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <SectionHeader
            title="Islamic Essentials"
            subtitle="Daily worship utilities and verified calculators"
            action={
              <button
                type="button"
                onClick={() => openTool('overview')}
                className="text-sm font-medium text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                All tools
              </button>
            }
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {quickTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={tool.action}
                  className="min-h-[84px] rounded-2xl bg-white dark:bg-[#0F2019] border border-[#E4E8E3] dark:border-[#1D352B] p-4 text-left hover:border-[#0D4A38] dark:hover:border-emerald-500 transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="h-9 w-9 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300 flex items-center justify-center">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate">
                      {tool.label}
                    </p>
                    <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] truncate">
                      {tool.sub}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Today's 5-Prayer Tracker */}
        <div className="lg:col-span-5 space-y-4">
          <SectionHeader
            title="Today’s Salah Tracker"
            subtitle={`${trackedCount} of 5 daily prayers completed`}
          />
          <SurfaceCard className="p-4 sm:p-5 space-y-2.5">
            {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((key) => {
              const done = todayLog[key];
              const prayerMeta = prayerTimes?.prayers.find((p) => p.key === key);
              const labelMap = {
                fajr: 'Fajr',
                dhuhr: 'Dhuhr',
                asr: 'Asr',
                maghrib: 'Maghrib',
                isha: 'Isha',
              };
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void togglePrayerLogged(todayKey, key)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F5F7F4] dark:hover:bg-[#152B22] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-6 w-6 rounded-lg flex items-center justify-center border transition-colors ${
                        done
                          ? 'bg-[#0D4A38] border-[#0D4A38] dark:bg-emerald-500 dark:border-emerald-500 text-white'
                          : 'border-[#C8D2CA] dark:border-[#2B4B3D] bg-transparent'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </span>
                    <span className="text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF]">
                      {labelMap[key]}
                    </span>
                  </div>
                  <span className="font-mono-num text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                    {prayerMeta?.formattedTime ?? '--:--'}
                  </span>
                </button>
              );
            })}
          </SurfaceCard>
        </div>
      </section>

      {/* Daily Quran Verse, Daily Hadith, and Daily Dua */}
      <section className="space-y-4">
        <SectionHeader
          title="Daily Reflections"
          subtitle="Verified scripture, prophetic wisdom, and daily supplication"
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Daily Quran Verse */}
          <SurfaceCard className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                <span>Daily Ayah · {dailyVerse.reference}</span>
                <button
                  type="button"
                  aria-label="Bookmark daily verse"
                  onClick={() =>
                    void toggleBookmark({
                      id: dailyVerseBookmarkId,
                      type: 'ayah',
                      title: dailyVerse.reference,
                      subtitle: 'Daily Quran Verse',
                      arabic: dailyVerse.arabic,
                      translation: `${dailyVerse.english}\n${dailyVerse.bengali}`,
                      reference: dailyVerse.reference,
                      createdAt: new Date().toISOString(),
                    })
                  }
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      isBookmarked(dailyVerseBookmarkId)
                        ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                        : 'text-[#5F736B]'
                    }`}
                  />
                </button>
              </div>
              <p className="font-arabic text-2xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                {dailyVerse.arabic}
              </p>
              <p className="text-sm leading-relaxed text-[#243B32] dark:text-[#D1DFD8]">
                {dailyVerse.english}
              </p>
              <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                {dailyVerse.bengali}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSurah(dailyVerse.surahNumber)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Read Surah in Quran</span>
            </button>
          </SurfaceCard>

          {/* Daily Hadith */}
          <SurfaceCard className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                <span>
                  Daily Hadith · {dailyHadith.collection} #{dailyHadith.hadithNumber}
                </span>
                <button
                  type="button"
                  aria-label="Bookmark daily Hadith"
                  onClick={() =>
                    void toggleBookmark({
                      id: `hadith-${dailyHadith.id}`,
                      type: 'hadith',
                      title: `${dailyHadith.collection} #${dailyHadith.hadithNumber}`,
                      subtitle: dailyHadith.authenticity,
                      arabic: dailyHadith.arabic,
                      translation: dailyHadith.english,
                      reference: dailyHadith.narrator,
                      createdAt: new Date().toISOString(),
                    })
                  }
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      isBookmarked(`hadith-${dailyHadith.id}`)
                        ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                        : 'text-[#5F736B]'
                    }`}
                  />
                </button>
              </div>
              <p className="font-arabic text-xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                {dailyHadith.arabic}
              </p>
              <p className="text-sm leading-relaxed text-[#243B32] dark:text-[#D1DFD8]">
                “{dailyHadith.english}”
              </p>
              <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                {dailyHadith.bengali}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4F635B] dark:text-[#9CB3A8]">
                {dailyHadith.authenticity}
              </span>
              <button
                type="button"
                onClick={() => openTool('hadith')}
                className="font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Explore Hadith
              </button>
            </div>
          </SurfaceCard>

          {/* Daily Dua */}
          <SurfaceCard className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                <span>
                  Daily Dua · {dailyDua.category}
                </span>
                <button
                  type="button"
                  aria-label="Bookmark daily Dua"
                  onClick={() =>
                    void toggleBookmark({
                      id: `dua-${dailyDua.id}`,
                      type: 'dua',
                      title: dailyDua.title,
                      subtitle: dailyDua.source,
                      arabic: dailyDua.arabic,
                      translation: dailyDua.english,
                      reference: dailyDua.source,
                      createdAt: new Date().toISOString(),
                    })
                  }
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      isBookmarked(`dua-${dailyDua.id}`)
                        ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                        : 'text-[#5F736B]'
                    }`}
                  />
                </button>
              </div>
              <h3 className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                {dailyDua.title}
              </h3>
              <p className="font-arabic text-xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                {dailyDua.arabic}
              </p>
              <p className="text-xs italic text-[#4F635B] dark:text-[#9CB3A8]">
                {dailyDua.transliteration}
              </p>
              <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                {dailyDua.bengali}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#4F635B] dark:text-[#9CB3A8] truncate pr-2">
                {dailyDua.source}
              </span>
              <button
                type="button"
                onClick={() => openTool('dua')}
                className="font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer shrink-0"
              >
                All Duas
              </button>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* Footer note */}
      <footer className="pt-2 pb-4 border-t border-[#E4E8E3] dark:border-[#1B3128] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5F736B] dark:text-[#869E93]">
        <p>Noor AI · Verified Quran & Hadith texts · Astronomical Prayer Calculation</p>
        <button
          type="button"
          onClick={() => setActiveTab('assistant')}
          className="self-start sm:self-auto text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
        >
          Open Islamic AI Assistant
        </button>
      </footer>
    </div>
  );
}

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
  Smartphone,
  Sparkles,
  Sunrise,
  WifiOff,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { VERIFIED_DUAS } from '../../data/duas';
import { VERIFIED_HADITHS } from '../../data/hadiths';
import { getHijriDate } from '../../data/islamicEvents';
import { getTranslations } from '../../i18n/translations';
import { SurfaceCard } from '../ui/CommonUI';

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
    askAiWithPrompt,
    prayerLogs,
    togglePrayerLogged,
    toggleBookmark,
    isBookmarked,
    isOnline,
  } = useNoor();

  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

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

  useEffect(() => {
    const targetIso = prayerTimes?.nextPrayer?.timeIso;
    if (!targetIso) {
      setCountdown('--:--:--');
      return;
    }

    const updateTimer = () => {
      const targetMs = new Date(targetIso).getTime();
      const diff = targetMs - Date.now();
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

  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  const dailyVerse = DAILY_VERSES[dayIndex % DAILY_VERSES.length];
  const dailyHadith = VERIFIED_HADITHS[dayIndex % VERIFIED_HADITHS.length];
  const dailyDua = VERIFIED_DUAS[dayIndex % VERIFIED_DUAS.length];

  const completedCount = [
    todayLog.fajr,
    todayLog.dhuhr,
    todayLog.asr,
    todayLog.maghrib,
    todayLog.isha,
  ].filter(Boolean).length;

  const verseBookmarkId = `ayah-${dailyVerse.surahNumber}-${dailyVerse.ayahNumber}`;
  const verseBookmarked = isBookmarked(verseBookmarkId);

  const nextPrayerName = prayerTimes?.nextPrayer
    ? lang === 'bn'
      ? prayerTimes.nextPrayer.nameBengali
      : lang === 'ar'
        ? prayerTimes.nextPrayer.nameArabic
        : prayerTimes.nextPrayer.name
    : '--';

  const handleQuickAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiQuestion.trim();
    if (!trimmed) return;
    setAiQuestion('');
    askAiWithPrompt(trimmed);
  };

  return (
    <div className="space-y-6">
      {/* PRIMARY HERO: Prominent Futuristic Salah Matrix & Timetable */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 dark:border-cyan-400/30 bg-gradient-to-br from-[#06242C] via-[#051820] to-[#030B0F] text-[#ECFEFF] shadow-[0_24px_56px_-22px_rgba(8,145,178,0.48)]">
        {/* Futuristic Star Lattice + Radial Glow */}
        <div className="pointer-events-none absolute inset-0 islamic-lattice opacity-65" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />

        <div className="relative z-10 p-5 sm:p-8 space-y-6">
          {/* Top Metadata Row: Dates & Location */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-300/15 pb-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300/90">
                {t.home.heroEyebrow}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-cyan-50/90">
                <span className="font-semibold text-emerald-300">{hijriToday.formatted}</span>
                <span className="text-cyan-400/50">·</span>
                <span className="text-cyan-100/80">
                  {prayerTimes?.locationDateFormatted ?? now.toDateString()}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openTool('prayer-widget')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/18 to-cyan-500/18 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:border-emerald-300/65 hover:from-emerald-500/28 hover:to-cyan-500/28 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span>{t.widget.openWidgetStudio}</span>
              </button>

              <button
                type="button"
                onClick={() => openTool('prayer-times')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-cyan-400/30 bg-[#08222B]/80 px-3.5 py-2 text-xs font-medium text-cyan-100 hover:border-cyan-300/60 hover:bg-[#0B2D38] transition-colors cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                <span>
                  {prayerTimes?.location.city ?? preferences.location.city},{' '}
                  {prayerTimes?.location.country ?? preferences.location.country}
                </span>
                <span className="text-cyan-300 font-semibold">· {t.home.changeLocation}</span>
              </button>
            </div>
          </div>

          {prayerError && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-950/50 px-4 py-3 text-xs text-rose-100">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {prayerError}
              </span>
              <button
                type="button"
                onClick={() => void refreshPrayerTimes()}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold hover:bg-rose-500/30 cursor-pointer"
              >
                <RotateCw className="h-3 w-3" />
                {t.assistant.retryLast}
              </button>
            </div>
          )}

          {/* Giant Prominent Next Salah + Countdown + Progress */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-200/85">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)] animate-pulse" />
                <span>{t.home.nextPrayer}</span>
                {prayerTimes?.sunrise && (
                  <>
                    <span className="text-cyan-400/40">·</span>
                    <span className="inline-flex items-center gap-1 text-amber-200/90">
                      <Sunrise className="h-3.5 w-3.5" />
                      {t.home.sunrise}: {prayerTimes.sunrise.formattedTime}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
                  {nextPrayerName}
                </h1>
                <span className="font-mono-num text-2xl sm:text-3xl font-bold text-cyan-300">
                  {prayerTimes?.nextPrayer?.formattedTime ?? '--:--'}
                </span>
              </div>

              {prayerTimes?.currentPrayerStatus && (
                <p className="text-xs sm:text-sm text-cyan-100/75">
                  {prayerTimes.currentPrayerStatus}
                </p>
              )}
            </div>

            {/* Live Futuristic Countdown Readout */}
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-end justify-between gap-3 rounded-2xl border border-cyan-400/25 bg-[#04141A]/85 px-5 py-4 shadow-[inset_0_1px_0_rgba(165,243,252,0.12)]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-cyan-300/80">
                  {t.home.nextPrayer}
                </p>
                <p className="font-mono-num mt-0.5 text-3xl sm:text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-teal-200 to-emerald-300">
                  {countdown}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] uppercase tracking-wider text-emerald-300/80">
                  {t.home.prayerTrackerToday}
                </p>
                <p className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {completedCount} / 5{' '}
                  <span className="text-xs font-normal text-cyan-200/75">
                    {t.home.salahDone}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Interactive 5-Prayer Timetable Cards (Tap any card to check off Salah!) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(prayerTimes?.prayers ?? []).map((p) => {
              if (p.key === 'sunrise') return null;
              const prayerKey = p.key;
              const isDone = Boolean(todayLog[prayerKey]);
              const label =
                lang === 'bn'
                  ? p.nameBengali
                  : lang === 'ar'
                    ? p.nameArabic
                    : p.name;

              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => void togglePrayerLogged(todayKey, prayerKey)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    p.isNext
                      ? 'border-cyan-300/70 bg-gradient-to-b from-cyan-400/20 to-emerald-500/15 shadow-[0_0_24px_-6px_rgba(34,211,238,0.55)]'
                      : isDone
                        ? 'border-emerald-400/45 bg-emerald-500/15'
                        : 'border-cyan-400/15 bg-[#071D25]/80 hover:border-cyan-400/40 hover:bg-[#0A2530]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-200/90">
                      {label}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                        isDone
                          ? 'border-emerald-300 bg-emerald-400 text-[#031317]'
                          : 'border-cyan-300/35 bg-transparent text-transparent group-hover:border-cyan-300/70'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="font-mono-num text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {p.formattedTime}
                    </p>
                    <p className="font-arabic text-xs text-cyan-200/70 leading-tight mt-0.5">
                      {p.nameArabic}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {prayerLogError && (
            <p className="text-xs text-rose-200">{prayerLogError}</p>
          )}
        </div>
      </section>

      {/* SECOND ROW: Continue Quran + Quick AI Scholar Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfaceCard interactive className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
                {t.home.continueQuran}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#071A1E] dark:text-[#E6F7F8] mt-1">
                {readingProgress.surahNameEnglish}
              </h2>
              <p className="text-sm text-[#436468] dark:text-[#8FB4B8] mt-0.5">
                Ayah {readingProgress.ayahNumber} · Surah {readingProgress.surahNumber}
              </p>
            </div>
            <span className="font-arabic text-2xl text-teal-700 dark:text-cyan-300">
              {readingProgress.surahNameArabic}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openSurah(readingProgress.surahNumber)}
            className="noor-btn-3d inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            <span>{t.home.openQuran}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t.home.askAiTitle}
              </p>
              <p className="text-sm text-[#436468] dark:text-[#8FB4B8] mt-1">
                {t.assistant.subtitle}
              </p>
            </div>
            {!isOnline && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-300">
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
              className="flex-1 min-h-[46px] rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F7FCFC] dark:bg-[#041015] px-4 py-2.5 text-sm text-[#071A1E] dark:text-cyan-50 placeholder:text-[#6B8B8F] dark:placeholder:text-[#6B8F94] focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={!aiQuestion.trim()}
              className="noor-btn-3d inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{t.home.askAiButton}</span>
            </button>
          </form>
        </SurfaceCard>
      </div>

      {/* THIRD ROW: Clean Daily Sanctuary Tools */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
            {t.home.dailyTools}
          </h2>
          <button
            type="button"
            onClick={() => openTool('quiz')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-cyan-300 hover:underline cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Learning & Quiz</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              id: 'qibla' as const,
              label: t.home.qiblaLabel,
              meta: prayerTimes ? `${prayerTimes.qiblaDirection}°` : 'Makkah',
              icon: Compass,
            },
            {
              id: 'tasbih' as const,
              label: t.home.tasbihLabel,
              meta: 'Dhikr 3D',
              icon: Sparkles,
            },
            {
              id: 'dua' as const,
              label: t.home.duaLabel,
              meta: dailyDua.category,
              icon: Bookmark,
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
              meta: `${hijriToday.monthName}`,
              icon: Calendar,
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => openTool(tool.id)}
                className="noor-card noor-card-interactive p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-teal-700 dark:text-cyan-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#071A1E] dark:text-cyan-50">
                    {tool.label}
                  </p>
                  <p className="text-xs text-[#436468] dark:text-[#8FB4B8] truncate mt-0.5">
                    {tool.meta}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* FOURTH ROW: Verified Daily Quran & Hadith Reflections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SurfaceCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
                {t.home.quranReflection}
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8] mt-0.5">
                {dailyVerse.reference}
              </p>
            </div>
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
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-teal-700 dark:text-cyan-300'
                  : 'border-cyan-900/15 dark:border-cyan-400/20 text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${verseBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>

          <p className="font-arabic text-2xl sm:text-[26px] text-right text-[#071A1E] dark:text-cyan-50">
            {dailyVerse.arabic}
          </p>
          <p className={`text-sm leading-relaxed text-[#2D4B4F] dark:text-[#B4D1D4] ${lang === 'bn' ? 'font-bengali' : ''}`}>
            {lang === 'bn' ? dailyVerse.bengali : dailyVerse.english}
          </p>
        </SurfaceCard>

        <SurfaceCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {t.home.hadithReflection}
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8] mt-0.5">
                {dailyHadith.collection} · {dailyHadith.hadithNumber} · {dailyHadith.authenticity}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openTool('hadith')}
              className="text-xs font-semibold text-teal-700 dark:text-cyan-300 hover:underline cursor-pointer"
            >
              {t.home.hadithLabel} →
            </button>
          </div>

          <p className="font-arabic text-xl text-right text-[#071A1E] dark:text-cyan-50 line-clamp-3">
            {dailyHadith.arabic}
          </p>
          <p className={`text-sm leading-relaxed text-[#2D4B4F] dark:text-[#B4D1D4] ${lang === 'bn' ? 'font-bengali' : ''}`}>
            {lang === 'bn' ? dailyHadith.bengali : dailyHadith.english}
          </p>
        </SurfaceCard>
      </div>
    </div>
  );
}

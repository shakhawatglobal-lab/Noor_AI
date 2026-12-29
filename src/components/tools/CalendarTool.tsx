import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Info,
  Moon,
  Sparkles,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  getDateKeyInTimeZone,
  getHijriDate,
  getHijriDateForDateKey,
  getHijriMonthCalendar,
  ISLAMIC_EVENTS,
  normalizeHijriAdjustment,
  stepHijriMonth,
} from '../../data/islamicEvents';
import type { AppLanguage } from '../../types/noor';
import { calculateLunarPhase, dateKeyToUtcNoon } from '../../utils/lunarPhase';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const MoonDetailView = React.lazy(() => import('./MoonDetailView'));

const WEEKDAYS: Record<AppLanguage, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
  ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
};

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    alertsOn: string;
    alertsOff: string;
    todayLabel: string;
    adjustmentTitle: string;
    adjustmentDesc: string;
    sightingNote: string;
    inspectTodayMoon: string;
    prevMonth: string;
    nextMonth: string;
    jumpToday: string;
    tapDateHint: string;
    lookupTitle: string;
    lookupLabel: string;
    lookupResultLabel: string;
    inspectSelectedMoon: string;
    eventsHeading: string;
    scopeUniversal: string;
    scopeTradition: string;
    loadingMoon: string;
  }
> = {
  en: {
    title: 'Hijri Calendar & 3D Moon',
    subtitle:
      'Monthly Hijri & Gregorian calendar, date adjustment, verified observances, and interactive 3D lunar phases',
    alertsOn: 'Event alerts on',
    alertsOff: 'Event alerts off',
    todayLabel: 'Today in Hijri (Umm al-Qura Baseline)',
    adjustmentTitle: 'Hijri Date Adjustment',
    adjustmentDesc:
      'Shifts only the calculated Hijri day (-1 / 0 / +1) to align with local sighting; Gregorian dates stay unaltered.',
    sightingNote:
      'Calculated Umm al-Qura dates may differ by 1 day from official local crescent sighting for Ramadan, Eid, and lunar months.',
    inspectTodayMoon: 'Inspect Today in 3D',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    jumpToday: 'Today',
    tapDateHint: 'Select any calendar day to open interactive 3D Moon view',
    lookupTitle: 'Gregorian to Hijri Lookup',
    lookupLabel: 'Select Gregorian Date',
    lookupResultLabel: 'Corresponding Hijri Date',
    inspectSelectedMoon: 'View 3D Moon',
    eventsHeading: 'Notable Islamic Dates & Observances',
    scopeUniversal: 'Widely observed',
    scopeTradition: 'Regional / tradition-dependent',
    loadingMoon: 'Loading 3D Moon view…',
  },
  bn: {
    title: 'হিজরি ক্যালেন্ডার ও ৩ডি চাঁদ',
    subtitle:
      'হিজরি ও গ্রেগরিয়ান মাসিক ক্যালেন্ডার, তারিখ সমন্বয়, ইসলামী দিবস এবং ইন্টারেক্টিভ ৩ডি চাঁদের দশা',
    alertsOn: 'দিবস সতর্কতা চালু',
    alertsOff: 'দিবস সতর্কতা বন্ধ',
    todayLabel: 'আজকের হিজরি তারিখ (উম্মুল কুরা হিসাব)',
    adjustmentTitle: 'হিজরি তারিখ সমন্বয়',
    adjustmentDesc:
      'স্থানীয় চাঁদ দেখার সাথে মেলাতে শুধুমাত্র হিজরি তারিখ (-১ / ০ / +১ দিন) সমন্বয় করে; গ্রেগরিয়ান তারিখ অপরিবর্তিত থাকে।',
    sightingNote:
      'হিসাবকৃত তারিখ রমজান, ঈদ বা হিজরি মাসের শুরুর ক্ষেত্রে সরকারি চাঁদ দেখা কমিটির সিদ্ধান্ত থেকে ১ দিন ভিন্ন হতে পারে।',
    inspectTodayMoon: 'আজকের চাঁদ ৩ডি-তে দেখুন',
    prevMonth: 'আগের মাস',
    nextMonth: 'পরের মাস',
    jumpToday: 'আজ',
    tapDateHint: '৩ডি চাঁদের দশা দেখতে ক্যালেন্ডারের যেকোনো দিনে ক্লিক করুন',
    lookupTitle: 'গ্রেগরিয়ান থেকে হিজরি রূপান্তর',
    lookupLabel: 'গ্রেগরিয়ান তারিখ নির্বাচন করুন',
    lookupResultLabel: 'সংশ্লিষ্ট হিজরি তারিখ',
    inspectSelectedMoon: '৩ডি চাঁদ দেখুন',
    eventsHeading: 'গুরুত্বপূর্ণ ইসলামী দিবসসমূহ',
    scopeUniversal: 'সর্বজনীনভাবে পালিত',
    scopeTradition: 'আঞ্চলিক / মতভেদপূর্ণ আমল',
    loadingMoon: '৩ডি চাঁদের দৃশ্য লোড হচ্ছে…',
  },
  ar: {
    title: 'التقويم الهجري والقمر ثلاثي الأبعاد',
    subtitle:
      'التقويم الهجري والميلادي الشهري، تعديل التاريخ الهجري، المناسبات الإسلامية، وعرض القمر ثلاثي الأبعاد',
    alertsOn: 'التنبيهات مفعّلة',
    alertsOff: 'التنبيهات متوقفة',
    todayLabel: 'التاريخ الهجري اليوم (تقويم أم القرى)',
    adjustmentTitle: 'تعديل التاريخ الهجري',
    adjustmentDesc:
      'يعدّل اليوم الهجري فقط (-1 / 0 / +1) لمطابقة الرؤية المحلية مع بقاء التاريخ الميلادي دون تغيير.',
    sightingNote:
      'قد يختلف التاريخ الفلكي المحسوب بيوم واحد عن ثبوت الرؤية الشرعية الرسمية لبداية رمضان والأعياد.',
    inspectTodayMoon: 'عرض قمر اليوم 3D',
    prevMonth: 'الشهر السابق',
    nextMonth: 'الشهر التالي',
    jumpToday: 'اليوم',
    tapDateHint: 'اضغط على أي يوم في التقويم لفتح عرض القمر ثلاثي الأبعاد',
    lookupTitle: 'تحويل من ميلادي إلى هجري',
    lookupLabel: 'اختر التاريخ الميلادي',
    lookupResultLabel: 'التاريخ الهجري الموافق',
    inspectSelectedMoon: 'عرض القمر 3D',
    eventsHeading: 'المناسبات الإسلامية البارزة',
    scopeUniversal: 'مناسبة عامة',
    scopeTradition: 'حسب التقاليد المحلية',
    loadingMoon: 'جارٍ تحميل عرض القمر ثلاثي الأبعاد…',
  },
};

function MiniMoonGlyph({ phaseFraction }: { phaseFraction: number }) {
  const f = ((phaseFraction % 1) + 1) % 1;
  if (f < 0.035 || f >= 0.965) {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
      </svg>
    );
  }
  if (f > 0.465 && f < 0.535) {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
        <circle cx="8" cy="8" r="5.5" fill="currentColor" opacity="0.88" />
      </svg>
    );
  }
  const r = 5.5;
  const rx = Math.max(0.2, Math.abs(Math.cos(f * Math.PI * 2)) * r);
  const waxing = f < 0.5;
  const path = waxing
    ? `M 8 ${8 - r} A ${r} ${r} 0 0 1 8 ${8 + r} A ${rx} ${r} 0 0 ${f < 0.25 ? 0 : 1} 8 ${8 - r} Z`
    : `M 8 ${8 - r} A ${r} ${r} 0 0 0 8 ${8 + r} A ${rx} ${r} 0 0 ${f < 0.75 ? 0 : 1} 8 ${8 - r} Z`;

  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path d={path} fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export function CalendarTool() {
  const { preferences, updatePreferences, openTool, isToolEnabled } = useNoor();
  const language = preferences.language;
  const isRtl = language === 'ar';
  const t = COPY[language] ?? COPY.en;
  const activeTimezone = preferences.location?.timezone || undefined;
  const adjustment = normalizeHijriAdjustment(preferences.hijriAdjustment);

  const todayKey = useMemo(
    () => getDateKeyInTimeZone(new Date(), activeTimezone),
    [activeTimezone]
  );

  const todayHijri = useMemo(
    () => getHijriDate(new Date(), adjustment, activeTimezone),
    [adjustment, activeTimezone]
  );

  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayKey);
  const [moonModalDateKey, setMoonModalDateKey] = useState<string | null>(null);
  const [viewYear, setViewYear] = useState<number>(todayHijri.year);
  const [viewMonth, setViewMonth] = useState<number>(todayHijri.month);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  useEffect(() => {
    setViewYear(todayHijri.year);
    setViewMonth(todayHijri.month);
  }, [adjustment, todayHijri.year, todayHijri.month]);

  const monthGrid = useMemo(
    () => getHijriMonthCalendar(viewYear, viewMonth, adjustment, activeTimezone),
    [viewYear, viewMonth, adjustment, activeTimezone]
  );

  const inspectedHijri = useMemo(
    () => getHijriDateForDateKey(selectedDateStr, adjustment),
    [selectedDateStr, adjustment]
  );

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'All') return ISLAMIC_EVENTS;
    return ISLAMIC_EVENTS.filter((e) => e.category === categoryFilter);
  }, [categoryFilter]);

  const handleStepMonth = (delta: number) => {
    const next = stepHijriMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleJumpToday = () => {
    setViewYear(todayHijri.year);
    setViewMonth(todayHijri.month);
    setSelectedDateStr(todayKey);
  };

  const handleAdjustmentChange = (nextAdj: -1 | 0 | 1) => {
    if (nextAdj === adjustment) return;
    void updatePreferences({ hijriAdjustment: nextAdj });
  };

  const openMoonForDate = (dateKey: string) => {
    setSelectedDateStr(dateKey);
    setMoonModalDateKey(dateKey);
  };

  const todayDisplay =
    language === 'bn'
      ? todayHijri.formattedBengali
      : language === 'ar'
        ? todayHijri.formattedArabic
        : todayHijri.formatted;

  const inspectedDisplay =
    language === 'bn'
      ? inspectedHijri.formattedBengali
      : language === 'ar'
        ? inspectedHijri.formattedArabic
        : inspectedHijri.formatted;

  const gregorianTodayFormatted = useMemo(() => {
    const locale =
      language === 'bn' ? 'bn-BD' : language === 'ar' ? 'ar-SA' : 'en-US';
    try {
      return new Date().toLocaleDateString(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: activeTimezone,
      });
    } catch {
      return todayKey;
    }
  }, [activeTimezone, language, todayKey]);

  const monthTitle =
    language === 'bn'
      ? `${monthGrid.monthMeta.nameBn} ${monthGrid.hijriYear}`
      : language === 'ar'
        ? `${monthGrid.monthMeta.nameAr} ${monthGrid.hijriYear} هـ`
        : `${monthGrid.monthMeta.nameEn} ${monthGrid.hijriYear} AH`;

  const weekdays = WEEKDAYS[language] ?? WEEKDAYS.en;

  return (
    <div className="space-y-6" dir={isRtl ? 'rtl' : 'ltr'}>
      <FeatureHeroBanner
        accent="amber"
        compact
        arabicTitle="التقويم الهجري"
        title={t.title}
        icon={<CalendarIcon className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={() =>
              void updatePreferences({
                notifications: {
                  ...preferences.notifications,
                  islamicEvents: !preferences.notifications.islamicEvents,
                },
              })
            }
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer transition-colors ${
              preferences.notifications.islamicEvents
                ? 'bg-emerald-800 border-emerald-800 text-white dark:bg-emerald-600 dark:border-emerald-500'
                : 'bg-white dark:bg-[#08151A] border-emerald-900/15 dark:border-emerald-400/20 text-[#315452] dark:text-[#A9C9C4]'
            }`}
          >
            {preferences.notifications.islamicEvents ? (
              <>
                <Bell className="h-3.5 w-3.5" />
                <span>{t.alertsOn}</span>
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5 opacity-75" />
                <span>{t.alertsOff}</span>
              </>
            )}
          </button>
        }
      />

      {isToolEnabled('ramadan') && (
        <button
          type="button"
          onClick={() => openTool('ramadan')}
          className="noor-card noor-card-interactive w-full px-4 py-3 flex items-center justify-between gap-3 text-start cursor-pointer min-h-[56px]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-500/15 to-emerald-500/15 dark:from-cyan-400/20 dark:to-amber-400/15 border border-sky-300/40 dark:border-sky-400/25 flex items-center justify-center shrink-0">
              <Moon className="h-4 w-4 text-emerald-700 dark:text-amber-300" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                {language === 'bn'
                  ? 'রমজান সেন্টার ও সময়সূচি'
                  : language === 'ar'
                    ? 'مركز رمضان والجدول'
                    : 'Ramadan Center'}
              </p>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4] truncate">
                {language === 'bn'
                  ? 'সাহরি, ইফতার, তারাবি ও আমল'
                  : language === 'ar'
                    ? 'السحور والإفطار والتراويح'
                    : 'Sehri, Iftar, Taraweeh & checklist'}
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#0284C7] dark:text-cyan-300 shrink-0">
            {isRtl ? '←' : '→'}
          </span>
        </button>
      )}

      {/* Today Hero Card + Hijri Adjustment Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="relative overflow-hidden rounded-[1.35rem] lg:col-span-6 p-6 bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-700 dark:from-[#101F3D] dark:via-[#0E1B36] dark:to-[#0A152C] dark:border dark:border-sky-400/20 text-white shadow-[0_18px_40px_-18px_rgba(99,102,241,0.5)] flex flex-col justify-between">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 islamic-lattice opacity-60" />
          <div className="relative z-10">
            <p className="text-xs text-indigo-100">{t.todayLabel}</p>
            <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
              {todayDisplay}
            </h3>
            <p className="mt-1 text-sm text-sky-100/95">{gregorianTodayFormatted}</p>

            <button
              type="button"
              onClick={() => openMoonForDate(todayKey)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white/20 hover:bg-white/30 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Moon className="h-4 w-4" />
              <span>{t.inspectTodayMoon}</span>
            </button>
          </div>

          <p className="relative z-10 mt-5 pt-4 border-t border-white/20 text-xs text-sky-100/95 leading-relaxed">
            {t.sightingNote}
          </p>
        </div>

        <SurfaceCard accent="orange" className="lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {t.adjustmentTitle}
              </h3>
              <span className="font-mono-num rounded-md bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-700 dark:text-orange-300">
                {adjustment === 0 ? '0 d' : adjustment > 0 ? '+1 d' : '-1 d'}
              </span>
            </div>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4] leading-relaxed">
              {t.adjustmentDesc}
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-2"
            role="group"
            aria-label={t.adjustmentTitle}
          >
            {([-1, 0, 1] as const).map((adj) => {
              const active = adjustment === adj;
              const label =
                adj === -1
                  ? '-1 Day'
                  : adj === 0
                    ? '0 (Default)'
                    : '+1 Day';
              return (
                <button
                  key={adj}
                  type="button"
                  onClick={() => handleAdjustmentChange(adj)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-transparent shadow-sm'
                      : 'bg-sky-50/55 dark:bg-[#09152B] text-[#355373] dark:text-[#B4CCE6] border-sky-200/80 dark:border-sky-400/20 hover:border-orange-400'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Gregorian Lookup inline strip */}
          <div className="pt-3 border-t border-sky-200/70 dark:border-sky-400/15 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              <CalendarIcon className="h-3.5 w-3.5 text-orange-600 dark:text-orange-300" />
              <span>{t.lookupTitle}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <input
                type="date"
                aria-label={t.lookupLabel}
                value={selectedDateStr}
                onChange={(e) => {
                  if (e.target.value) setSelectedDateStr(e.target.value);
                }}
                className="min-h-[42px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-xs sm:text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <div className="flex-1 rounded-xl bg-sky-50/75 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15 px-3 py-2">
                <p className="text-[10px] text-[#5C7896] dark:text-[#86A4C4]">
                  {t.lookupResultLabel}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300">
                  {inspectedDisplay}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openMoonForDate(selectedDateStr)}
                className="noor-btn-3d inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <Moon className="h-3.5 w-3.5" />
                <span>{t.inspectSelectedMoon}</span>
              </button>
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Interactive Monthly Hijri + Gregorian Calendar Grid */}
      <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {monthTitle}
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              {monthGrid.gregorianSpanLabel} · {monthGrid.monthMeta.nameAr}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              aria-label={t.prevMonth}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
            >
              <ChevronLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleJumpToday}
              className="inline-flex min-h-[40px] items-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] hover:bg-sky-50 dark:hover:bg-sky-950/40 px-3 text-xs font-semibold cursor-pointer"
            >
              {t.jumpToday}
            </button>
            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              aria-label={t.nextMonth}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
            >
              <ChevronRight className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-[#496584] dark:text-[#98B4D4]">
          <Moon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300 shrink-0" />
          <span>{t.tapDateHint}</span>
        </p>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
          {weekdays.map((wd) => (
            <div
              key={wd}
              className="py-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-[#496584] dark:text-[#98B4D4]"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Month Grid Cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: monthGrid.leadingEmptyCells }).map((_, idx) => (
            <div key={`empty-${idx}`} className="min-h-[56px] sm:min-h-[72px]" />
          ))}

          {monthGrid.days.map((cell) => {
            const isSelected = cell.gregorianDateKey === selectedDateStr;
            const lunar = calculateLunarPhase(dateKeyToUtcNoon(cell.gregorianDateKey));
            const hasEvent = cell.events.length > 0;

            return (
              <button
                key={cell.gregorianDateKey}
                type="button"
                onClick={() => openMoonForDate(cell.gregorianDateKey)}
                aria-label={`${cell.hijri.formatted} (${cell.gregorianDateKey})${
                  hasEvent ? ` — ${cell.events.map((e) => e.title).join(', ')}` : ''
                }`}
                className={`group relative flex flex-col justify-between rounded-xl border p-1 sm:p-2 min-h-[56px] sm:min-h-[72px] text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-sky-500 bg-gradient-to-br from-sky-50 to-indigo-50 dark:border-sky-400 dark:from-sky-950/60 dark:to-indigo-950/50 shadow-sm'
                    : cell.isToday
                      ? 'border-violet-400/75 bg-violet-50/70 dark:border-violet-400/70 dark:bg-violet-950/35'
                      : 'border-sky-200/70 dark:border-sky-400/15 bg-white dark:bg-[#09152B] hover:border-sky-400 dark:hover:border-sky-400/45 hover:bg-sky-50/50 dark:hover:bg-sky-950/30'
                }`}
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <span
                    className={`font-mono-num text-sm sm:text-base font-semibold leading-none ${
                      cell.isToday
                        ? 'text-violet-700 dark:text-violet-300'
                        : isSelected
                          ? 'text-sky-700 dark:text-sky-300'
                          : 'text-[#0C1E38] dark:text-[#F0F7FF]'
                    }`}
                  >
                    {cell.hijri.day}
                  </span>
                  <span className="text-[#496584] dark:text-[#98B4D4] group-hover:text-sky-600 dark:group-hover:text-sky-300">
                    <MiniMoonGlyph phaseFraction={lunar.phaseFraction} />
                  </span>
                </div>

                <div className="flex items-end justify-between gap-1 w-full mt-1">
                  <span className="text-[9px] sm:text-[11px] font-mono-num tracking-tight text-[#5C7896] dark:text-[#86A4C4] leading-none truncate">
                    {cell.gregorianMonthShort} {cell.gregorianDay}
                  </span>
                  {hasEvent && (
                    <span
                      className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"
                      title={cell.events.map((e) => e.title).join(', ')}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Annual Islamic Milestones */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-orange-500 dark:text-orange-300" />
            <span>{t.eventsHeading}</span>
          </h3>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', 'Sacred Month', 'Eid', 'Fast & Night', 'Historical'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  categoryFilter === cat
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm'
                    : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvents.map((ev) => (
            <SurfaceCard key={ev.id} accent="orange" className="p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
                <span className="font-semibold text-orange-700 dark:text-orange-300">
                  {ev.hijriLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/10 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:text-orange-300">
                  {ev.observanceScope === 'universal' ? t.scopeUniversal : t.scopeTradition}
                </span>
              </div>
              <h4 className="text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {language === 'bn'
                  ? ev.titleBengali
                  : language === 'ar'
                    ? ev.titleArabic
                    : ev.title}
              </h4>
              {language === 'en' && (
                <p className="font-bengali text-xs text-[#496584] dark:text-[#98B4D4]">
                  {ev.titleBengali} · {ev.titleArabic}
                </p>
              )}
              <p className="text-sm text-[#355373] dark:text-[#B4CCE6] leading-relaxed">
                {ev.description}
              </p>
            </SurfaceCard>
          ))}
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0D1E3A] p-3.5 text-xs text-[#496584] dark:text-[#98B4D4]">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-300" />
          <span>{t.sightingNote}</span>
        </div>
      </div>

      {/* Lazy-Loaded Interactive 3D Moon Detail Modal */}
      {moonModalDateKey && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 pt-safe px-safe pb-safe">
              <div className="rounded-2xl border border-sky-400/25 bg-[#0D1E3A] px-6 py-4 text-sm text-sky-100 shadow-xl">
                {t.loadingMoon}
              </div>
            </div>
          }
        >
          <MoonDetailView
            dateKey={moonModalDateKey}
            hijriAdjustment={adjustment}
            language={language}
            onChangeDateKey={(nextKey) => {
              setMoonModalDateKey(nextKey);
              setSelectedDateStr(nextKey);
            }}
            onClose={() => setMoonModalDateKey(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

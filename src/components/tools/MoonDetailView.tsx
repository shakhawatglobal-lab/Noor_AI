import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getHijriDateForDateKey,
  ISLAMIC_EVENTS,
  shiftDateKey,
} from '../../data/islamicEvents';
import type { AppLanguage } from '../../types/noor';
import { calculateLunarPhase, dateKeyToUtcNoon } from '../../utils/lunarPhase';
import { MoonCanvas3D, type MoonCanvas3DHandle } from './MoonCanvas3D';

interface MoonDetailViewProps {
  dateKey: string;
  hijriAdjustment: -1 | 0 | 1;
  language: AppLanguage;
  onChangeDateKey: (nextDateKey: string) => void;
  onClose: () => void;
}

const LABELS: Record<
  AppLanguage,
  {
    modalTitle: string;
    prevDay: string;
    nextDay: string;
    phaseLabel: string;
    illuminationLabel: string;
    lunarAgeLabel: string;
    daysUnit: string;
    synodicCycle: string;
    dragHint: string;
    zoomIn: string;
    zoomOut: string;
    resetView: string;
    close: string;
    adjustedBadge: (adj: -1 | 0 | 1) => string;
    gregorianUnaltered: string;
    disclaimerTitle: string;
    disclaimerBody: string;
    eventOnDate: string;
  }
> = {
  en: {
    modalTitle: '3D Lunar Phase & Calendar Date',
    prevDay: 'Previous Day',
    nextDay: 'Next Day',
    phaseLabel: 'Moon Phase',
    illuminationLabel: 'Illumination',
    lunarAgeLabel: 'Lunar Age',
    daysUnit: 'days',
    synodicCycle: 'of 29.53 d synodic cycle',
    dragHint: 'Drag to rotate · Scroll or +/- to zoom',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    resetView: 'Reset view',
    close: 'Close',
    adjustedBadge: (adj) => `Hijri adjusted ${adj > 0 ? `+${adj}` : adj}d`,
    gregorianUnaltered: 'Gregorian date unaltered',
    disclaimerTitle: 'Astronomical Reference Only — Not Official Sighting',
    disclaimerBody:
      'This 3D Moon phase visualization shows calculated astronomical illumination for educational reference only. It is NOT official confirmation of the Islamic month start, Ramadan, or Eid, which depend on verified local or regional crescent moon sighting.',
    eventOnDate: 'Islamic Observance on This Hijri Date',
  },
  bn: {
    modalTitle: '৩ডি চাঁদের দশা ও ক্যালেন্ডার তথ্য',
    prevDay: 'আগের দিন',
    nextDay: 'পরের দিন',
    phaseLabel: 'চাঁদের দশা',
    illuminationLabel: 'আলোকিত অংশ',
    lunarAgeLabel: 'চাঁদের বয়স',
    daysUnit: 'দিন',
    synodicCycle: '২৯.৫৩ দিনের চান্দ্র চক্রে',
    dragHint: 'ঘোরাতে টানুন · জুম করতে স্ক্রল বা +/- চাপুন',
    zoomIn: 'জুম ইন',
    zoomOut: 'জুম আউট',
    resetView: 'রিসেট ভিউ',
    close: 'বন্ধ করুন',
    adjustedBadge: (adj) => `হিজরি সমন্বয় ${adj > 0 ? `+${adj}` : adj} দিন`,
    gregorianUnaltered: 'গ্রেগরিয়ান তারিখ অপরিবর্তিত',
    disclaimerTitle: 'জ্যোতির্বৈজ্ঞানিক হিসাব মাত্র — আনুষ্ঠানিক চাঁদ দেখা নয়',
    disclaimerBody:
      'এই ৩ডি চাঁদের দৃশ্যটি শুধুমাত্র শিক্ষামূলক ও জ্যোতির্বৈজ্ঞানিক হিসাব অনুযায়ী প্রদর্শিত। এটি আরবি মাস, রমজান বা ঈদের আনুষ্ঠানিক ঘোষণা নয়—চাঁদ দেখা কমিটির/স্থানীয় হিলাল দর্শনের ওপরই শরয়ি সিদ্ধান্ত নির্ভর করে।',
    eventOnDate: 'এই হিজরি তারিখের ইসলামী দিবস',
  },
  ar: {
    modalTitle: 'أطوار القمر ثلاثية الأبعاد وتفاصيل التاريخ',
    prevDay: 'اليوم السابق',
    nextDay: 'اليوم التالي',
    phaseLabel: 'طور القمر',
    illuminationLabel: 'نسبة الإضاءة',
    lunarAgeLabel: 'عمر القمر',
    daysUnit: 'يوم',
    synodicCycle: 'من دورة ٢٩.٥٣ يوماً',
    dragHint: 'اسحب للتدوير · مرّر أو استخدم +/- للتقريب',
    zoomIn: 'تكبير',
    zoomOut: 'تصغير',
    resetView: 'إعادة ضبط العرض',
    close: 'إغلاق',
    adjustedBadge: (adj) => `تعديل الهجري ${adj > 0 ? `+${adj}` : adj} يوم`,
    gregorianUnaltered: 'التاريخ الميلادي غير معدّل',
    disclaimerTitle: 'مرجع فلكي فقط — ليس إثباتاً رسمياً للرؤية',
    disclaimerBody:
      'يمثل هذا العرض ثلاثي الأبعاد الحساب الفلكي التقريبي لإضاءة القمر لغرض التوضيح فقط، ولا يُعد تأكيداً رسمياً لبداية الشهر الهجري أو رمضان أو العيد؛ إذ يعتمد ذلك على الرؤية الشرعية المعتمدة للهلال.',
    eventOnDate: 'مناسبة إسلامية في هذا التاريخ الهجري',
  },
};

export default function MoonDetailView({
  dateKey,
  hijriAdjustment,
  language,
  onChangeDateKey,
  onClose,
}: MoonDetailViewProps) {
  const canvasHandleRef = useRef<MoonCanvas3DHandle | null>(null);
  const t = LABELS[language] ?? LABELS.en;
  const isRtl = language === 'ar';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        onChangeDateKey(shiftDateKey(dateKey, isRtl ? 1 : -1));
      } else if (e.key === 'ArrowRight') {
        onChangeDateKey(shiftDateKey(dateKey, isRtl ? -1 : 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dateKey, isRtl, onChangeDateKey, onClose]);

  const utcNoon = useMemo(() => dateKeyToUtcNoon(dateKey), [dateKey]);
  const lunar = useMemo(() => calculateLunarPhase(utcNoon), [utcNoon]);
  const hijri = useMemo(
    () => getHijriDateForDateKey(dateKey, hijriAdjustment),
    [dateKey, hijriAdjustment]
  );

  const matchingEvents = useMemo(
    () =>
      ISLAMIC_EVENTS.filter(
        (ev) => ev.hijriMonth === hijri.month && ev.hijriDay === hijri.day
      ),
    [hijri.day, hijri.month]
  );

  const gregorianFormatted = useMemo(() => {
    const locale =
      language === 'bn' ? 'bn-BD' : language === 'ar' ? 'ar-SA' : 'en-US';
    try {
      return utcNoon.toLocaleDateString(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
    } catch {
      return dateKey;
    }
  }, [dateKey, language, utcNoon]);

  const hijriFormatted =
    language === 'bn'
      ? hijri.formattedBengali
      : language === 'ar'
        ? hijri.formattedArabic
        : hijri.formatted;

  const phasePrimary =
    language === 'bn'
      ? lunar.phaseNameBn
      : language === 'ar'
        ? lunar.phaseNameAr
        : lunar.phaseNameEn;

  const phaseSecondary =
    language === 'ar' ? lunar.phaseNameEn : lunar.phaseNameAr;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="noor-moon-modal-title"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl border border-sky-300/60 dark:border-sky-400/25 bg-[#F8FBFF] dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF] shadow-2xl overflow-hidden my-auto max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-sky-200/70 dark:border-sky-400/15 px-5 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                id="noor-moon-modal-title"
                className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300"
              >
                {t.modalTitle}
              </span>
              {hijriAdjustment !== 0 && (
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  {t.adjustedBadge(hijriAdjustment)}
                </span>
              )}
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold">
              {hijriFormatted}
            </h3>
            <p className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#496584] dark:text-[#98B4D4]">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              <span>{gregorianFormatted}</span>
              <span className="text-[11px] opacity-75">· {t.gregorianUnaltered}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Day Stepper */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onChangeDateKey(shiftDateKey(dateKey, -1))}
              className="inline-flex min-h-[40px] sm:min-h-[42px] items-center gap-1 sm:gap-1.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer shrink-0"
            >
              <ChevronLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
              <span>{t.prevDay}</span>
            </button>

            <span className="font-mono-num text-[11px] sm:text-xs text-[#496584] dark:text-[#98B4D4] truncate">
              {dateKey}
            </span>

            <button
              type="button"
              onClick={() => onChangeDateKey(shiftDateKey(dateKey, 1))}
              className="inline-flex min-h-[40px] sm:min-h-[42px] items-center gap-1 sm:gap-1.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer shrink-0"
            >
              <span>{t.nextDay}</span>
              <ChevronRight className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* 3D Moon Viewport + Clean Bottom Dock */}
          <div className="relative rounded-2xl overflow-hidden border border-sky-400/25 bg-[#060C12]">
            <MoonCanvas3D
              ref={canvasHandleRef}
              sunDirection={lunar.sunDirection}
              phaseFraction={lunar.phaseFraction}
              phaseName={phasePrimary}
              className="h-[290px] sm:h-[350px] w-full"
            />

            {/* Bottom Controls Dock */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#081018] px-3.5 py-2.5 text-white">
              <span className="text-[11px] text-slate-300">{t.dragHint}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => canvasHandleRef.current?.zoomOut()}
                  aria-label={t.zoomOut}
                  title={t.zoomOut}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => canvasHandleRef.current?.zoomIn()}
                  aria-label={t.zoomIn}
                  title={t.zoomIn}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-100 cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => canvasHandleRef.current?.resetView()}
                  aria-label={t.resetView}
                  title={t.resetView}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 px-2.5 text-xs font-medium text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.resetView}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Lunar Telemetry Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] p-3.5">
              <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
                {t.phaseLabel}
              </p>
              <p className="mt-1 text-base font-semibold">{phasePrimary}</p>
              <p className="text-xs text-[#5C7896] dark:text-[#86A4C4]">{phaseSecondary}</p>
            </div>

            <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] p-3.5">
              <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
                {t.illuminationLabel}
              </p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-sky-700 dark:text-sky-300">
                {lunar.illuminationPct.toFixed(1)}%
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-sky-100 dark:bg-sky-950/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, lunar.illuminationPct))}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] p-3.5">
              <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
                {t.lunarAgeLabel}
              </p>
              <p className="mt-1 font-mono-num text-xl font-semibold">
                {lunar.lunarAgeDays.toFixed(1)}{' '}
                <span className="text-xs font-normal text-[#496584] dark:text-[#98B4D4]">
                  {t.daysUnit}
                </span>
              </p>
              <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">{t.synodicCycle}</p>
            </div>
          </div>

          {/* Matching Islamic Events */}
          {matchingEvents.length > 0 && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-50/75 dark:bg-emerald-950/35 p-3.5 space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.eventOnDate}</span>
              </p>
              {matchingEvents.map((ev) => (
                <div key={ev.id} className="text-sm">
                  <p className="font-semibold">
                    {language === 'bn'
                      ? ev.titleBengali
                      : language === 'ar'
                        ? ev.titleArabic
                        : ev.title}
                  </p>
                  <p className="text-xs text-[#355373] dark:text-[#B4CCE6] mt-0.5">
                    {ev.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Mandatory Moon-Sighting Disclaimer */}
          <div className="rounded-xl border border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/25 p-3.5 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" />
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {t.disclaimerTitle}
              </p>
              <p className="text-amber-800/90 dark:text-amber-100/80 leading-relaxed">
                {t.disclaimerBody}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SURAHS_META } from '../../data/surahs';
import type { SurahMeta } from '../../types/noor';

interface SurahBottomNavProps {
  currentMeta: SurahMeta;
  language?: 'en' | 'bn' | 'ar';
  onNavigateSurah: (surahNumber: number) => void;
}

/**
 * Clean Previous / Current / Next Surah navigation footer using authoritative
 * SURAHS_META (1–114), with graceful confirmation before circular wrap-around
 * at Surah 1 (beginning) or Surah 114 (end).
 */
export function SurahBottomNav({
  currentMeta,
  language = 'en',
  onNavigateSurah,
}: SurahBottomNavProps) {
  const [confirmWrapTarget, setConfirmWrapTarget] = useState<'start' | 'end' | null>(null);

  const prevMeta =
    currentMeta.number > 1 ? SURAHS_META[currentMeta.number - 2] : null;
  const nextMeta =
    currentMeta.number < 114 ? SURAHS_META[currentMeta.number] : null;

  const isBn = language === 'bn';
  const isAr = language === 'ar';

  const handlePrevClick = () => {
    if (prevMeta) {
      onNavigateSurah(prevMeta.number);
    } else {
      setConfirmWrapTarget('end');
    }
  };

  const handleNextClick = () => {
    if (nextMeta) {
      onNavigateSurah(nextMeta.number);
    } else {
      setConfirmWrapTarget('start');
    }
  };

  return (
    <nav
      aria-label="Surah navigation"
      className="border-t border-[#0F5C56]/12 dark:border-[#6CBDB4]/14 bg-[#F5F0E4]/80 dark:bg-[#0D1A1F] px-4 sm:px-7 py-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2.5 sm:gap-3">
        {/* Previous Surah */}
        <button
          type="button"
          onClick={handlePrevClick}
          className={`min-h-[48px] w-full rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572] ${
            prevMeta
              ? 'border-[#0F5C56]/14 dark:border-[#6CBDB4]/18 bg-[#FCF9F1] dark:bg-[#12232A] text-[#0E2220] dark:text-[#ECE8DD] hover:border-[#0F5C56]/40 dark:hover:border-[#D4B572]/40'
              : 'border-[#0F5C56]/10 dark:border-[#6CBDB4]/10 bg-[#FCF9F1]/60 dark:bg-[#12232A]/60 text-[#55706D] dark:text-[#8DA8A4] hover:border-[#0F5C56]/25'
          }`}
        >
          <ChevronLeft className="h-4 w-4 shrink-0 rtl:rotate-180 text-[#0F5C56] dark:text-[#82C9BF]" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#526E6B] dark:text-[#93AEAA]">
              {prevMeta
                ? isBn
                  ? 'পূর্ববর্তী সূরা'
                  : isAr
                    ? 'السورة السابقة'
                    : 'Previous'
                : isBn
                  ? 'কুরআনের শুরু'
                  : isAr
                    ? 'بداية المصحف'
                    : 'Beginning of Quran'}
            </p>
            <p className="text-xs sm:text-sm font-semibold truncate">
              {prevMeta
                ? `${prevMeta.number}. ${prevMeta.nameEnglish}`
                : isBn
                  ? 'সূরা ১১৪ আন-নাস?'
                  : 'Go to 114. An-Nas'}
            </p>
          </div>
        </button>

        {/* Current Surah Summary */}
        <div className="text-center py-1 order-first sm:order-none">
          <p className="font-mono-num text-[11px] font-semibold text-[#9A7B3A] dark:text-[#D4B572] tabular-nums">
            {currentMeta.number} / 114
          </p>
          <p className="text-xs font-medium text-[#2E504D] dark:text-[#B4C9C5] truncate">
            {currentMeta.nameEnglish}
          </p>
        </div>

        {/* Next Surah */}
        <button
          type="button"
          onClick={handleNextClick}
          className={`min-h-[48px] w-full rounded-xl border px-3.5 py-2 text-right transition-colors cursor-pointer flex items-center justify-end gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572] ${
            nextMeta
              ? 'border-[#0F5C56]/14 dark:border-[#6CBDB4]/18 bg-[#FCF9F1] dark:bg-[#12232A] text-[#0E2220] dark:text-[#ECE8DD] hover:border-[#0F5C56]/40 dark:hover:border-[#D4B572]/40'
              : 'border-[#0F5C56]/10 dark:border-[#6CBDB4]/10 bg-[#FCF9F1]/60 dark:bg-[#12232A]/60 text-[#55706D] dark:text-[#8DA8A4] hover:border-[#0F5C56]/25'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#526E6B] dark:text-[#93AEAA]">
              {nextMeta
                ? isBn
                  ? 'পরবর্তী সূরা'
                  : isAr
                    ? 'السورة التالية'
                    : 'Next'
                : isBn
                  ? 'কুরআনের সমাপ্তি'
                  : isAr
                    ? 'ختام المصحف'
                    : 'End of Quran'}
            </p>
            <p className="text-xs sm:text-sm font-semibold truncate">
              {nextMeta
                ? `${nextMeta.number}. ${nextMeta.nameEnglish}`
                : isBn
                  ? 'সূরা ১ আল-ফাতিহা?'
                  : 'Return to 1. Al-Fatihah'}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180 text-[#0F5C56] dark:text-[#82C9BF]" />
        </button>
      </div>

      {/* Inline graceful boundary confirmation before circular navigation */}
      {confirmWrapTarget && (
        <div
          role="dialog"
          aria-live="polite"
          className="rounded-2xl border border-amber-600/25 dark:border-amber-400/25 bg-[#FCFBF7] dark:bg-[#0D1E22] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <p className="text-[#27403F] dark:text-[#CFE3E0]">
            {confirmWrapTarget === 'start'
              ? isBn
                ? 'আপনি কুরআনের শেষ সূরায় (১১৪ · আন-নাস) আছেন। আবার সূরা ১ (আল-ফাতিহা) থেকে শুরু করতে চান?'
                : 'You have reached the end of the Noble Quran (Surah 114 · An-Nas). Return to Surah 1 · Al-Fatihah?'
              : isBn
                ? 'আপনি কুরআনের প্রথম সূরায় (১ · আল-ফাতিহা) আছেন। শেষ সূরায় (১১৪ · আন-নাস) যেতে চান?'
                : 'You are at the beginning of the Noble Quran (Surah 1 · Al-Fatihah). Jump to Surah 114 · An-Nas?'}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmWrapTarget(null)}
              className="min-h-[38px] px-3 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 text-[#315452] dark:text-[#B9D3CE] font-medium cursor-pointer"
            >
              {isBn ? 'এখানে থাকুন' : 'Stay Here'}
            </button>
            <button
              type="button"
              onClick={() => {
                const target = confirmWrapTarget === 'start' ? 1 : 114;
                setConfirmWrapTarget(null);
                onNavigateSurah(target);
              }}
              className="min-h-[38px] px-3.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white font-semibold cursor-pointer"
            >
              {confirmWrapTarget === 'start'
                ? isBn
                  ? 'আল-ফাতিহায় যান'
                  : 'Go to Al-Fatihah'
                : isBn
                  ? 'আন-নাসে যান'
                  : 'Go to An-Nas'}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}

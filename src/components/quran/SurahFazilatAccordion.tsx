import React, { useEffect, useId, useState } from 'react';
import { BookOpenCheck, ChevronDown } from 'lucide-react';
import { getSurahVirtue } from '../../data/surahVirtues';
import type { AppLanguage, SurahMeta } from '../../types/noor';

interface SurahFazilatAccordionProps {
  meta: SurahMeta;
  language?: AppLanguage;
  compact?: boolean;
}

/**
 * Subtle, collapsed-by-default accordion directly below SurahHeaderCard
 * displaying authentic Surah virtues ("Surah Fazilat" / "সূরার ফজিলত")
 * with supporting Quran/Hadith references, clearly separated from verses.
 */
export function SurahFazilatAccordion({
  meta,
  language = 'en',
  compact = false,
}: SurahFazilatAccordionProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const virtue = getSurahVirtue(meta.number);

  // Reset to collapsed whenever the user navigates to another Surah
  useEffect(() => {
    setExpanded(false);
  }, [meta.number]);

  const titleLabel =
    language === 'bn'
      ? 'সূরার ফজিলত'
      : language === 'ar'
        ? 'فضائل السورة'
        : 'Surah Fazilat';

  const secondaryLabel =
    language === 'bn'
      ? 'Surah Fazilat'
      : language === 'ar'
        ? 'Virtues & Context'
        : 'সূরার ফজিলত';

  const noSpecificVirtueHeading =
    language === 'bn'
      ? 'এই সূরার জন্য সহীহ হাদিসে নির্দিষ্ট কোনো আলাদা ফজিলত প্রমাণিত নয়। সংক্ষিপ্ত প্রেক্ষাপট:'
      : language === 'ar'
        ? 'لم يثبت فضل خاص في حديث صحيح لهذه السورة. نبذة موجزة:'
        : 'No specific authentic virtue has been established in Sahih Hadith for this Surah. Brief context:';

  const summaryText =
    language === 'bn'
      ? virtue.summaryBn
      : language === 'ar'
        ? virtue.summaryAr ?? virtue.summaryEn
        : virtue.summaryEn;

  const sourceLabel =
    language === 'bn' ? 'সূত্র:' : language === 'ar' ? 'المصدر:' : 'Reference:';

  return (
    <div
      className={`rounded-xl border border-[#0F5C56]/12 dark:border-[#6CBDB4]/14 bg-[#F5F0E4]/85 dark:bg-[#12242B]/85 overflow-hidden transition-colors ${
        compact ? 'mt-2' : ''
      }`}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#0F5C56]/5 dark:hover:bg-[#6CBDB4]/6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572] ${
          compact ? 'min-h-[40px] px-3.5 py-2' : 'min-h-[44px] px-4 py-2.5'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <BookOpenCheck className="h-3.5 w-3.5 shrink-0 text-[#9A7B3A] dark:text-[#D4B572]" />
          <span
            className={`text-xs font-semibold text-[#163533] dark:text-[#E5ECE9] whitespace-nowrap ${
              language === 'bn' ? 'font-bengali text-[13px]' : ''
            }`}
          >
            {titleLabel}
          </span>
          <span
            aria-hidden="true"
            className="text-[11px] text-[#55706D] dark:text-[#93AEAA] truncate"
          >
            ·{' '}
            <span className={language === 'en' ? 'font-bengali' : ''}>
              {secondaryLabel}
            </span>
          </span>
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#0F5C56]/80 dark:text-[#D4B572]/85 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div
          id={panelId}
          role="region"
          aria-label={`${titleLabel} — ${meta.nameEnglish}`}
          className={`border-t border-[#0F5C56]/10 dark:border-[#6CBDB4]/12 space-y-2.5 ${
            compact ? 'px-3.5 py-3 text-xs' : 'px-4 py-3.5 text-[13px]'
          } leading-relaxed text-[#223937] dark:text-[#D0DDD9]`}
        >
          {!virtue.hasSpecificAuthenticVirtue && (
            <p
              className={`text-[12px] font-medium text-[#8C6423] dark:text-[#E0C17F] ${
                language === 'bn' ? 'font-bengali' : ''
              }`}
            >
              {noSpecificVirtueHeading}
            </p>
          )}

          <p className={language === 'bn' ? 'font-bengali text-[14px] leading-[1.75]' : ''}>
            {summaryText}
          </p>

          {language !== 'bn' && (
            <p className="font-bengali text-[13.5px] leading-[1.75] text-[#32514E] dark:text-[#AEC5C0]">
              {virtue.summaryBn}
            </p>
          )}

          {virtue.reference && (
            <p className="pt-1.5 border-t border-[#0F5C56]/8 dark:border-[#6CBDB4]/10 text-[11.5px] font-medium text-[#0F5C56] dark:text-[#82C9BF]">
              <span className="opacity-80">{sourceLabel} </span>
              <span>{virtue.reference}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

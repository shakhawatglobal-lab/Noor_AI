import React from 'react';
import { CheckCircle2, Type } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { ArabicDisplayStyle } from '../../types/noor';

interface ArabicStyleSelectorProps {
  compact?: boolean;
}

const SAMPLE_AYAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ۝ قُلْ هُوَ ٱللَّهُ أَحَدٌ';

export function ArabicStyleSelector({ compact = false }: ArabicStyleSelectorProps) {
  const { preferences, updatePreferences } = useNoor();
  const activeStyle: ArabicDisplayStyle =
    preferences.arabicStyle === 'standard' ? 'standard' : 'nurani';
  const lang = preferences.language;

  const options: Array<{
    id: ArabicDisplayStyle;
    title: string;
    titleBn: string;
    badge: string;
    description: string;
    descriptionBn: string;
    previewClass: string;
  }> = [
    {
      id: 'nurani',
      title: 'Nurani Quran Style',
      titleBn: 'নূরানী কুরআন স্টাইল',
      badge: 'Traditional Naskh · Scheherazade',
      description:
        'Traditional South Asian / Nurani Quran script feel with clear harakat and classical calligraphic letterforms.',
      descriptionBn:
        'স্পষ্ট হরকত ও ঐতিহ্যবাহী নূরানী-নসখ লিপিশৈলী (বাংলাদেশ ও উপমহাদেশীয় পাঠকদের কাছে পরিচিত)।',
      previewClass: 'font-arabic-preview-nurani',
    },
    {
      id: 'standard',
      title: 'Standard Arabic Style',
      titleBn: 'স্ট্যান্ডার্ড আরবি স্টাইল',
      badge: 'Modern Arab Print · IBM Plex Arabic',
      description:
        'Clean modern Arabic typography widely used in contemporary Arab-world Mushafs and publications.',
      descriptionBn:
        'আধুনিক আরব বিশ্বের বই ও ডিজিটাল মুসহাফে ব্যবহৃত পরিচ্ছন্ন আধুনিক আরবি ফন্ট।',
      previewClass: 'font-arabic-preview-standard',
    },
  ];

  if (compact) {
    return (
      <div
        role="radiogroup"
        aria-label="Arabic display script style"
        className="inline-flex flex-wrap max-w-full items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/45 dark:border-sky-400/20"
      >
        {options.map((opt) => {
          const selected = activeStyle === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => void updatePreferences({ arabicStyle: opt.id })}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight cursor-pointer transition-all flex items-center gap-1.5 ${
                selected
                  ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
              }`}
            >
              <Type className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === 'bn' ? opt.titleBn : opt.title}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        role="radiogroup"
        aria-label="Arabic display style"
      >
        {options.map((opt) => {
          const selected = activeStyle === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => void updatePreferences({ arabicStyle: opt.id })}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                selected
                  ? 'border-sky-500 bg-sky-500/10 dark:border-sky-400 dark:bg-[#132952] shadow-[0_0_24px_-10px_rgba(14,165,233,0.45)]'
                  : 'border-sky-300/45 dark:border-sky-400/20 bg-white/85 dark:bg-[#09152B]/85 hover:border-sky-400/60'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {lang === 'bn' ? opt.titleBn : opt.title}
                    </p>
                    <p className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      {opt.badge}
                    </p>
                  </div>
                  {selected && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 dark:text-sky-300 shrink-0" />
                  )}
                </div>

                <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                  {lang === 'bn' ? opt.descriptionBn : opt.description}
                </p>
              </div>

              <div className="rounded-xl border border-sky-300/40 dark:border-sky-400/20 bg-sky-50/60 dark:bg-[#071022] px-3.5 py-2.5">
                <p
                  dir="rtl"
                  className={`${opt.previewClass} text-xl sm:text-2xl text-right text-[#0C1E38] dark:text-[#F0F7FF]`}
                >
                  {SAMPLE_AYAH}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

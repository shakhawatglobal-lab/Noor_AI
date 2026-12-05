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
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-teal-500/10 dark:bg-[#081C23] border border-teal-500/20 dark:border-cyan-500/25"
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
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-all whitespace-nowrap flex items-center gap-1.5 ${
                selected
                  ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white shadow-sm'
                  : 'text-[#436468] dark:text-[#8FB4B8] hover:text-[#071A1E] dark:hover:text-cyan-100'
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Arabic display style">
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
                  ? 'border-cyan-500 bg-cyan-500/10 dark:border-cyan-400 dark:bg-cyan-500/12 shadow-[0_0_24px_-10px_rgba(34,211,238,0.45)]'
                  : 'border-teal-500/20 dark:border-cyan-500/20 bg-white/80 dark:bg-[#06151B]/80 hover:border-cyan-400/50'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                      {lang === 'bn' ? opt.titleBn : opt.title}
                    </p>
                    <p className="text-[11px] font-medium text-teal-700 dark:text-cyan-300">
                      {opt.badge}
                    </p>
                  </div>
                  {selected && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 dark:text-cyan-300 shrink-0" />
                  )}
                </div>

                <p className="text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
                  {lang === 'bn' ? opt.descriptionBn : opt.description}
                </p>
              </div>

              <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 bg-teal-50/60 dark:bg-[#040E13] px-3.5 py-2.5">
                <p
                  dir="rtl"
                  className={`${opt.previewClass} text-xl sm:text-2xl text-right text-[#071A1E] dark:text-cyan-50`}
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

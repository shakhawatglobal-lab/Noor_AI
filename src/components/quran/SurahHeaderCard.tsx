import React from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import type { SurahMeta } from '../../types/noor';

interface SurahHeaderCardProps {
  meta: SurahMeta;
  language?: 'en' | 'bn' | 'ar';
  isSurahOfflineSaved?: boolean;
  /** Optional audio playback button (shown when Surah verses are loaded) */
  canPlayAudio?: boolean;
  isAudioPlaying?: boolean;
  isAudioLoading?: boolean;
  playLabel?: string;
  onPlayClick?: () => void;
  compact?: boolean;
}

/**
 * Compact, serene Islamic manuscript Surah header prioritizing Arabic calligraphy,
 * English transliteration, Surah number, verified revelation classification,
 * and Ayah count without bulky banners or excessive decorative art.
 */
export function SurahHeaderCard({
  meta,
  language = 'en',
  isSurahOfflineSaved = false,
  canPlayAudio = false,
  isAudioPlaying = false,
  isAudioLoading = false,
  playLabel = 'Play Surah',
  onPlayClick,
  compact = false,
}: SurahHeaderCardProps) {
  const revelationLabel =
    language === 'bn'
      ? meta.revelationType === 'Meccan'
        ? 'মাক্কী'
        : 'মাদানী'
      : language === 'ar'
        ? meta.revelationType === 'Meccan'
          ? 'مكية'
          : 'مدنية'
        : meta.revelationType;

  const ayahLabel =
    language === 'bn'
      ? `${meta.ayahCount} আয়াত`
      : language === 'ar'
        ? `${meta.ayahCount} آيات`
        : `${meta.ayahCount} Ayahs`;

  const juzLabel =
    language === 'bn'
      ? `পারা ${meta.juzStart}`
      : language === 'ar'
        ? `الجزء ${meta.juzStart}`
        : `Juz ${meta.juzStart}`;

  return (
    <header
      aria-label={`Surah ${meta.number}: ${meta.nameEnglish}`}
      className="relative overflow-hidden rounded-2xl border border-[#0F5C56]/12 dark:border-[#D4B572]/18 bg-[#FCF9F1] dark:bg-[#102026]"
    >
      {/* Restrained hairline gold top ornament */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#B5944E]/45 dark:via-[#D4B572]/40 to-transparent"
      />

      <div
        className={`flex items-center justify-between gap-4 ${
          compact ? 'px-4 py-3 sm:px-5 sm:py-3.5' : 'px-4 py-3.5 sm:px-6 sm:py-4'
        }`}
      >
        {/* Left: Surah Number, English Name, Meaning, Metadata & Play Control */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono-num text-[12px] font-semibold text-[#9A7B3A] dark:text-[#D4B572] tabular-nums">
              {String(meta.number).padStart(2, '0')}
            </span>
            <h1 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-[#0D2624] dark:text-[#F2EDE2] leading-tight truncate">
              {meta.nameEnglish}
            </h1>
          </div>

          <p className="text-xs sm:text-[13px] font-medium text-[#365754] dark:text-[#A9C2BD] truncate">
            <span>{meta.meaningEnglish}</span>
            <span aria-hidden="true" className="mx-1.5 opacity-45">
              ·
            </span>
            <span className="font-bengali">সূরা {meta.nameBengali}</span>
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
            <p className="text-[11px] sm:text-xs text-[#4F6B68] dark:text-[#93AEAA] tabular-nums">
              <span className={language === 'bn' ? 'font-bengali' : ''}>{revelationLabel}</span>
              <span aria-hidden="true" className="mx-1.5 opacity-45">
                ·
              </span>
              <span className={language === 'bn' ? 'font-bengali' : ''}>{ayahLabel}</span>
              <span aria-hidden="true" className="mx-1.5 opacity-45">
                ·
              </span>
              <span className={language === 'bn' ? 'font-bengali' : ''}>{juzLabel}</span>
              {isSurahOfflineSaved && (
                <>
                  <span aria-hidden="true" className="mx-1.5 opacity-45">
                    ·
                  </span>
                  <span className="text-[#0F5C56] dark:text-[#7AC6BC] font-medium">
                    Offline
                  </span>
                </>
              )}
            </p>

            {canPlayAudio && onPlayClick && (
              <button
                type="button"
                onClick={onPlayClick}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C56] hover:bg-[#0B4A45] dark:bg-[#1E6B64] dark:hover:bg-[#247D75] px-3.5 text-xs font-semibold text-[#FCF9F1] cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5944E]"
              >
                {isAudioLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isAudioPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{playLabel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Dignified Arabic Surah Name Calligraphy */}
        <div className="shrink-0 text-right pl-2">
          <p
            dir="rtl"
            lang="ar"
            className={`font-arabic leading-[1.35] text-[#0E3F3B] dark:text-[#E6C987] select-text ${
              compact ? 'text-2xl sm:text-[30px]' : 'text-[28px] sm:text-[34px] md:text-[38px]'
            }`}
          >
            {meta.nameArabic}
          </p>
        </div>
      </div>

      {/* Restrained hairline gold bottom accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#0F5C56]/14 dark:via-[#6CBDB4]/15 to-transparent"
      />
    </header>
  );
}

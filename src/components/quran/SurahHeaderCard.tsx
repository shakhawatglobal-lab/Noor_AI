import React from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import type { SurahMeta } from '../../types/noor';
import { SurahHeritageArt } from './SurahHeritageArt';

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
 * Compact warm-ivory Surah header card keeping typography and reading metadata
 * as the primary focus, paired with a small monochrome mosque ink accent on
 * the right across both mobile and desktop (~20–26% card width).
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
  return (
    <header
      aria-label={`Surah ${meta.number}: ${meta.nameEnglish}`}
      className="relative overflow-hidden rounded-2xl border border-emerald-900/10 dark:border-emerald-300/14 bg-[#FCFBF7] dark:bg-[#0B1B20] shadow-[0_6px_22px_-16px_rgba(6,41,37,0.18)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/30 to-transparent"
      />

      <div
        className={`flex items-center justify-between gap-3 sm:gap-5 ${
          compact ? 'px-4 py-3 sm:px-5 sm:py-3.5' : 'px-4 py-3.5 sm:px-6 sm:py-4'
        }`}
      >
        {/* Primary: Surah Title, Arabic Name, Metadata & Play Action */}
        <div className="min-w-0 flex-1 space-y-1.5 text-left">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="font-mono-num text-[11px] font-semibold tracking-wider uppercase text-emerald-800/80 dark:text-emerald-300/85">
              Surah {meta.number}
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-emerald-950 dark:text-[#ECF6F4] leading-tight">
              {meta.nameEnglish}
            </h1>
            <span
              dir="rtl"
              className="font-arabic text-xl sm:text-2xl text-emerald-900/90 dark:text-amber-200 leading-none"
            >
              {meta.nameArabic}
            </span>
          </div>

          <p className="text-xs sm:text-sm font-medium text-[#315452] dark:text-[#A9C9C4] truncate">
            {meta.meaningEnglish}
            <span aria-hidden="true" className="mx-1.5 opacity-45">
              ·
            </span>
            <span className="font-bengali">সূরা {meta.nameBengali}</span>
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
            <p className="text-[11px] sm:text-xs text-[#526D6B] dark:text-[#8FB0AC]">
              {meta.revelationType} · {meta.ayahCount} Ayahs · Juz {meta.juzStart}
              {isSurahOfflineSaved ? ' · Offline' : ''}
            </p>

            {canPlayAudio && onPlayClick && (
              <button
                type="button"
                onClick={onPlayClick}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3 text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap"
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

        {/* Subtle Small Ink Architectural Accent (~20–26% width on mobile & desktop) */}
        <SurahHeritageArt meta={meta} language={language} compact={compact} />
      </div>
    </header>
  );
}

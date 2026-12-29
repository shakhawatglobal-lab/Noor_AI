import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  HardDriveDownload,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { SURAHS_META } from '../../data/surahs';
import type { TranslationBundle } from '../../i18n/translations';
import type {
  AppLanguage,
  AyahItem,
  FontScale,
  MushafTranslationMode,
  ReadingProgress,
  SurahDetail,
  SurahMeta,
  UserPreferences,
} from '../../types/noor';
import { ArabicStyleSelector } from '../settings/ArabicStyleSelector';
import { SurahBottomNav } from './SurahBottomNav';
import { SurahFazilatAccordion } from './SurahFazilatAccordion';
import { SurahHeaderCard } from './SurahHeaderCard';

interface MushafSurahViewProps {
  meta: SurahMeta;
  surahDetail: SurahDetail | null;
  loadingSurah: boolean;
  surahError: string | null;
  onRetryLoad: () => void;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  readingProgress: ReadingProgress;
  updateReadingProgress: (progress: ReadingProgress) => Promise<void>;
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (item: {
    id: string;
    type: 'ayah';
    title: string;
    subtitle: string;
    arabic?: string;
    translation?: string;
    reference?: string;
    createdAt: string;
  }) => Promise<void>;
  playingAyahNumber: number | null;
  loadingAyahNumber: number | null;
  isAudioPlaying: boolean;
  onPlayAyah: (ayah: AyahItem) => Promise<void>;
  onSelectSurah: (surahNumber: number) => void;
  isSurahOfflineSaved: boolean;
  isAudioOfflineSaved: boolean;
  savingTextOffline: boolean;
  onSaveTextOffline: (surahNumber: number) => Promise<void>;
  audioCacheProgress: { done: number; total: number } | null;
  onDownloadSurahAudio: () => Promise<void>;
  loadedFromCache: boolean;
  isOnline: boolean;
  offlineNotice: string | null;
  audioError: string | null;
  jumpAyah: string;
  onJumpAyahChange: (val: string) => void;
  onJumpToAyah: (e: React.FormEvent) => void;
  highlightedAyahNumber?: number | null;
  t: TranslationBundle;
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

function toArabicIndicDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit);
}

function QuranicAyahMarker({
  ayahNumber,
  size,
  highlighted,
}: {
  ayahNumber: number;
  size: FontScale;
  highlighted?: boolean;
}) {
  const numText = toArabicIndicDigits(ayahNumber);
  const digits = String(ayahNumber).length;
  const boxSizeClass =
    size === 'xl'
      ? 'h-9 w-9 text-[13px]'
      : size === 'lg'
        ? 'h-8 w-8 text-[12px]'
        : size === 'md'
          ? 'h-7 w-7 text-[11px]'
          : 'h-6 w-6 text-[10px]';

  return (
    <span
      className={`relative inline-flex items-center justify-center align-middle mx-1.5 select-none ${boxSizeClass}`}
      aria-label={`Verse ${ayahNumber}`}
    >
      <svg
        viewBox="0 0 40 40"
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full ${
          highlighted
            ? 'text-emerald-600 dark:text-sky-300'
            : 'text-amber-600/85 dark:text-amber-400/85'
        }`}
        fill="none"
      >
        <path
          d="M20 2.5 L24 7 L30.5 6.5 L31.5 13 L37 16 L34.5 20 L37 24 L31.5 27 L30.5 33.5 L24 33 L20 37.5 L16 33 L9.5 33.5 L8.5 27 L3 24 L5.5 20 L3 16 L8.5 13 L9.5 6.5 L16 7 Z"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="currentColor"
          fillOpacity="0.08"
        />
        <circle cx="20" cy="20" r="11.5" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span
        dir="rtl"
        className={`relative z-10 font-arabic font-bold leading-none ${
          digits >= 3 ? 'scale-90' : ''
        } ${
          highlighted
            ? 'text-emerald-800 dark:text-sky-100'
            : 'text-[#0C1E38] dark:text-[#F0F7FF]'
        }`}
      >
        {numText}
      </span>
    </span>
  );
}

export function MushafSurahView({
  meta,
  surahDetail,
  loadingSurah,
  surahError,
  onRetryLoad,
  preferences,
  updatePreferences,
  readingProgress,
  updateReadingProgress,
  isBookmarked,
  toggleBookmark,
  playingAyahNumber,
  loadingAyahNumber,
  isAudioPlaying,
  onPlayAyah,
  onSelectSurah,
  isSurahOfflineSaved,
  isAudioOfflineSaved,
  savingTextOffline,
  onSaveTextOffline,
  audioCacheProgress,
  onDownloadSurahAudio,
  loadedFromCache,
  isOnline,
  offlineNotice,
  audioError,
  jumpAyah,
  onJumpAyahChange,
  onJumpToAyah,
  highlightedAyahNumber = null,
  t,
}: MushafSurahViewProps) {
  const lang: AppLanguage = preferences.language;
  const translationMode: MushafTranslationMode = preferences.mushafTranslationMode ?? 'bn';
  const [selectedPureAyahNum, setSelectedPureAyahNum] = useState<number | null>(null);
  const [showMushafControls, setShowMushafControls] = useState(false);

  const isBengaliVisible = translationMode === 'bn' || translationMode === 'both';
  const isEnglishVisible = translationMode === 'en' || translationMode === 'both';
  const isPureArabic = translationMode === 'none';

  const arabicTextClass =
    preferences.quranArabicSize === 'xl'
      ? 'text-[30px] sm:text-[38px] leading-[2.35] sm:leading-[2.45]'
      : preferences.quranArabicSize === 'lg'
        ? 'text-[26px] sm:text-[32px] leading-[2.3] sm:leading-[2.4]'
        : preferences.quranArabicSize === 'md'
          ? 'text-[22px] sm:text-[26px] leading-[2.2] sm:leading-[2.3]'
          : 'text-[19px] sm:text-[22px] leading-[2.15] sm:leading-[2.2]';

  const bengaliTextClass =
    preferences.quranBengaliSize === 'lg'
      ? 'text-base sm:text-lg leading-relaxed'
      : preferences.quranBengaliSize === 'sm'
        ? 'text-sm leading-relaxed'
        : 'text-[15px] leading-relaxed';

  const englishTextClass =
    preferences.quranEnglishSize === 'lg'
      ? 'text-base sm:text-lg leading-relaxed'
      : preferences.quranEnglishSize === 'sm'
        ? 'text-sm leading-relaxed'
        : 'text-[15px] leading-relaxed';

  const translationOptions: Array<{
    id: MushafTranslationMode;
    label: string;
    labelBn: string;
  }> = [
    { id: 'bn', label: 'Bangla', labelBn: 'বাংলা' },
    { id: 'en', label: 'English', labelBn: 'English' },
    { id: 'both', label: 'Both', labelBn: 'উভয়' },
    { id: 'none', label: 'Arabic Only', labelBn: 'শুধু আরবি' },
  ];

  const fontSizeOptions: Array<{ id: FontScale; label: string }> = [
    { id: 'sm', label: 'S' },
    { id: 'md', label: 'M' },
    { id: 'lg', label: 'L' },
    { id: 'xl', label: 'XL' },
  ];

  const handleMarkAyahRead = (ayah: AyahItem) => {
    void updateReadingProgress({
      surahNumber: meta.number,
      ayahNumber: ayah.numberInSurah,
      surahNameEnglish: meta.nameEnglish,
      surahNameArabic: meta.nameArabic,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleAyahBookmark = (ayah: AyahItem) => {
    const bookmarkId = `ayah-${meta.number}-${ayah.numberInSurah}`;
    void toggleBookmark({
      id: bookmarkId,
      type: 'ayah',
      title: `${meta.nameEnglish} ${meta.number}:${ayah.numberInSurah}`,
      subtitle: `Surah ${meta.nameArabic}`,
      arabic: ayah.arabic,
      translation: `${ayah.bengali}\n${ayah.english}`,
      reference: `${meta.nameEnglish} (${meta.number}:${ayah.numberInSurah})`,
      createdAt: new Date().toISOString(),
    });
  };

  // Determine active pure-Arabic selected Ayah (explicit tap -> currently playing -> saved progress -> first ayah)
  const focusedPureAyah: AyahItem | null =
    surahDetail && surahDetail.ayahs.length > 0
      ? (selectedPureAyahNum !== null
          ? surahDetail.ayahs.find((a) => a.numberInSurah === selectedPureAyahNum)
          : undefined) ??
        (playingAyahNumber !== null
          ? surahDetail.ayahs.find((a) => a.number === playingAyahNumber)
          : undefined) ??
        (readingProgress.surahNumber === meta.number
          ? surahDetail.ayahs.find((a) => a.numberInSurah === readingProgress.ayahNumber)
          : undefined) ??
        surahDetail.ayahs[0]
      : null;

  return (
    <div className="space-y-4">
      {/* Minimal Mushaf Bar with Collapsible Controls */}
      <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-400/20 bg-[#FCFBF7] dark:bg-[#0A1724] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Surah Switcher */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              aria-label="Select Surah"
              value={meta.number}
              onChange={(e) => onSelectSurah(Number(e.target.value))}
              className="min-h-[42px] max-w-[240px] rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-3 text-xs sm:text-sm font-semibold text-[#0C2022] dark:text-[#F0F7F5] cursor-pointer"
            >
              {SURAHS_META.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameEnglish} ({s.nameArabic})
                </option>
              ))}
            </select>

            {isSurahOfflineSaved && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                title={t.quran.offlineReady}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.quran.offlineReady}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {surahDetail && surahDetail.ayahs.length > 0 && (() => {
              const activeHeaderAyah =
                (playingAyahNumber !== null
                  ? surahDetail.ayahs.find((a) => a.number === playingAyahNumber)
                  : undefined) ?? surahDetail.ayahs[0];
              const isHeaderLoading = loadingAyahNumber !== null;
              return (
                <button
                  type="button"
                  onClick={() => void onPlayAyah(activeHeaderAyah)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 text-xs font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap"
                >
                  {isHeaderLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isAudioPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                  <span>
                    {isAudioPlaying
                      ? t.quran.pauseAudio
                      : playingAyahNumber !== null
                        ? 'Resume'
                        : lang === 'bn'
                          ? 'শুনুন'
                          : 'Listen'}
                  </span>
                </button>
              );
            })()}

            <button
              type="button"
              aria-expanded={showMushafControls}
              onClick={() => setShowMushafControls((v) => !v)}
              className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer transition-colors ${
                showMushafControls
                  ? 'border-emerald-600/40 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                  : 'border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] text-[#2B4647] dark:text-[#CBE2DF]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'বিকল্প' : 'Options'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Secondary Controls */}
        {showMushafControls && (
          <div className="pt-3 border-t border-emerald-900/10 dark:border-emerald-400/15 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {!isSurahOfflineSaved && (
                <button
                  type="button"
                  disabled={savingTextOffline}
                  onClick={() => void onSaveTextOffline(meta.number)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <HardDriveDownload className="h-3.5 w-3.5" />
                  <span>
                    {savingTextOffline ? t.quran.savingOffline : t.quran.saveOffline}
                  </span>
                </button>
              )}

              {surahDetail && (
                <button
                  type="button"
                  disabled={Boolean(audioCacheProgress)}
                  onClick={() => void onDownloadSurahAudio()}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-3 py-1.5 text-xs font-semibold text-[#1E3B3C] dark:text-[#CBE2DF] hover:border-emerald-500/50 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {audioCacheProgress
                      ? `${audioCacheProgress.done}/${audioCacheProgress.total}`
                      : isAudioOfflineSaved
                        ? t.quran.audioCached
                        : t.quran.downloadAudio}
                  </span>
                </button>
              )}

              <form onSubmit={onJumpToAyah} className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={meta.ayahCount}
                  value={jumpAyah}
                  onChange={(e) => onJumpAyahChange(e.target.value)}
                  placeholder={`Ayah 1–${meta.ayahCount}`}
                  aria-label="Jump to Ayah number"
                  className="w-24 sm:w-28 min-h-[40px] rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-2.5 text-xs font-mono-num text-[#0C2022] dark:text-[#F0F7F5]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Go
                </button>
              </form>
            </div>

            <div className="pt-2.5 border-t border-emerald-900/8 dark:border-emerald-400/10 flex flex-wrap items-center justify-between gap-3">
          {/* Translation Options: Bangla only, English only, Both, or Arabic Only */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
              {lang === 'bn' ? 'অনুবাদ:' : 'Translation:'}
            </span>
            <div
              role="radiogroup"
              aria-label="Mushaf translation display"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-200/80 dark:border-sky-400/20"
            >
              {translationOptions.map((opt) => {
                const selected = translationMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => void updatePreferences({ mushafTranslationMode: opt.id })}
                    className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? opt.labelBn : opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Arabic Font Size & Script Style */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="radiogroup"
              aria-label="Arabic font size"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-200/80 dark:border-sky-400/20"
            >
              <span className="px-2 text-[11px] font-semibold text-[#496584] dark:text-[#98B4D4]">
                {lang === 'bn' ? 'আকার' : 'Arabic'}
              </span>
              {fontSizeOptions.map((opt) => {
                const active = preferences.quranArabicSize === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`Arabic font size ${opt.label}`}
                    onClick={() => void updatePreferences({ quranArabicSize: opt.id })}
                    className={`min-h-[34px] min-w-[34px] px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-white dark:bg-[#18315A] text-sky-700 dark:text-sky-300 shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <ArabicStyleSelector compact />
          </div>
        </div>
          </div>
        )}

        {(loadedFromCache && !isOnline) || offlineNotice || audioError ? (
          <div className="space-y-1">
            {loadedFromCache && !isOnline && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <WifiOff className="h-3.5 w-3.5" />
                Reading from local offline storage
              </p>
            )}
            {offlineNotice && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {offlineNotice}
              </p>
            )}
            {audioError && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                {audioError}
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Loading / Error States */}
      {loadingSurah && (
        <div className="noor-card p-8 text-center text-sm text-[#496584] dark:text-[#98B4D4]">
          Loading verified Mushaf Arabic &amp; translation text...
        </div>
      )}

      {surahError && (
        <div className="noor-card p-6 text-center space-y-3">
          <p className="text-sm text-rose-700 dark:text-rose-300">{surahError}</p>
          <button
            type="button"
            onClick={onRetryLoad}
            className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
          >
            Retry Loading Surah
          </button>
        </div>
      )}

      {/* Single Continuous Mushaf Manuscript Surface */}
      {!loadingSurah && !surahError && surahDetail && (
        <article
          aria-label={`Mushaf reading surface for Surah ${meta.nameEnglish}`}
          className="rounded-3xl border border-amber-800/15 dark:border-sky-400/20 bg-[#FCFBF6] dark:bg-[#091529] shadow-[0_18px_48px_-26px_rgba(12,30,56,0.22)] dark:shadow-[0_24px_56px_-22px_rgba(2,6,23,0.9)] overflow-hidden"
        >
          {/* Warm-Ivory Heritage Ink Surah Banner Header */}
          <div className="p-3 sm:p-4 border-b border-emerald-900/10 dark:border-emerald-400/12 bg-[#F6F3EB]/60 dark:bg-[#071319]/70">
            <SurahHeaderCard
              meta={meta}
              language={lang}
              isSurahOfflineSaved={isSurahOfflineSaved}
              compact
            />
            <SurahFazilatAccordion meta={meta} language={lang} compact />
          </div>

          <div className="px-4 sm:px-8 md:px-12 py-6 sm:py-8 mx-auto max-w-4xl">
            {/* Bismillah Header (omitted cleanly for Surah 1 Al-Fatihah and Surah 9 At-Tawbah) */}
            {meta.number !== 1 && meta.number !== 9 && (
              <div className="pb-6 mb-6 border-b border-amber-900/10 dark:border-sky-400/12 text-center">
                <p
                  dir="rtl"
                  className="font-arabic text-2xl sm:text-3xl text-emerald-800 dark:text-sky-200 leading-relaxed"
                >
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </p>
                {!isPureArabic && (
                  <p className="mt-1 text-xs text-[#5C7896] dark:text-[#86A4C4]">
                    {isBengaliVisible
                      ? 'পরম করুণাময় অতি দয়ালু আল্লাহর নামে।'
                      : 'In the name of Allah, the Entirely Merciful, the Especially Merciful.'}
                  </p>
                )}
              </div>
            )}

            {/* Layout 1: Pure Continuous Arabic Mushaf Text Flow */}
            {isPureArabic ? (
              <div className="space-y-6">
                <div
                  dir="rtl"
                  className={`font-arabic ${arabicTextClass} text-right sm:text-justify text-[#0C1E38] dark:text-[#F0F7FF] select-text`}
                >
                  {surahDetail.ayahs.map((ayah) => {
                    const isPlayingThis =
                      playingAyahNumber === ayah.number && isAudioPlaying;
                    const isSavedProgress =
                      readingProgress.surahNumber === meta.number &&
                      readingProgress.ayahNumber === ayah.numberInSurah;
                    const isFocused =
                      focusedPureAyah?.numberInSurah === ayah.numberInSurah;
                    const isAyatHighlighted =
                      highlightedAyahNumber === ayah.numberInSurah;

                    return (
                      <span
                        key={ayah.number}
                        id={`mushaf-ayah-${ayah.numberInSurah}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedPureAyahNum(ayah.numberInSurah)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPureAyahNum(ayah.numberInSurah);
                          }
                        }}
                        className={`inline rounded-lg px-1 transition-all duration-500 cursor-pointer ${
                          isAyatHighlighted
                            ? 'bg-emerald-500/20 dark:bg-[#D4B572]/25 ring-2 ring-emerald-500/55 dark:ring-[#D4B572]/60'
                            : isPlayingThis
                              ? 'bg-sky-500/15 dark:bg-sky-400/20 text-[#071830] dark:text-white'
                              : isSavedProgress
                                ? 'bg-emerald-500/12 dark:bg-emerald-400/18'
                                : isFocused
                                  ? 'bg-amber-500/10 dark:bg-sky-500/12'
                                  : 'hover:bg-amber-500/8 dark:hover:bg-sky-400/10'
                        }`}
                      >
                        {ayah.arabic}
                        <QuranicAyahMarker
                          ayahNumber={ayah.numberInSurah}
                          size={preferences.quranArabicSize}
                          highlighted={isAyatHighlighted || isPlayingThis || isSavedProgress}
                        />
                      </span>
                    );
                  })}
                </div>

                {/* Contextual Action Strip for Tapped / Active Ayah in Arabic-Only Mushaf View */}
                {focusedPureAyah && (() => {
                  const isPlayingThis =
                    playingAyahNumber === focusedPureAyah.number && isAudioPlaying;
                  const isLoadingThis =
                    loadingAyahNumber === focusedPureAyah.number && !isPlayingThis;
                  const isCurrentProgress =
                    readingProgress.surahNumber === meta.number &&
                    readingProgress.ayahNumber === focusedPureAyah.numberInSurah;
                  const bookmarked = isBookmarked(
                    `ayah-${meta.number}-${focusedPureAyah.numberInSurah}`
                  );

                  return (
                    <div className="sticky bottom-[76px] lg:bottom-4 z-20 rounded-2xl border border-sky-200/90 dark:border-sky-400/30 bg-white/95 dark:bg-[#0D1E3A]/95 backdrop-blur-md px-3.5 py-2.5 shadow-[0_12px_32px_-12px_rgba(12,30,56,0.28)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="flex items-center gap-2 text-[#496584] dark:text-[#98B4D4]">
                        <span className="font-mono-num font-bold text-emerald-700 dark:text-sky-300">
                          {meta.number}:{focusedPureAyah.numberInSurah}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isCurrentProgress
                            ? lang === 'bn'
                              ? 'সর্বশেষ পঠিত'
                              : 'Last read position'
                            : lang === 'bn'
                              ? 'যেকোনো আয়াতে ট্যাপ করে অডিও বা বুকমার্ক করুন'
                              : 'Tap any verse above to play, mark read, or bookmark'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onPlayAyah(focusedPureAyah)}
                          className="min-h-[40px] px-3 rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isLoadingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isPlayingThis ? (
                            <Pause className="h-3.5 w-3.5 text-sky-500" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          <span>{isPlayingThis ? 'Pause' : 'Play'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleMarkAyahRead(focusedPureAyah)}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            isCurrentProgress
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : 'border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isCurrentProgress ? 'Saved' : 'Mark read'}</span>
                        </button>

                        <button
                          type="button"
                          aria-label="Bookmark Ayah"
                          onClick={() => handleToggleAyahBookmark(focusedPureAyah)}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            bookmarked
                              ? 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                              : 'border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF]'
                          }`}
                        >
                          <Bookmark
                            className={`h-3.5 w-3.5 ${
                              bookmarked ? 'fill-amber-500 text-amber-500' : ''
                            }`}
                          />
                          <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* Layout 2: Continuous Mushaf Sheet with Selected Translation(s) Below Each Verse */
              <div className="divide-y divide-amber-900/10 dark:divide-sky-400/12">
                {surahDetail.ayahs.map((ayah) => {
                  const bookmarkId = `ayah-${meta.number}-${ayah.numberInSurah}`;
                  const bookmarked = isBookmarked(bookmarkId);
                  const isPlayingThis =
                    playingAyahNumber === ayah.number && isAudioPlaying;
                  const isLoadingThis =
                    loadingAyahNumber === ayah.number && !isPlayingThis;
                  const isCurrentProgress =
                    readingProgress.surahNumber === meta.number &&
                    readingProgress.ayahNumber === ayah.numberInSurah;
                  const isAyatHighlighted =
                    highlightedAyahNumber === ayah.numberInSurah;

                  return (
                    <section
                      key={ayah.number}
                      id={`mushaf-ayah-${ayah.numberInSurah}`}
                      className={`py-5 first:pt-1 last:pb-2 rounded-xl transition-all duration-500 ${
                        isAyatHighlighted
                          ? 'bg-emerald-500/[0.10] dark:bg-[#D4B572]/[0.14] ring-2 ring-emerald-500/55 dark:ring-[#D4B572]/60 px-3 -mx-3'
                          : isPlayingThis
                            ? 'bg-sky-500/8 dark:bg-sky-400/12 px-3 -mx-3'
                            : isCurrentProgress
                              ? 'bg-emerald-500/6 dark:bg-emerald-400/8 px-3 -mx-3'
                              : ''
                      }`}
                    >
                      {/* Arabic Verse + Ornate Mushaf End Marker */}
                      <p
                        dir="rtl"
                        className={`font-arabic ${arabicTextClass} text-right text-[#0C1E38] dark:text-[#F0F7FF] select-text`}
                      >
                        {ayah.arabic}
                        <QuranicAyahMarker
                          ayahNumber={ayah.numberInSurah}
                          size={preferences.quranArabicSize}
                          highlighted={isAyatHighlighted || isPlayingThis || isCurrentProgress}
                        />
                      </p>

                      {/* Selected Pronunciation & Translation(s): Arabic -> Bengali pronunciation -> Bengali translation -> English translation */}
                      <div className="mt-3 space-y-2">
                        {preferences.quranShowBengaliTranslit &&
                          ayah.transliterationBengali && (
                            <p
                              dir="ltr"
                              lang="bn"
                              className="font-bengali text-[15px] font-medium leading-[1.8] text-left text-[#185852] dark:text-[#8ED1C6] select-text"
                            >
                              {ayah.transliterationBengali}
                            </p>
                          )}
                        {isBengaliVisible && ayah.bengali && (
                          <p
                            dir="ltr"
                            lang="bn"
                            className={`font-bengali ${bengaliTextClass} text-[#1E3554] dark:text-[#CBE0F5]`}
                          >
                            {ayah.bengali}
                          </p>
                        )}
                        {isEnglishVisible && ayah.english && (
                          <p
                            dir="ltr"
                            lang="en"
                            className={`${englishTextClass} text-[#2C4766] dark:text-[#B9CEE6]`}
                          >
                            {ayah.english}
                          </p>
                        )}
                      </div>

                      {/* Quiet Inline Verse Footer Controls */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-xs font-semibold text-[#5C7896] dark:text-[#86A4C4]">
                          {meta.number}:{ayah.numberInSurah}
                          {isCurrentProgress && (
                            <span className="text-emerald-700 dark:text-emerald-300">
                              {' '}
                              · Last read
                            </span>
                          )}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void onPlayAyah(ayah)}
                            aria-label={
                              isPlayingThis
                                ? 'Pause Ayah'
                                : isLoadingThis
                                  ? 'Loading Ayah recitation'
                                  : 'Play Ayah recitation'
                            }
                            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                          >
                            {isLoadingThis ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : isPlayingThis ? (
                              <Pause className="h-4 w-4 text-sky-500" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMarkAyahRead(ayah)}
                            className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                              isCurrentProgress
                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10'
                                : 'text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300'
                            }`}
                          >
                            {isCurrentProgress ? 'Saved' : 'Mark read'}
                          </button>

                          <button
                            type="button"
                            aria-label="Bookmark Ayah"
                            onClick={() => handleToggleAyahBookmark(ayah)}
                            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-sky-500/10 cursor-pointer"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                bookmarked
                                  ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                                  : 'text-[#5C7896]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Mushaf Surah Navigation Footer */}
          <SurahBottomNav
            currentMeta={meta}
            language={lang}
            onNavigateSurah={onSelectSurah}
          />
        </article>
      )}

      {!loadingSurah && !surahError && surahDetail && (
        <p className="text-center text-xs text-[#5C7896] dark:text-[#86A4C4]">
          {surahDetail.source}
        </p>
      )}
    </div>
  );
}

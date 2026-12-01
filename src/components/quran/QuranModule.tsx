import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { SURAHS_META } from '../../data/surahs';
import { api } from '../../services/api';
import type { AyahItem, SurahDetail, SurahMeta } from '../../types/noor';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SectionHeader,
  SurfaceCard,
} from '../ui/CommonUI';
import { QuranReadingSettingsPanel } from './QuranReadingSettingsPanel';

export function QuranModule() {
  const {
    selectedSurahToOpen,
    readingProgress,
    updateReadingProgress,
    preferences,
    updatePreferences,
    bookmarks,
    toggleBookmark,
    isBookmarked,
  } = useNoor();

  const [activeSurahNumber, setActiveSurahNumber] = useState<number | null>(
    selectedSurahToOpen
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [revelationFilter, setRevelationFilter] = useState<
    'All' | 'Meccan' | 'Medinan' | 'Bookmarks'
  >('All');

  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [surahRetryCount, setSurahRetryCount] = useState(0);
  const [jumpAyah, setJumpAyah] = useState('');
  const [showTafsirPanel, setShowTafsirPanel] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [verseMatches, setVerseMatches] = useState<
    Array<{
      surahNumber: number;
      surahNameEnglish: string;
      numberInSurah: number;
      english: string;
    }>
  >([]);
  const [searchingVerses, setSearchingVerses] = useState(false);

  // Audio playback architecture (verified Mishary Alafasy recitation)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingAyahNumber, setPlayingAyahNumber] = useState<number | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedSurahToOpen) {
      setActiveSurahNumber(selectedSurahToOpen);
    }
  }, [selectedSurahToOpen]);

  // Load verified Surah detail from backend proxy
  useEffect(() => {
    if (!activeSurahNumber) {
      setSurahDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingSurah(true);
    setSurahError(null);
    setPlayingAyahNumber(null);
    setIsAudioPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }

    (async () => {
      try {
        const data = await api.getSurahDetail(activeSurahNumber);
        if (!cancelled) {
          setSurahDetail(data);
        }
      } catch (err) {
        if (!cancelled) {
          setSurahError(
            err instanceof Error ? err.message : 'Unable to fetch Surah text.'
          );
        }
      } finally {
        if (!cancelled) setLoadingSurah(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSurahNumber, surahRetryCount]);

  // Debounced full-text verse search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3 || activeSurahNumber !== null) {
      setVerseMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingVerses(true);
      try {
        const res = await api.searchQuran(q);
        setVerseMatches(res.ayahMatches);
      } catch {
        setVerseMatches([]);
      } finally {
        setSearchingVerses(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, activeSurahNumber]);

  const filteredSurahs = useMemo<SurahMeta[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return SURAHS_META.filter((s) => {
      if (revelationFilter === 'Meccan' && s.revelationType !== 'Meccan') return false;
      if (revelationFilter === 'Medinan' && s.revelationType !== 'Medinan') return false;
      if (!q) return true;
      return (
        s.nameEnglish.toLowerCase().includes(q) ||
        s.meaningEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(searchQuery.trim()) ||
        s.nameBengali.includes(searchQuery.trim()) ||
        String(s.number) === q
      );
    });
  }, [searchQuery, revelationFilter]);

  const ayahBookmarks = useMemo(
    () => bookmarks.filter((b) => b.type === 'ayah'),
    [bookmarks]
  );

  const playAyah = (ayah: AyahItem) => {
    setAudioError(null);
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;

    if (playingAyahNumber === ayah.number && isAudioPlaying) {
      audio.pause();
      setIsAudioPlaying(false);
      return;
    }

    audio.src = ayah.audioUrl;
    audio.onended = () => {
      if (!surahDetail) {
        setIsAudioPlaying(false);
        return;
      }
      const nextIdx =
        surahDetail.ayahs.findIndex((a) => a.number === ayah.number) + 1;
      if (nextIdx < surahDetail.ayahs.length) {
        playAyah(surahDetail.ayahs[nextIdx]);
      } else {
        setIsAudioPlaying(false);
        setPlayingAyahNumber(null);
      }
    };
    audio.onerror = () => {
      setAudioError('Audio stream temporarily unavailable in this environment.');
      setIsAudioPlaying(false);
    };

    void audio
      .play()
      .then(() => {
        setPlayingAyahNumber(ayah.number);
        setIsAudioPlaying(true);
      })
      .catch(() => {
        setAudioError('Unable to start audio playback.');
        setIsAudioPlaying(false);
      });
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
        audioRef.current = null;
      }
    };
  }, []);

  const handleJumpToAyah = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpAyah);
    if (!num || !surahDetail) return;
    const el = document.getElementById(`ayah-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const activeLayerCount = [
    preferences.quranShowArabic,
    preferences.quranShowBengali,
    preferences.quranShowEnglish,
    preferences.quranShowBengaliTranslit,
    preferences.quranShowEnglishTranslit,
  ].filter(Boolean).length;

  const arabicTextSizeClass =
    preferences.quranArabicSize === 'xl'
      ? 'text-3xl sm:text-4xl'
      : preferences.quranArabicSize === 'lg'
        ? 'text-2xl sm:text-3xl'
        : preferences.quranArabicSize === 'md'
          ? 'text-xl sm:text-2xl'
          : 'text-lg sm:text-xl';

  const bengaliTextSizeClass =
    preferences.quranBengaliSize === 'lg'
      ? 'text-base sm:text-lg'
      : preferences.quranBengaliSize === 'sm'
        ? 'text-sm'
        : 'text-[15px]';

  const englishTextSizeClass =
    preferences.quranEnglishSize === 'lg'
      ? 'text-base sm:text-lg'
      : preferences.quranEnglishSize === 'sm'
        ? 'text-sm'
        : 'text-[15px]';

  const translitTextSizeClass =
    preferences.quranTranslitSize === 'lg'
      ? 'text-base'
      : preferences.quranTranslitSize === 'sm'
        ? 'text-xs'
        : 'text-sm';

  const isCompact = preferences.quranLayout === 'compact';

  // SURAH READER VIEW
  if (activeSurahNumber !== null) {
    const meta = SURAHS_META.find((s) => s.number === activeSurahNumber);

    return (
      <div className="space-y-6">
        <QuranReadingSettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Top Reader Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveSurahNumber(null)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF] hover:border-[#0D4A38] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>All 114 Surahs</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#0D4A38] hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Reading Settings · {activeLayerCount}</span>
            </button>

            <button
              type="button"
              disabled={activeSurahNumber <= 1}
              onClick={() => setActiveSurahNumber((n) => Math.max(1, (n ?? 1) - 1))}
              aria-label="Previous Surah"
              className="min-h-[44px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] text-sm font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Prev</span>
            </button>
            <button
              type="button"
              disabled={activeSurahNumber >= 114}
              onClick={() => setActiveSurahNumber((n) => Math.min(114, (n ?? 1) + 1))}
              aria-label="Next Surah"
              className="min-h-[44px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] text-sm font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Surah Header Card */}
        {meta && (
          <SurfaceCard className="p-6 sm:p-8 islamic-lattice">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8]">
                  Surah {meta.number} · {meta.revelationType} · {meta.ayahCount} Ayahs · Juz {meta.juzStart}
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                  {meta.nameEnglish} — {meta.meaningEnglish}
                </h1>
                <p className="mt-1 font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                  সূরা {meta.nameBengali}
                </p>
              </div>
              <div className="font-arabic text-4xl sm:text-5xl text-[#0D4A38] dark:text-emerald-300">
                {meta.nameArabic}
              </div>
            </div>

            {/* Quick Independent Layer Toggles + Recitation & Ayah Jump */}
            <div className="mt-6 pt-5 border-t border-[#E4E8E3] dark:border-[#1D352B] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'quranShowArabic', label: 'Arabic', val: preferences.quranShowArabic },
                    { key: 'quranShowBengali', label: 'বাংলা অনুবাদ', val: preferences.quranShowBengali },
                    { key: 'quranShowEnglish', label: 'English', val: preferences.quranShowEnglish },
                    { key: 'quranShowBengaliTranslit', label: 'বাংলা উচ্চারণ', val: preferences.quranShowBengaliTranslit },
                    { key: 'quranShowEnglishTranslit', label: 'Transliteration', val: preferences.quranShowEnglishTranslit },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={item.val}
                    onClick={() => void updatePreferences({ [item.key]: !item.val })}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      item.val
                        ? 'bg-[#0D4A38] text-white border-[#0D4A38] dark:bg-emerald-600 dark:border-emerald-600'
                        : 'bg-transparent text-[#4F635B] dark:text-[#9CB3A8] border-[#D7DDD7] dark:border-[#244135]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <button
                  type="button"
                  aria-pressed={showTafsirPanel}
                  onClick={() => setShowTafsirPanel((v) => !v)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    showTafsirPanel
                      ? 'bg-[#0D4A38] text-white border-[#0D4A38] dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-transparent text-[#4F635B] dark:text-[#9CB3A8] border-[#D7DDD7] dark:border-[#244135]'
                  }`}
                >
                  Tafsir
                </button>
              </div>

              <div className="flex items-center gap-2">
                {surahDetail && surahDetail.ayahs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => playAyah(surahDetail.ayahs[0])}
                    className="min-h-[40px] inline-flex items-center gap-2 rounded-lg bg-[#EEF3EF] dark:bg-[#173026] px-3 py-1.5 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Recite Surah</span>
                  </button>
                )}

                <form onSubmit={handleJumpToAyah} className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={meta.ayahCount}
                    value={jumpAyah}
                    onChange={(e) => setJumpAyah(e.target.value)}
                    placeholder={`Ayah 1–${meta.ayahCount}`}
                    aria-label="Jump to Ayah number"
                    className="w-28 min-h-[40px] rounded-lg border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-2.5 text-xs font-mono-num"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3 rounded-lg bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Go
                  </button>
                </form>
              </div>
            </div>

            {audioError && (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                {audioError}
              </p>
            )}
          </SurfaceCard>
        )}

        {/* Transparent Disclosure Banner when Bengali Pronunciation is enabled */}
        {!loadingSurah &&
          !surahError &&
          surahDetail &&
          preferences.quranShowBengaliTranslit && (
            <SurfaceCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F4F7F4] dark:bg-[#12261E]">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#2B4239] dark:text-[#C5D8CE]">
                <Info className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300 shrink-0 mt-0.5" />
                <p>{surahDetail.bengaliTranslitNote}</p>
              </div>
              {!surahDetail.hasVerifiedBengaliTranslit &&
                !preferences.quranShowEnglishTranslit && (
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({ quranShowEnglishTranslit: true })
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Enable English Transliteration
                  </button>
                )}
            </SurfaceCard>
          )}

        {/* Ayahs List */}
        {loadingSurah && <LoadingState message="Loading verified Arabic, translations & transliteration..." />}
        {surahError && (
          <ErrorState
            message={surahError}
            onRetry={() => setSurahRetryCount((c) => c + 1)}
          />
        )}

        {!loadingSurah && !surahError && surahDetail && (
          <div className={isCompact ? 'space-y-2.5' : 'space-y-4'}>
            {activeSurahNumber !== 1 &&
              activeSurahNumber !== 9 &&
              preferences.quranShowArabic && (
                <SurfaceCard className="py-5 px-6 text-center">
                  <p className="font-arabic text-2xl sm:text-3xl text-[#0D4A38] dark:text-emerald-300">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                  <p className="mt-1 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                    In the name of Allah, the Entirely Merciful, the Especially Merciful
                  </p>
                </SurfaceCard>
              )}

            {activeLayerCount === 0 && (
              <EmptyState
                title="All Quran reading layers are turned off"
                description="Enable at least one reading layer (Arabic, translation, or pronunciation guide) in Reading Settings."
                action={
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({
                        quranShowArabic: true,
                        quranShowBengali: true,
                      })
                    }
                    className="min-h-[44px] px-4 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Restore Arabic & বাংলা অনুবাদ
                  </button>
                }
              />
            )}

            {surahDetail.ayahs.map((ayah) => {
              const bookmarkId = `ayah-${surahDetail.meta.number}-${ayah.numberInSurah}`;
              const bookmarked = isBookmarked(bookmarkId);
              const isPlayingThis =
                playingAyahNumber === ayah.number && isAudioPlaying;
              const isCurrentProgress =
                readingProgress.surahNumber === surahDetail.meta.number &&
                readingProgress.ayahNumber === ayah.numberInSurah;

              return (
                <SurfaceCard
                  key={ayah.number}
                  className={`${isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'} transition-colors ${
                    isPlayingThis
                      ? 'ring-2 ring-[#0D4A38] dark:ring-emerald-400'
                      : ''
                  }`}
                >
                  <div
                    id={`ayah-${ayah.numberInSurah}`}
                    className={isCompact ? 'space-y-2.5' : 'space-y-4'}
                  >
                    {/* Ayah Header Row */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono-num text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                        {surahDetail.meta.number}:{ayah.numberInSurah}
                        {isCurrentProgress ? ' · Last read' : ''}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => playAyah(ayah)}
                          aria-label={
                            isPlayingThis ? 'Pause Ayah' : 'Play Ayah recitation'
                          }
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] hover:text-[#0D4A38] dark:hover:text-emerald-300 cursor-pointer"
                        >
                          {isPlayingThis ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void updateReadingProgress({
                              surahNumber: surahDetail.meta.number,
                              ayahNumber: ayah.numberInSurah,
                              surahNameEnglish: surahDetail.meta.nameEnglish,
                              surahNameArabic: surahDetail.meta.nameArabic,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          title="Mark reading progress"
                          className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] hover:text-[#0D4A38] dark:hover:text-emerald-300 cursor-pointer"
                        >
                          {isCurrentProgress ? 'Saved' : 'Mark read'}
                        </button>

                        <button
                          type="button"
                          aria-label="Bookmark Ayah"
                          onClick={() =>
                            void toggleBookmark({
                              id: bookmarkId,
                              type: 'ayah',
                              title: `${surahDetail.meta.nameEnglish} ${surahDetail.meta.number}:${ayah.numberInSurah}`,
                              subtitle: `Surah ${surahDetail.meta.nameArabic}`,
                              arabic: ayah.arabic,
                              translation: `${ayah.bengali}\n${ayah.english}`,
                              reference: `${surahDetail.meta.nameEnglish} (${surahDetail.meta.number}:${ayah.numberInSurah})`,
                              createdAt: new Date().toISOString(),
                            })
                          }
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                        >
                          <Bookmark
                            className={`h-4 w-4 ${
                              bookmarked
                                ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                                : 'text-[#5F736B]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Layer 1: Original Arabic Uthmani Text */}
                    {preferences.quranShowArabic && (
                      <p
                        dir="rtl"
                        className={`font-arabic ${arabicTextSizeClass} text-right text-[#0D261E] dark:text-[#ECF3EF]`}
                      >
                        {ayah.arabic}
                      </p>
                    )}

                    {/* Layer 2: Bengali Pronunciation / Transliteration */}
                    {preferences.quranShowBengaliTranslit &&
                      ayah.transliterationBengali && (
                        <div className="pt-2 border-t border-[#EDF1ED] dark:border-[#193026]">
                          <p className="text-[11px] font-medium text-[#5F736B] dark:text-[#869E93] mb-0.5">
                            বাংলা উচ্চারণ · Pronunciation Guide (Not Translation)
                          </p>
                          <p
                            className={`font-bengali ${translitTextSizeClass} text-[#0D4A38] dark:text-emerald-300`}
                          >
                            {ayah.transliterationBengali}
                          </p>
                        </div>
                      )}

                    {/* Layer 3: English Transliteration */}
                    {preferences.quranShowEnglishTranslit &&
                      ayah.transliterationEnglish && (
                        <div className="pt-2 border-t border-[#EDF1ED] dark:border-[#193026]">
                          <p className="text-[11px] font-medium text-[#5F736B] dark:text-[#869E93] mb-0.5">
                            English Transliteration · Pronunciation Guide (en.transliteration)
                          </p>
                          <p
                            className={`${translitTextSizeClass} italic leading-relaxed text-[#244A3D] dark:text-emerald-200/90`}
                          >
                            {ayah.transliterationEnglish}
                          </p>
                        </div>
                      )}

                    {/* Layer 4: Bengali Translation */}
                    {preferences.quranShowBengali && ayah.bengali && (
                      <div className="pt-2 border-t border-[#EDF1ED] dark:border-[#193026]">
                        <p className="text-[11px] font-medium text-[#5F736B] dark:text-[#869E93] mb-0.5">
                          বাংলা অনুবাদ
                        </p>
                        <p
                          className={`font-bengali ${bengaliTextSizeClass} text-[#243B32] dark:text-[#D1DFD8]`}
                        >
                          {ayah.bengali}
                        </p>
                      </div>
                    )}

                    {/* Layer 5: English Translation */}
                    {preferences.quranShowEnglish && ayah.english && (
                      <div className="pt-2 border-t border-[#EDF1ED] dark:border-[#193026]">
                        <p className="text-[11px] font-medium text-[#5F736B] dark:text-[#869E93] mb-0.5">
                          English Translation · Saheeh International
                        </p>
                        <p
                          className={`${englishTextSizeClass} leading-relaxed text-[#395047] dark:text-[#A9C0B5]`}
                        >
                          {ayah.english}
                        </p>
                      </div>
                    )}

                    {/* Optional Tafsir Study Architecture */}
                    {showTafsirPanel && (
                      <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]">
                        <span className="font-semibold text-[#0D4A38] dark:text-emerald-300">
                          Tafsir Study Architecture:{' '}
                        </span>
                        {ayah.tafsir ??
                          `Verified Ayah ${surahDetail.meta.number}:${ayah.numberInSurah} (${surahDetail.meta.revelationType} revelation). Use the Noor AI Assistant for deeper contextual study referencing classical commentaries such as Tafsir Ibn Kathir.`}
                      </div>
                    )}
                  </div>
                </SurfaceCard>
              );
            })}

            <p className="text-center text-xs text-[#5F736B] dark:text-[#869E93] pt-2">
              {surahDetail.source}
            </p>
          </div>
        )}
      </div>
    );
  }

  // SURAH DIRECTORY VIEW (ALL 114 SURAHS)
  return (
    <div className="space-y-6">
      <QuranReadingSettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <SectionHeader
        title="The Noble Quran"
        subtitle="All 114 Surahs · Verified Uthmani script, Bengali & English translations, pronunciation guides & audio"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF] hover:border-[#0D4A38] cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300" />
              <span>Reading Settings</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSurahNumber(readingProgress.surahNumber)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#09382A] dark:hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                Resume {readingProgress.surahNameEnglish} ({readingProgress.surahNumber}:{readingProgress.ayahNumber})
              </span>
            </button>
          </div>
        }
      />

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#5F736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 114 Surahs or English verse keywords (e.g. mercy, Al-Mulk, 67, মুলক)..."
            aria-label="Search Quran Surahs or verses"
            className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] pl-10 pr-4 text-sm text-[#0D261E] dark:text-[#ECF3EF] placeholder:text-[#788B83] focus:outline-none focus:ring-2 focus:ring-[#0D4A38] dark:focus:ring-emerald-400"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] overflow-x-auto">
          {(['All', 'Meccan', 'Medinan', 'Bookmarks'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRevelationFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                revelationFilter === tab
                  ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                  : 'text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              {tab === 'Bookmarks' ? `Bookmarks (${ayahBookmarks.length})` : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Bookmarked Ayahs Tab */}
      {revelationFilter === 'Bookmarks' ? (
        ayahBookmarks.length === 0 ? (
          <EmptyState
            title="No Quran bookmarks yet"
            description="Open any Surah and tap the bookmark icon on an Ayah to save it for quick study."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ayahBookmarks.map((bm) => (
              <SurfaceCard key={bm.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                    {bm.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleBookmark(bm)}
                    className="text-xs text-[#5F736B] hover:text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                {bm.arabic && (
                  <p className="font-arabic text-xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                    {bm.arabic}
                  </p>
                )}
                {bm.translation && (
                  <p className="text-sm text-[#4F635B] dark:text-[#9CB3A8] whitespace-pre-line">
                    {bm.translation}
                  </p>
                )}
              </SurfaceCard>
            ))}
          </div>
        )
      ) : (
        <>
          {/* Ayah Keyword Search Results */}
          {searchingVerses && (
            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              Searching verified Quran verses...
            </p>
          )}
          {verseMatches.length > 0 && (
            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                Matching Verses ({verseMatches.length})
              </h3>
              <div className="divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
                {verseMatches.map((m, idx) => (
                  <button
                    key={`${m.surahNumber}-${m.numberInSurah}-${idx}`}
                    type="button"
                    onClick={() => setActiveSurahNumber(m.surahNumber)}
                    className="w-full py-3 text-left hover:bg-[#F7F9F7] dark:hover:bg-[#142A21] px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 font-mono-num">
                      {m.surahNameEnglish} {m.surahNumber}:{m.numberInSurah}
                    </p>
                    <p className="mt-1 text-sm text-[#243B32] dark:text-[#D1DFD8] line-clamp-2">
                      {m.english}
                    </p>
                  </button>
                ))}
              </div>
            </SurfaceCard>
          )}

          {/* 114 Surahs Grid */}
          {filteredSurahs.length === 0 ? (
            <EmptyState
              title="No matching Surahs found"
              description="Try searching by Surah number (1–114), English name, Arabic, or Bengali name."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredSurahs.map((surah) => (
                <button
                  key={surah.number}
                  type="button"
                  onClick={() => setActiveSurahNumber(surah.number)}
                  className="min-h-[82px] rounded-2xl bg-white dark:bg-[#0F2019] border border-[#E4E8E3] dark:border-[#1D352B] p-4 text-left hover:border-[#0D4A38] dark:hover:border-emerald-500 transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-10 w-10 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300 font-mono-num text-sm font-semibold flex items-center justify-center shrink-0">
                      {surah.number}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate">
                        {surah.nameEnglish}
                      </p>
                      <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] truncate">
                        {surah.meaningEnglish} · {surah.ayahCount} Ayahs
                      </p>
                      <p className="font-bengali text-xs text-[#5F736B] dark:text-[#869E93] truncate">
                        {surah.nameBengali} · {surah.revelationType}
                      </p>
                    </div>
                  </div>

                  <span className="font-arabic text-xl text-[#0D4A38] dark:text-emerald-300 shrink-0">
                    {surah.nameArabic}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

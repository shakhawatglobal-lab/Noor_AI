import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  HardDriveDownload,
  Info,
  Loader2,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { SURAHS_META } from '../../data/surahs';
import { getTranslations } from '../../i18n/translations';
import {
  cacheSurahAudioOffline,
  downloadSurahForOffline,
  fetchCorsAudioBlobUrl,
  getAudioCachedSurahNumbers,
  getOfflineSurahNumbers,
  loadSurahOfflineFirst,
  resolveOfflinePlayableAudioUrl,
  searchQuranOffline,
} from '../../services/offlineQuran';
import { verifyOnlineConnectivity } from '../../services/pwa';
import type {
  AyahItem,
  QuranReadingMode,
  SurahDetail,
  SurahMeta,
} from '../../types/noor';
import {
  EmptyState,
  ErrorState,
  FeatureHeroBanner,
  LoadingState,
  SurfaceCard,
} from '../ui/CommonUI';
import { ArabicStyleSelector } from '../settings/ArabicStyleSelector';
import { MushafSurahView } from './MushafSurahView';
import { PrintedQuranGallery } from './PrintedQuranGallery';
import { QuranReadingSettingsPanel } from './QuranReadingSettingsPanel';

export function QuranModule() {
  const {
    selectedSurahToOpen,
    quranSubView,
    setQuranSubView,
    openNobleQuran,
    openPrintedQuran,
    readingProgress,
    updateReadingProgress,
    preferences,
    updatePreferences,
    bookmarks,
    toggleBookmark,
    isBookmarked,
    isOnline,
    isFeatureEnabled,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const printedQuranEnabled = isFeatureEnabled('printed-quran');
  const effectiveQuranSubView = printedQuranEnabled ? quranSubView : 'digital';

  const [activeSurahNumber, setActiveSurahNumber] = useState<number | null>(
    selectedSurahToOpen
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [revelationFilter, setRevelationFilter] = useState<
    'All' | 'Meccan' | 'Medinan' | 'Offline' | 'Bookmarks'
  >('All');

  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [loadedFromCache, setLoadedFromCache] = useState(false);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [surahRetryCount, setSurahRetryCount] = useState(0);
  const [jumpAyah, setJumpAyah] = useState('');
  const [showTafsirPanel, setShowTafsirPanel] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [offlineSurahSet, setOfflineSurahSet] = useState<Set<number>>(new Set());
  const [audioCachedSet, setAudioCachedSet] = useState<Set<number>>(() =>
    getAudioCachedSurahNumbers()
  );
  const [savingTextOffline, setSavingTextOffline] = useState(false);
  const [audioCacheProgress, setAudioCacheProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);

  const [verseMatches, setVerseMatches] = useState<
    Array<{
      surahNumber: number;
      surahNameEnglish: string;
      numberInSurah: number;
      english: string;
    }>
  >([]);
  const [searchingVerses, setSearchingVerses] = useState(false);

  // Audio playback with CacheStorage offline resolution & ObjectURL lifecycle cleanup
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const playTokenRef = useRef(0);
  const surahDetailRef = useRef<SurahDetail | null>(null);
  surahDetailRef.current = surahDetail;
  const [playingAyahNumber, setPlayingAyahNumber] = useState<number | null>(null);
  const [loadingAyahNumber, setLoadingAyahNumber] = useState<number | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const revokeCurrentObjectUrl = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  };

  const stopAudioPlayback = () => {
    playTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onpause = null;
      audioRef.current.onplay = null;
      audioRef.current.onerror = null;
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    revokeCurrentObjectUrl();
    setPlayingAyahNumber(null);
    setLoadingAyahNumber(null);
    setIsAudioPlaying(false);
  };

  const refreshOfflineInventory = async () => {
    const [surahNums, audioNums] = await Promise.all([
      getOfflineSurahNumbers(),
      Promise.resolve(getAudioCachedSurahNumbers()),
    ]);
    setOfflineSurahSet(surahNums);
    setAudioCachedSet(audioNums);
  };

  useEffect(() => {
    void refreshOfflineInventory();
  }, []);

  useEffect(() => {
    if (selectedSurahToOpen) {
      setQuranSubView('digital');
      setActiveSurahNumber(selectedSurahToOpen);
    } else {
      setActiveSurahNumber(null);
    }
  }, [selectedSurahToOpen, setQuranSubView]);

  const readingMode: QuranReadingMode =
    preferences.quranReadingMode === 'mushaf' ? 'mushaf' : 'verse';
  const lastRestoredKeyRef = useRef<string | null>(null);

  // Restore saved last reading position when Surah finishes loading or reading mode toggles
  useEffect(() => {
    if (!surahDetail || loadingSurah) return;
    if (
      readingProgress.surahNumber !== surahDetail.meta.number ||
      readingProgress.ayahNumber <= 1
    ) {
      return;
    }
    const restoreKey = `${surahDetail.meta.number}:${readingMode}`;
    if (lastRestoredKeyRef.current === restoreKey) return;
    lastRestoredKeyRef.current = restoreKey;

    const targetId =
      readingMode === 'mushaf'
        ? `mushaf-ayah-${readingProgress.ayahNumber}`
        : `ayah-${readingProgress.ayahNumber}`;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [
    surahDetail,
    loadingSurah,
    readingMode,
    readingProgress.surahNumber,
    readingProgress.ayahNumber,
  ]);

  useEffect(() => {
    if (activeSurahNumber === null) {
      lastRestoredKeyRef.current = null;
    }
  }, [activeSurahNumber]);

  // Load Surah via Offline-First IndexedDB -> Server -> Bundled Fallback
  useEffect(() => {
    if (!activeSurahNumber) {
      setSurahDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingSurah(true);
    setSurahError(null);
    setOfflineNotice(null);
    setAudioError(null);
    stopAudioPlayback();

    (async () => {
      try {
        const res = await loadSurahOfflineFirst(activeSurahNumber);
        if (!cancelled) {
          setSurahDetail(res.detail);
          setLoadedFromCache(res.fromCache);
          void refreshOfflineInventory();
        }
      } catch (err) {
        if (!cancelled) {
          setSurahError(
            err instanceof Error
              ? err.message
              : t.quran.offlineSurahUnavailable
          );
        }
      } finally {
        if (!cancelled) setLoadingSurah(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSurahNumber, surahRetryCount, t.quran.offlineSurahUnavailable]);

  // Debounced full-text verse search (works offline against cached Surahs too!)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3 || activeSurahNumber !== null) {
      setVerseMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingVerses(true);
      try {
        const res = await searchQuranOffline(q);
        setVerseMatches(res.ayahMatches);
      } catch {
        setVerseMatches([]);
      } finally {
        setSearchingVerses(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, activeSurahNumber]);

  const filteredSurahs = useMemo<SurahMeta[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return SURAHS_META.filter((s) => {
      if (revelationFilter === 'Meccan' && s.revelationType !== 'Meccan') return false;
      if (revelationFilter === 'Medinan' && s.revelationType !== 'Medinan') return false;
      if (revelationFilter === 'Offline' && !offlineSurahSet.has(s.number)) return false;
      if (!q) return true;
      return (
        s.nameEnglish.toLowerCase().includes(q) ||
        s.meaningEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(searchQuery.trim()) ||
        s.nameBengali.includes(searchQuery.trim()) ||
        String(s.number) === q
      );
    });
  }, [searchQuery, revelationFilter, offlineSurahSet]);

  const ayahBookmarks = useMemo(
    () => bookmarks.filter((b) => b.type === 'ayah'),
    [bookmarks]
  );

  const formatAudioFailureMessage = (
    audio: HTMLAudioElement,
    err: unknown,
    online: boolean
  ): string => {
    const errName =
      err && typeof err === 'object' && 'name' in err
        ? String((err as { name?: string }).name)
        : '';
    if (errName === 'NotAllowedError') {
      return 'Browser blocked audio playback. Tap the Play button directly to start recitation.';
    }

    const mediaCode = audio.error?.code;
    if (!online) {
      return 'Offline audio file unavailable for this Ayah. Connect briefly and tap "Download Audio" to save recitation.';
    }
    if (mediaCode === 2) {
      return 'Network error while streaming Quran recitation (MEDIA_ERR_NETWORK). Please check your connection and try again.';
    }
    if (mediaCode === 3) {
      return 'Browser failed to decode this MP3 recitation stream (MEDIA_ERR_DECODE).';
    }
    if (mediaCode === 4) {
      return 'Audio source format or recitation stream is unsupported or blocked in this environment (MEDIA_ERR_SRC_NOT_SUPPORTED).';
    }
    if (mediaCode === 1) {
      return 'Audio loading was aborted before playback began.';
    }
    if (err instanceof Error && err.message.trim()) {
      return err.message;
    }
    return 'Unable to play Quran recitation across available audio mirrors.';
  };

  const playCandidateSource = (
    audio: HTMLAudioElement,
    candidateUrl: string,
    token: number
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (token !== playTokenRef.current) {
        reject(new Error('Playback superseded'));
        return;
      }

      let settled = false;
      const finishResolve = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };
      const finishReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const onError = () => {
        const code = audio.error?.code;
        finishReject(
          new Error(
            code ? `Media load error (code ${code})` : 'Audio source failed to load'
          )
        );
      };

      const timer = window.setTimeout(() => {
        finishReject(new Error('Timed out buffering audio stream'));
      }, 12000);

      const cleanup = () => {
        window.clearTimeout(timer);
        audio.removeEventListener('error', onError);
      };

      audio.addEventListener('error', onError, { once: true });
      audio.preload = 'auto';
      audio.src = candidateUrl;

      audio
        .play()
        .then(() => {
          if (token !== playTokenRef.current) {
            audio.pause();
            finishReject(new Error('Playback superseded'));
            return;
          }
          finishResolve();
        })
        .catch((playErr) => {
          finishReject(playErr);
        });
    });
  };

  const playAyah = async (ayah: AyahItem) => {
    setAudioError(null);
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;

    // 1. Toggle pause on the currently playing Ayah while keeping currentTime
    if (playingAyahNumber === ayah.number && isAudioPlaying) {
      audio.pause();
      setIsAudioPlaying(false);
      setLoadingAyahNumber(null);
      return;
    }

    // 2. Resume paused Ayah cleanly from its exact current playback position
    if (
      playingAyahNumber === ayah.number &&
      !isAudioPlaying &&
      Boolean(audio.currentSrc || audio.src) &&
      !audio.ended &&
      !audio.error
    ) {
      setLoadingAyahNumber(ayah.number);
      try {
        await audio.play();
        setIsAudioPlaying(true);
        setLoadingAyahNumber(null);
        return;
      } catch (resumeErr) {
        const resumeName =
          resumeErr && typeof resumeErr === 'object' && 'name' in resumeErr
            ? String((resumeErr as { name?: string }).name)
            : '';
        if (resumeName === 'NotAllowedError') {
          setLoadingAyahNumber(null);
          setAudioError(
            'Browser blocked audio playback. Tap the Play button directly to start recitation.'
          );
          return;
        }
        // If buffered resource expired, fall through cleanly to reload source
      }
    }

    const token = ++playTokenRef.current;
    const targetSurahNumber =
      surahDetailRef.current?.meta.number ??
      surahDetail?.meta.number ??
      activeSurahNumber ??
      1;

    audio.pause();
    setPlayingAyahNumber(ayah.number);
    setLoadingAyahNumber(ayah.number);
    setIsAudioPlaying(false);

    const bindLifecycleHandlers = () => {
      audio.onplay = () => {
        if (token !== playTokenRef.current) return;
        setIsAudioPlaying(true);
        setLoadingAyahNumber(null);
      };
      audio.onpause = () => {
        if (token !== playTokenRef.current) return;
        if (!audio.ended) {
          setIsAudioPlaying(false);
          setLoadingAyahNumber(null);
        }
      };
      audio.onended = () => {
        if (token !== playTokenRef.current) return;
        revokeCurrentObjectUrl();
        const latestSurah = surahDetailRef.current;
        if (!latestSurah) {
          setIsAudioPlaying(false);
          setPlayingAyahNumber(null);
          setLoadingAyahNumber(null);
          return;
        }
        const nextIdx =
          latestSurah.ayahs.findIndex((a) => a.number === ayah.number) + 1;
        if (nextIdx > 0 && nextIdx < latestSurah.ayahs.length) {
          void playAyah(latestSurah.ayahs[nextIdx]);
        } else {
          setIsAudioPlaying(false);
          setPlayingAyahNumber(null);
          setLoadingAyahNumber(null);
        }
      };
    };

    try {
      const resolved = await resolveOfflinePlayableAudioUrl(targetSurahNumber, ayah);
      if (token !== playTokenRef.current) {
        if (resolved.revokeAfterPlay) URL.revokeObjectURL(resolved.url);
        return;
      }

      const urlsToTry = resolved.revokeAfterPlay
        ? [resolved.url]
        : resolved.candidates.length > 0
          ? resolved.candidates
          : [ayah.audioUrl];

      bindLifecycleHandlers();

      let lastErr: unknown = null;

      // Attempt direct HTML5 streaming across verified mirrors + backend fallback route
      for (let idx = 0; idx < urlsToTry.length; idx++) {
        if (token !== playTokenRef.current) return;
        const candidateUrl = urlsToTry[idx];
        revokeCurrentObjectUrl();
        if (resolved.revokeAfterPlay && idx === 0) {
          activeObjectUrlRef.current = candidateUrl;
        }

        try {
          await playCandidateSource(audio, candidateUrl, token);
          if (token !== playTokenRef.current) return;
          setPlayingAyahNumber(ayah.number);
          setIsAudioPlaying(true);
          setLoadingAyahNumber(null);
          return;
        } catch (err) {
          if (token !== playTokenRef.current) return;
          lastErr = err;
          const errName =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name?: string }).name)
              : '';
          if (errName === 'NotAllowedError') {
            revokeCurrentObjectUrl();
            setAudioError(formatAudioFailureMessage(audio, err, isOnline));
            setIsAudioPlaying(false);
            setLoadingAyahNumber(null);
            return;
          }
        }
      }

      // If direct <audio src> failed in proxy/sandbox/range-restricted contexts, try CORS Blob fetch -> ObjectURL
      if (!resolved.revokeAfterPlay && token === playTokenRef.current) {
        const blobUrl = await fetchCorsAudioBlobUrl(urlsToTry);
        if (token !== playTokenRef.current) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          revokeCurrentObjectUrl();
          activeObjectUrlRef.current = blobUrl;
          try {
            await playCandidateSource(audio, blobUrl, token);
            if (token !== playTokenRef.current) return;
            setPlayingAyahNumber(ayah.number);
            setIsAudioPlaying(true);
            setLoadingAyahNumber(null);
            return;
          } catch (blobErr) {
            lastErr = blobErr;
          }
        }
      }

      if (token !== playTokenRef.current) return;
      revokeCurrentObjectUrl();
      const onlineStatus = isOnline ? true : await verifyOnlineConnectivity();
      if (token !== playTokenRef.current) return;

      setAudioError(formatAudioFailureMessage(audio, lastErr, onlineStatus));
      setIsAudioPlaying(false);
      setLoadingAyahNumber(null);
    } catch (err) {
      if (token !== playTokenRef.current) return;
      revokeCurrentObjectUrl();
      setAudioError(formatAudioFailureMessage(audio, err, isOnline));
      setIsAudioPlaying(false);
      setLoadingAyahNumber(null);
    }
  };

  useEffect(() => {
    return () => {
      stopAudioPlayback();
      audioRef.current = null;
    };
  }, []);

  const handleSaveTextOffline = async (surahNumber: number) => {
    setSavingTextOffline(true);
    setOfflineNotice(null);
    try {
      await downloadSurahForOffline(surahNumber);
      await refreshOfflineInventory();
      setLoadedFromCache(true);
      setOfflineNotice(`Surah ${surahNumber} saved to IndexedDB for offline reading.`);
    } catch (err) {
      setOfflineNotice(
        err instanceof Error ? err.message : 'Unable to save Surah offline right now.'
      );
    } finally {
      setSavingTextOffline(false);
    }
  };

  const handleDownloadSurahAudio = async () => {
    if (!surahDetail) return;
    if (!isOnline) {
      const reachable = await verifyOnlineConnectivity();
      if (!reachable) {
        setAudioError('Connect to the internet once to cache audio recitations offline.');
        return;
      }
    }
    setAudioError(null);
    setOfflineNotice(null);
    setAudioCacheProgress({ done: 0, total: surahDetail.ayahs.length });
    try {
      const result = await cacheSurahAudioOffline(
        surahDetail.meta.number,
        surahDetail.ayahs,
        (done, total) => setAudioCacheProgress({ done, total })
      );
      await refreshOfflineInventory();
      if (result.cachedCount === 0) {
        setAudioError(
          'Unable to download Ayah audio files from recitation mirrors right now. Please try again.'
        );
      } else {
        setOfflineNotice(
          `Cached ${result.cachedCount}/${result.total} Ayah audio files for offline listening.`
        );
      }
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : 'Unable to cache Surah audio offline.'
      );
    } finally {
      setAudioCacheProgress(null);
    }
  };

  const handleJumpToAyah = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpAyah);
    if (!num || !surahDetail) return;
    const targetId =
      readingMode === 'mushaf' ? `mushaf-ayah-${num}` : `ayah-${num}`;
    const el = document.getElementById(targetId);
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
    const isSurahOfflineSaved = offlineSurahSet.has(activeSurahNumber);
    const isAudioOfflineSaved = audioCachedSet.has(activeSurahNumber);

    return (
      <div className="space-y-6">
        <QuranReadingSettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Top Reader Bar with Reading Mode Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveSurahNumber(null);
                openNobleQuran();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white/95 dark:bg-[#0E1E3A] px-3.5 py-2 text-sm font-medium text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400 cursor-pointer transition-colors"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>{t.quran.surahsTab}</span>
            </button>

            {/* Dual Quran Reading Mode Segmented Control */}
            <div
              role="tablist"
              aria-label="Quran reading experience mode"
              className="inline-grid grid-cols-2 gap-1 p-1 rounded-2xl bg-sky-100/80 dark:bg-[#0D1E3A] border border-sky-200 dark:border-sky-400/20"
            >
              <button
                type="button"
                role="tab"
                aria-selected={readingMode === 'verse'}
                onClick={() => void updatePreferences({ quranReadingMode: 'verse' })}
                className={`min-h-[38px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  readingMode === 'verse'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                }`}
              >
                {preferences.language === 'bn'
                  ? 'আয়াত অনুযায়ী'
                  : preferences.language === 'ar'
                    ? 'آية بآية'
                    : 'Verse by Verse'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={readingMode === 'mushaf'}
                onClick={() => void updatePreferences({ quranReadingMode: 'mushaf' })}
                className={`min-h-[38px] px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  readingMode === 'mushaf'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                }`}
              >
                {preferences.language === 'bn'
                  ? 'মুসহাফ ভিউ'
                  : preferences.language === 'ar'
                    ? 'عرض المصحف'
                    : 'Mushaf View'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="noor-btn-3d min-h-[44px] px-3.5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>
                {t.quran.settingsBtn} · {activeLayerCount}
              </span>
            </button>

            <button
              type="button"
              disabled={activeSurahNumber <= 1}
              onClick={() => setActiveSurahNumber((n) => Math.max(1, (n ?? 1) - 1))}
              aria-label="Previous Surah"
              className="min-h-[44px] px-3 rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white/95 dark:bg-[#0E1E3A] text-sm font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
              <span className="hidden sm:inline">Prev</span>
            </button>
            <button
              type="button"
              disabled={activeSurahNumber >= 114}
              onClick={() => setActiveSurahNumber((n) => Math.min(114, (n ?? 1) + 1))}
              aria-label="Next Surah"
              className="min-h-[44px] px-3 rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white/95 dark:bg-[#0E1E3A] text-sm font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Mushaf Continuous Reading Mode OR Preserved Verse-by-Verse Mode */}
        {readingMode === 'mushaf' && meta ? (
          <MushafSurahView
            meta={meta}
            surahDetail={surahDetail}
            loadingSurah={loadingSurah}
            surahError={surahError}
            onRetryLoad={() => setSurahRetryCount((c) => c + 1)}
            preferences={preferences}
            updatePreferences={updatePreferences}
            readingProgress={readingProgress}
            updateReadingProgress={updateReadingProgress}
            isBookmarked={isBookmarked}
            toggleBookmark={toggleBookmark}
            playingAyahNumber={playingAyahNumber}
            loadingAyahNumber={loadingAyahNumber}
            isAudioPlaying={isAudioPlaying}
            onPlayAyah={playAyah}
            onSelectSurah={(num) => setActiveSurahNumber(num)}
            isSurahOfflineSaved={isSurahOfflineSaved}
            isAudioOfflineSaved={isAudioOfflineSaved}
            savingTextOffline={savingTextOffline}
            onSaveTextOffline={handleSaveTextOffline}
            audioCacheProgress={audioCacheProgress}
            onDownloadSurahAudio={handleDownloadSurahAudio}
            loadedFromCache={loadedFromCache}
            isOnline={isOnline}
            offlineNotice={offlineNotice}
            audioError={audioError}
            jumpAyah={jumpAyah}
            onJumpAyahChange={setJumpAyah}
            onJumpToAyah={handleJumpToAyah}
            t={t}
          />
        ) : (
          <>
        {/* Surah Header Card */}
        {meta && (
          <SurfaceCard accent="emerald" className="p-4 sm:p-8 islamic-lattice relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Surah {meta.number} · {meta.revelationType} · {meta.ayahCount} Ayahs · Juz{' '}
                    {meta.juzStart}
                  </span>
                  {isSurahOfflineSaved && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {t.quran.offlineReady}
                    </span>
                  )}
                  {isAudioOfflineSaved && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/12 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      <Volume2 className="h-3 w-3" />
                      {t.quran.audioCached}
                    </span>
                  )}
                </div>

                <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {meta.nameEnglish} — {meta.meaningEnglish}
                </h1>
                <p className="mt-1 font-bengali text-sm text-[#496584] dark:text-[#98B4D4]">
                  সূরা {meta.nameBengali}
                </p>
              </div>
              <div className="font-arabic text-4xl sm:text-5xl text-emerald-600 dark:text-sky-300">
                {meta.nameArabic}
              </div>
            </div>

            {/* Offline Text & Audio Save Bar */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!isSurahOfflineSaved && (
                <button
                  type="button"
                  disabled={savingTextOffline}
                  onClick={() => void handleSaveTextOffline(meta.number)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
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
                  onClick={() => void handleDownloadSurahAudio()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-500/25 bg-sky-500/10 dark:bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-200 hover:border-sky-400/50 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {audioCacheProgress
                      ? `${t.quran.downloadingAudio} (${audioCacheProgress.done}/${audioCacheProgress.total})`
                      : isAudioOfflineSaved
                        ? t.quran.audioCached
                        : t.quran.downloadAudio}
                  </span>
                </button>
              )}

              {loadedFromCache && !isOnline && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <WifiOff className="h-3.5 w-3.5" />
                  Reading from local offline storage
                </span>
              )}
            </div>

            {/* Quick Independent Layer Toggles + Recitation & Ayah Jump */}
            <div className="mt-5 pt-5 border-t border-sky-200/70 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'quranShowArabic', label: 'Arabic', val: preferences.quranShowArabic },
                    { key: 'quranShowBengali', label: 'বাংলা অনুবাদ', val: preferences.quranShowBengali },
                    { key: 'quranShowEnglish', label: 'English', val: preferences.quranShowEnglish },
                    {
                      key: 'quranShowBengaliTranslit',
                      label: 'বাংলা উচ্চারণ',
                      val: preferences.quranShowBengaliTranslit,
                    },
                    {
                      key: 'quranShowEnglishTranslit',
                      label: 'Transliteration',
                      val: preferences.quranShowEnglishTranslit,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={item.val}
                    onClick={() => void updatePreferences({ [item.key]: !item.val })}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                      item.val
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-transparent shadow-sm shadow-emerald-500/25'
                        : 'bg-sky-50/50 dark:bg-[#0A1830] text-[#496584] dark:text-[#98B4D4] border-sky-200/80 dark:border-sky-400/20 hover:border-sky-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <button
                  type="button"
                  aria-pressed={showTafsirPanel}
                  onClick={() => setShowTafsirPanel((v) => !v)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                    showTafsirPanel
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-transparent shadow-sm'
                      : 'bg-sky-50/50 dark:bg-[#0A1830] text-[#496584] dark:text-[#98B4D4] border-sky-200/80 dark:border-sky-400/20'
                  }`}
                >
                  Tafsir
                </button>

                <ArabicStyleSelector compact />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {surahDetail && surahDetail.ayahs.length > 0 && (() => {
                  const activeHeaderAyah =
                    (playingAyahNumber !== null
                      ? surahDetail.ayahs.find((a) => a.number === playingAyahNumber)
                      : undefined) ?? surahDetail.ayahs[0];
                  const isHeaderLoading = loadingAyahNumber !== null;
                  return (
                    <button
                      type="button"
                      onClick={() => void playAyah(activeHeaderAyah)}
                      className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-sky-500/25 cursor-pointer whitespace-nowrap"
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
                            : t.quran.playSurah}
                      </span>
                    </button>
                  );
                })()}

                <form onSubmit={handleJumpToAyah} className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={meta.ayahCount}
                    value={jumpAyah}
                    onChange={(e) => setJumpAyah(e.target.value)}
                    placeholder={`Ayah 1–${meta.ayahCount}`}
                    aria-label="Jump to Ayah number"
                    className="w-24 sm:w-28 min-h-[40px] rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-2.5 text-xs font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
                  />
                  <button
                    type="submit"
                    className="noor-btn-3d min-h-[40px] px-3 rounded-xl text-white text-xs font-semibold cursor-pointer"
                  >
                    Go
                  </button>
                </form>
              </div>
            </div>

            {offlineNotice && (
              <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {offlineNotice}
              </p>
            )}
            {audioError && (
              <p className="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300">
                {audioError}
              </p>
            )}
          </SurfaceCard>
        )}

        {/* Transparent Verified Bengali Pronunciation Status Banner */}
        {!loadingSurah &&
          !surahError &&
          surahDetail &&
          preferences.quranShowBengaliTranslit && (
            <SurfaceCard
              accent={surahDetail.hasVerifiedBengaliTranslit ? 'emerald' : 'amber'}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#2C4766] dark:text-[#B9CEE6]">
                <Info className="h-4 w-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                    {t.quran.bengaliPronunciation}
                  </p>
                  <p className="mt-0.5 text-[#496584] dark:text-[#98B4D4]">
                    {surahDetail.bengaliTranslitNote ??
                      (surahDetail.hasVerifiedBengaliTranslit
                        ? 'Showing reviewed Bengali pronunciation (উচ্চারণ) from verified local corpus.'
                        : t.quran.missingBnNoticeShort)}
                  </p>
                </div>
              </div>
              {!surahDetail.hasVerifiedBengaliTranslit &&
                !preferences.quranShowEnglishTranslit && (
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({ quranShowEnglishTranslit: true })
                    }
                    className="noor-btn-3d min-h-[38px] px-3.5 rounded-xl text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.quran.enableEnglishTranslitBtn}
                  </button>
                )}
            </SurfaceCard>
          )}

        {/* Ayahs List */}
        {loadingSurah && (
          <LoadingState message="Loading verified Arabic, translations & pronunciation layers..." />
        )}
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
                <SurfaceCard accent="emerald" className="py-4 px-4 sm:py-5 sm:px-6 text-center islamic-lattice">
                  <p className="font-arabic text-2xl sm:text-3xl text-emerald-700 dark:text-sky-300">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                  <p className="mt-1 text-xs text-[#496584] dark:text-[#98B4D4]">
                    In the name of Allah, the Entirely Merciful, the Especially Merciful
                  </p>
                </SurfaceCard>
              )}

            {activeLayerCount === 0 && (
              <EmptyState
                title="All Quran reading layers are turned off"
                description="Enable at least one reading layer (Arabic, translation, or pronunciation guide) in Display Layers."
                action={
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({
                        quranShowArabic: true,
                        quranShowBengali: true,
                      })
                    }
                    className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
                  >
                    Restore Arabic &amp; বাংলা অনুবাদ
                  </button>
                }
              />
            )}

            {surahDetail.ayahs.map((ayah) => {
              const bookmarkId = `ayah-${surahDetail.meta.number}-${ayah.numberInSurah}`;
              const bookmarked = isBookmarked(bookmarkId);
              const isPlayingThis =
                playingAyahNumber === ayah.number && isAudioPlaying;
              const isLoadingThis =
                loadingAyahNumber === ayah.number && !isPlayingThis;
              const isCurrentProgress =
                readingProgress.surahNumber === surahDetail.meta.number &&
                readingProgress.ayahNumber === ayah.numberInSurah;

              return (
                <SurfaceCard
                  key={ayah.number}
                  className={`${isCompact ? 'p-3.5 sm:p-5' : 'p-4 sm:p-6'} transition-all ${
                    isPlayingThis
                      ? 'ring-2 ring-sky-500 dark:ring-sky-400 shadow-lg shadow-sky-500/20'
                      : ''
                  }`}
                >
                  <div
                    id={`ayah-${ayah.numberInSurah}`}
                    className={isCompact ? 'space-y-2.5' : 'space-y-4'}
                  >
                    {/* Ayah Header Row */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 dark:bg-emerald-500/18 px-3 py-1 font-mono-num text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        {surahDetail.meta.number}:{ayah.numberInSurah}
                        {isCurrentProgress ? ' · Last read' : ''}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void playAyah(ayah)}
                          aria-label={
                            isPlayingThis
                              ? 'Pause Ayah'
                              : isLoadingThis
                                ? 'Loading Ayah recitation'
                                : 'Play Ayah recitation'
                          }
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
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
                          className={`min-h-[40px] px-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                            isCurrentProgress
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : 'text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300'
                          }`}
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
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-sky-500/10 cursor-pointer"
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

                    {/* Layer 1: Original Arabic Uthmani Text */}
                    {preferences.quranShowArabic && (
                      <p
                        dir="rtl"
                        className={`font-arabic ${arabicTextSizeClass} text-right text-[#0C1E38] dark:text-[#F0F7FF]`}
                      >
                        {ayah.arabic}
                      </p>
                    )}

                    {/* Layer 2: Verified Bengali Pronunciation / Transliteration */}
                    {preferences.quranShowBengaliTranslit &&
                      (ayah.transliterationBengali ? (
                        <div className="pt-2 border-t border-sky-100 dark:border-sky-400/12">
                          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mb-0.5">
                            বাংলা উচ্চারণ · Verified Pronunciation Guide
                          </p>
                          <p
                            className={`font-bengali ${translitTextSizeClass} text-sky-800 dark:text-sky-200`}
                          >
                            {ayah.transliterationBengali}
                          </p>
                        </div>
                      ) : (
                        !surahDetail.hasVerifiedBengaliTranslit && (
                          <div className="pt-2 border-t border-sky-100 dark:border-sky-400/12">
                            <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                              {t.quran.missingBnNoticeShort}
                            </p>
                          </div>
                        )
                      ))}

                    {/* Layer 3: English Transliteration */}
                    {preferences.quranShowEnglishTranslit &&
                      ayah.transliterationEnglish && (
                        <div className="pt-2 border-t border-sky-100 dark:border-sky-400/12">
                          <p className="text-[11px] font-medium text-[#5C7896] dark:text-[#86A4C4] mb-0.5">
                            English Transliteration · Pronunciation Guide
                          </p>
                          <p
                            className={`${translitTextSizeClass} italic leading-relaxed text-sky-900 dark:text-sky-100/90`}
                          >
                            {ayah.transliterationEnglish}
                          </p>
                        </div>
                      )}

                    {/* Layer 4: Bengali Translation */}
                    {preferences.quranShowBengali && ayah.bengali && (
                      <div className="pt-2 border-t border-sky-100 dark:border-sky-400/12">
                        <p className="text-[11px] font-medium text-[#5C7896] dark:text-[#86A4C4] mb-0.5">
                          বাংলা অনুবাদ
                        </p>
                        <p
                          className={`font-bengali ${bengaliTextSizeClass} text-[#1E3554] dark:text-[#CBE0F5]`}
                        >
                          {ayah.bengali}
                        </p>
                      </div>
                    )}

                    {/* Layer 5: English Translation */}
                    {preferences.quranShowEnglish && ayah.english && (
                      <div className="pt-2 border-t border-sky-100 dark:border-sky-400/12">
                        <p className="text-[11px] font-medium text-[#5C7896] dark:text-[#86A4C4] mb-0.5">
                          English Translation · Saheeh International
                        </p>
                        <p
                          className={`${englishTextSizeClass} leading-relaxed text-[#2C4766] dark:text-[#B9CEE6]`}
                        >
                          {ayah.english}
                        </p>
                      </div>
                    )}

                    {/* Optional Tafsir Study Architecture */}
                    {showTafsirPanel && (
                      <div className="pt-3 border-t border-sky-100 dark:border-sky-400/15 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          Tafsir Study Architecture:{' '}
                        </span>
                        {ayah.tafsir ??
                          `Verified Ayah ${surahDetail.meta.number}:${ayah.numberInSurah} (${surahDetail.meta.revelationType} revelation). Use the QALB AI Scholar for deeper contextual study referencing classical commentaries such as Tafsir Ibn Kathir.`}
                      </div>
                    )}
                  </div>
                </SurfaceCard>
              );
            })}

            <p className="text-center text-xs text-[#5C7896] dark:text-[#86A4C4] pt-2">
              {surahDetail.source}
            </p>
          </div>
        )}
          </>
        )}
      </div>
    );
  }

  // SURAH DIRECTORY OR PRINTED QURAN GALLERY VIEW
  return (
    <div className="space-y-6">
      <QuranReadingSettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <FeatureHeroBanner
        accent="emerald"
        icon={<BookOpen className="h-6 w-6 text-white" />}
        arabicTitle="ٱلْقُرْآنُ ٱلْكَرِيمُ"
        title={t.quran.title}
        subtitle={
          effectiveQuranSubView === 'printed'
            ? preferences.language === 'bn'
              ? 'প্রিন্টেড কুরআন লাইব্রেরি · অফলাইনে পড়ার জন্য অনুমোদিত মুসহাফ পিডিএফ'
              : 'Printed Quran Library · Verified Mushaf PDFs for offline reading'
            : `All 114 Surahs · ${offlineSurahSet.size} saved offline · Verified Uthmani script, বাংলা & English layers`
        }
        action={
          effectiveQuranSubView === 'digital' ? (
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/18 hover:bg-white/28 backdrop-blur-md border border-white/25 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span>{t.quran.settingsBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSurahNumber(readingProgress.surahNumber)}
                className="inline-flex min-h-[42px] max-w-full items-center gap-2 rounded-xl bg-white text-emerald-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold leading-tight text-left shadow-md hover:bg-emerald-50 cursor-pointer"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span className="break-words">
                  {t.quran.continueReading}: {readingProgress.surahNameEnglish} ({readingProgress.surahNumber}:
                  {readingProgress.ayahNumber})
                </span>
              </button>
            </div>
          ) : undefined
        }
      />

      {/* Digital Quran vs Printed Quran Library Top Switcher + Global Arabic Style Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {printedQuranEnabled && (
          <div
            role="tablist"
            aria-label="Quran reading mode"
            data-walkthrough-id="quran-mode-switcher"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-grid gap-1 p-1 rounded-2xl bg-sky-100/80 dark:bg-[#0D1E3A] border border-sky-200 dark:border-sky-400/20"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveQuranSubView === 'digital'}
              onClick={() => openNobleQuran()}
              className={`min-h-[40px] px-2 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-sm font-semibold leading-tight text-center cursor-pointer transition-all ${
                effectiveQuranSubView === 'digital'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
              }`}
            >
              {preferences.language === 'bn'
                ? 'ডিজিটাল কুরআন (১১৪ সূরা)'
                : 'Digital Quran · 114 Surahs'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveQuranSubView === 'printed'}
              onClick={() => openPrintedQuran()}
              className={`min-h-[40px] px-2 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-sm font-semibold leading-tight text-center cursor-pointer transition-all ${
                effectiveQuranSubView === 'printed'
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
              }`}
            >
              {preferences.language === 'bn'
                ? 'প্রিন্টেড কুরআন লাইব্রেরি (PDF)'
                : 'Printed Quran Library (PDF)'}
            </button>
          </div>
        )}

        {effectiveQuranSubView === 'digital' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Quran reading experience mode"
              className="inline-grid grid-cols-2 gap-1 p-1 rounded-2xl bg-sky-100/80 dark:bg-[#0D1E3A] border border-sky-200 dark:border-sky-400/20"
            >
              <button
                type="button"
                role="tab"
                aria-selected={readingMode === 'verse'}
                onClick={() => void updatePreferences({ quranReadingMode: 'verse' })}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  readingMode === 'verse'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                }`}
              >
                {preferences.language === 'bn'
                  ? 'আয়াত অনুযায়ী'
                  : preferences.language === 'ar'
                    ? 'آية بآية'
                    : 'Verse by Verse'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={readingMode === 'mushaf'}
                onClick={() => void updatePreferences({ quranReadingMode: 'mushaf' })}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  readingMode === 'mushaf'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                }`}
              >
                {preferences.language === 'bn'
                  ? 'মুসহাফ ভিউ'
                  : preferences.language === 'ar'
                    ? 'عرض المصحف'
                    : 'Mushaf View'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                {preferences.language === 'bn' ? 'আরবি ফন্ট:' : 'Arabic Style:'}
              </span>
              <ArabicStyleSelector compact />
            </div>
          </div>
        )}
      </div>

      {effectiveQuranSubView === 'printed' ? (
        <PrintedQuranGallery />
      ) : (
        <>
          {/* Search & Filter Bar */}
          <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#5C7896] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.quran.searchPlaceholder}
            aria-label="Search Quran Surahs or verses"
            className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-sky-400/25 bg-white/95 dark:bg-[#0D1A33] ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-[#0C1E38] dark:text-[#F0F7FF] placeholder:text-[#6B85A3] focus:outline-none focus:ring-2 focus:ring-sky-400/60"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-sky-100/70 dark:bg-[#0D1E3A] border border-sky-200 dark:border-sky-400/20 overflow-x-auto">
          {(['All', 'Offline', 'Meccan', 'Medinan', 'Bookmarks'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRevelationFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                revelationFilter === tab
                  ? 'bg-white dark:bg-[#19325C] text-sky-700 dark:text-sky-300 shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4]'
              }`}
            >
              {tab === 'Bookmarks'
                ? `Bookmarks (${ayahBookmarks.length})`
                : tab === 'Offline'
                  ? `${t.quran.offlineReady} (${offlineSurahSet.size})`
                  : tab}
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
              <SurfaceCard key={bm.id} accent="amber" className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-300">
                    {bm.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleBookmark(bm)}
                    className="text-xs text-[#5C7896] hover:text-rose-500 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                {bm.arabic && (
                  <p className="font-arabic text-xl text-right text-[#0C1E38] dark:text-[#F0F7FF]">
                    {bm.arabic}
                  </p>
                )}
                {bm.translation && (
                  <p className="text-sm text-[#496584] dark:text-[#98B4D4] whitespace-pre-line">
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
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              Searching verified Quran verses...
            </p>
          )}
          {verseMatches.length > 0 && (
            <SurfaceCard accent="sky" className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                Matching Verses ({verseMatches.length})
              </h3>
              <div className="divide-y divide-sky-100 dark:divide-sky-400/15">
                {verseMatches.map((m, idx) => (
                  <button
                    key={`${m.surahNumber}-${m.numberInSurah}-${idx}`}
                    type="button"
                    onClick={() => setActiveSurahNumber(m.surahNumber)}
                    className="w-full py-3 text-left hover:bg-sky-500/8 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-sky-600 dark:text-sky-300 font-mono-num">
                      {m.surahNameEnglish} {m.surahNumber}:{m.numberInSurah}
                    </p>
                    <p className="mt-1 text-sm text-[#2C4766] dark:text-[#B9CEE6] line-clamp-2">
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
              {filteredSurahs.map((surah) => {
                const isOfflineReady = offlineSurahSet.has(surah.number);
                const isAudioCached = audioCachedSet.has(surah.number);
                return (
                  <button
                    key={surah.number}
                    type="button"
                    onClick={() => setActiveSurahNumber(surah.number)}
                    className="noor-card noor-card-interactive min-h-[84px] p-3.5 sm:p-4 text-left cursor-pointer flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white font-mono-num text-sm font-bold flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                        {surah.number}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                            {surah.nameEnglish}
                          </p>
                          {isOfflineReady && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-emerald-500 shrink-0"
                              aria-label="Offline Ready"
                            />
                          )}
                          {isAudioCached && (
                            <Volume2
                              className="h-3.5 w-3.5 text-sky-500 shrink-0"
                              aria-label="Audio Cached"
                            />
                          )}
                        </div>
                        <p className="text-xs text-[#496584] dark:text-[#98B4D4] truncate">
                          {surah.meaningEnglish} · {surah.ayahCount} Ayahs
                        </p>
                        <p className="font-bengali text-xs text-[#5C7896] dark:text-[#86A4C4] truncate">
                          {surah.nameBengali} · {surah.revelationType}
                        </p>
                      </div>
                    </div>

                    <span className="font-arabic text-xl text-emerald-600 dark:text-sky-300 shrink-0">
                      {surah.nameArabic}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
        </>
      )}
    </div>
  );
}

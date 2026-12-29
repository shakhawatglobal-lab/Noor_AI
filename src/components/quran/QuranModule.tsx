import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  HardDriveDownload,
  Info,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Search,
  Share2,
  SlidersHorizontal,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { loadFullBengaliPronunciation } from '../../data/bengaliPronunciationLoader';
import { SURAHS_META } from '../../data/surahs';
import { getTranslations } from '../../i18n/translations';
import { shareIslamicText } from '../../utils/shareUtils';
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
  LoadingState,
  SurfaceCard,
} from '../ui/CommonUI';
import { ArabicStyleSelector } from '../settings/ArabicStyleSelector';
import { MushafSurahView } from './MushafSurahView';
import { QuranReadingSettingsPanel } from './QuranReadingSettingsPanel';
import { SurahBottomNav } from './SurahBottomNav';
import { SurahFazilatAccordion } from './SurahFazilatAccordion';
import { SurahHeaderCard } from './SurahHeaderCard';

const PrintedQuranGallery = lazy(() =>
  import('./PrintedQuranGallery').then((m) => ({
    default: m.PrintedQuranGallery,
  }))
);

export function QuranModule() {
  const {
    selectedSurahToOpen,
    requestedAyahToOpen,
    clearRequestedAyahToOpen,
    quranSubView,
    setQuranSubView,
    openNobleQuran,
    openPrintedQuran,
    openSurah,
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
  const [showDirectoryOptions, setShowDirectoryOptions] = useState(false);
  const [showReaderOptions, setShowReaderOptions] = useState(false);
  const [sharedAyahId, setSharedAyahId] = useState<string | null>(null);
  const [openAyahMenuId, setOpenAyahMenuId] = useState<number | null>(null);
  const [topNavConfirmWrap, setTopNavConfirmWrap] = useState<'start' | 'end' | null>(null);
  const [highlightedAyah, setHighlightedAyah] = useState<{
    surahNumber: number;
    ayahNumber: number;
  } | null>(null);
  const highlightClearTimerRef = useRef<number | null>(null);
  const lastHandledAyahTokenRef = useRef<number | null>(null);

  useEffect(() => {
    setOpenAyahMenuId(null);
  }, [activeSurahNumber]);

  useEffect(() => {
    if (openAyahMenuId === null) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-ayah-menu-root="true"]')) {
        setOpenAyahMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenAyahMenuId(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openAyahMenuId]);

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
    void loadFullBengaliPronunciation().catch(() => {
      // Fallback handled per Surah when opened
    });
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

  // Clear any pending highlight fade timer on unmount
  useEffect(() => {
    return () => {
      if (highlightClearTimerRef.current !== null) {
        window.clearTimeout(highlightClearTimerRef.current);
      }
    };
  }, []);

  // Scroll to and temporarily highlight an exact Ayah requested by an Ayat of the Day notification
  // without overwriting saved readingProgress or bookmarks.
  useEffect(() => {
    if (!requestedAyahToOpen || !surahDetail || loadingSurah) return;
    if (requestedAyahToOpen.surahNumber !== surahDetail.meta.number) return;
    if (lastHandledAyahTokenRef.current === requestedAyahToOpen.token) return;

    lastHandledAyahTokenRef.current = requestedAyahToOpen.token;
    lastRestoredKeyRef.current = `${surahDetail.meta.number}:${readingMode}`;

    const targetSurah = requestedAyahToOpen.surahNumber;
    const targetAyah = requestedAyahToOpen.ayahNumber;
    const targetId =
      readingMode === 'mushaf' ? `mushaf-ayah-${targetAyah}` : `ayah-${targetAyah}`;

    setHighlightedAyah({ surahNumber: targetSurah, ayahNumber: targetAyah });
    if (highlightClearTimerRef.current !== null) {
      window.clearTimeout(highlightClearTimerRef.current);
    }
    highlightClearTimerRef.current = window.setTimeout(() => {
      setHighlightedAyah((cur) =>
        cur && cur.surahNumber === targetSurah && cur.ayahNumber === targetAyah ? null : cur
      );
      highlightClearTimerRef.current = null;
    }, 6500);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      clearRequestedAyahToOpen();
    }, 110);

    return () => window.clearTimeout(scrollTimer);
  }, [
    requestedAyahToOpen,
    surahDetail,
    loadingSurah,
    readingMode,
    clearRequestedAyahToOpen,
  ]);

  // Restore saved last reading position when Surah finishes loading or reading mode toggles
  useEffect(() => {
    if (!surahDetail || loadingSurah) return;
    if (requestedAyahToOpen?.surahNumber === surahDetail.meta.number) {
      return;
    }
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
    requestedAyahToOpen,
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
    surahDetailRef.current = null;
    setSurahDetail(null);
    setLoadingSurah(true);
    setSurahError(null);
    setOfflineNotice(null);
    setAudioError(null);
    setTopNavConfirmWrap(null);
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

  const navigateToSurah = (targetNumber: number) => {
    const safeTarget = Math.min(114, Math.max(1, targetNumber));
    const targetMeta = SURAHS_META.find((s) => s.number === safeTarget);
    if (!targetMeta) return;
    if (safeTarget === activeSurahNumber) return;

    // Immediately silence current audio & clear stale detail ref before switching
    stopAudioPlayback();
    surahDetailRef.current = null;
    setShowReaderOptions(false);
    setTopNavConfirmWrap(null);
    setJumpAyah('');
    setAudioError(null);
    setOfflineNotice(null);

    // Sync context selection & local active Surah together
    openSurah(safeTarget);
    setActiveSurahNumber(safeTarget);

    // Update reading progress to the newly selected Surah unless user already has a saved position there
    if (readingProgress.surahNumber !== safeTarget) {
      void updateReadingProgress({
        surahNumber: safeTarget,
        ayahNumber: 1,
        surahNameEnglish: targetMeta.nameEnglish,
        surahNameArabic: targetMeta.nameArabic,
        updatedAt: new Date().toISOString(),
      });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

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
      audioRef.current.preload = 'none';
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
      ? 'text-[30px] sm:text-[36px] md:text-[40px]'
      : preferences.quranArabicSize === 'lg'
        ? 'text-[26px] sm:text-[31px] md:text-[34px]'
        : preferences.quranArabicSize === 'md'
          ? 'text-[22px] sm:text-[26px] md:text-[28px]'
          : 'text-[19px] sm:text-[22px] md:text-[24px]';

  const bengaliTextSizeClass =
    preferences.quranBengaliSize === 'lg'
      ? 'text-[17px] sm:text-[18.5px]'
      : preferences.quranBengaliSize === 'sm'
        ? 'text-[14px] sm:text-[14.5px]'
        : 'text-[15.5px] sm:text-[16.5px]';

  const englishTextSizeClass =
    preferences.quranEnglishSize === 'lg'
      ? 'text-[16.5px] sm:text-[17.5px]'
      : preferences.quranEnglishSize === 'sm'
        ? 'text-[13.5px] sm:text-[14px]'
        : 'text-[15px] sm:text-[15.5px]';

  const translitTextSizeClass =
    preferences.quranTranslitSize === 'lg'
      ? 'text-[16.5px] sm:text-[17.5px]'
      : preferences.quranTranslitSize === 'sm'
        ? 'text-[13.5px] sm:text-[14px]'
        : 'text-[15px] sm:text-[16px]';

  const isCompact = preferences.quranLayout === 'compact';

  // SURAH READER VIEW
  if (activeSurahNumber !== null) {
    const meta = SURAHS_META.find((s) => s.number === activeSurahNumber);
    const isSurahOfflineSaved = offlineSurahSet.has(activeSurahNumber);
    const isAudioOfflineSaved = audioCachedSet.has(activeSurahNumber);
    const activeAyahIndex =
      surahDetail && playingAyahNumber !== null
        ? surahDetail.ayahs.findIndex((a) => a.number === playingAyahNumber)
        : -1;
    const activePlayingAyah =
      surahDetail && activeAyahIndex >= 0 ? surahDetail.ayahs[activeAyahIndex] : null;

    const handleShareAyah = async (ayah: AyahItem) => {
      if (!surahDetail) return;
      const lines = [
        `${surahDetail.meta.nameEnglish} (${surahDetail.meta.number}:${ayah.numberInSurah})`,
        '',
        ayah.arabic,
      ];
      if (ayah.transliterationBengali) {
        lines.push('', `উচ্চারণ: ${ayah.transliterationBengali}`);
      }
      if (ayah.bengali) {
        lines.push('', ayah.bengali);
      }
      if (ayah.english) {
        lines.push('', ayah.english);
      }
      lines.push('', '— Shared from QALB (قلب)');
      const res = await shareIslamicText({
        title: `${surahDetail.meta.nameEnglish} ${surahDetail.meta.number}:${ayah.numberInSurah}`,
        text: lines.join('\n'),
      });
      if (res.ok) {
        const key = `${surahDetail.meta.number}:${ayah.numberInSurah}`;
        setSharedAyahId(key);
        window.setTimeout(() => {
          setSharedAyahId((cur) => (cur === key ? null : cur));
        }, 1800);
      }
    };

    return (
      <div
        className={`space-y-4 ${
          activePlayingAyah ? 'pb-24 sm:pb-20' : 'pb-6'
        }`}
      >
        <QuranReadingSettingsPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Minimal Top Reader Bar (Back · Prev · Surah Name & Number · Next · Options · Settings) */}
        <div className="sticky sticky-below-nav z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-1.5 bg-[#F6F2E8]/92 dark:bg-[#0B161A]/92 backdrop-blur-md">
          <div className="flex items-center justify-between gap-1 sm:gap-2 rounded-2xl border border-[#0F5C56]/12 dark:border-[#6CBDB4]/16 bg-[#FCF9F1]/96 dark:bg-[#102026]/96 px-1.5 sm:px-2 py-1 shadow-sm">
            <button
              type="button"
              onClick={() => {
                setActiveSurahNumber(null);
                setShowReaderOptions(false);
                setTopNavConfirmWrap(null);
                openNobleQuran();
              }}
              aria-label={t.quran.surahsTab}
              className="inline-flex min-h-[42px] min-w-[40px] sm:min-w-[44px] items-center justify-center gap-1 rounded-xl px-1.5 sm:px-2.5 text-sm font-medium text-[#0E2220] dark:text-[#F2EDE2] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 cursor-pointer transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span className="hidden md:inline">{t.quran.surahsTab}</span>
            </button>

            {/* Centered Prev · Surah Title & Number · Next */}
            <div className="flex items-center justify-center gap-0.5 sm:gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (activeSurahNumber > 1) {
                    navigateToSurah(activeSurahNumber - 1);
                  } else {
                    setTopNavConfirmWrap('end');
                  }
                }}
                aria-label={
                  activeSurahNumber > 1
                    ? `Previous Surah: ${SURAHS_META[activeSurahNumber - 2]?.nameEnglish ?? activeSurahNumber - 1}`
                    : 'Beginning of Quran — jump to Surah 114?'
                }
                title={
                  activeSurahNumber > 1
                    ? `Previous: ${SURAHS_META[activeSurahNumber - 2]?.nameEnglish ?? ''}`
                    : 'Beginning of Quran'
                }
                className={`inline-flex min-h-[40px] min-w-[36px] sm:min-h-[42px] sm:min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                  activeSurahNumber > 1
                    ? 'text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/10'
                    : 'text-[#89A09D] dark:text-[#5E7C79] hover:bg-emerald-500/8'
                }`}
              >
                <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
              </button>

              <div className="min-w-0 max-w-[170px] sm:max-w-[240px] text-center px-0.5">
                <p className="text-xs sm:text-sm font-bold text-[#0C2022] dark:text-[#F0F7F5] truncate">
                  {meta ? `${meta.number}. ${meta.nameEnglish}` : `Surah ${activeSurahNumber}`}
                </p>
                {meta && (
                  <p className="text-[10px] sm:text-[11px] text-[#4A6365] dark:text-[#98B7B4] truncate">
                    {meta.revelationType} · {meta.ayahCount} Ayahs
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeSurahNumber < 114) {
                    navigateToSurah(activeSurahNumber + 1);
                  } else {
                    setTopNavConfirmWrap('start');
                  }
                }}
                aria-label={
                  activeSurahNumber < 114
                    ? `Next Surah: ${SURAHS_META[activeSurahNumber]?.nameEnglish ?? activeSurahNumber + 1}`
                    : 'End of Quran — return to Surah 1?'
                }
                title={
                  activeSurahNumber < 114
                    ? `Next: ${SURAHS_META[activeSurahNumber]?.nameEnglish ?? ''}`
                    : 'End of Quran'
                }
                className={`inline-flex min-h-[40px] min-w-[36px] sm:min-h-[42px] sm:min-w-[42px] items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                  activeSurahNumber < 114
                    ? 'text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/10'
                    : 'text-[#89A09D] dark:text-[#5E7C79] hover:bg-emerald-500/8'
                }`}
              >
                <ChevronRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                aria-expanded={showReaderOptions}
                aria-label="Translation and reading options"
                title="Translation & quick options"
                onClick={() => setShowReaderOptions((v) => !v)}
                className={`inline-flex min-h-[42px] min-w-[38px] sm:min-w-[44px] items-center justify-center rounded-xl cursor-pointer transition-colors ${
                  showReaderOptions
                    ? 'bg-emerald-700 text-white'
                    : 'text-[#2B4647] dark:text-[#CBE2DF] hover:bg-emerald-500/10'
                }`}
              >
                <Globe className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.quran.settingsBtn}
                title={t.quran.settingsBtn}
                className="inline-flex min-h-[42px] min-w-[38px] sm:min-w-[44px] items-center justify-center rounded-xl text-[#2B4647] dark:text-[#CBE2DF] hover:bg-emerald-500/10 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          {topNavConfirmWrap && (
            <div
              role="dialog"
              aria-live="polite"
              className="mt-2 rounded-2xl border border-amber-600/25 dark:border-amber-400/25 bg-[#FCFBF7] dark:bg-[#0D1E22] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-md"
            >
              <p className="text-[#27403F] dark:text-[#CFE3E0]">
                {topNavConfirmWrap === 'start'
                  ? 'You are at Surah 114 (An-Nas), the end of the Quran. Return to Surah 1 (Al-Fatihah)?'
                  : 'You are at Surah 1 (Al-Fatihah), the beginning of the Quran. Jump to Surah 114 (An-Nas)?'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTopNavConfirmWrap(null)}
                  className="min-h-[36px] px-3 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 text-[#315452] dark:text-[#B9D3CE] font-medium cursor-pointer"
                >
                  Stay Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = topNavConfirmWrap === 'start' ? 1 : 114;
                    setTopNavConfirmWrap(null);
                    navigateToSurah(target);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white font-semibold cursor-pointer"
                >
                  {topNavConfirmWrap === 'start' ? 'Go to Al-Fatihah' : 'Go to An-Nas'}
                </button>
              </div>
            </div>
          )}

          {/* Progressive Disclosure: Compact Translation / Mode / Offline Drawer */}
          {showReaderOptions && (
            <div className="mt-2 rounded-2xl border border-[#0F5C56]/14 dark:border-[#6CBDB4]/18 bg-[#FCF9F1] dark:bg-[#102026] p-3.5 shadow-lg shadow-[#06211F]/12 space-y-3">
              {/* View Mode & Layer Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Quran reading experience mode"
                  className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F5C56]/6 dark:bg-[#0B171B]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={readingMode === 'verse'}
                    onClick={() => void updatePreferences({ quranReadingMode: 'verse' })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      readingMode === 'verse'
                        ? 'bg-[#0F5C56] dark:bg-[#1E6B64] text-[#FCF9F1] shadow-sm'
                        : 'text-[#3F5C59] dark:text-[#9CB5B1]'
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
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      readingMode === 'mushaf'
                        ? 'bg-[#0F5C56] dark:bg-[#1E6B64] text-[#FCF9F1] shadow-sm'
                        : 'text-[#3F5C59] dark:text-[#9CB5B1]'
                    }`}
                  >
                    {preferences.language === 'bn'
                      ? 'মুসহাফ ভিউ'
                      : preferences.language === 'ar'
                        ? 'عرض المصحف'
                        : 'Mushaf View'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeSurahNumber <= 1}
                    onClick={() => navigateToSurah(activeSurahNumber - 1)}
                    aria-label="Previous Surah"
                    className="min-h-[38px] px-2.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeSurahNumber >= 114}
                    onClick={() => navigateToSurah(activeSurahNumber + 1)}
                    aria-label="Next Surah"
                    className="min-h-[38px] px-2.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'quranShowArabic', label: 'Arabic', val: preferences.quranShowArabic },
                    {
                      key: 'quranShowBengaliTranslit',
                      label: 'বাংলা উচ্চারণ',
                      val: preferences.quranShowBengaliTranslit,
                    },
                    { key: 'quranShowBengali', label: 'বাংলা অনুবাদ', val: preferences.quranShowBengali },
                    { key: 'quranShowEnglish', label: 'English', val: preferences.quranShowEnglish },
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
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      item.val
                        ? 'bg-emerald-700 text-white border-transparent'
                        : 'bg-white dark:bg-[#08131E] text-[#4A6365] dark:text-[#98B7B4] border-emerald-900/15 dark:border-emerald-400/20'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <button
                  type="button"
                  aria-pressed={showTafsirPanel}
                  onClick={() => setShowTafsirPanel((v) => !v)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    showTafsirPanel
                      ? 'bg-teal-700 text-white border-transparent'
                      : 'bg-white dark:bg-[#08131E] text-[#4A6365] dark:text-[#98B7B4] border-emerald-900/15 dark:border-emerald-400/20'
                  }`}
                >
                  Tafsir
                </button>
              </div>

              <div className="pt-2 border-t border-emerald-900/10 dark:border-emerald-400/12 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <ArabicStyleSelector compact />
                  {meta && !isSurahOfflineSaved && (
                    <button
                      type="button"
                      disabled={savingTextOffline}
                      onClick={() => void handleSaveTextOffline(meta.number)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 disabled:opacity-50 cursor-pointer"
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
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-2.5 text-xs font-semibold text-[#1E3B3C] dark:text-[#CBE2DF] disabled:opacity-50 cursor-pointer"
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
                </div>

                {meta && (
                  <form onSubmit={handleJumpToAyah} className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={meta.ayahCount}
                      value={jumpAyah}
                      onChange={(e) => setJumpAyah(e.target.value)}
                      placeholder={`Ayah 1–${meta.ayahCount}`}
                      aria-label="Jump to Ayah number"
                      className="w-24 min-h-[36px] rounded-lg border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-2 text-xs font-mono-num text-[#0C2022] dark:text-[#F0F7F5]"
                    />
                    <button
                      type="submit"
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Go
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mushaf Continuous Reading Mode OR Calm Verse-by-Verse Reading Surface */}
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
            onSelectSurah={(num) => navigateToSurah(num)}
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
            highlightedAyahNumber={
              highlightedAyah && highlightedAyah.surahNumber === meta.number
                ? highlightedAyah.ayahNumber
                : null
            }
            t={t}
          />
        ) : (
          <>
            {/* Warm-Ivory Surah Header with Monochrome Heritage Ink Art */}
            {meta && (() => {
              const targetAyah =
                surahDetail && surahDetail.ayahs.length > 0
                  ? activePlayingAyah ?? surahDetail.ayahs[0]
                  : null;
              return (
                <div className="space-y-2">
                  <SurahHeaderCard
                    meta={meta}
                    language={preferences.language}
                    isSurahOfflineSaved={isSurahOfflineSaved}
                    canPlayAudio={Boolean(targetAyah)}
                    isAudioPlaying={isAudioPlaying}
                    isAudioLoading={loadingAyahNumber !== null}
                    playLabel={
                      isAudioPlaying
                        ? t.quran.pauseAudio
                        : activePlayingAyah
                          ? 'Resume'
                          : t.quran.playSurah
                    }
                    onPlayClick={
                      targetAyah ? () => void playAyah(targetAyah) : undefined
                    }
                  />
                  <SurahFazilatAccordion meta={meta} language={preferences.language} />
                </div>
              );
            })()}

            {/* Quiet inline offline/notice messages only when present */}
            {(offlineNotice || audioError || (loadedFromCache && !isOnline)) && (
              <div className="px-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {loadedFromCache && !isOnline && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                    <WifiOff className="h-3.5 w-3.5" />
                    Reading offline
                  </span>
                )}
                {offlineNotice && (
                  <span className="font-medium text-emerald-700 dark:text-emerald-300">
                    {offlineNotice}
                  </span>
                )}
                {audioError && (
                  <span className="font-medium text-amber-700 dark:text-amber-300">
                    {audioError}
                  </span>
                )}
              </div>
            )}

            {/* Loading / Error States */}
            {loadingSurah && (
              <LoadingState message="Loading verified Arabic, pronunciation & translation..." />
            )}
            {surahError && (
              <ErrorState
                message={surahError}
                onRetry={() => setSurahRetryCount((c) => c + 1)}
              />
            )}

            {/* Calm Distraction-Free Reading Surface */}
            {!loadingSurah && !surahError && surahDetail && (
              <article
                aria-label={`Surah ${surahDetail.meta.nameEnglish}`}
                className="rounded-3xl border border-[#0F5C56]/11 dark:border-[#6CBDB4]/14 bg-[#FCF9F1] dark:bg-[#0E1B20] overflow-hidden"
              >
                <div className="mx-auto max-w-3xl px-4 sm:px-8 md:px-10 py-6 sm:py-8">
                  {/* Bismillah Header */}
                  {activeSurahNumber !== 1 &&
                    activeSurahNumber !== 9 &&
                    preferences.quranShowArabic && (
                      <div className="pb-6 mb-4 border-b border-[#0F5C56]/10 dark:border-[#6CBDB4]/12 text-center">
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-[26px] sm:text-[32px] text-[#0E3F3B] dark:text-[#E6C987] leading-[2]"
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </p>
                        {(preferences.quranShowBengali || preferences.quranShowEnglish) && (
                          <p
                            dir="ltr"
                            className={`mt-1 text-[13px] text-[#4A6461] dark:text-[#9DB6B2] ${
                              preferences.quranShowBengali ? 'font-bengali' : ''
                            }`}
                          >
                            {preferences.quranShowBengali
                              ? 'পরম করুণাময় অতি দয়ালু আল্লাহর নামে'
                              : 'In the name of Allah, the Entirely Merciful, the Especially Merciful'}
                          </p>
                        )}
                      </div>
                    )}

                  {activeLayerCount === 0 && (
                    <EmptyState
                      title="All Quran reading layers are turned off"
                      description="Enable Arabic, pronunciation, or translation inside Reading Settings."
                      action={
                        <button
                          type="button"
                          onClick={() =>
                            void updatePreferences({
                              quranShowArabic: true,
                              quranShowBengaliTranslit: true,
                              quranShowBengali: true,
                            })
                          }
                          className="min-h-[44px] px-5 rounded-xl bg-[#0F5C56] dark:bg-[#1E6B64] text-[#FCF9F1] text-xs font-semibold cursor-pointer"
                        >
                          Restore Defaults
                        </button>
                      }
                    />
                  )}

                  {/* Clean Unboxed Vertical Verse Stream */}
                  <div className="divide-y divide-[#0F5C56]/10 dark:divide-[#6CBDB4]/12">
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
                      const isAyatHighlighted =
                        highlightedAyah?.surahNumber === surahDetail.meta.number &&
                        highlightedAyah?.ayahNumber === ayah.numberInSurah;
                      const isShared =
                        sharedAyahId ===
                        `${surahDetail.meta.number}:${ayah.numberInSurah}`;
                      const isMenuOpen = openAyahMenuId === ayah.number;

                      return (
                        <section
                          key={ayah.number}
                          id={`ayah-${ayah.numberInSurah}`}
                          aria-label={`Ayah ${surahDetail.meta.number}:${ayah.numberInSurah}`}
                          className={`${
                            isCompact ? 'py-5 space-y-3' : 'py-7 sm:py-8 space-y-4'
                          } first:pt-2 last:pb-3 rounded-2xl transition-all duration-500 ${
                            isAyatHighlighted
                              ? 'bg-emerald-500/[0.09] dark:bg-emerald-400/[0.12] ring-2 ring-emerald-500/55 dark:ring-[#D4B572]/60 px-3 -mx-3'
                              : isPlayingThis
                                ? 'bg-[#0F5C56]/[0.06] dark:bg-[#6CBDB4]/[0.08] px-3 -mx-3'
                                : isCurrentProgress
                                  ? 'bg-[#B5944E]/[0.07] dark:bg-[#D4B572]/[0.07] px-3 -mx-3'
                                  : ''
                          }`}
                        >
                          {/* Top Row: Ayah Badge + Bookmark, Audio Play, More Options */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`inline-flex items-center justify-center min-w-[30px] h-[30px] px-2 rounded-lg border font-mono-num text-xs font-semibold tabular-nums ${
                                  isAyatHighlighted
                                    ? 'border-emerald-500/60 bg-emerald-500/18 text-emerald-800 dark:border-[#D4B572]/60 dark:bg-[#D4B572]/20 dark:text-[#F4DEAA]'
                                    : isPlayingThis
                                      ? 'border-[#0F5C56]/40 bg-[#0F5C56]/10 text-[#0F5C56] dark:border-[#6CBDB4]/40 dark:bg-[#6CBDB4]/15 dark:text-[#8ED1C6]'
                                      : isCurrentProgress
                                        ? 'border-[#B5944E]/45 bg-[#B5944E]/12 text-[#8C6D2C] dark:border-[#D4B572]/45 dark:bg-[#D4B572]/14 dark:text-[#E6C987]'
                                        : 'border-[#0F5C56]/16 dark:border-[#D4B572]/22 bg-[#F5F0E4]/70 dark:bg-[#13232A]/70 text-[#2E524E] dark:text-[#C5D6D2]'
                                }`}
                              >
                                {ayah.numberInSurah}
                              </span>
                              {isAyatHighlighted ? (
                                <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#E6C987] whitespace-nowrap">
                                  {preferences.language === 'bn'
                                    ? 'আজকের আয়াত'
                                    : preferences.language === 'ar'
                                      ? 'آية اليوم'
                                      : 'Ayat of the Day'}
                                </span>
                              ) : isCurrentProgress ? (
                                <span className="text-[11px] font-medium text-[#8C6D2C] dark:text-[#D4B572] whitespace-nowrap">
                                  Last read
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark Ayah'}
                                aria-pressed={bookmarked}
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
                                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572]"
                              >
                                <Bookmark
                                  className={`h-[18px] w-[18px] ${
                                    bookmarked
                                      ? 'fill-[#B5944E] text-[#9A7B3A] dark:fill-[#D4B572] dark:text-[#D4B572]'
                                      : 'text-[#4F6B68] dark:text-[#98B2AE]'
                                  }`}
                                />
                              </button>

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
                                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4F6B68] dark:text-[#98B2AE] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 hover:text-[#0F5C56] dark:hover:text-[#8ED1C6] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572]"
                              >
                                {isLoadingThis ? (
                                  <Loader2 className="h-[18px] w-[18px] animate-spin text-[#0F5C56] dark:text-[#8ED1C6]" />
                                ) : isPlayingThis ? (
                                  <Pause className="h-[18px] w-[18px] text-[#0F5C56] dark:text-[#8ED1C6]" />
                                ) : (
                                  <Play className="h-[18px] w-[18px]" />
                                )}
                              </button>

                              <div className="relative" data-ayah-menu-root="true">
                                <button
                                  type="button"
                                  aria-label={`More options for Ayah ${ayah.numberInSurah}`}
                                  aria-expanded={isMenuOpen}
                                  aria-haspopup="menu"
                                  onClick={() =>
                                    setOpenAyahMenuId((cur) =>
                                      cur === ayah.number ? null : ayah.number
                                    )
                                  }
                                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#4F6B68] dark:text-[#98B2AE] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 hover:text-[#0F5C56] dark:hover:text-[#E6C987] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5C56] dark:focus-visible:ring-[#D4B572]"
                                >
                                  {isShared ? (
                                    <CheckCircle2 className="h-[18px] w-[18px] text-[#0F5C56] dark:text-[#8ED1C6]" />
                                  ) : (
                                    <MoreHorizontal className="h-[18px] w-[18px]" />
                                  )}
                                </button>

                                {isMenuOpen && (
                                  <div
                                    role="menu"
                                    className="absolute right-0 top-[calc(100%+4px)] z-30 w-48 rounded-xl border border-[#0F5C56]/14 dark:border-[#6CBDB4]/20 bg-[#FCF9F1] dark:bg-[#13232A] py-1 shadow-lg shadow-[#06211F]/18"
                                  >
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenAyahMenuId(null);
                                        void updateReadingProgress({
                                          surahNumber: surahDetail.meta.number,
                                          ayahNumber: ayah.numberInSurah,
                                          surahNameEnglish: surahDetail.meta.nameEnglish,
                                          surahNameArabic: surahDetail.meta.nameArabic,
                                          updatedAt: new Date().toISOString(),
                                        });
                                      }}
                                      className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-left text-xs font-medium text-[#163533] dark:text-[#E5ECE9] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 cursor-pointer"
                                    >
                                      <Check
                                        className={`h-4 w-4 shrink-0 ${
                                          isCurrentProgress
                                            ? 'text-[#0F5C56] dark:text-[#8ED1C6]'
                                            : 'text-[#55706D] dark:text-[#93AEAA]'
                                        }`}
                                      />
                                      <span>
                                        {isCurrentProgress ? 'Saved as last read' : 'Mark as last read'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenAyahMenuId(null);
                                        void updatePreferences({ quranReadingMode: 'mushaf' });
                                      }}
                                      className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-left text-xs font-medium text-[#163533] dark:text-[#E5ECE9] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 cursor-pointer"
                                    >
                                      <BookOpen className="h-4 w-4 shrink-0 text-[#55706D] dark:text-[#93AEAA]" />
                                      <span>Mushaf view</span>
                                    </button>

                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenAyahMenuId(null);
                                        void handleShareAyah(ayah);
                                      }}
                                      className="w-full min-h-[42px] px-3.5 flex items-center gap-2.5 text-left text-xs font-medium text-[#163533] dark:text-[#E5ECE9] hover:bg-[#0F5C56]/8 dark:hover:bg-[#6CBDB4]/10 cursor-pointer"
                                    >
                                      <Share2 className="h-4 w-4 shrink-0 text-[#55706D] dark:text-[#93AEAA]" />
                                      <span>Share Ayah</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* 1. Primary: Large Elegant Arabic Verse (RTL) */}
                          {preferences.quranShowArabic && (
                            <p
                              dir="rtl"
                              lang="ar"
                              className={`font-arabic ${arabicTextSizeClass} leading-[2.3] text-right text-[#0D2221] dark:text-[#F3EFE6] select-text pt-1`}
                            >
                              {ayah.arabic}
                            </p>
                          )}

                          {/* 2. Bengali Pronunciation / Transliteration (LTR) */}
                          {preferences.quranShowBengaliTranslit &&
                            ayah.transliterationBengali && (
                              <p
                                dir="ltr"
                                lang="bn"
                                className={`font-bengali ${translitTextSizeClass} font-medium leading-[1.8] text-left text-[#185852] dark:text-[#8ED1C6] select-text`}
                              >
                                {ayah.transliterationBengali}
                              </p>
                            )}

                          {/* 3. Optional English Transliteration (LTR) */}
                          {preferences.quranShowEnglishTranslit &&
                            ayah.transliterationEnglish && (
                              <p
                                dir="ltr"
                                lang="en"
                                className={`${translitTextSizeClass} italic leading-[1.7] text-left text-[#2D5A57] dark:text-[#A3C7C1] select-text`}
                              >
                                {ayah.transliterationEnglish}
                              </p>
                            )}

                          {/* 4. Bengali Translation (LTR) */}
                          {preferences.quranShowBengali && ayah.bengali && (
                            <p
                              dir="ltr"
                              lang="bn"
                              className={`font-bengali ${bengaliTextSizeClass} leading-[1.85] text-left text-[#1A2B2A] dark:text-[#DCE6E3] select-text`}
                            >
                              {ayah.bengali}
                            </p>
                          )}

                          {/* 5. Optional English Translation (LTR) */}
                          {preferences.quranShowEnglish && ayah.english && (
                            <p
                              dir="ltr"
                              lang="en"
                              className={`${englishTextSizeClass} leading-[1.75] text-left text-[#2E4442] dark:text-[#BACCC8] select-text`}
                            >
                              {ayah.english}
                            </p>
                          )}

                          {/* Optional Tafsir Study Note */}
                          {showTafsirPanel && (
                            <p
                              dir="ltr"
                              className="pt-2.5 border-t border-[#0F5C56]/10 dark:border-[#6CBDB4]/10 text-[12.5px] leading-relaxed text-[#425E5B] dark:text-[#9CB5B1]"
                            >
                              <span className="font-semibold text-[#0F5C56] dark:text-[#82C9BF]">
                                Tafsir:{' '}
                              </span>
                              {ayah.tafsir ??
                                `Ayah ${surahDetail.meta.number}:${ayah.numberInSurah} (${surahDetail.meta.revelationType}). Open QALB AI Scholar for classical commentary study.`}
                            </p>
                          )}
                        </section>
                      );
                    })}
                  </div>
                </div>

                {/* Previous / Current / Next Surah Navigation Footer */}
                <SurahBottomNav
                  currentMeta={surahDetail.meta}
                  language={preferences.language}
                  onNavigateSurah={navigateToSurah}
                />
              </article>
            )}

            {!loadingSurah && !surahError && surahDetail && (
              <div className="space-y-2 pt-1">
                {preferences.quranShowBengaliTranslit &&
                  !surahDetail.hasVerifiedBengaliTranslit && (
                    <div className="mx-auto max-w-3xl rounded-xl border border-[#0F5C56]/12 dark:border-[#6CBDB4]/14 bg-[#F5F0E4]/80 dark:bg-[#102026]/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] leading-relaxed text-[#3B5754] dark:text-[#9FB8B4]">
                      <div className="flex items-start gap-2 min-w-0">
                        <Info className="h-3.5 w-3.5 text-[#9A7B3A] dark:text-[#D4B572] shrink-0 mt-0.5" />
                        <p>
                          {surahDetail.bengaliTranslitNote ?? t.quran.missingBnNoticeShort}
                        </p>
                      </div>
                      {!preferences.quranShowEnglishTranslit && (
                        <button
                          type="button"
                          onClick={() =>
                            void updatePreferences({ quranShowEnglishTranslit: true })
                          }
                          className="min-h-[34px] px-3 rounded-lg border border-[#0F5C56]/25 dark:border-[#6CBDB4]/30 bg-[#0F5C56]/8 dark:bg-[#6CBDB4]/12 text-[#0F5C56] dark:text-[#90D3C8] text-[11px] font-semibold whitespace-nowrap cursor-pointer hover:bg-[#0F5C56]/14"
                        >
                          {t.quran.enableEnglishTranslitBtn}
                        </button>
                      )}
                    </div>
                  )}

                <p className="text-center text-xs text-[#4F6B68] dark:text-[#8FA9A5]">
                  {surahDetail.source}
                </p>
              </div>
            )}
          </>
        )}

        {/* Compact Fixed Bottom Audio Player (when actively reciting) */}
        {activePlayingAyah && surahDetail && (
          <div className="fixed left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-40 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] lg:bottom-4">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4B572]/25 bg-[#0D2B28]/96 dark:bg-[#10252C]/96 backdrop-blur-md px-3 py-2 text-[#F5F1E8] shadow-[0_14px_34px_-10px_rgba(6,28,25,0.65)]">
              <div className="min-w-0 flex-1 pl-1">
                <p className="text-xs font-semibold truncate">
                  {surahDetail.meta.nameEnglish} · {surahDetail.meta.number}:
                  {activePlayingAyah.numberInSurah}
                </p>
                <p className="text-[11px] text-[#9FD3CB] truncate">
                  {loadingAyahNumber !== null
                    ? 'Buffering recitation...'
                    : isAudioPlaying
                      ? 'Reciting Ayah'
                      : 'Paused'}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={activeAyahIndex <= 0}
                  aria-label="Previous Ayah"
                  onClick={() => {
                    if (activeAyahIndex > 0) {
                      void playAyah(surahDetail.ayahs[activeAyahIndex - 1]);
                    }
                  }}
                  className="h-9 w-9 rounded-xl flex items-center justify-center hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  aria-label={isAudioPlaying ? 'Pause recitation' : 'Play recitation'}
                  onClick={() => void playAyah(activePlayingAyah)}
                  className="h-10 w-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052320] flex items-center justify-center cursor-pointer"
                >
                  {loadingAyahNumber !== null ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isAudioPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={activeAyahIndex >= surahDetail.ayahs.length - 1}
                  aria-label="Next Ayah"
                  onClick={() => {
                    if (activeAyahIndex < surahDetail.ayahs.length - 1) {
                      void playAyah(surahDetail.ayahs[activeAyahIndex + 1]);
                    }
                  }}
                  className="h-9 w-9 rounded-xl flex items-center justify-center hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  aria-label="Stop audio"
                  onClick={stopAudioPlayback}
                  className="h-9 w-9 rounded-xl flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SURAH DIRECTORY OR PRINTED QURAN GALLERY VIEW
  const hasActiveDirectoryFilter = revelationFilter !== 'All';

  return (
    <div className="space-y-5">
      <QuranReadingSettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Compact Quran-Specific Header */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[1.7rem] font-semibold tracking-tight text-[#0B4F4A] dark:text-[#ECF6F4] leading-tight truncate">
            {t.quran.title}
          </h1>
          <p className="mt-0.5 text-xs text-[#526D6B] dark:text-[#8FB0AC] truncate tabular-nums">
            {effectiveQuranSubView === 'printed'
              ? preferences.language === 'bn'
                ? 'প্রিন্টেড কুরআন লাইব্রেরি · অফলাইন পিডিএফ'
                : 'Printed Quran Library · Offline Mushaf PDFs'
              : `${readingProgress.surahNameEnglish} ${readingProgress.surahNumber}:${readingProgress.ayahNumber} · ${offlineSurahSet.size} saved offline`}
          </p>
        </div>

        {effectiveQuranSubView === 'digital' && (
          <button
            type="button"
            onClick={() => setActiveSurahNumber(readingProgress.surahNumber)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0B4F4A] hover:bg-[#0D625C] dark:bg-[#19746B] dark:hover:bg-[#1D867C] text-[#FDFBF7] px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.quran.continueReading}</span>
            <span className="sm:hidden">Resume</span>
          </button>
        )}
      </header>

      {/* Minimal Search Row + Single Progressive-Disclosure Options Button */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          {effectiveQuranSubView === 'digital' ? (
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-[#547073] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.quran.searchPlaceholder}
                aria-label="Search Quran Surahs or verses"
                className="w-full min-h-[46px] rounded-xl border border-emerald-900/12 dark:border-emerald-400/20 bg-white dark:bg-[#0A1724] ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm text-[#0C2022] dark:text-[#F0F7F5] placeholder:text-[#6B8587] focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
              />
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => openNobleQuran()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#0A1724] px-3.5 text-sm font-medium text-[#0C2022] dark:text-[#F0F7F5] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                <span>{preferences.language === 'bn' ? 'ডিজিটাল কুরআন' : 'Digital Quran'}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={showDirectoryOptions}
            aria-label="Filters and Quran options"
            onClick={() => setShowDirectoryOptions((v) => !v)}
            className={`relative inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
              showDirectoryOptions || hasActiveDirectoryFilter
                ? 'border-emerald-600/40 bg-emerald-700 text-white shadow-sm'
                : 'border-emerald-900/12 dark:border-emerald-400/20 bg-white dark:bg-[#0A1724] text-[#1E3B3C] dark:text-[#CBE2DF] hover:border-emerald-500/40'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">
              {preferences.language === 'bn' ? 'বিকল্প' : 'Options'}
            </span>
          </button>
        </div>

        {/* Quiet active filter indicator */}
        {effectiveQuranSubView === 'digital' &&
          hasActiveDirectoryFilter &&
          !showDirectoryOptions && (
            <div className="flex items-center gap-2 text-xs text-[#4A6365] dark:text-[#98B7B4] px-1">
              <span>
                Filter:{' '}
                <strong className="text-emerald-800 dark:text-emerald-300">
                  {revelationFilter}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setRevelationFilter('All')}
                className="font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Show all
              </button>
            </div>
          )}

        {/* Collapsible Secondary Controls Drawer */}
        {showDirectoryOptions && (
          <div className="rounded-2xl border border-emerald-900/12 dark:border-emerald-400/20 bg-[#FCFBF7] dark:bg-[#0A1724] p-4 space-y-4 shadow-sm">
            {/* Digital vs Printed Switch */}
            {printedQuranEnabled && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#547073] dark:text-[#8FB0AD]">
                  Library Mode
                </p>
                <div
                  role="tablist"
                  aria-label="Quran reading mode"
                  data-walkthrough-id="quran-mode-switcher"
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-emerald-950/6 dark:bg-[#07111C]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveQuranSubView === 'digital'}
                    onClick={() => openNobleQuran()}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      effectiveQuranSubView === 'digital'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-[#4A6365] dark:text-[#98B7B4]'
                    }`}
                  >
                    {preferences.language === 'bn'
                      ? 'ডিজিটাল কুরআন'
                      : 'Digital Quran'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveQuranSubView === 'printed'}
                    onClick={() => openPrintedQuran()}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      effectiveQuranSubView === 'printed'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-[#4A6365] dark:text-[#98B7B4]'
                    }`}
                  >
                    {preferences.language === 'bn'
                      ? 'প্রিন্টেড কুরআন (PDF)'
                      : 'Printed Quran (PDF)'}
                  </button>
                </div>
              </div>
            )}

            {effectiveQuranSubView === 'digital' && (
              <>
                {/* Filters */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#547073] dark:text-[#8FB0AD]">
                    Filter Surahs
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['All', 'Offline', 'Meccan', 'Medinan', 'Bookmarks'] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setRevelationFilter(tab)}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                            revelationFilter === tab
                              ? 'bg-emerald-700 text-white border-transparent'
                              : 'bg-white dark:bg-[#08131E] text-[#4A6365] dark:text-[#98B7B4] border-emerald-900/12 dark:border-emerald-400/20'
                          }`}
                        >
                          {tab === 'Bookmarks'
                            ? `Bookmarks (${ayahBookmarks.length})`
                            : tab === 'Offline'
                              ? `${t.quran.offlineReady} (${offlineSurahSet.size})`
                              : tab}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Reading Mode, Arabic Script & Display Layers */}
                <div className="pt-3 border-t border-emerald-900/10 dark:border-emerald-400/12 flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Quran reading experience mode"
                    className="inline-grid grid-cols-2 gap-1 p-1 rounded-xl bg-emerald-950/6 dark:bg-[#07111C]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={readingMode === 'verse'}
                      onClick={() => void updatePreferences({ quranReadingMode: 'verse' })}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        readingMode === 'verse'
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-[#4A6365] dark:text-[#98B7B4]'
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
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        readingMode === 'mushaf'
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-[#4A6365] dark:text-[#98B7B4]'
                      }`}
                    >
                      {preferences.language === 'bn'
                        ? 'মুসহাফ ভিউ'
                        : preferences.language === 'ar'
                          ? 'عرض المصحف'
                          : 'Mushaf View'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ArabicStyleSelector compact />
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 dark:border-emerald-400/25 bg-white dark:bg-[#08131E] px-3 text-xs font-semibold text-[#1E3B3C] dark:text-[#CBE2DF] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{t.quran.settingsBtn}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {effectiveQuranSubView === 'printed' ? (
        <Suspense fallback={<LoadingState message="Loading Printed Quran library..." />}>
          <PrintedQuranGallery />
        </Suspense>
      ) : (
        <>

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
                    className="rounded-2xl border border-emerald-900/10 dark:border-emerald-400/15 bg-[#FCFBF7] dark:bg-[#0A1724] hover:border-emerald-600/35 hover:shadow-sm min-h-[82px] p-3.5 sm:p-4 text-left cursor-pointer flex items-center justify-between gap-3 group transition-all"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="h-11 w-11 rounded-xl bg-emerald-900/8 dark:bg-emerald-400/12 border border-emerald-800/15 dark:border-emerald-300/20 text-emerald-900 dark:text-emerald-200 font-mono-num text-sm font-bold flex items-center justify-center shrink-0 group-hover:bg-emerald-700 group-hover:text-white group-hover:border-emerald-700 transition-colors">
                        {surah.number}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-[#0C2022] dark:text-[#F0F7F5] truncate">
                            {surah.nameEnglish}
                          </p>
                          {isOfflineReady && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                              aria-label="Offline Ready"
                            />
                          )}
                          {isAudioCached && (
                            <Volume2
                              className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300 shrink-0"
                              aria-label="Audio Cached"
                            />
                          )}
                        </div>
                        <p className="text-xs text-[#4A6365] dark:text-[#98B7B4] truncate">
                          {surah.meaningEnglish} · {surah.ayahCount} Ayahs
                        </p>
                        <p className="font-bengali text-xs text-[#5E787A] dark:text-[#84A5A2] truncate">
                          {surah.nameBengali} · {surah.revelationType}
                        </p>
                      </div>
                    </div>

                    <span className="font-arabic text-xl text-emerald-800 dark:text-amber-200/90 shrink-0">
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

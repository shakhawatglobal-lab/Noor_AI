import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Download,
  Pause,
  Play,
  Trash2,
  WifiOff,
} from 'lucide-react';
import nuraniCover from '../../assets/covers/nurani_quran.jpg';
import colorTajweedCover from '../../assets/covers/color_tajweed.jpg';
import hafiziSaudiCover from '../../assets/covers/hafizi_saudi.jpg';
import mushafMadinahCover from '../../assets/covers/mushaf_madinah.jpg';
import colorTajweedHafiziCover from '../../assets/covers/color_tajweed_hafizi.jpg';
import { useNoor } from '../../context/NoorContext';
import {
  PRINTED_QURAN_EDITIONS,
  type PrintedQuranEdition,
} from '../../data/printedQuranEditions';
import {
  deleteEditionDownload,
  isDownloadActive,
  pauseDownload,
  startOrResumeDownload,
  subscribePrintedQuranRecords,
  type PrintedQuranRecord,
} from '../../services/printedQuranStorage';
import { verifyOnlineConnectivity } from '../../services/pwa';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { QuranBook3D, type QuranBookMaterial } from './QuranBook3D';

const PrintedQuranReader = lazy(() =>
  import('./PrintedQuranReader').then((m) => ({
    default: m.PrintedQuranReader,
  }))
);

const ORIGINAL_QURAN_COVERS: Record<string, string> = {
  'nurani-quran': nuraniCover,
  'color-tajweed': colorTajweedCover,
  'hafizi-saudi': hafiziSaudiCover,
  'mushaf-madinah': mushafMadinahCover,
  'color-tajweed-hafizi': colorTajweedHafiziCover,
};

const QURAN_BOOK_MATERIALS: Record<string, QuranBookMaterial> = {
  'nurani-quran': {
    aspectRatio: 180 / 282,
    boardColor: '#FAF7F0',
    boardEdgeColor: '#C58A34',
    spineColor: '#7C3A19',
    accentColor: '#DFB048',
    pageStyle: 'gold-cream',
    thicknessPx: 26,
  },
  'color-tajweed': {
    aspectRatio: 180 / 263,
    boardColor: '#162C1E',
    boardEdgeColor: '#254531',
    spineColor: '#102217',
    accentColor: '#D6B46C',
    pageStyle: 'ivory-sage',
    thicknessPx: 30,
  },
  'hafizi-saudi': {
    aspectRatio: 180 / 255,
    boardColor: '#F7F5EE',
    boardEdgeColor: '#5B7068',
    spineColor: '#3C544C',
    accentColor: '#C67B39',
    pageStyle: 'cream',
    thicknessPx: 28,
  },
  'mushaf-madinah': {
    aspectRatio: 180 / 277,
    boardColor: '#194123',
    boardEdgeColor: '#295D36',
    spineColor: '#12311A',
    accentColor: '#D8B857',
    pageStyle: 'gold-cream',
    thicknessPx: 27,
  },
  'color-tajweed-hafizi': {
    aspectRatio: 180 / 238,
    boardColor: '#480909',
    boardEdgeColor: '#6E1414',
    spineColor: '#340505',
    accentColor: '#D7B56D',
    pageStyle: 'gold-cream',
    thicknessPx: 29,
  },
};

const DEFAULT_BOOK_MATERIAL: QuranBookMaterial = {
  aspectRatio: 0.68,
  boardColor: '#143326',
  boardEdgeColor: '#234F3C',
  spineColor: '#0E241B',
  accentColor: '#D6B46C',
  pageStyle: 'gold-cream',
  thicknessPx: 27,
};

export function PrintedQuranGallery() {
  const { preferences, isOnline } = useNoor();
  const lang = preferences.language;
  const [records, setRecords] = useState<Record<string, PrintedQuranRecord>>({});
  const [activeReaderEditionId, setActiveReaderEditionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const availableEditions = useMemo(
    () => PRINTED_QURAN_EDITIONS.filter((ed) => ed.availability === 'downloadable'),
    []
  );

  useEffect(() => {
    const unsubscribe = subscribePrintedQuranRecords((next) => {
      setRecords(next);
    });
    return unsubscribe;
  }, []);

  const handleDownloadClick = async (edition: PrintedQuranEdition) => {
    setActionError(null);
    if (records[edition.id]?.status === 'completed') {
      setActiveReaderEditionId(edition.id);
      return;
    }
    if (isDownloadActive(edition.id)) return;

    if (!isOnline) {
      const reachable = await verifyOnlineConnectivity();
      if (!reachable) {
        setActionError(
          lang === 'bn'
            ? 'PDF ডাউনলোড করতে ইন্টারনেটে যুক্ত হোন। ডাউনলোড শেষে অফলাইনে পড়া যাবে।'
            : 'Connect to the internet to download this PDF. Once saved, it opens offline.'
        );
        return;
      }
    }

    try {
      await startOrResumeDownload(edition.id);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to complete download right now. Tap Resume to continue.'
      );
    }
  };

  const handleDelete = async (editionId: string) => {
    setDeletingId(editionId);
    setActionError(null);
    try {
      await deleteEditionDownload(editionId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to remove downloaded PDF.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const activeEdition = activeReaderEditionId
    ? availableEditions.find((ed) => ed.id === activeReaderEditionId)
    : undefined;
  const activeRecord = activeReaderEditionId ? records[activeReaderEditionId] : undefined;

  if (activeEdition && activeRecord && activeRecord.status === 'completed') {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#041517] text-sm font-medium text-[#E6F7F8]">
            Opening Printed Quran reader...
          </div>
        }
      >
        <PrintedQuranReader
          edition={activeEdition}
          record={activeRecord}
          language={preferences.language}
          initialDarkChrome={preferences.theme === 'dark'}
          onClose={() => setActiveReaderEditionId(null)}
        />
      </Suspense>
    );
  }

  return (
    <section
      data-walkthrough-id="printed-quran-gallery"
      aria-label={lang === 'bn' ? 'প্রিন্টেড কুরআন PDF' : 'Quran PDF Library'}
      className="relative py-5 sm:py-9 pb-12 select-none"
    >
      {/* Subtle overhead ambient glow giving natural physical gallery depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(14,104,88,0.09),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(24,148,125,0.16),transparent_68%)] blur-2xl"
      />

      {/* Error / Connectivity Alert (rendered only on error) */}
      {actionError && (
        <div
          role="alert"
          className="relative mx-auto mb-6 max-w-md rounded-xl border border-amber-400/45 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-2.5"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-[11px] font-medium underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Minimal 3D Physical Quran Collection (exact original covers) */}
      <div className="relative mx-auto flex max-w-[960px] flex-wrap items-end justify-center gap-x-6 gap-y-9 sm:gap-x-12 sm:gap-y-14 px-2 sm:px-4">
        {availableEditions.map((edition) => {
          const rec = records[edition.id];
          const isCompleted = rec?.status === 'completed';
          const isDownloading = rec?.status === 'downloading';
          const isPaused = rec?.status === 'paused';
          const isError = rec?.status === 'error';
          const totalBytes = rec?.totalBytes || edition.expectedSizeBytes || 0;
          const downloadedBytes = rec?.downloadedBytes || 0;
          const pct =
            totalBytes > 0
              ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
              : 0;

          const coverSrc =
            ORIGINAL_QURAN_COVERS[edition.id] ??
            (edition.coverAsset ? resolvePublicAsset(edition.coverAsset) : rec?.customCoverDataUrl);

          const material = QURAN_BOOK_MATERIALS[edition.id] ?? DEFAULT_BOOK_MATERIAL;

          const bookActionLabel = isCompleted
            ? `Open ${edition.titleEnglish} PDF`
            : isDownloading
              ? `Downloading ${edition.titleEnglish} (${pct}%)`
              : isPaused || isError
                ? `Resume downloading ${edition.titleEnglish} PDF`
                : `Download ${edition.titleEnglish} PDF`;

          return (
            <div
              key={edition.id}
              className="flex w-[calc(50%-0.75rem)] max-w-[206px] sm:w-[calc(33.333%-2rem)] sm:max-w-[240px] flex-col items-center"
            >
              {/* Interactive 3D Book */}
              <button
                type="button"
                onClick={() => void handleDownloadClick(edition)}
                aria-label={bookActionLabel}
                className="group relative flex w-full flex-col items-center justify-end rounded-2xl touch-manipulation cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent"
              >
                {coverSrc ? (
                  <QuranBook3D
                    coverSrc={coverSrc}
                    alt={edition.titleEnglish}
                    material={material}
                  />
                ) : (
                  <div className="h-[174px] sm:h-[222px] w-[120px] sm:w-[154px] rounded bg-emerald-950/60" />
                )}
              </button>

              {/* Subtle Download PDF Action Directly Beneath Each Book */}
              <div className="mt-1 flex min-h-[34px] w-full flex-col items-center justify-center">
                {isCompleted ? (
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveReaderEditionId(edition.id)}
                      aria-label={`Open ${edition.titleEnglish} PDF`}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium tracking-wide text-emerald-800 hover:text-emerald-950 dark:text-emerald-200/90 dark:hover:text-amber-200 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70"
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-85" />
                      <span>Open PDF</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === edition.id}
                      onClick={() => void handleDelete(edition.id)}
                      aria-label={`Remove downloaded ${edition.titleEnglish} PDF`}
                      title="Remove offline PDF"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-500/50 hover:text-rose-600 dark:text-emerald-100/35 dark:hover:text-rose-300 disabled:opacity-40 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : isDownloading ? (
                  <div className="flex w-full max-w-[152px] flex-col items-center gap-1.5">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => pauseDownload(edition.id)}
                        aria-label={`Pause ${edition.titleEnglish} download`}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:text-amber-950 dark:text-amber-200/90 dark:hover:text-amber-100 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Pause className="h-3 w-3 shrink-0" />
                        <span className="font-mono-num tabular-nums">{pct}%</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(edition.id)}
                        aria-label={`Cancel ${edition.titleEnglish} download`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500/55 hover:text-rose-600 dark:text-emerald-100/40 dark:hover:text-rose-300 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-950/12 dark:bg-white/12">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-150"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                ) : isPaused || isError ? (
                  <div className="flex w-full max-w-[152px] flex-col items-center gap-1.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDownloadClick(edition)}
                        aria-label={`Resume downloading ${edition.titleEnglish} PDF`}
                        title={isError && rec?.errorMessage ? rec.errorMessage : undefined}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium text-emerald-800 hover:text-emerald-950 dark:text-amber-200/90 dark:hover:text-amber-100 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Play className="h-3 w-3 shrink-0" />
                        <span>{isError ? 'Retry' : pct > 0 ? `Resume (${pct}%)` : 'Resume'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(edition.id)}
                        aria-label={`Discard partial ${edition.titleEnglish} download`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500/55 hover:text-rose-600 dark:text-emerald-100/40 dark:hover:text-rose-300 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    {pct > 0 && (
                      <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-950/12 dark:bg-white/12">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            isError ? 'bg-rose-500/80' : 'bg-amber-400/85'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadClick(edition)}
                    aria-label={`Download ${edition.titleEnglish} PDF`}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium tracking-wide text-slate-700 hover:text-emerald-900 dark:text-emerald-100/80 dark:hover:text-amber-200 transition-colors cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70"
                  >
                    {!isOnline ? (
                      <WifiOff className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    ) : (
                      <Download className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    )}
                    <span>Download PDF</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

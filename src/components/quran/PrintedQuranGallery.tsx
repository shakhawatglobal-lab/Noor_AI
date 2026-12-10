import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  HardDrive,
  Info,
  Pause,
  Play,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  PRINTED_QURAN_EDITIONS,
  type PrintedQuranEdition,
} from '../../data/printedQuranEditions';
import {
  deleteEditionDownload,
  formatBytes,
  getDeviceStorageEstimate,
  importLocalPdfFile,
  isDownloadActive,
  pauseDownload,
  startOrResumeDownload,
  subscribePrintedQuranRecords,
  type PrintedQuranRecord,
} from '../../services/printedQuranStorage';
import { verifyOnlineConnectivity } from '../../services/pwa';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { PrintedQuranReader } from './PrintedQuranReader';

export function PrintedQuranGallery() {
  const { preferences, isOnline } = useNoor();
  const lang = preferences.language;
  const [records, setRecords] = useState<Record<string, PrintedQuranRecord>>({});
  const [activeReaderEditionId, setActiveReaderEditionId] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<{
    usedBytes: number;
    quotaBytes: number;
    supported: boolean;
  }>({ usedBytes: 0, quotaBytes: 0, supported: false });
  const [actionError, setActionError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetIdRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribePrintedQuranRecords((next) => {
      setRecords(next);
      void getDeviceStorageEstimate().then(setStorageInfo);
    });
    void getDeviceStorageEstimate().then(setStorageInfo);
    return unsubscribe;
  }, []);

  const recentCompleted = useMemo(() => {
    return Object.values(records)
      .filter((r) => r.status === 'completed' && r.lastOpenedAt)
      .sort((a, b) => (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? ''));
  }, [records]);

  const completedEditions = useMemo(() => {
    return Object.values(records).filter((r) => r.status === 'completed');
  }, [records]);

  const totalOfflinePdfBytes = useMemo(
    () =>
      Object.values(records).reduce((sum, rec) => sum + (rec.downloadedBytes || 0), 0),
    [records]
  );

  const trackedDownloads = useMemo(() => {
    return Object.values(records)
      .filter(
        (r) =>
          r.status === 'downloading' ||
          r.status === 'paused' ||
          r.status === 'error'
      )
      .sort((a, b) => {
        if (a.status === 'downloading' && b.status !== 'downloading') return -1;
        if (b.status === 'downloading' && a.status !== 'downloading') return 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [records]);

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
            ? 'PDF ডাউনলোড শুরু করতে অনুগ্রহ করে ইন্টারনেটে যুক্ত হোন। ডাউনলোড শেষে সম্পূর্ণ অফলাইনে পড়া যাবে।'
            : 'Connect to the internet to download this Printed Quran PDF. Once saved, it works 100% offline.'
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

  const handleTriggerLocalImport = (editionId: string) => {
    setActionError(null);
    importTargetIdRef.current = editionId;
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = importTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;

    setImportingId(targetId);
    setActionError(null);
    try {
      await importLocalPdfFile(targetId, file);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to import the selected PDF file.'
      );
    } finally {
      setImportingId(null);
      importTargetIdRef.current = null;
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
    ? PRINTED_QURAN_EDITIONS.find((ed) => ed.id === activeReaderEditionId)
    : undefined;
  const activeRecord = activeReaderEditionId ? records[activeReaderEditionId] : undefined;

  if (activeEdition && activeRecord && activeRecord.status === 'completed') {
    return (
      <PrintedQuranReader
        edition={activeEdition}
        record={activeRecord}
        language={preferences.language}
        initialDarkChrome={preferences.theme === 'dark'}
        onClose={() => setActiveReaderEditionId(null)}
      />
    );
  }

  return (
    <div className="space-y-6" data-walkthrough-id="printed-quran-gallery">
      {/* Hidden local legal PDF file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => void handleFileSelected(e)}
        className="hidden"
      />

      {/* Turquoise & Emerald Printed Quran Gallery Header Band */}
      <div className="rounded-[24px] overflow-hidden border border-sky-300/40 dark:border-sky-400/20 shadow-lg shadow-sky-900/10 bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-600 text-white">
        <div className="px-4 py-4 sm:px-7 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/90">
              {lang === 'bn'
                ? 'প্রিন্টেড কুরআন লাইব্রেরি · অফলাইন পিডিএফ'
                : 'Printed Quran Library · Offline Mushaf Editions'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'bn'
                ? 'প্রিন্টেড কুরআন শরিফ সংগ্রহ'
                : 'Authentic Printed Quran Gallery'}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
              {lang === 'bn'
                ? 'অনুমোদিত মুদ্রিত মুসহাফ ডাউনলোড করে সম্পূর্ণ অফলাইনে মূল পৃষ্ঠা ও হরকতসহ পাঠ করুন।'
                : 'Download verified printed Mushaf PDFs for crisp, untouched offline page-by-page recitation inside Noor AI.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-2xl bg-white/18 backdrop-blur-md border border-white/25 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold">
                <HardDrive className="h-3.5 w-3.5 text-amber-200" />
                <span>
                  {completedEditions.length} PDF{completedEditions.length === 1 ? '' : 's'} Saved
                  {totalOfflinePdfBytes > 0 ? ` · ${formatBytes(totalOfflinePdfBytes)}` : ''}
                </span>
              </div>
              {storageInfo.supported && storageInfo.quotaBytes > 0 && (
                <p className="mt-0.5 text-[11px] text-white/85 font-mono-num">
                  Device storage: {formatBytes(storageInfo.usedBytes)} /{' '}
                  {formatBytes(storageInfo.quotaBytes)}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Continue Reading Strip */}
      {recentCompleted.length > 0 && (
        <div className="noor-card border-emerald-300/70 dark:border-emerald-400/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {(() => {
            const latest = recentCompleted[0];
            const ed = PRINTED_QURAN_EDITIONS.find((e) => e.id === latest.editionId);
            if (!ed) return null;
            return (
              <>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {lang === 'bn' ? 'সর্বশেষ পাঠ পুনরায় শুরু করুন' : 'Continue Reading Printed Mushaf'}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                    {lang === 'bn' ? ed.titleBengali : ed.titleEnglish} · Page{' '}
                    <span className="font-mono-num">{latest.lastPage}</span>
                    {latest.totalPages ? ` / ${latest.totalPages}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReaderEditionId(ed.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md shadow-emerald-500/25"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'পড়া চালিয়ে যান' : 'Continue Reading'}</span>
                </button>
              </>
            );
          })()}
        </div>
      )}

      {/* Error / Connectivity Alert */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400/50 bg-amber-500/12 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Strictly Ordered Two-Column Quran Gallery */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5">
        {PRINTED_QURAN_EDITIONS.map((edition) => {
          const rec = records[edition.id];
          const isCompleted = rec?.status === 'completed';
          const isDownloading = rec?.status === 'downloading';
          const isPaused = rec?.status === 'paused';
          const isError = rec?.status === 'error';
          const isImporting = importingId === edition.id;
          const totalBytes = rec?.totalBytes || edition.expectedSizeBytes || 0;
          const downloadedBytes = rec?.downloadedBytes || 0;
          const pct =
            totalBytes > 0
              ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
              : 0;

          const coverSrc = edition.coverAsset
            ? resolvePublicAsset(edition.coverAsset)
            : rec?.customCoverDataUrl;

          const displayTitle =
            lang === 'bn' ? edition.titleBengali : edition.titleEnglish;
          const secondaryTitle =
            lang === 'bn' ? edition.titleEnglish : edition.titleBengali;

          return (
            <article
              key={edition.id}
              className="noor-card noor-card-interactive flex flex-col overflow-hidden"
            >
              {/* Cover Visual (clickable to open PDF directly once downloaded) */}
              {isCompleted ? (
                <button
                  type="button"
                  onClick={() => setActiveReaderEditionId(edition.id)}
                  aria-label={
                    lang === 'bn'
                      ? `${displayTitle} পড়ুন`
                      : `Open ${displayTitle} PDF`
                  }
                  className="group relative aspect-[3/4] w-full bg-sky-50/75 dark:bg-[#09152B] border-b border-sky-100 dark:border-sky-400/15 flex items-center justify-center p-2 sm:p-3 overflow-hidden cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={`${edition.titleEnglish} cover`}
                      loading="lazy"
                      className="h-full w-full object-contain rounded-xl shadow-md transition-transform duration-200 group-hover:scale-[1.03] group-active:scale-[0.98]"
                    />
                  ) : (
                    <div className="h-full w-full rounded-xl border-2 border-emerald-400/50 bg-gradient-to-b from-amber-50 to-orange-50/70 dark:from-[#112445] dark:to-[#0C1933] p-3 sm:p-4 flex flex-col items-center justify-center text-center gap-2 transition-transform duration-200 group-hover:scale-[1.02]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                        {edition.scriptStyle}
                      </span>
                      <p
                        dir="rtl"
                        className="font-arabic-preview-nurani text-xl sm:text-2xl font-bold text-[#0C1E38] dark:text-white leading-relaxed"
                      >
                        {edition.titleArabic}
                      </p>
                      <p className="text-[11px] font-semibold text-[#2C4766] dark:text-[#B9CEE6] line-clamp-2">
                        {edition.publisher}
                      </p>
                    </div>
                  )}

                  {/* Top Corner Status Badges */}
                  <div className="absolute top-1.5 left-1.5 right-1.5 sm:top-2 sm:left-2 sm:right-2 flex flex-wrap items-center justify-between gap-1 pointer-events-none">
                    <span className="max-w-full rounded-md bg-[#0C1E38]/75 backdrop-blur-sm px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10px] font-semibold text-white truncate">
                      {edition.scriptStyle}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10px] font-bold text-white shadow-sm shrink-0">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span>Offline Ready</span>
                    </span>
                  </div>

                  {/* Subtle bottom tap-to-open badge on cover */}
                  <div className="absolute bottom-2 inset-x-2 flex justify-center pointer-events-none">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#091832]/82 group-hover:bg-emerald-600/95 backdrop-blur-sm px-2.5 py-1 text-[10px] font-semibold text-white shadow-md transition-colors">
                      <BookOpen className="h-3 w-3 shrink-0" />
                      <span>
                        {rec.lastPage > 1
                          ? lang === 'bn'
                            ? `খুলুন (পৃ. ${rec.lastPage})`
                            : `Tap cover · p.${rec.lastPage}`
                          : lang === 'bn'
                            ? 'পড়তে ছবিতে ক্লিক করুন'
                            : 'Tap cover to read'}
                      </span>
                    </span>
                  </div>
                </button>
              ) : (
                <div className="relative aspect-[3/4] bg-sky-50/75 dark:bg-[#09152B] border-b border-sky-100 dark:border-sky-400/15 flex items-center justify-center p-2 sm:p-3 overflow-hidden">
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={`${edition.titleEnglish} cover`}
                      loading="lazy"
                      className="h-full w-full object-contain rounded-xl shadow-md"
                    />
                  ) : (
                    <div className="h-full w-full rounded-xl border-2 border-dashed border-sky-300/70 dark:border-sky-400/25 bg-gradient-to-b from-amber-50 to-orange-50/70 dark:from-[#112445] dark:to-[#0C1933] p-3 sm:p-4 flex flex-col items-center justify-center text-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                        {edition.scriptStyle}
                      </span>
                      <p
                        dir="rtl"
                        className="font-arabic-preview-nurani text-xl sm:text-2xl font-bold text-[#0C1E38] dark:text-white leading-relaxed"
                      >
                        {edition.titleArabic}
                      </p>
                      <p className="text-[11px] font-semibold text-[#2C4766] dark:text-[#B9CEE6] line-clamp-2">
                        {edition.publisher}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                        Source Required / Coming Soon
                      </span>
                    </div>
                  )}

                  {/* Top Corner Status Badge */}
                  <div className="absolute top-1.5 left-1.5 right-1.5 sm:top-2 sm:left-2 sm:right-2 flex flex-wrap items-center justify-between gap-1 pointer-events-none">
                    <span className="max-w-full rounded-md bg-[#0C1E38]/75 backdrop-blur-sm px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10px] font-semibold text-white truncate">
                      {edition.scriptStyle}
                    </span>
                  </div>
                </div>
              )}

              {/* Card Body */}
              <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
                <div className="space-y-1.5">
                  <h3 className="text-xs sm:text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug">
                    {displayTitle}
                  </h3>
                  <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4] truncate">
                    {secondaryTitle}
                  </p>
                  <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4] line-clamp-2">
                    {edition.publisher}
                  </p>
                  <p className="text-[10px] font-medium text-emerald-700 dark:text-sky-300 truncate">
                    {edition.licenseLabel}
                  </p>
                </div>

                {/* Progress / Size / Availability Info (fixed minimum height prevents card reflow jumps) */}
                <div className="space-y-2">
                  <div className="min-h-[32px] flex flex-col justify-end">
                    {(isDownloading || isPaused) ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-[#2C4766] dark:text-[#B9CEE6] tabular-nums">
                          <span>{isPaused ? 'Paused' : 'Downloading'}</span>
                          <span>
                            {pct}% · {formatBytes(downloadedBytes)}
                            {totalBytes > 0 ? ` / ${formatBytes(totalBytes)}` : ''}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-sky-100 dark:bg-[#0D2142] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${
                              isPaused ? 'bg-amber-500' : 'bg-gradient-to-r from-emerald-500 to-sky-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ) : isError && rec?.errorMessage ? (
                      <p className="text-[11px] text-rose-600 dark:text-rose-300 leading-snug line-clamp-2">
                        {rec.errorMessage}
                      </p>
                    ) : isCompleted ? (
                      <p className="text-[11px] font-mono-num text-emerald-700 dark:text-emerald-300">
                        Saved offline · {formatBytes(rec.totalBytes || totalBytes)}
                        {rec.totalPages ? ` · ${rec.totalPages} pages` : ''}
                      </p>
                    ) : edition.availability === 'downloadable' && totalBytes > 0 ? (
                      <p className="text-[11px] font-mono-num text-[#5C7896] dark:text-[#86A4C4]">
                        Offline PDF · {formatBytes(totalBytes)}
                      </p>
                    ) : null}
                  </div>

                  {edition.availability === 'source_required' && !isCompleted && (
                    <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/25 bg-amber-50/80 dark:bg-amber-950/20 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200/90 flex items-start gap-1.5">
                      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        {lang === 'bn'
                          ? edition.availabilityReasonBn
                          : edition.availabilityReason}
                      </span>
                    </div>
                  )}

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {isCompleted ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
                          {lang === 'bn' ? 'পড়তে ছবিতে ট্যাপ করুন' : 'Tap cover to open'}
                        </span>
                        <button
                          type="button"
                          disabled={deletingId === edition.id}
                          onClick={() => void handleDelete(edition.id)}
                          aria-label={`Delete offline PDF for ${edition.titleEnglish}`}
                          title="Delete offline PDF from device"
                          className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300 inline-flex items-center justify-center gap-1 text-[11px] font-semibold hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    ) : edition.availability === 'downloadable' ? (
                      isDownloading ? (
                        <>
                          <button
                            type="button"
                            onClick={() => pauseDownload(edition.id)}
                            className="flex-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-200 text-[11px] sm:text-xs font-semibold leading-tight text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Pause className="h-3.5 w-3.5 shrink-0" />
                            <span>Pause</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(edition.id)}
                            aria-label="Cancel and remove partial download"
                            className="min-h-[40px] min-w-[40px] rounded-xl border border-rose-500/25 text-rose-600 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : isPaused || isError ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleDownloadClick(edition)}
                            className="flex-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-[11px] sm:text-xs font-semibold leading-tight text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 shrink-0" />
                            <span>Resume {pct > 0 ? `(${pct}%)` : ''}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(edition.id)}
                            aria-label="Discard partial download"
                            className="min-h-[40px] min-w-[40px] rounded-xl border border-rose-500/25 text-rose-600 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleDownloadClick(edition)}
                          className="noor-btn-3d w-full min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-white text-[11px] sm:text-xs font-semibold leading-tight text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {!isOnline ? (
                            <WifiOff className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Download className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            Download PDF
                            {edition.expectedSizeBytes
                              ? ` (${formatBytes(edition.expectedSizeBytes)})`
                              : ''}
                          </span>
                        </button>
                      )
                    ) : (
                      /* Source Required / Coming Soon — STRICTLY NO Download button; optional legal local PDF import */
                      edition.allowLocalImport && (
                        <button
                          type="button"
                          disabled={isImporting}
                          onClick={() => handleTriggerLocalImport(edition.id)}
                          className="w-full min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-sky-500/10 text-sky-800 dark:text-sky-200 text-[11px] sm:text-xs font-semibold leading-tight text-center inline-flex items-center justify-center gap-1.5 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          <FileUp className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {isImporting
                              ? 'Importing PDF...'
                              : lang === 'bn'
                                ? 'বৈধ PDF ইমপোর্ট করুন'
                                : 'Import Legal PDF'}
                          </span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Fixed & Stable Download Progress / Recovery Dock (stays pinned while scrolling on mobile & desktop) */}
      {trackedDownloads.length > 0 && (() => {
        const primary = trackedDownloads[0];
        const ed = PRINTED_QURAN_EDITIONS.find((e) => e.id === primary.editionId);
        if (!ed) return null;
        const tot = primary.totalBytes || ed.expectedSizeBytes || 0;
        const done = primary.downloadedBytes || 0;
        const pct = tot > 0 ? Math.min(100, Math.round((done / tot) * 100)) : 0;
        const isActive = primary.status === 'downloading';
        const isPaused = primary.status === 'paused';
        const isErr = primary.status === 'error';

        return (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-0 right-0 bottom-[calc(4.65rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 z-30 px-safe pointer-events-none"
          >
            <div className="mx-auto max-w-2xl px-3 sm:px-4 pointer-events-auto">
              <div className="rounded-2xl border border-sky-300/75 dark:border-sky-400/35 bg-white/95 dark:bg-[#0B1933]/96 backdrop-blur-xl shadow-2xl shadow-sky-950/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          isActive
                            ? 'bg-emerald-500 animate-pulse'
                            : isPaused
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                      />
                      <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                        {lang === 'bn' ? ed.titleBengali : ed.titleEnglish}
                      </p>
                    </div>
                    <p className="text-[11px] font-mono-num text-[#496584] dark:text-[#98B4D4] tabular-nums mt-0.5 truncate">
                      {isActive ? 'Downloading' : isPaused ? 'Paused' : 'Download interrupted'} ·{' '}
                      {pct}% ({formatBytes(done)}
                      {tot > 0 ? ` / ${formatBytes(tot)}` : ''})
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => pauseDownload(ed.id)}
                        className="min-h-[36px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDownloadClick(ed)}
                        className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{isErr ? 'Retry' : 'Resume'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDelete(ed.id)}
                      aria-label={`Cancel download for ${ed.titleEnglish}`}
                      title="Cancel & clear partial download"
                      className="min-h-[36px] min-w-[36px] rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-sky-100 dark:bg-[#0D2142] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      isErr
                        ? 'bg-rose-500'
                        : isPaused
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-r from-emerald-500 to-sky-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

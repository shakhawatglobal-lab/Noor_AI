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

  const handleDownloadClick = async (edition: PrintedQuranEdition) => {
    setActionError(null);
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
    <div className="space-y-6">
      {/* Hidden local legal PDF file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => void handleFileSelected(e)}
        className="hidden"
      />

      {/* Emerald Printed Quran Gallery Header Band */}
      <div className="rounded-2xl overflow-hidden border border-emerald-600/25 shadow-lg shadow-emerald-950/10 bg-gradient-to-r from-[#0F764A] via-[#0B623D] to-[#084D31] text-white">
        <div className="px-5 py-5 sm:px-7 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-100/90">
              {lang === 'bn'
                ? 'প্রিন্টেড কুরআন লাইব্রেরি · অফলাইন পিডিএফ'
                : 'Printed Quran Library · Offline Mushaf Editions'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              {lang === 'bn'
                ? 'প্রিন্টেড কুরআন শরিফ সংগ্রহ'
                : 'Authentic Printed Quran Gallery'}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-50/85 max-w-2xl">
              {lang === 'bn'
                ? 'অনুমোদিত মুদ্রিত মুসহাফ ডাউনলোড করে সম্পূর্ণ অফলাইনে মূল পৃষ্ঠা ও হরকতসহ পাঠ করুন।'
                : 'Download verified printed Mushaf PDFs for crisp, untouched offline page-by-page recitation inside Noor AI.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl bg-white/12 backdrop-blur-sm border border-white/20 px-3.5 py-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold">
                <HardDrive className="h-3.5 w-3.5 text-emerald-200" />
                <span>
                  {completedEditions.length} PDF{completedEditions.length === 1 ? '' : 's'} Saved
                  {totalOfflinePdfBytes > 0 ? ` · ${formatBytes(totalOfflinePdfBytes)}` : ''}
                </span>
              </div>
              {storageInfo.supported && storageInfo.quotaBytes > 0 && (
                <p className="mt-0.5 text-[11px] text-emerald-100/80 font-mono-num">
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
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-50/80 dark:bg-[#071D1A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {(() => {
            const latest = recentCompleted[0];
            const ed = PRINTED_QURAN_EDITIONS.find((e) => e.id === latest.editionId);
            if (!ed) return null;
            return (
              <>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {lang === 'bn' ? 'সর্বশেষ পাঠ পুনরায় শুরু করুন' : 'Continue Reading Printed Mushaf'}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8] truncate">
                    {lang === 'bn' ? ed.titleBengali : ed.titleEnglish} · Page{' '}
                    <span className="font-mono-num">{latest.lastPage}</span>
                    {latest.totalPages ? ` / ${latest.totalPages}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReaderEditionId(ed.id)}
                  className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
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
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-start justify-between gap-3"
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
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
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
              className="rounded-2xl border border-emerald-900/12 dark:border-cyan-400/20 bg-white dark:bg-[#07181E] shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden"
            >
              {/* Cover Visual */}
              <div className="relative aspect-[3/4] bg-[#F4F8F6] dark:bg-[#041117] border-b border-emerald-900/10 dark:border-cyan-500/15 flex items-center justify-center p-2.5 sm:p-3 overflow-hidden">
                {coverSrc ? (
                  <img
                    src={coverSrc}
                    alt={`${edition.titleEnglish} cover`}
                    loading="lazy"
                    className="h-full w-full object-contain rounded-lg shadow-md"
                  />
                ) : (
                  <div className="h-full w-full rounded-xl border-2 border-dashed border-emerald-700/25 dark:border-cyan-500/25 bg-gradient-to-b from-[#FAF6EA] to-[#EFE8D2] dark:from-[#0A2229] dark:to-[#06141A] p-3 sm:p-4 flex flex-col items-center justify-center text-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800/80 dark:text-cyan-300/80">
                      {edition.scriptStyle}
                    </span>
                    <p
                      dir="rtl"
                      className="font-arabic-preview-nurani text-xl sm:text-2xl font-bold text-[#14452F] dark:text-cyan-100 leading-relaxed"
                    >
                      {edition.titleArabic}
                    </p>
                    <p className="text-[11px] font-semibold text-[#233F43] dark:text-[#CBE3E6] line-clamp-2">
                      {edition.publisher}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      Source Required / Coming Soon
                    </span>
                  </div>
                )}

                {/* Top Corner Status Badge */}
                <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                  <span className="rounded-md bg-black/65 backdrop-blur-sm px-2 py-0.5 text-[10px] font-medium text-white truncate">
                    {edition.scriptStyle}
                  </span>
                  {isCompleted && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                      <CheckCircle2 className="h-3 w-3" />
                      Offline Ready
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <h3 className="text-xs sm:text-sm font-bold text-[#071A1E] dark:text-[#E6F7F8] leading-snug">
                    {displayTitle}
                  </h3>
                  <p className="text-[11px] font-medium text-[#436468] dark:text-[#8FB4B8] truncate">
                    {secondaryTitle}
                  </p>
                  <p className="text-[11px] text-[#527478] dark:text-[#7FA4A8] line-clamp-2">
                    {edition.publisher}
                  </p>
                  <p className="text-[10px] text-emerald-700 dark:text-cyan-300/85 truncate">
                    {edition.licenseLabel}
                  </p>
                </div>

                {/* Progress / Size / Availability Info */}
                <div className="space-y-2">
                  {(isDownloading || isPaused) && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono-num text-[#233F43] dark:text-[#CBE3E6]">
                        <span>{isPaused ? 'Paused' : 'Downloading'}</span>
                        <span>
                          {pct}% · {formatBytes(downloadedBytes)}
                          {totalBytes > 0 ? ` / ${formatBytes(totalBytes)}` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-emerald-900/10 dark:bg-[#0D2A33] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isPaused ? 'bg-amber-500' : 'bg-emerald-600 dark:bg-cyan-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {isError && rec?.errorMessage && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-300 leading-snug">
                      {rec.errorMessage}
                    </p>
                  )}

                  {edition.availability === 'source_required' && !isCompleted && (
                    <div className="rounded-xl border border-amber-500/25 bg-amber-50/80 dark:bg-amber-950/20 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200/90 flex items-start gap-1.5">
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
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveReaderEditionId(edition.id)}
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>
                            {rec.lastPage > 1
                              ? `Read (p.${rec.lastPage})`
                              : lang === 'bn'
                                ? 'পড়ুন'
                                : 'Open / Read'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === edition.id}
                          onClick={() => void handleDelete(edition.id)}
                          aria-label={`Delete offline PDF for ${edition.titleEnglish}`}
                          title="Delete offline PDF from device"
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : edition.availability === 'downloadable' ? (
                      isDownloading ? (
                        <>
                          <button
                            type="button"
                            onClick={() => pauseDownload(edition.id)}
                            className="flex-1 min-h-[40px] px-3 rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Pause className="h-3.5 w-3.5" />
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
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" />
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
                          className="w-full min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          {!isOnline ? (
                            <WifiOff className="h-3.5 w-3.5" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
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
                          className="w-full min-h-[40px] px-3 rounded-xl border border-emerald-700/25 dark:border-cyan-500/30 bg-emerald-500/10 dark:bg-[#0B222A] text-emerald-800 dark:text-cyan-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          <FileUp className="h-3.5 w-3.5" />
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
    </div>
  );
}

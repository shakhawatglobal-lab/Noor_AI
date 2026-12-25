import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  FileJson,
  History,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { api } from '../../services/api';
import type { AdminLiveContentStatus } from '../../types/noor';
import {
  MAX_PRONUNCIATION_UPLOAD_BYTES,
  validateBengaliPronunciationDataset,
  type PronunciationValidationResult,
} from '../../utils/liveContent';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function parseSurahNumbersInput(raw: string): number[] {
  return Array.from(
    new Set(
      raw
        .split(/[\s,]+/)
        .map((t) => Math.floor(Number(t.trim())))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114)
    )
  ).sort((a, b) => a - b);
}

export function LiveContentAdminSection() {
  const [status, setStatus] = useState<AdminLiveContentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [surahBumpInput, setSurahBumpInput] = useState('');
  const [datasetVersion, setDatasetVersion] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [previewValidation, setPreviewValidation] =
    useState<PronunciationValidationResult | null>(null);
  const [confirmRollbackRev, setConfirmRollbackRev] = useState<number | 'bundled' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.admin.getContentStatus();
      setStatus(res);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to load live content status from server.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleBumpQuran = async (mode: 'specific' | 'global') => {
    setBusy(true);
    setFeedback(null);
    try {
      const surahNumbers =
        mode === 'specific' ? parseSurahNumbersInput(surahBumpInput) : undefined;
      if (mode === 'specific' && (!surahNumbers || surahNumbers.length === 0)) {
        setFeedback({
          type: 'error',
          message: 'Enter one or more Surah numbers (1–114), separated by commas.',
        });
        setBusy(false);
        return;
      }
      const updated = await api.admin.bumpQuranRevision(surahNumbers);
      setStatus(updated);
      if (mode === 'specific') setSurahBumpInput('');
      setFeedback({
        type: 'success',
        message:
          mode === 'specific'
            ? `Bumped revision for Surah(s) ${surahNumbers!.join(', ')}. Devices will refresh only those outdated Surahs.`
            : `Global Quran revision bumped to #${updated.manifest.quranRevision}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to bump Quran content revision.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDatasetFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPreviewValidation(null);
    setSelectedFileName(null);
    setFeedback(null);
    if (!file) return;

    if (file.size > MAX_PRONUNCIATION_UPLOAD_BYTES) {
      setFeedback({
        type: 'error',
        message: `File size (${formatBytes(file.size)}) exceeds the 4 MB upload limit.`,
      });
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validateBengaliPronunciationDataset(parsed);
      setSelectedFileName(file.name);
      setPreviewValidation(result);
      if (!result.valid) {
        setFeedback({
          type: 'error',
          message: result.error || 'Selected JSON file failed schema validation.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not parse the selected file as valid UTF-8 JSON.',
      });
    }
  };

  const handlePublishDataset = async () => {
    if (!previewValidation?.valid || !previewValidation.normalized) {
      setFeedback({
        type: 'error',
        message: 'Choose a valid Bengali pronunciation JSON dataset first.',
      });
      return;
    }
    const cleanVersion = datasetVersion.trim();
    if (!cleanVersion || !/^[a-zA-Z0-9._-]+$/.test(cleanVersion)) {
      setFeedback({
        type: 'error',
        message: 'Enter a version tag (letters, numbers, dots, hyphens, or underscores only).',
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.admin.publishPronunciationDataset({
        datasetVersion: cleanVersion,
        sourceLabel: sourceLabel.trim() || undefined,
        notes: notes.trim() || undefined,
        payload: previewValidation.normalized,
      });
      setStatus(res.status);
      setDatasetVersion('');
      setSourceLabel('');
      setNotes('');
      setSelectedFileName(null);
      setPreviewValidation(null);
      setFeedback({
        type: 'success',
        message: `Published verified dataset ${res.published.version} (rev #${res.published.revision}) — ${res.published.surahCount}/114 Surahs, ${res.published.ayahCount} Ayahs.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to publish dataset.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (target: number | 'bundled') => {
    if (confirmRollbackRev !== target) {
      setConfirmRollbackRev(target);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const updated =
        target === 'bundled'
          ? await api.admin.rollbackPronunciationDataset({ useBundled: true })
          : await api.admin.rollbackPronunciationDataset({ targetRevision: target });
      setStatus(updated);
      setConfirmRollbackRev(null);
      setFeedback({
        type: 'success',
        message:
          target === 'bundled'
            ? 'Active pronunciation pointer restored to the bundled APK/PWA baseline dataset.'
            : `Rolled back active pronunciation dataset to revision #${target}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Rollback failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const pron = status?.manifest.pronunciation;
  const surahRevEntries = Object.entries(status?.manifest.quranSurahRevisions ?? {}).sort(
    (a, b) => Number(a[0]) - Number(b[0])
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#092B67] dark:text-white">
            Live Content &amp; Dataset Revisions
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Deliver Quran text refreshes and verified Bengali pronunciation datasets to installed apps without a new APK.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading || busy}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1933] px-3 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />
            <span>Quran Content Revision</span>
          </p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#092B67] dark:text-white">
            #{status?.manifest.quranRevision ?? 1}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {surahRevEntries.length > 0
              ? `${surahRevEntries.length} Surah-specific override(s)`
              : 'All Surahs on baseline revision'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <FileJson className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
            <span>Bengali Pronunciation</span>
          </p>
          <p className="mt-1 text-lg font-bold text-[#092B67] dark:text-white truncate">
            {pron ? `${pron.version} (#${pron.revision})` : 'Loading...'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {pron?.hasRemoteDataset ? 'Remote verified dataset active' : 'Bundled APK/PWA baseline'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-indigo-600 dark:text-sky-300" />
            <span>Dataset Coverage</span>
          </p>
          <p className="mt-1 font-mono-num text-xl font-bold text-[#092B67] dark:text-white">
            {pron ? `${pron.surahCount}/114 Surahs` : '—'}
          </p>
          <p className="mt-0.5 font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            {pron ? `${pron.ayahCount.toLocaleString()} Ayahs · ${formatBytes(pron.byteSize)}` : ''}
          </p>
        </div>
      </div>

      {/* Honest Tracking Notice */}
      <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-slate-50/90 dark:bg-[#081326] px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-300 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            <strong>Active SHA-256:</strong>{' '}
            <span className="font-mono-num break-all">{pron?.sha256 ?? '—'}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Per-device download telemetry is not collected by the current architecture, so client download counts are intentionally not fabricated here. Storage backend: {status?.storageBackend ?? 'd1-chunked'}.
          </p>
        </div>
      </div>

      {/* Quran Content Revision Bump */}
      <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#092B67] dark:text-white">
            Quran Content Revision Control
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Bump specific Surahs so cached clients only refresh corrected Surahs instead of re-downloading all 114. Bookmarks and reading progress stay untouched.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex-1 min-w-[200px] space-y-1">
            <span className="text-xs font-semibold">Surah Numbers (comma-separated)</span>
            <input
              type="text"
              value={surahBumpInput}
              onChange={(e) => setSurahBumpInput(e.target.value)}
              placeholder="e.g. 1, 2, 112"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void handleBumpQuran('specific')}
            className="min-h-[40px] rounded-xl bg-teal-600 hover:bg-teal-700 px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            Bump Selected Surahs
          </button>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void handleBumpQuran('global')}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-sky-400/25 px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Bump Global (#{(status?.manifest.quranRevision ?? 1) + 1})
          </button>
        </div>

        {surahRevEntries.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-sky-400/10 flex flex-wrap gap-1.5">
            {surahRevEntries.map(([num, rev]) => (
              <span
                key={num}
                className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-[#081326] border border-slate-200 dark:border-sky-400/15 px-2 py-1 text-[11px] font-mono-num"
              >
                Surah {num}: rev #{rev}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Publish New Verified Bengali Pronunciation Dataset */}
      <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#092B67] dark:text-white">
            Publish Verified Bengali Pronunciation Dataset
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Upload a verified JSON object keyed by Surah number (&quot;1&quot;–&quot;114&quot;) containing arrays of Ayah pronunciation strings. The server re-validates schema, coverage, and computes SHA-256 before activation.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={(e) => void handleSelectDatasetFile(e)}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-sky-400/25 bg-slate-50 dark:bg-[#081326] px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{selectedFileName ? `Selected: ${selectedFileName}` : 'Choose JSON Dataset'}</span>
          </button>

          {previewValidation?.valid && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 font-mono-num">
              Valid · {previewValidation.surahCount}/114 Surahs ·{' '}
              {previewValidation.ayahCount.toLocaleString()} Ayahs ·{' '}
              {formatBytes(previewValidation.byteSize)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-semibold">Version Tag *</span>
            <input
              type="text"
              value={datasetVersion}
              onChange={(e) => setDatasetVersion(e.target.value)}
              placeholder="e.g. 1.1.0"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold">Source Label (optional)</span>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g. Reviewed Bangla Tajweed Edition"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold">Release Notes (optional)</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Brief note describing corrections"
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy || !previewValidation?.valid || !datasetVersion.trim()}
            onClick={() => void handlePublishDataset()}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{busy ? 'Publishing...' : 'Validate & Publish Dataset'}</span>
          </button>

          {pron?.hasRemoteDataset && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRollback('bundled')}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3.5 text-xs font-semibold text-amber-800 dark:text-amber-200 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {confirmRollbackRev === 'bundled'
                  ? 'Confirm Revert to Bundled'
                  : 'Revert to Bundled Baseline'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Revision History & Rollback */}
      <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#092B67] dark:text-white flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <span>Published Dataset History</span>
        </h3>

        {!status || status.history.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No remote dataset revisions have been published yet. Clients continue using the verified bundled 114-Surah dataset.
          </p>
        ) : (
          <div className="space-y-2">
            {status.history.map((item) => (
              <div
                key={item.revision}
                className="rounded-xl border border-slate-200 dark:border-sky-400/15 bg-slate-50/70 dark:bg-[#081326] p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-[#092B67] dark:text-white">
                    {item.version} · rev #{item.revision}{' '}
                    {item.isActive && (
                      <span className="ml-1.5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200">
                        ACTIVE
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {item.surahCount}/114 Surahs · {item.ayahCount.toLocaleString()} Ayahs ·{' '}
                    {formatBytes(item.byteSize)} · SHA {item.sha256.slice(0, 12)}…
                  </p>
                  {item.notes && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {item.notes}
                    </p>
                  )}
                </div>

                {!item.isActive && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRollback(item.revision)}
                    className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-sky-400/25 px-3 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>
                      {confirmRollbackRev === item.revision ? 'Confirm Rollback' : 'Roll Back'}
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

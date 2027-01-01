import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Clapperboard,
  Edit3,
  ExternalLink,
  Flag,
  FolderKanban,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import type {
  ReelAdminListResponse,
  ReelAdminSettings,
  ReelCategory,
  ReelDiscoveryJob,
  ReelDiscoverySource,
  ReelDiscoverySourceKind,
  ReelItem,
  ReelReportItem,
  ReelReportStatus,
  ReelStatus,
} from '../../types/reels';
import { parseAndValidateReelUrl, sanitizeExternalHttpsUrl } from '../../utils/reelUrl';

type AdminReelsTab = 'videos' | 'categories' | 'reports' | 'discovery';

const STATUS_BADGE_CLASS: Record<ReelStatus, string> = {
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  disabled: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
};

const REPORT_STATUS_BADGE: Record<ReelReportStatus, string> = {
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  reviewed: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  dismissed: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
  actioned: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
};

const SOURCE_KIND_LABELS: Record<ReelDiscoverySourceKind, string> = {
  youtube_keyword: 'YouTube Keyword',
  youtube_channel: 'YouTube Channel ID',
  youtube_playlist: 'YouTube Playlist ID',
  facebook_page: 'Facebook Page ID',
};

interface ReelFormState {
  url: string;
  title: string;
  description: string;
  creatorName: string;
  creatorUrl: string;
  thumbnailUrl: string;
  durationSeconds: string;
  language: string;
  categorySlug: string;
  isFeatured: boolean;
  embedSupported: boolean;
  moderationNote: string;
}

const EMPTY_REEL_FORM: ReelFormState = {
  url: '',
  title: '',
  description: '',
  creatorName: '',
  creatorUrl: '',
  thumbnailUrl: '',
  durationSeconds: '',
  language: 'en',
  categorySlug: 'reminders',
  isFeatured: false,
  embedSupported: true,
  moderationNote: '',
};

interface CategoryFormState {
  slug: string;
  labelEn: string;
  labelBn: string;
  labelAr: string;
  sortOrder: string;
  isActive: boolean;
}

const EMPTY_CATEGORY_FORM: CategoryFormState = {
  slug: '',
  labelEn: '',
  labelBn: '',
  labelAr: '',
  sortOrder: '10',
  isActive: true,
};

interface SourceFormState {
  sourceKind: ReelDiscoverySourceKind;
  label: string;
  queryOrId: string;
  categorySlug: string;
  language: string;
  maxItemsPerRun: string;
  isActive: boolean;
}

const EMPTY_SOURCE_FORM: SourceFormState = {
  sourceKind: 'youtube_keyword',
  label: '',
  queryOrId: '',
  categorySlug: 'reminders',
  language: 'en',
  maxItemsPerRun: '5',
  isActive: true,
};

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ReelsAdminSection() {
  const [tab, setTab] = useState<AdminReelsTab>('videos');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | ReelStatus>('all');
  const [reelsData, setReelsData] = useState<ReelAdminListResponse>({
    items: [],
    counts: { all: 0, pending: 0, approved: 0, rejected: 0, disabled: 0, openReports: 0 },
  });
  const [categories, setCategories] = useState<ReelCategory[]>([]);
  const [reports, setReports] = useState<ReelReportItem[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | ReelReportStatus>('open');
  const [sources, setSources] = useState<ReelDiscoverySource[]>([]);
  const [settings, setSettings] = useState<ReelAdminSettings | null>(null);
  const [youtubeConfigured, setYoutubeConfigured] = useState<boolean | null>(null);
  const [recentJobs, setRecentJobs] = useState<ReelDiscoveryJob[]>([]);
  const [lookingUpMeta, setLookingUpMeta] = useState(false);

  // Reel form state
  const [showReelForm, setShowReelForm] = useState(false);
  const [editingReelId, setEditingReelId] = useState<string | null>(null);
  const [reelForm, setReelForm] = useState<ReelFormState>(EMPTY_REEL_FORM);
  const [confirmDeleteReelId, setConfirmDeleteReelId] = useState<string | null>(null);

  // Category form state
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>(EMPTY_CATEGORY_FORM);

  // Source form state
  const [showSourceForm, setShowSourceForm] = useState(false);
  const [sourceForm, setSourceForm] = useState<SourceFormState>(EMPTY_SOURCE_FORM);
  const [confirmDeleteSourceId, setConfirmDeleteSourceId] = useState<string | null>(null);

  const assignableCategories = useMemo(
    () => categories.filter((c) => c.slug !== 'for-you'),
    [categories]
  );

  const urlPreview = useMemo(() => {
    const trimmed = reelForm.url.trim();
    if (!trimmed) return null;
    return parseAndValidateReelUrl(trimmed);
  }, [reelForm.url]);

  const loadReels = useCallback(async () => {
    const data = await api.admin.reels.list({
      status: statusFilter === 'all' ? undefined : statusFilter,
    });
    if (!data || !Array.isArray(data.items) || !data.counts) {
      throw new Error(
        'Islamic Reels admin API is not deployed on this host yet. Apply migration 0007_islamic_reels.sql and redeploy the Worker.'
      );
    }
    setReelsData(data);
  }, [statusFilter]);

  const loadCategories = useCallback(async () => {
    const data = await api.admin.reels.listCategories();
    setCategories(Array.isArray(data?.categories) ? data.categories : []);
  }, []);

  const loadReports = useCallback(async () => {
    const data = await api.admin.reels.listReports(
      reportFilter === 'all' ? undefined : reportFilter
    );
    setReports(Array.isArray(data?.reports) ? data.reports : []);
  }, [reportFilter]);

  const loadDiscovery = useCallback(async () => {
    const [srcRes, setRes, statusRes] = await Promise.all([
      api.admin.reels.listSources(),
      api.admin.reels.getSettings(),
      api.admin.reels.getDiscoveryStatus().catch(() => null),
    ]);
    setSources(Array.isArray(srcRes?.sources) ? srcRes.sources : []);
    setSettings(setRes?.settings && typeof setRes.settings === 'object' ? setRes.settings : null);
    if (statusRes && typeof statusRes.youtubeConfigured === 'boolean') {
      setYoutubeConfigured(statusRes.youtubeConfigured);
      setRecentJobs(Array.isArray(statusRes.recentJobs) ? statusRes.recentJobs : []);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      await Promise.all([loadReels(), loadCategories(), loadReports(), loadDiscovery()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load Islamic Reels admin data.',
      });
    } finally {
      setLoading(false);
    }
  }, [loadReels, loadCategories, loadReports, loadDiscovery]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (loading) return;
    void loadReels().catch((err) =>
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to refresh reels list.',
      })
    );
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (loading) return;
    void loadReports().catch((err) =>
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to refresh reports list.',
      })
    );
  }, [reportFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const openAddReel = () => {
    setEditingReelId(null);
    setReelForm({
      ...EMPTY_REEL_FORM,
      categorySlug: assignableCategories[0]?.slug || 'reminders',
    });
    setShowReelForm(true);
    setFeedback(null);
  };

  const openEditReel = (item: ReelItem) => {
    setEditingReelId(item.id);
    setReelForm({
      url: item.sourceUrl || item.canonicalUrl,
      title: item.title,
      description: item.description || '',
      creatorName: item.creatorName || '',
      creatorUrl: item.creatorUrl || '',
      thumbnailUrl: item.thumbnailUrl || '',
      durationSeconds:
        typeof item.durationSeconds === 'number' ? String(item.durationSeconds) : '',
      language: item.language || 'en',
      categorySlug: item.categorySlug || 'reminders',
      isFeatured: item.isFeatured,
      embedSupported: item.embedSupported,
      moderationNote: item.moderationNote || '',
    });
    setShowReelForm(true);
    setFeedback(null);
  };

  const handleSaveReel = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!reelForm.title.trim()) {
      setFeedback({ type: 'error', message: 'Video title is required.' });
      return;
    }
    if (!urlPreview?.ok) {
      setFeedback({
        type: 'error',
        message: urlPreview?.error || 'Provide a valid public YouTube or Facebook video URL.',
      });
      return;
    }

    const parsedDuration = reelForm.durationSeconds.trim()
      ? Math.floor(Number(reelForm.durationSeconds))
      : null;
    if (parsedDuration !== null && (!Number.isFinite(parsedDuration) || parsedDuration < 0)) {
      setFeedback({ type: 'error', message: 'Duration must be a non-negative number of seconds.' });
      return;
    }

    setBusyId('save-reel');
    try {
      const payload = {
        url: reelForm.url.trim(),
        title: reelForm.title.trim(),
        description: reelForm.description.trim() || undefined,
        creatorName: reelForm.creatorName.trim() || undefined,
        creatorUrl: reelForm.creatorUrl.trim() || undefined,
        thumbnailUrl: reelForm.thumbnailUrl.trim() || undefined,
        durationSeconds: parsedDuration,
        language: reelForm.language.trim() || 'en',
        categorySlug: reelForm.categorySlug,
        isFeatured: reelForm.isFeatured,
        embedSupported: urlPreview.data.embedSupported ? reelForm.embedSupported : false,
        moderationNote: reelForm.moderationNote.trim() || undefined,
      };

      if (editingReelId) {
        await api.admin.reels.update(editingReelId, payload);
        setFeedback({ type: 'success', message: 'Reel metadata updated.' });
      } else {
        await api.admin.reels.create(payload);
        setFeedback({
          type: 'success',
          message: 'Video validated and added to the Reels catalog.',
        });
      }
      setShowReelForm(false);
      setEditingReelId(null);
      setReelForm(EMPTY_REEL_FORM);
      await loadReels();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save video.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (
    item: ReelItem,
    update: { status?: ReelStatus; isFeatured?: boolean }
  ) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      await api.admin.reels.updateStatus(item.id, update);
      await loadReels();
      setFeedback({
        type: 'success',
        message:
          update.status !== undefined
            ? `Video marked as ${update.status}.`
            : update.isFeatured
              ? 'Video pinned as featured.'
              : 'Video removed from featured.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update video status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReel = async (reelId: string) => {
    setBusyId(reelId);
    setFeedback(null);
    try {
      await api.admin.reels.remove(reelId);
      setConfirmDeleteReelId(null);
      await Promise.all([loadReels(), loadReports()]);
      setFeedback({ type: 'success', message: 'Video removed from Reels catalog.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete video.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!categoryForm.slug.trim() || !categoryForm.labelEn.trim()) {
      setFeedback({ type: 'error', message: 'Slug and English label are required.' });
      return;
    }
    const sortOrder = Math.floor(Number(categoryForm.sortOrder || 0));
    setBusyId('save-cat');
    try {
      const payload = {
        slug: categoryForm.slug.trim().toLowerCase(),
        labelEn: categoryForm.labelEn.trim(),
        labelBn: categoryForm.labelBn.trim() || categoryForm.labelEn.trim(),
        labelAr: categoryForm.labelAr.trim() || categoryForm.labelEn.trim(),
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
        isActive: categoryForm.isActive,
      };
      if (editingCategoryId) {
        await api.admin.reels.updateCategory(editingCategoryId, payload);
        setFeedback({ type: 'success', message: 'Category updated.' });
      } else {
        await api.admin.reels.createCategory(payload);
        setFeedback({ type: 'success', message: 'Category created.' });
      }
      setShowCategoryForm(false);
      setEditingCategoryId(null);
      setCategoryForm(EMPTY_CATEGORY_FORM);
      await loadCategories();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save category.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveReport = async (
    report: ReelReportItem,
    status: ReelReportStatus,
    disableReel = false
  ) => {
    setBusyId(report.id);
    setFeedback(null);
    try {
      await api.admin.reels.resolveReport(report.id, {
        status,
        disableReel,
        resolutionNote: disableReel ? 'Disabled from report review queue' : undefined,
      });
      await Promise.all([loadReports(), loadReels()]);
      setFeedback({
        type: 'success',
        message: disableReel
          ? 'Video disabled and report marked actioned.'
          : `Report marked as ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update report.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!sourceForm.label.trim() || !sourceForm.queryOrId.trim()) {
      setFeedback({ type: 'error', message: 'Label and query/channel/page ID are required.' });
      return;
    }
    setBusyId('save-source');
    try {
      await api.admin.reels.createSource({
        sourceKind: sourceForm.sourceKind,
        label: sourceForm.label.trim(),
        queryOrId: sourceForm.queryOrId.trim(),
        categorySlug: sourceForm.categorySlug,
        language: sourceForm.language.trim() || 'en',
        maxItemsPerRun: Math.max(1, Math.min(25, Math.floor(Number(sourceForm.maxItemsPerRun || 5)))),
        isActive: sourceForm.isActive,
      });
      setShowSourceForm(false);
      setSourceForm({
        ...EMPTY_SOURCE_FORM,
        categorySlug: assignableCategories[0]?.slug || 'reminders',
      });
      await loadDiscovery();
      setFeedback({
        type: 'success',
        message: 'Discovery source saved for Phase 2 (no API calls run in Phase 1).',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save discovery source.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSource = async (source: ReelDiscoverySource) => {
    setBusyId(source.id);
    setFeedback(null);
    try {
      await api.admin.reels.toggleSource(source.id, !source.isActive);
      await loadDiscovery();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to update source.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    setBusyId(sourceId);
    setFeedback(null);
    try {
      await api.admin.reels.deleteSource(sourceId);
      setConfirmDeleteSourceId(null);
      await loadDiscovery();
      setFeedback({ type: 'success', message: 'Discovery source deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete source.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusyId('save-settings');
    setFeedback(null);
    try {
      const res = await api.admin.reels.saveSettings({
        reelsEnabled: settings.reelsEnabled,
        discoveryEnabled: settings.discoveryEnabled,
        discoveryIntervalHours: Math.max(1, Math.min(168, Math.floor(settings.discoveryIntervalHours))),
        maxPendingPerRun: Math.max(1, Math.min(50, Math.floor(settings.maxPendingPerRun))),
        maxTotalPendingQueue: Math.max(10, Math.min(500, Math.floor(settings.maxTotalPendingQueue))),
        requireManualApproval: settings.requireManualApproval,
        autoHideReportThreshold: Math.max(1, Math.min(50, Math.floor(settings.autoHideReportThreshold))),
      });
      setSettings(res.settings);
      setFeedback({ type: 'success', message: 'Islamic Reels settings saved to D1.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleLookupYouTube = async () => {
    if (!reelForm.url.trim()) return;
    setLookingUpMeta(true);
    setFeedback(null);
    try {
      const { metadata } = await api.admin.reels.lookupYouTube(reelForm.url.trim());
      setReelForm((prev) => ({
        ...prev,
        url: metadata.canonicalUrl,
        title: metadata.title || prev.title,
        description: metadata.description || prev.description,
        creatorName: metadata.creatorName || prev.creatorName,
        creatorUrl: metadata.creatorUrl || prev.creatorUrl,
        thumbnailUrl: metadata.thumbnailUrl || prev.thumbnailUrl,
        durationSeconds:
          metadata.durationSeconds !== null ? String(metadata.durationSeconds) : prev.durationSeconds,
        embedSupported: metadata.embeddable,
      }));
      setFeedback({
        type: metadata.embeddable ? 'success' : 'error',
        message: metadata.embeddable
          ? `Fetched YouTube metadata (${metadata.isLikelyShort ? 'Short' : 'Video'} · ${metadata.creatorName}). Review and click Add Video.`
          : 'Metadata loaded, but embedding is disabled by the video owner (will use Open on YouTube fallback).',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not fetch YouTube metadata.',
      });
    } finally {
      setLookingUpMeta(false);
    }
  };

  const handleRunDiscovery = async (sourceId?: string) => {
    setBusyId(sourceId ? `run-${sourceId}` : 'run-all');
    setFeedback(null);
    try {
      const res = await api.admin.reels.runYouTubeDiscovery(sourceId);
      await Promise.all([loadDiscovery(), loadReels()]);
      if (res.skippedReason) {
        setFeedback({ type: 'error', message: res.skippedReason });
      } else {
        const failed = res.jobs.filter((j) => j.status === 'failed').length;
        const dupText =
          typeof res.duplicatesSkipped === 'number' && res.duplicatesSkipped > 0
            ? `, ${res.duplicatesSkipped} duplicate(s) skipped`
            : '';
        const errText =
          failed > 0
            ? ` (${failed} source error${failed > 1 ? 's' : ''}${res.errors?.[0] ? `: ${res.errors[0]}` : ''})`
            : '';
        setFeedback({
          type: failed > 0 && res.totalInserted === 0 ? 'error' : 'success',
          message: `YouTube discovery finished: ${res.totalInserted} new pending candidate(s) added from ${res.totalFound} video(s) found${dupText}${errText}.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to run YouTube discovery.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleTestYouTubeConnection = async () => {
    setBusyId('test-yt');
    setFeedback(null);
    try {
      const res = await api.admin.reels.testYouTubeConnection();
      setYoutubeConfigured(res.configured);
      setFeedback({
        type: res.ok ? 'success' : 'error',
        message: res.message,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to test YouTube Data API connectivity on the Worker.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const safePreviewThumb = urlPreview?.ok
    ? sanitizeExternalHttpsUrl(reelForm.thumbnailUrl.trim() || urlPreview.data.thumbnailUrl)
    : null;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center shrink-0">
              <Clapperboard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#092B67] dark:text-[#F2F6FA]">
                Islamic Reels Moderation
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 max-w-2xl">
                Curate public YouTube &amp; Facebook video metadata only. Videos stream from their
                original platforms via official embeds — never downloaded, proxied, or rehosted.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#102341] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Summary Counters */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Total Videos', value: reelsData.counts.all, tone: 'text-[#092B67] dark:text-white' },
            { label: 'Approved Live', value: reelsData.counts.approved, tone: 'text-emerald-700 dark:text-emerald-300' },
            { label: 'Pending Review', value: reelsData.counts.pending, tone: 'text-amber-700 dark:text-amber-300' },
            { label: 'Disabled / Rejected', value: reelsData.counts.disabled + reelsData.counts.rejected, tone: 'text-slate-600 dark:text-slate-300' },
            { label: 'Open Reports', value: reelsData.counts.openReports, tone: reelsData.counts.openReports > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-slate-600 dark:text-slate-300' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-100 dark:border-sky-400/10 bg-slate-50/70 dark:bg-[#08152B] px-3 py-2.5"
            >
              <div className={`text-xl font-bold leading-none ${stat.tone}`}>{stat.value}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Sub-navigation */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 dark:border-sky-400/10 pt-3">
          {(
            [
              { id: 'videos', label: 'Videos', icon: Clapperboard, count: reelsData.counts.all },
              { id: 'categories', label: 'Categories', icon: FolderKanban, count: categories.length },
              { id: 'reports', label: 'Reports', icon: Flag, count: reelsData.counts.openReports },
              { id: 'discovery', label: 'Discovery & Settings', icon: Settings2, count: null },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-[#102341] text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-[#173056]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-[#08152B] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-200'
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
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* VIDEOS TAB */}
      {tab === 'videos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'pending', 'approved', 'disabled', 'rejected'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    statusFilter === status
                      ? 'bg-[#0B4F4A] text-white'
                      : 'bg-white dark:bg-[#0B1930] border border-slate-200 dark:border-sky-400/15 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openAddReel}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-3.5 text-xs font-semibold cursor-pointer shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Video</span>
            </button>
          </div>

          {showReelForm && (
            <form
              onSubmit={(e) => void handleSaveReel(e)}
              className="rounded-2xl border border-teal-200 dark:border-teal-400/25 bg-white dark:bg-[#0B1930] p-5 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#092B67] dark:text-[#F2F6FA]">
                  {editingReelId ? 'Edit Curated Video' : 'Add YouTube or Facebook Video'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowReelForm(false);
                    setEditingReelId(null);
                  }}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#102341] cursor-pointer"
                  aria-label="Close form"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Public Video URL (YouTube or Facebook) *
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    required
                    value={reelForm.url}
                    onChange={(e) => setReelForm((prev) => ({ ...prev, url: e.target.value }))}
                    placeholder="https://www.youtube.com/shorts/... or https://www.facebook.com/reel/..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                  {urlPreview?.ok && urlPreview.data.provider === 'youtube' && (
                    <button
                      type="button"
                      disabled={lookingUpMeta}
                      onClick={() => void handleLookupYouTube()}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-300 dark:border-teal-400/30 bg-teal-50 dark:bg-teal-500/15 px-3 text-xs font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-100 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Search className={`h-3.5 w-3.5 ${lookingUpMeta ? 'animate-pulse' : ''}`} />
                      <span>{lookingUpMeta ? 'Fetching...' : 'Fetch Metadata'}</span>
                    </button>
                  )}
                </div>
                {urlPreview && (
                  <div
                    className={`rounded-xl border px-3 py-2.5 text-xs ${
                      urlPreview.ok
                        ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-100'
                        : 'border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-200'
                    }`}
                  >
                    {urlPreview.ok ? (
                      <div className="flex flex-wrap items-center gap-3">
                        {safePreviewThumb && (
                          <img
                            src={safePreviewThumb}
                            alt="Thumbnail preview"
                            className="h-14 w-10 rounded-lg object-cover border border-white/40 shrink-0 bg-slate-900"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 font-semibold">
                            <span className="uppercase">{urlPreview.data.provider}</span>
                            <span className="font-mono text-[11px] opacity-80">
                              ID: {urlPreview.data.providerVideoId}
                            </span>
                            {!urlPreview.data.embedSupported && (
                              <span className="rounded bg-amber-200/80 text-amber-950 px-1.5 py-0.5 text-[10px]">
                                External link fallback only
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] truncate opacity-80">
                            {urlPreview.data.canonicalUrl}
                          </div>
                          {!urlPreview.data.embedSupported && (
                            <p className="text-[11px] text-amber-800 dark:text-amber-200">
                              Short fb.watch links cannot be reliably embedded. Paste the full
                              facebook.com/reel/... or facebook.com/watch/?v=... URL for in-app
                              embed support.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span>{urlPreview.error}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={reelForm.title}
                    onChange={(e) => setReelForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="Concise reminder or recitation title"
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Category *
                  </label>
                  <select
                    value={reelForm.categorySlug}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, categorySlug: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  >
                    {assignableCategories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Creator / Channel Name
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={reelForm.creatorName}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, creatorName: e.target.value }))
                    }
                    placeholder="Channel or speaker name"
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Creator Profile URL (optional)
                  </label>
                  <input
                    type="url"
                    value={reelForm.creatorUrl}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, creatorUrl: e.target.value }))
                    }
                    placeholder="https://www.youtube.com/@..."
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Thumbnail URL (optional override)
                  </label>
                  <input
                    type="url"
                    value={reelForm.thumbnailUrl}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, thumbnailUrl: e.target.value }))
                    }
                    placeholder="Auto-filled for YouTube if left blank"
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Duration (sec)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={7200}
                      value={reelForm.durationSeconds}
                      onChange={(e) =>
                        setReelForm((prev) => ({ ...prev, durationSeconds: e.target.value }))
                      }
                      placeholder="60"
                      className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Language
                    </label>
                    <select
                      value={reelForm.language}
                      onChange={(e) =>
                        setReelForm((prev) => ({ ...prev, language: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                    >
                      <option value="en">English (en)</option>
                      <option value="bn">Bengali (bn)</option>
                      <option value="ar">Arabic (ar)</option>
                      <option value="ur">Urdu (ur)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Short Description (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={reelForm.description}
                  onChange={(e) =>
                    setReelForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Brief summary shown below the title"
                  className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Internal Moderation Note (admin only)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={reelForm.moderationNote}
                  onChange={(e) =>
                    setReelForm((prev) => ({ ...prev, moderationNote: e.target.value }))
                  }
                  placeholder="Optional review note"
                  className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelForm.isFeatured}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, isFeatured: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Feature at top of feed</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reelForm.embedSupported}
                    disabled={urlPreview?.ok ? !urlPreview.data.embedSupported : false}
                    onChange={(e) =>
                      setReelForm((prev) => ({ ...prev, embedSupported: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Allow in-app official embed</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-sky-400/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowReelForm(false);
                    setEditingReelId(null);
                  }}
                  className="min-h-[36px] rounded-lg border border-slate-200 dark:border-sky-400/20 px-3.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'save-reel' || (urlPreview ? !urlPreview.ok : false)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{editingReelId ? 'Save Changes' : 'Add Video'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Video List */}
          <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] divide-y divide-slate-100 dark:divide-sky-400/10 overflow-hidden">
            {reelsData.items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No videos match this filter yet. Click &ldquo;Add Video&rdquo; to curate your first
                YouTube or Facebook Islamic Reel.
              </div>
            ) : (
              reelsData.items.map((item) => {
                const thumb = sanitizeExternalHttpsUrl(item.thumbnailUrl);
                const safeCanon = sanitizeExternalHttpsUrl(item.canonicalUrl);
                const isBusy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-3.5"
                  >
                    <div className="h-20 w-14 rounded-xl bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.title}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                      ) : (
                        <Clapperboard className="h-5 w-5 text-slate-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${STATUS_BADGE_CLASS[item.status]}`}
                        >
                          {item.status}
                        </span>
                        <span className="rounded-full bg-slate-100 dark:bg-[#102341] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700 dark:text-slate-200">
                          {item.provider}
                        </span>
                        <span className="rounded-full bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-200">
                          {item.categorySlug}
                        </span>
                        <span className="rounded-full bg-slate-100 dark:bg-[#102341] px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          {item.sourceType === 'youtube_api' ? 'YouTube API' : 'Manual'}
                        </span>
                        {item.isFeatured && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                            <Star className="h-2.5 w-2.5 fill-current" /> Featured
                          </span>
                        )}
                        {!item.embedSupported && (
                          <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            Link only
                          </span>
                        )}
                        {item.reportCount > 0 && (
                          <span className="rounded-full bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-200">
                            {item.reportCount} report{item.reportCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-semibold text-[#092B67] dark:text-[#F2F6FA] truncate">
                        {item.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{item.creatorName || 'Unknown creator'}</span>
                        <span>Lang: {item.language.toUpperCase()}</span>
                        <span>Added {formatDateShort(item.createdAt)}</span>
                        {safeCanon && (
                          <a
                            href={safeCanon}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300 hover:underline"
                          >
                            <span>Source</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(item, { status: 'approved' })}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {item.status !== 'rejected' && item.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(item, { status: 'rejected' })}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-400/25 text-rose-700 dark:text-rose-200 px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      )}
                      {item.status !== 'disabled' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(item, { status: 'disabled' })}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-sky-400/20 text-slate-700 dark:text-slate-200 px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" /> Disable
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(item, { isFeatured: !item.isFeatured })
                        }
                        title={item.isFeatured ? 'Unfeature' : 'Feature'}
                        className={`min-h-[32px] inline-flex items-center justify-center rounded-lg border px-2 cursor-pointer disabled:opacity-50 ${
                          item.isFeatured
                            ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200'
                            : 'border-slate-200 dark:border-sky-400/20 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${item.isFeatured ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditReel(item)}
                        title="Edit metadata"
                        className="min-h-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-sky-400/20 text-slate-600 dark:text-slate-300 px-2 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      {confirmDeleteReelId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteReel(item.id)}
                            className="min-h-[32px] rounded-lg bg-rose-600 text-white px-2.5 text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReelId(null)}
                            className="min-h-[32px] rounded-lg border border-slate-200 dark:border-sky-400/20 px-2 text-[11px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteReelId(item.id)}
                          title="Delete video"
                          className="min-h-[32px] inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-400/25 text-rose-600 dark:text-rose-300 px-2 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingCategoryId(null);
                setCategoryForm(EMPTY_CATEGORY_FORM);
                setShowCategoryForm(true);
              }}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-3.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Category</span>
            </button>
          </div>

          {showCategoryForm && (
            <form
              onSubmit={(e) => void handleSaveCategory(e)}
              className="rounded-2xl border border-teal-200 dark:border-teal-400/25 bg-white dark:bg-[#0B1930] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#092B67] dark:text-[#F2F6FA]">
                {editingCategoryId ? 'Edit Category' : 'New Category'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  value={categoryForm.slug}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="slug (e.g. seerah)"
                  className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  value={categoryForm.labelEn}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, labelEn: e.target.value }))}
                  placeholder="English label"
                  className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={categoryForm.labelBn}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, labelBn: e.target.value }))}
                  placeholder="Bengali label"
                  className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs font-bengali"
                />
                <input
                  type="text"
                  value={categoryForm.labelAr}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, labelAr: e.target.value }))}
                  placeholder="Arabic label"
                  className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={categoryForm.sortOrder}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  placeholder="Order"
                  className="rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryForm.isActive}
                    onChange={(e) => setCategoryForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Visible in public feed</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCategoryForm(false);
                      setEditingCategoryId(null);
                    }}
                    className="min-h-[34px] rounded-lg border border-slate-200 dark:border-sky-400/20 px-3 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === 'save-cat'}
                    className="min-h-[34px] rounded-lg bg-teal-600 text-white px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Save Category
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] divide-y divide-slate-100 dark:divide-sky-400/10 overflow-hidden">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#092B67] dark:text-[#F2F6FA]">
                      {cat.labelEn}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {cat.slug}
                    </span>
                    {!cat.isActive && (
                      <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-semibold">
                        Hidden
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    BN: {cat.labelBn} · AR: {cat.labelAr} · Order: {cat.sortOrder}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategoryId(cat.id);
                    setCategoryForm({
                      slug: cat.slug,
                      labelEn: cat.labelEn,
                      labelBn: cat.labelBn,
                      labelAr: cat.labelAr,
                      sortOrder: String(cat.sortOrder),
                      isActive: cat.isActive,
                    });
                    setShowCategoryForm(true);
                  }}
                  className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-sky-400/20 px-3 text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['open', 'reviewed', 'actioned', 'dismissed', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setReportFilter(status)}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold capitalize cursor-pointer ${
                  reportFilter === status
                    ? 'bg-[#0B4F4A] text-white'
                    : 'bg-white dark:bg-[#0B1930] border border-slate-200 dark:border-sky-400/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] divide-y divide-slate-100 dark:divide-sky-400/10 overflow-hidden">
            {reports.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No {reportFilter === 'all' ? '' : `${reportFilter} `}reports in the moderation queue.
              </div>
            ) : (
              reports.map((report) => {
                const isBusy = busyId === report.id;
                return (
                  <div
                    key={report.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${REPORT_STATUS_BADGE[report.status]}`}
                        >
                          {report.status}
                        </span>
                        <span className="rounded-full bg-slate-100 dark:bg-[#102341] px-2 py-0.5 text-[10px] font-semibold uppercase">
                          {report.reason.replace('_', ' ')}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateShort(report.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#092B67] dark:text-[#F2F6FA] truncate">
                        {report.reelTitle || `Reel ${report.reelId}`}
                      </div>
                      {report.details && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">{report.details}</p>
                      )}
                    </div>

                    {report.status === 'open' && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResolveReport(report, 'actioned', true)}
                          className="min-h-[32px] inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" /> Disable Video
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResolveReport(report, 'reviewed', false)}
                          className="min-h-[32px] rounded-lg border border-sky-200 dark:border-sky-400/25 text-sky-700 dark:text-sky-200 px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Mark Reviewed
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResolveReport(report, 'dismissed', false)}
                          className="min-h-[32px] rounded-lg border border-slate-200 dark:border-sky-400/20 px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* DISCOVERY & SETTINGS TAB (PHASE 2: YOUTUBE ACTIVE, FACEBOOK PHASE 3) */}
      {tab === 'discovery' && (
        <div className="space-y-5">
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-start justify-between gap-3 ${
              youtubeConfigured
                ? 'border-emerald-200 dark:border-emerald-400/25 bg-emerald-50/80 dark:bg-emerald-500/10'
                : 'border-amber-200 dark:border-amber-400/25 bg-amber-50/80 dark:bg-amber-500/10'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Sparkles
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  youtubeConfigured
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              />
              <div
                className={`text-xs space-y-1 ${
                  youtubeConfigured
                    ? 'text-emerald-900 dark:text-emerald-100'
                    : 'text-amber-900 dark:text-amber-100'
                }`}
              >
                <div className="font-bold">
                  YouTube Data API v3:{' '}
                  {youtubeConfigured === true
                    ? 'Configured on Cloudflare Worker'
                    : youtubeConfigured === false
                      ? 'API Secret Not Configured'
                      : 'Checking Server Status...'}
                </div>
                <p>
                  {youtubeConfigured
                    ? 'Discovered videos always enter pending review before publishing. Facebook Graph API discovery is deferred to Phase 3.'
                    : 'Set YOUTUBE_API_KEY via Cloudflare Worker secrets (wrangler secret put YOUTUBE_API_KEY) to enable metadata lookup and scheduled batch discovery. Keys are never stored in browser code.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyId === 'test-yt'}
                onClick={() => void handleTestYouTubeConnection()}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-sky-400/25 bg-white dark:bg-[#0B1930] px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-teal-500/60 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-300" />
                <span>{busyId === 'test-yt' ? 'Testing...' : 'Test Connection'}</span>
              </button>
              <button
                type="button"
                disabled={busyId === 'run-all' || youtubeConfigured !== true}
                onClick={() => void handleRunDiscovery()}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F4A] hover:bg-teal-700 text-white px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{busyId === 'run-all' ? 'Running...' : 'Run YouTube Discovery'}</span>
              </button>
            </div>
          </div>

          {/* Sources */}
          <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#092B67] dark:text-[#F2F6FA]">
                  Discovery Sources
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  YouTube keywords, channels (UC... ID or URL), and playlists (PL... ID or URL). Facebook Page discovery activates in Phase 3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSourceForm({
                    ...EMPTY_SOURCE_FORM,
                    categorySlug: assignableCategories[0]?.slug || 'reminders',
                  });
                  setShowSourceForm(true);
                }}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 text-white px-3 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Source
              </button>
            </div>

            {showSourceForm && (
              <form
                onSubmit={(e) => void handleCreateSource(e)}
                className="rounded-xl border border-teal-200 dark:border-teal-400/20 bg-slate-50/70 dark:bg-[#08152B] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <select
                    value={sourceForm.sourceKind}
                    onChange={(e) =>
                      setSourceForm((p) => ({
                        ...p,
                        sourceKind: e.target.value as ReelDiscoverySourceKind,
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  >
                    {(Object.keys(SOURCE_KIND_LABELS) as ReelDiscoverySourceKind[]).map((kind) => (
                      <option key={kind} value={kind}>
                        {SOURCE_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={sourceForm.label}
                    onChange={(e) => setSourceForm((p) => ({ ...p, label: e.target.value }))}
                    placeholder="Display label"
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={sourceForm.queryOrId}
                    onChange={(e) => setSourceForm((p) => ({ ...p, queryOrId: e.target.value }))}
                    placeholder="Search query, channel ID, or page ID"
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  />
                  <select
                    value={sourceForm.categorySlug}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, categorySlug: e.target.value }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  >
                    {assignableCategories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.labelEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={sourceForm.maxItemsPerRun}
                    onChange={(e) =>
                      setSourceForm((p) => ({ ...p, maxItemsPerRun: e.target.value }))
                    }
                    placeholder="Max per run"
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  />
                  <select
                    value={sourceForm.language}
                    onChange={(e) => setSourceForm((p) => ({ ...p, language: e.target.value }))}
                    className="rounded-lg border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0B1930] px-3 py-2 text-xs"
                  >
                    <option value="en">English (en)</option>
                    <option value="bn">Bengali (bn)</option>
                    <option value="ar">Arabic (ar)</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSourceForm(false)}
                    className="min-h-[32px] rounded-lg border border-slate-200 dark:border-sky-400/20 px-3 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === 'save-source'}
                    className="min-h-[32px] rounded-lg bg-teal-600 text-white px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Save Source
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100 dark:divide-sky-400/10">
              {sources.length === 0 ? (
                <p className="py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No discovery sources configured yet.
                </p>
              ) : (
                sources.map((src) => (
                  <div
                    key={src.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#092B67] dark:text-[#F2F6FA]">
                          {src.label}
                        </span>
                        <span className="rounded-full bg-slate-100 dark:bg-[#102341] px-2 py-0.5 text-[10px] font-semibold">
                          {SOURCE_KIND_LABELS[src.sourceKind]}
                        </span>
                        <span className="rounded-full bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 text-[10px] text-teal-800 dark:text-teal-200">
                          {src.categorySlug}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                        {src.queryOrId} · max {src.maxItemsPerRun}/run
                        {src.lastStatus ? ` · ${src.lastStatus}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {src.provider === 'youtube' && src.isActive && youtubeConfigured === true && (
                        <button
                          type="button"
                          disabled={busyId === `run-${src.id}`}
                          onClick={() => void handleRunDiscovery(src.id)}
                          className="min-h-[30px] inline-flex items-center gap-1 rounded-lg bg-teal-600 text-white px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>{busyId === `run-${src.id}` ? '...' : 'Run'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === src.id}
                        onClick={() => void handleToggleSource(src)}
                        className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-semibold cursor-pointer ${
                          src.isActive
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {src.isActive ? 'Enabled' : 'Paused'}
                      </button>
                      {confirmDeleteSourceId === src.id ? (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteSource(src.id)}
                            className="min-h-[30px] rounded-lg bg-rose-600 text-white px-2 text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSourceId(null)}
                            className="min-h-[30px] rounded-lg border px-2 text-[11px] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSourceId(src.id)}
                          className="min-h-[30px] rounded-lg border border-rose-200 dark:border-rose-400/25 text-rose-600 dark:text-rose-300 px-2 cursor-pointer"
                          aria-label="Delete source"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Safety & Queue Settings */}
          {settings && (
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-[#092B67] dark:text-[#F2F6FA]">
                Feed &amp; Queue Safety Limits
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Discovery interval (hrs)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={settings.discoveryIntervalHours}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, discoveryIntervalHours: Number(e.target.value) } : s
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Max pending / run
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={settings.maxPendingPerRun}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, maxPendingPerRun: Number(e.target.value) } : s
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Max pending queue
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={settings.maxTotalPendingQueue}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, maxTotalPendingQueue: Number(e.target.value) } : s
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Auto-hide report threshold
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={settings.autoHideReportThreshold}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, autoHideReportThreshold: Number(e.target.value) } : s
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-sky-400/20 bg-slate-50 dark:bg-[#08152B] px-3 py-2 text-xs"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.reelsEnabled}
                    onChange={(e) =>
                      setSettings((s) => (s ? { ...s, reelsEnabled: e.target.checked } : s))
                    }
                  />
                  <span>Public Reels feed enabled</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.discoveryEnabled}
                    onChange={(e) =>
                      setSettings((s) => (s ? { ...s, discoveryEnabled: e.target.checked } : s))
                    }
                  />
                  <span>Enable scheduled YouTube discovery</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.requireManualApproval}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, requireManualApproval: e.target.checked } : s
                      )
                    }
                  />
                  <span>Require manual admin approval</span>
                </label>
              </div>
              <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-sky-400/10">
                <button
                  type="submit"
                  disabled={busyId === 'save-settings'}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Settings</span>
                </button>
              </div>
            </form>
          )}

          {/* Recent Discovery Jobs Log */}
          <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1930] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#092B67] dark:text-[#F2F6FA]">
              Recent Discovery Jobs
            </h3>
            {recentJobs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No YouTube discovery jobs have run yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-sky-400/10">
                {recentJobs.slice(0, 12).map((job) => (
                  <div
                    key={job.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            job.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : job.status === 'failed'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {job.status}
                        </span>
                        <span className="font-semibold">
                          +{job.candidatesInserted} pending / {job.candidatesFound} found
                        </span>
                      </div>
                      {job.errorMessage && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-300 truncate max-w-xl">
                          {job.errorMessage}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      {formatDateShort(job.startedAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

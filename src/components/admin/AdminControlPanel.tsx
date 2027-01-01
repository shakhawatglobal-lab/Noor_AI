import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clapperboard,
  Compass,
  Database,
  ImagePlus,
  Layers,
  LayoutDashboard,
  Megaphone,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { LiveContentAdminSection } from './LiveContentAdminSection';
import { ReelsAdminSection } from './ReelsAdminSection';
import { useNoor } from '../../context/NoorContext';
import {
  ADHAN_TRACKS,
  DEFAULT_ADHAN_TRACK_ID,
  getAdhanTrackById,
} from '../../data/adhanCatalog';
import { api } from '../../services/api';
import { adhanPlayer, type AdhanPlayerState } from '../../services/adhanPlayer';
import type {
  AdminBootstrapStatus,
  AppConfigOverrideKey,
  AppConfigToolKey,
  AppFeatureKey,
  AppLanguage,
  AppRuntimeConfig,
  AppTasbihMode,
  AppThemeId,
  MainTab,
  SettingsDeepLinkSection,
  ThemeMode,
  ToolId,
} from '../../types/noor';
import {
  APP_FEATURE_KEYS,
  APP_TOOL_KEYS,
  DEFAULT_BRAND_LOGO_ASSET,
  normalizeAppRuntimeConfig,
  resolveBrandMediaUrl,
  resolveEffectiveDefaultAdhanId,
  validateAdminConfigPayload,
  writeCachedBrandingSnapshot,
} from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';

function formatTrackDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

type AdminSectionId =
  | 'overview'
  | 'branding'
  | 'themes'
  | 'features'
  | 'operations'
  | 'content'
  | 'reels';

const FEATURE_LABELS: Record<AppFeatureKey, { title: string; subtitle: string }> = {
  quran: { title: 'Noble Quran Module', subtitle: 'Digital Surahs, audio & verse reader' },
  'printed-quran': { title: 'Printed Mushaf (PDF)', subtitle: 'Mushaf PDF edition tab & viewer' },
  assistant: { title: 'Islamic AI Assistant', subtitle: 'QALB scholarly Q&A companion' },
  tools: { title: 'Islamic Tools Hub', subtitle: 'Bottom tab & Islamic utility suite' },
  learning: { title: 'Islamic Learning Paths', subtitle: 'Structured Aqeedah, Salah & Seerah guides' },
  quiz: { title: 'Islamic Knowledge Quiz', subtitle: 'Interactive quizzes & AI quiz generation' },
  adhan: { title: 'Adhan & Prayer Alerts', subtitle: 'Scheduled Adhan audio & notification engine' },
  'offline-sync': { title: 'Offline Pack & Cloud Sync', subtitle: 'Surah offline caching & sync controls' },
};

const TOOL_LABELS: Record<AppConfigToolKey, { title: string; subtitle: string }> = {
  'prayer-times': { title: 'Prayer Times', subtitle: 'Daily Salah & astronomical schedule' },
  qibla: { title: 'Qibla Compass', subtitle: 'Live Kaaba bearing & sensor compass' },
  'nearby-mosques': { title: 'Nearby Mosques', subtitle: 'OpenStreetMap mosque finder within 10 km' },
  dua: { title: 'Duas & Adhkar', subtitle: 'Verified daily supplications library' },
  hadith: { title: 'Authentic Hadith', subtitle: 'Curated Hadith collections' },
  tasbih: { title: 'Digital & 3D Tasbih', subtitle: 'Classic chassis and interactive 3D beads' },
  quiz: { title: 'Islamic Quiz', subtitle: 'Topic & difficulty assessments' },
  zakat: { title: 'Zakat Calculator', subtitle: 'Nisab & annual wealth obligation calculator' },
  calendar: { title: 'Hijri Calendar', subtitle: 'Lunar dates & Islamic milestones' },
  ramadan: { title: 'Ramadan Center', subtitle: 'Countdown, Sehri/Iftar timetable & tracker' },
  reels: { title: 'Islamic Reels', subtitle: 'Curated YouTube & Facebook short-video feed' },
};

function ToggleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
        checked
          ? 'bg-teal-600 border-teal-500'
          : 'bg-slate-200 dark:bg-[#132645] border-slate-300 dark:border-sky-400/25'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

async function compressLogoFileToDataUrl(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error('Please choose a PNG, JPG, or WebP image file.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(32, Math.round(img.naturalWidth * scale));
    const height = Math.max(32, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    const preferredMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
    let out = canvas.toDataURL(preferredMime, 0.9);
    if (out.length > 520_000) {
      out = canvas.toDataURL('image/jpeg', 0.85);
    }
    if (out.length > 620_000) {
      throw new Error('Image is still too large after compression. Choose a smaller logo.');
    }
    return out;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminControlPanel() {
  const {
    authUser,
    appConfig,
    closeAdminControlPanel,
    applyPublishedAppConfig,
  } = useNoor();

  const [section, setSection] = useState<AdminSectionId>('overview');
  const [draft, setDraft] = useState<AppRuntimeConfig>(() =>
    normalizeAppRuntimeConfig(appConfig)
  );
  const [serverBaseline, setServerBaseline] = useState<AppRuntimeConfig>(() =>
    normalizeAppRuntimeConfig(appConfig)
  );
  const [bootstrapStatus, setBootstrapStatus] = useState<AdminBootstrapStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [presetInput, setPresetInput] = useState(() =>
    appConfig.tasbih.targetPresets.join(', ')
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [playerState, setPlayerState] = useState<AdhanPlayerState>(() =>
    adhanPlayer.getState()
  );

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = adhanPlayer.subscribe(setPlayerState);
    return () => {
      unsub();
      if (adhanPlayer.getState().kind === 'preview') {
        adhanPlayer.stop();
      }
    };
  }, []);

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.admin.getStatus();
      const normalized = normalizeAppRuntimeConfig(res.config);
      setDraft(normalized);
      setServerBaseline(normalized);
      setPresetInput(normalized.tasbih.targetPresets.join(', '));
      setBootstrapStatus(res.bootstrapStatus);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to verify administrator session with server.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authUser?.isAdmin) {
      closeAdminControlPanel();
      return;
    }
    void loadFromServer();
  }, [authUser?.isAdmin, closeAdminControlPanel, loadFromServer]);

  const parsedPresetInput = useMemo(
    () =>
      Array.from(
        new Set(
          presetInput
            .split(/[\s,]+/)
            .map((v) => Math.floor(Number(v.trim())))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= 10000)
        )
      )
        .sort((a, b) => a - b)
        .slice(0, 8),
    [presetInput]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (JSON.stringify(draft) !== JSON.stringify(serverBaseline)) {
      return true;
    }
    const effectivePresets =
      parsedPresetInput.length > 0 ? parsedPresetInput : draft.tasbih.targetPresets;
    return JSON.stringify(effectivePresets) !== JSON.stringify(serverBaseline.tasbih.targetPresets);
  }, [draft, serverBaseline, parsedPresetInput]);

  if (!authUser?.isAdmin) {
    return null;
  }

  const handlePublish = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      // Parse presetInput safely before saving
      const parsedPresets = Array.from(
        new Set(
          presetInput
            .split(/[\s,]+/)
            .map((v) => Math.floor(Number(v.trim())))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= 10000)
        )
      )
        .sort((a, b) => a - b)
        .slice(0, 8);

      const candidatePayload = {
        ...draft,
        tasbih: {
          ...draft.tasbih,
          targetPresets:
            parsedPresets.length > 0 ? parsedPresets : draft.tasbih.targetPresets,
        },
      };

      const validation = validateAdminConfigPayload(candidatePayload);
      if (!validation.valid) {
        setFeedback({
          type: 'error',
          message: `Validation error: ${validation.error}`,
        });
        return;
      }

      const nextPayload = normalizeAppRuntimeConfig(candidatePayload);

      const res = await api.admin.saveConfig(nextPayload);
      const published = normalizeAppRuntimeConfig(res.config);
      const themeLabel =
        published.themes.defaultTheme === 'premium-3d'
          ? 'QALB Premium 3D'
          : 'Classic QALB';
      const adhanTrack = getAdhanTrackById(resolveEffectiveDefaultAdhanId(published));
      writeCachedBrandingSnapshot(published);
      setDraft(published);
      setServerBaseline(published);
      setPresetInput(published.tasbih.targetPresets.join(', '));
      await applyPublishedAppConfig(published);
      setFeedback({
        type: 'success',
        message: `Save successful — Revision #${published.overrideRevision} saved to server. Splash credit: "${published.branding.attributionText || '(none)'}". Default Theme: ${themeLabel}. Default Adhan: ${adhanTrack.title}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `Save failed: ${
          err instanceof Error ? err.message : 'Unable to save configuration to server.'
        }`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.admin.resetConfig();
      const resetCfg = normalizeAppRuntimeConfig(res.config);
      writeCachedBrandingSnapshot(resetCfg);
      setDraft(resetCfg);
      setServerBaseline(resetCfg);
      setPresetInput(resetCfg.tasbih.targetPresets.join(', '));
      setConfirmReset(false);
      await applyPublishedAppConfig(resetCfg);
      setFeedback({
        type: 'success',
        message: 'Restored default QALB branding, themes, and features.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reset configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    setFeedback(null);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file);
      const res = await api.admin.uploadLogo(dataUrl);
      const updated = normalizeAppRuntimeConfig(res.config);
      setDraft((prev) => ({
        ...prev,
        overrideRevision: updated.overrideRevision,
        updatedAt: updated.updatedAt,
        updatedBy: updated.updatedBy,
        branding: { ...prev.branding, logoUrl: res.logoUrl },
      }));
      setServerBaseline(updated);
      await applyPublishedAppConfig(updated);
      setFeedback({
        type: 'success',
        message: 'Uploaded and published new QALB brand logo.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to upload brand logo.',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setUploadingLogo(true);
    setFeedback(null);
    try {
      const res = await api.admin.removeLogo();
      const updated = normalizeAppRuntimeConfig(res.config);
      setDraft((prev) => ({
        ...prev,
        overrideRevision: updated.overrideRevision,
        updatedAt: updated.updatedAt,
        updatedBy: updated.updatedBy,
        branding: { ...prev.branding, logoUrl: DEFAULT_BRAND_LOGO_ASSET },
      }));
      setServerBaseline(updated);
      await applyPublishedAppConfig(updated);
      setFeedback({
        type: 'success',
        message: 'Restored official QALB brand logo.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to remove custom logo.',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const toggleEnabledTheme = (themeId: AppThemeId) => {
    setDraft((prev) => {
      const other: AppThemeId = themeId === 'classic' ? 'premium-3d' : 'classic';
      const nextValue = !prev.themes.enabledThemes[themeId];
      if (!nextValue && !prev.themes.enabledThemes[other]) {
        return prev; // Always keep at least 1 theme enabled
      }
      const nextEnabled = { ...prev.themes.enabledThemes, [themeId]: nextValue };
      const nextDefault = nextEnabled[prev.themes.defaultTheme]
        ? prev.themes.defaultTheme
        : other;
      return {
        ...prev,
        themes: {
          ...prev.themes,
          enabledThemes: nextEnabled,
          defaultTheme: nextDefault,
        },
      };
    });
  };

  const toggleForcedKey = (key: AppConfigOverrideKey) => {
    setDraft((prev) => {
      const exists = prev.themes.forcedKeys.includes(key);
      return {
        ...prev,
        themes: {
          ...prev.themes,
          forcedKeys: exists
            ? prev.themes.forcedKeys.filter((k) => k !== key)
            : [...prev.themes.forcedKeys, key],
        },
      };
    });
  };

  const toggleTasbihMode = (mode: AppTasbihMode) => {
    setDraft((prev) => {
      const other: AppTasbihMode = mode === 'classic' ? '3d' : 'classic';
      const nextVal = !prev.tasbih.enabledModes[mode];
      if (!nextVal && !prev.tasbih.enabledModes[other]) {
        return prev;
      }
      const nextModes = { ...prev.tasbih.enabledModes, [mode]: nextVal };
      const nextDefault = nextModes[prev.tasbih.defaultMode]
        ? prev.tasbih.defaultMode
        : other;
      return {
        ...prev,
        tasbih: {
          ...prev.tasbih,
          enabledModes: nextModes,
          defaultMode: nextDefault,
        },
      };
    });
  };

  const enabledFeaturesCount = APP_FEATURE_KEYS.filter((k) => draft.features[k]).length;
  const enabledToolsCount = APP_TOOL_KEYS.filter((k) => draft.tools[k]).length;
  const savedDefaultAdhanId = resolveEffectiveDefaultAdhanId(serverBaseline);
  const draftDefaultAdhanId = resolveEffectiveDefaultAdhanId(draft);
  const savedDefaultAdhanTrack = getAdhanTrackById(savedDefaultAdhanId);
  const draftDefaultAdhanTrack = getAdhanTrackById(draftDefaultAdhanId);
  const isPreviewingDraftAdhan =
    playerState.kind === 'preview' &&
    playerState.activeTrack?.id === draftDefaultAdhanTrack.id &&
    (playerState.status === 'playing' || playerState.status === 'loading');

  const handleToggleAdhanPreview = async () => {
    if (isPreviewingDraftAdhan) {
      adhanPlayer.stop();
      return;
    }
    await adhanPlayer.playTrack({
      track: draftDefaultAdhanTrack,
      volume: 85,
      muted: false,
      contextLabel: `Admin Preview · ${draftDefaultAdhanTrack.title}`,
      kind: 'preview',
    });
  };

  const navItems: Array<{ id: AdminSectionId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'branding', label: 'Branding', icon: <ImagePlus className="h-4 w-4" /> },
    { id: 'themes', label: 'Themes & Defaults', icon: <Palette className="h-4 w-4" /> },
    { id: 'features', label: 'Features & Tools', icon: <Sliders className="h-4 w-4" /> },
    { id: 'operations', label: 'Announcements', icon: <Megaphone className="h-4 w-4" /> },
    { id: 'content', label: 'Live Content', icon: <Database className="h-4 w-4" /> },
    { id: 'reels', label: 'Islamic Reels', icon: <Clapperboard className="h-4 w-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#F5F8FC] dark:bg-[#050D1D] text-[#092B67] dark:text-[#F2F6FA]">
      {/* Top Minimal Admin Workspace Bar */}
      <header className="shrink-0 pt-safe border-b border-emerald-900/15 dark:border-emerald-300/15 bg-[#FCFBF7] dark:bg-[#081A1F] text-emerald-950 dark:text-[#ECF6F4] px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={closeAdminControlPanel}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-300/20 bg-white dark:bg-[#0D2329] px-3 text-xs font-semibold text-emerald-950 dark:text-[#ECF6F4] hover:border-emerald-600/40 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Exit Panel</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                <h1 className="font-display text-base sm:text-lg font-bold text-emerald-950 dark:text-[#ECF6F4] truncate">
                  QALB Control Panel
                </h1>
              </div>
              <p className="text-[11px] text-[#526D6B] dark:text-[#8FB0AC] truncate">
                Verified Admin: {authUser.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadFromServer()}
              disabled={loading || saving}
              aria-label="Refresh from server"
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-300/20 bg-white dark:bg-[#0D2329] px-3 text-xs font-semibold text-emerald-950 dark:text-[#ECF6F4] hover:border-emerald-600/40 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={() => {
                  setDraft(serverBaseline);
                  setPresetInput(serverBaseline.tasbih.targetPresets.join(', '));
                  setFeedback(null);
                }}
                disabled={saving}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-amber-600/30 bg-amber-50 dark:bg-amber-950/30 px-3 text-xs font-semibold text-amber-900 dark:text-amber-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={saving || loading}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-3.5 text-xs sm:text-sm font-semibold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Publishing...' : 'Publish Changes'}</span>
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="max-w-6xl mx-auto mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                    : 'bg-emerald-900/6 dark:bg-[#0D2329] text-[#315452] dark:text-[#A9C9C4] hover:bg-emerald-900/12 dark:hover:bg-[#13323B]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-5xl mx-auto space-y-5 pb-12">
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
                {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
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

          {hasUnsavedChanges && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/25 bg-amber-50/90 dark:bg-amber-950/25 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <span>You have unpublished draft changes. Publish them to make them live across QALB.</span>
              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={saving || loading}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1 text-xs font-semibold text-white shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Publishing...' : 'Publish Changes'}</span>
              </button>
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Config Revision
                  </p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-[#092B67] dark:text-white">
                    #{serverBaseline.overrideRevision}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Modules
                  </p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-teal-700 dark:text-teal-300">
                    {enabledFeaturesCount} / {APP_FEATURE_KEYS.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Islamic Tools
                  </p>
                  <p className="mt-1 font-mono-num text-2xl font-bold text-indigo-700 dark:text-sky-300">
                    {enabledToolsCount} / {APP_TOOL_KEYS.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Saved Default Theme
                  </p>
                  <p className="mt-1 text-lg font-bold text-[#092B67] dark:text-white truncate">
                    {serverBaseline.themes.defaultTheme === 'premium-3d'
                      ? 'Premium 3D'
                      : 'Classic QALB'}
                  </p>
                  {draft.themes.defaultTheme !== serverBaseline.themes.defaultTheme && (
                    <p className="mt-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 truncate">
                      Unsaved draft:{' '}
                      {draft.themes.defaultTheme === 'premium-3d'
                        ? 'Premium 3D'
                        : 'Classic QALB'}
                    </p>
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-4">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Saved Default Adhan
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#092B67] dark:text-white truncate">
                    {savedDefaultAdhanTrack.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {savedDefaultAdhanTrack.reciter}
                  </p>
                  {draftDefaultAdhanId !== savedDefaultAdhanId && (
                    <p className="mt-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 truncate">
                      Unsaved: {draftDefaultAdhanTrack.title}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold">Server Security & Configuration State</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Last updated {new Date(serverBaseline.updatedAt).toLocaleString()}
                      {serverBaseline.updatedBy ? ` by ${serverBaseline.updatedBy}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {bootstrapStatus?.envPasscodeConfigured
                        ? 'Server ADMIN_PASSCODE active'
                        : 'Account password protection active'}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-sky-400/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                      Restore Default App Configuration
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Resets branding, logo, themes, feature flags, Tasbih modes, and banners without touching user data.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {confirmReset && (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[38px] rounded-xl border border-slate-200 dark:border-sky-400/20 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleResetAll()}
                      disabled={saving}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{confirmReset ? 'Confirm Reset Defaults' : 'Reset to Defaults'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'branding' && (
            <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold">Branding, Identity & Logo</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Updates the navigation header, splash screen, What’s New header, About page, and browser tab title.
                </p>
              </div>

              {/* Logo Upload & Preview */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200/80 dark:border-sky-400/15 bg-slate-50/70 dark:bg-[#081326] p-4">
                <div className="h-20 w-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-sky-400/25 bg-[#092B67] shrink-0 flex items-center justify-center">
                  <img
                    src={resolveBrandMediaUrl(draft.branding.logoUrl)}
                    alt={`${draft.branding.appName} Brand Logo`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = resolvePublicAsset(DEFAULT_BRAND_LOGO_ASSET);
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex-1 space-y-2 min-w-0">
                  <p className="text-sm font-semibold">Application Logo</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Supports PNG, JPG, or WebP up to 500 KB (automatically resized to 512px).
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#092B67] dark:bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingLogo ? 'Uploading...' : 'Upload Brand Logo'}</span>
                    </button>

                    {draft.branding.logoUrl !== DEFAULT_BRAND_LOGO_ASSET && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveLogo()}
                        disabled={uploadingLogo}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Restore Official QALB Logo</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Application Name
                  </span>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.branding.appName}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, appName: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Arabic Calligraphic Mark
                  </span>
                  <input
                    type="text"
                    dir="rtl"
                    maxLength={48}
                    value={draft.branding.arabicMark}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, arabicMark: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm font-arabic"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Primary Tagline
                  </span>
                  <input
                    type="text"
                    maxLength={90}
                    value={draft.branding.tagline}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, tagline: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Attribution / Splash Footer Credit
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.branding.attributionText}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, attributionText: e.target.value },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Active saved credit:{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {serverBaseline.branding.attributionText || '(empty)'}
                    </strong>
                  </p>
                </label>
              </div>
            </div>
          )}

          {section === 'themes' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold">Available App Themes</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Control which UI themes are offered in Settings and which theme new visitors start with.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">Classic QALB</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Clean sanctuary & deep sapphire design
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={draft.themes.enabledThemes.classic}
                      disabled={
                        draft.themes.enabledThemes.classic &&
                        !draft.themes.enabledThemes['premium-3d']
                      }
                      onChange={() => toggleEnabledTheme('classic')}
                      label="Enable Classic QALB Theme"
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold">QALB Premium 3D</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Frosted glass, gradients & living mosque
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={draft.themes.enabledThemes['premium-3d']}
                      disabled={
                        draft.themes.enabledThemes['premium-3d'] &&
                        !draft.themes.enabledThemes.classic
                      }
                      onChange={() => toggleEnabledTheme('premium-3d')}
                      label="Enable QALB Premium 3D Theme"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold">Default Preferences & Rollout Overrides</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Default App Theme applies to new installs, clean Guest Mode, and users without a saved theme preference. Existing users keep their chosen theme unless you check Forced Override below.
                  </p>
                  <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/25 px-2.5 py-1 text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                    <span>
                      Active saved Default Theme:{' '}
                      <strong>
                        {serverBaseline.themes.defaultTheme === 'premium-3d'
                          ? 'QALB Premium 3D'
                          : 'Classic QALB'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Rev #{serverBaseline.overrideRevision}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(serverBaseline.updatedAt).toLocaleString()}</span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold">Default App Theme</span>
                    <select
                      value={draft.themes.defaultTheme}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          themes: {
                            ...prev.themes,
                            defaultTheme: e.target.value as AppThemeId,
                          },
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                    >
                      {draft.themes.enabledThemes.classic && (
                        <option value="classic">Classic QALB</option>
                      )}
                      {draft.themes.enabledThemes['premium-3d'] && (
                        <option value="premium-3d">QALB Premium 3D</option>
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold">Default Color Mode</span>
                    <select
                      value={draft.themes.defaultColorMode}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          themes: {
                            ...prev.themes,
                            defaultColorMode: e.target.value as ThemeMode,
                          },
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                    >
                      <option value="light">Light Mode</option>
                      <option value="dark">Dark Mode</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold">Default Language</span>
                    <select
                      value={draft.themes.defaultLanguage}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          themes: {
                            ...prev.themes,
                            defaultLanguage: e.target.value as AppLanguage,
                          },
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                    >
                      <option value="en">English (en)</option>
                      <option value="bn">Bengali (bn)</option>
                      <option value="ar">Arabic (ar)</option>
                    </select>
                  </label>
                </div>

                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Forced Override (overwrite existing users&apos; saved preference on this publish):
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {(
                      [
                        { key: 'appTheme', label: 'Force App Theme for All Users' },
                        { key: 'theme', label: 'Force Light/Dark Mode' },
                        { key: 'language', label: 'Force Language' },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.key}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-sky-400/20 px-3 py-2 text-xs font-medium cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={draft.themes.forcedKeys.includes(opt.key)}
                          onChange={() => toggleForcedKey(opt.key)}
                          className="h-4 w-4 accent-teal-600"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Default Adhan Audio Settings */}
              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold">Default Adhan Settings</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Applies as the global default for new users and devices without a personal Adhan preference. Personal user selections are preserved.
                    </p>
                    <p className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/25 px-2.5 py-1 text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                      <span>
                        Active global default:{' '}
                        <strong>{savedDefaultAdhanTrack.title}</strong> ({savedDefaultAdhanTrack.reciter})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Rev #{serverBaseline.overrideRevision}</span>
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="admin-default-adhan-select" className="block text-xs font-semibold">
                    Select Global Default Adhan ({ADHAN_TRACKS.length} supported recordings)
                  </label>
                  <select
                    id="admin-default-adhan-select"
                    value={draftDefaultAdhanId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (playerState.kind === 'preview') {
                        adhanPlayer.stop();
                      }
                      setDraft((prev) => ({
                        ...prev,
                        defaultAdhanId: nextId,
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                  >
                    {ADHAN_TRACKS.map((track) => (
                      <option key={track.id} value={track.id}>
                        {track.title} — {track.reciter} ({track.fileSizeLabel} · {formatTrackDuration(track.durationSec)})
                      </option>
                    ))}
                  </select>

                  <div className="rounded-xl border border-slate-200/80 dark:border-sky-400/15 bg-slate-50/70 dark:bg-[#081326] p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#092B67] dark:text-white">
                        {draftDefaultAdhanTrack.title}
                        {draftDefaultAdhanId === DEFAULT_ADHAN_TRACK_ID ? ' (App default)' : ''}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        {draftDefaultAdhanTrack.id}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {draftDefaultAdhanTrack.style} · {draftDefaultAdhanTrack.locationLabel} · {draftDefaultAdhanTrack.fileSizeLabel} · {formatTrackDuration(draftDefaultAdhanTrack.durationSec)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      License: {draftDefaultAdhanTrack.licenseName} ·{' '}
                      <a
                        href={draftDefaultAdhanTrack.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-teal-700 dark:hover:text-teal-300"
                      >
                        Source
                      </a>
                    </p>
                    {playerState.kind === 'preview' &&
                      playerState.activeTrack?.id === draftDefaultAdhanTrack.id &&
                      playerState.status === 'error' &&
                      playerState.errorMessage && (
                        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-300 pt-1">
                          {playerState.errorMessage}
                        </p>
                      )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleAdhanPreview()}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] px-3.5 py-1.5 text-xs font-semibold hover:border-teal-500/40 cursor-pointer whitespace-nowrap"
                  >
                    {isPreviewingDraftAdhan ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop Preview</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Preview Selected</span>
                      </>
                    )}
                  </button>

                  {draftDefaultAdhanId !== DEFAULT_ADHAN_TRACK_ID && (
                    <button
                      type="button"
                      onClick={() => {
                        if (playerState.kind === 'preview') {
                          adhanPlayer.stop();
                        }
                        setDraft((prev) => ({
                          ...prev,
                          defaultAdhanId: DEFAULT_ADHAN_TRACK_ID,
                        }));
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500/40 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore App Default</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handlePublish()}
                    disabled={saving || loading || draftDefaultAdhanId === savedDefaultAdhanId}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap sm:ml-auto"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Default Adhan'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'features' && (
            <div className="space-y-5">
              {/* Major App Modules */}
              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <h2 className="text-base font-bold">Core App Modules</h2>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-sky-400/10">
                  {APP_FEATURE_KEYS.map((key) => (
                    <div
                      key={key}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{FEATURE_LABELS[key].title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {FEATURE_LABELS[key].subtitle}
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={draft.features[key]}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            features: { ...prev.features, [key]: val },
                            tools:
                              key === 'quiz' && !val
                                ? { ...prev.tools, quiz: false }
                                : prev.tools,
                          }))
                        }
                        label={`Toggle ${FEATURE_LABELS[key].title}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Islamic Tools */}
              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-indigo-600 dark:text-sky-400" />
                  <h2 className="text-base font-bold">Islamic Tools Visibility</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {APP_TOOL_KEYS.map((toolKey) => (
                    <div
                      key={toolKey}
                      className="rounded-xl border border-slate-200/80 dark:border-sky-400/15 px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {TOOL_LABELS[toolKey].title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {TOOL_LABELS[toolKey].subtitle}
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={draft.tools[toolKey]}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            tools: { ...prev.tools, [toolKey]: val },
                          }))
                        }
                        label={`Toggle ${TOOL_LABELS[toolKey].title}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Tasbih & 3D Tasbih Controls */}
              <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                  <h2 className="text-base font-bold">Tasbih & 3D Tasbih Configuration</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200/80 dark:border-sky-400/15 px-3.5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Classic Digital Tasbih</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Physical counter dome mode
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={draft.tasbih.enabledModes.classic}
                      disabled={
                        draft.tasbih.enabledModes.classic && !draft.tasbih.enabledModes['3d']
                      }
                      onChange={() => toggleTasbihMode('classic')}
                      label="Enable Classic Tasbih"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200/80 dark:border-sky-400/15 px-3.5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Interactive 3D Tasbih</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Real-time WebGL bead physics mode
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={draft.tasbih.enabledModes['3d']}
                      disabled={
                        draft.tasbih.enabledModes['3d'] && !draft.tasbih.enabledModes.classic
                      }
                      onChange={() => toggleTasbihMode('3d')}
                      label="Enable 3D Tasbih"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold">Default Tasbih Mode</span>
                    <select
                      value={draft.tasbih.defaultMode}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          tasbih: {
                            ...prev.tasbih,
                            defaultMode: e.target.value as AppTasbihMode,
                          },
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                    >
                      {draft.tasbih.enabledModes.classic && (
                        <option value="classic">Classic Tasbih</option>
                      )}
                      {draft.tasbih.enabledModes['3d'] && (
                        <option value="3d">3D Tasbih</option>
                      )}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold">
                      Target Presets (comma-separated numbers)
                    </span>
                    <input
                      type="text"
                      value={presetInput}
                      onChange={(e) => setPresetInput(e.target.value)}
                      placeholder="33, 99, 100, 1000"
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm font-mono-num"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-4 pt-1">
                  <div>
                    <p className="text-sm font-semibold">Allow Custom User Dhikr</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Existing user counts and lifetime totals are always preserved.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.tasbih.allowCustomDhikr}
                    onChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        tasbih: { ...prev.tasbih, allowCustomDhikr: val },
                      }))
                    }
                    label="Allow custom user Dhikr"
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'operations' && (
            <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold">Global Announcement Banner</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Display a clean dismissible banner above the app workspace for notices, Ramadan schedules, or release notes.
                  </p>
                </div>
                <ToggleSwitch
                  checked={draft.operations.bannerEnabled}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      operations: { ...prev.operations, bannerEnabled: val },
                    }))
                  }
                  label="Enable Global Banner"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Banner Title</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.operations.bannerTitle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        operations: { ...prev.operations, bannerTitle: e.target.value },
                      }))
                    }
                    placeholder="e.g. Ramadan Mubarak from QALB"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Banner Tone</span>
                  <select
                    value={draft.operations.bannerTone}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        operations: {
                          ...prev.operations,
                          bannerTone: e.target.value as 'info' | 'emerald' | 'amber',
                        },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                  >
                    <option value="info">Sapphire Info</option>
                    <option value="emerald">Emerald Highlight</option>
                    <option value="amber">Amber Notice</option>
                  </select>
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold">Banner Message</span>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={draft.operations.bannerMessage}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        operations: { ...prev.operations, bannerMessage: e.target.value },
                      }))
                    }
                    placeholder="Share a concise community update or guide..."
                    className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] p-3 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Action Button Label (optional)</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.operations.bannerCtaLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        operations: { ...prev.operations, bannerCtaLabel: e.target.value },
                      }))
                    }
                    placeholder="e.g. Open Tasbih"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Action Target</span>
                  <select
                    value={
                      draft.operations.bannerCtaRoute.kind === 'none'
                        ? 'none'
                        : draft.operations.bannerCtaRoute.kind === 'tab'
                          ? `tab:${draft.operations.bannerCtaRoute.tab}`
                          : draft.operations.bannerCtaRoute.kind === 'tool'
                            ? `tool:${draft.operations.bannerCtaRoute.tool}`
                            : `settings:${draft.operations.bannerCtaRoute.settingsSection}`
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      let route: AppRuntimeConfig['operations']['bannerCtaRoute'] = {
                        kind: 'none',
                      };
                      if (raw.startsWith('tab:')) {
                        route = { kind: 'tab', tab: raw.slice(4) as MainTab };
                      } else if (raw.startsWith('tool:')) {
                        route = { kind: 'tool', tool: raw.slice(5) as ToolId };
                      } else if (raw.startsWith('settings:')) {
                        route = {
                          kind: 'settings',
                          settingsSection: raw.slice(9) as SettingsDeepLinkSection,
                        };
                      }
                      setDraft((prev) => ({
                        ...prev,
                        operations: { ...prev.operations, bannerCtaRoute: route },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                  >
                    <option value="none">No button</option>
                    <option value="tab:quran">Tab · Noble Quran</option>
                    <option value="tab:assistant">Tab · Islamic AI</option>
                    <option value="tab:tools">Tab · Islamic Tools</option>
                    <option value="tool:tasbih">Tool · Tasbih & 3D Tasbih</option>
                    <option value="tool:prayer-times">Tool · Prayer Times</option>
                    <option value="tool:qibla">Tool · Qibla Compass</option>
                    <option value="tool:dua">Tool · Duas</option>
                    <option value="tool:hadith">Tool · Hadith</option>
                    <option value="tool:ramadan">Tool · Ramadan Center</option>
                    <option value="settings:appearance">Settings · App Theme</option>
                    <option value="settings:whats-new">Settings · What’s New</option>
                  </select>
                </label>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-sky-400/10">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  Notice ID: {draft.operations.bannerId}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      operations: {
                        ...prev.operations,
                        bannerId: `banner-${Date.now()}`,
                      },
                    }))
                  }
                  className="min-h-[36px] rounded-xl border border-slate-200 dark:border-sky-400/20 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Re-show to users who dismissed
                </button>
              </div>
            </div>
          )}

          {section === 'operations' && (
            <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Ramadan Official Start Date & Timetable</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Leave start date blank to use automatic Umm al-Qura baseline. Once moon sighting is officially confirmed, set the exact YYYY-MM-DD date and 29 or 30 days.
                  </p>
                </div>
                <ToggleSwitch
                  checked={Boolean(draft.ramadan?.isConfirmed && draft.ramadan?.officialStartDate)}
                  disabled={!draft.ramadan?.officialStartDate}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      ramadan: {
                        isConfirmed: val,
                        lengthDays: prev.ramadan?.lengthDays === 29 ? 29 : 30,
                        defaultImsakMinutesBeforeFajr:
                          prev.ramadan?.defaultImsakMinutesBeforeFajr ?? 10,
                        officialStartDate: prev.ramadan?.officialStartDate,
                        note: prev.ramadan?.note,
                      },
                    }))
                  }
                  label="Mark Ramadan start date as officially confirmed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Official 1 Ramadan Date</span>
                  <input
                    type="date"
                    value={draft.ramadan?.officialStartDate ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      setDraft((prev) => ({
                        ...prev,
                        ramadan: {
                          officialStartDate: val || undefined,
                          isConfirmed: val ? Boolean(prev.ramadan?.isConfirmed) : false,
                          lengthDays: prev.ramadan?.lengthDays === 29 ? 29 : 30,
                          defaultImsakMinutesBeforeFajr:
                            prev.ramadan?.defaultImsakMinutesBeforeFajr ?? 10,
                          note: prev.ramadan?.note,
                        },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Ramadan Length (Days)</span>
                  <select
                    value={draft.ramadan?.lengthDays === 29 ? 29 : 30}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        ramadan: {
                          officialStartDate: prev.ramadan?.officialStartDate,
                          isConfirmed: Boolean(prev.ramadan?.isConfirmed),
                          lengthDays: Number(e.target.value) === 29 ? 29 : 30,
                          defaultImsakMinutesBeforeFajr:
                            prev.ramadan?.defaultImsakMinutesBeforeFajr ?? 10,
                          note: prev.ramadan?.note,
                        },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                  >
                    <option value={30}>30 Days</option>
                    <option value={29}>29 Days</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Default Imsak Offset (min)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={draft.ramadan?.defaultImsakMinutesBeforeFajr ?? 10}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(30, Math.floor(Number(e.target.value) || 0)));
                      setDraft((prev) => ({
                        ...prev,
                        ramadan: {
                          officialStartDate: prev.ramadan?.officialStartDate,
                          isConfirmed: Boolean(prev.ramadan?.isConfirmed),
                          lengthDays: prev.ramadan?.lengthDays === 29 ? 29 : 30,
                          defaultImsakMinutesBeforeFajr: n,
                          note: prev.ramadan?.note,
                        },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm font-mono-num"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">Moon Sighting / Source Note (Optional)</span>
                <input
                  type="text"
                  maxLength={180}
                  value={draft.ramadan?.note ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      ramadan: {
                        officialStartDate: prev.ramadan?.officialStartDate,
                        isConfirmed: Boolean(prev.ramadan?.isConfirmed),
                        lengthDays: prev.ramadan?.lengthDays === 29 ? 29 : 30,
                        defaultImsakMinutesBeforeFajr:
                          prev.ramadan?.defaultImsakMinutesBeforeFajr ?? 10,
                        note: e.target.value,
                      },
                    }))
                  }
                  placeholder="e.g. Official announcement subject to local crescent sighting."
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-sky-400/10">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {draft.ramadan?.officialStartDate
                    ? draft.ramadan.isConfirmed
                      ? `Confirmed: ${draft.ramadan.officialStartDate} (${draft.ramadan.lengthDays} days)`
                      : `Expected override: ${draft.ramadan.officialStartDate} (${draft.ramadan.lengthDays} days)`
                    : 'Using automatic Umm al-Qura baseline calculation.'}
                </p>
                {draft.ramadan?.officialStartDate && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        ramadan: {
                          isConfirmed: false,
                          lengthDays: 30,
                          defaultImsakMinutesBeforeFajr:
                            prev.ramadan?.defaultImsakMinutesBeforeFajr ?? 10,
                        },
                      }))
                    }
                    className="min-h-[34px] rounded-xl border border-slate-200 dark:border-sky-400/20 px-3 text-xs font-semibold cursor-pointer"
                  >
                    Clear to Umm al-Qura Auto
                  </button>
                )}
              </div>
            </div>
          )}

          {section === 'operations' && (
            <div className="rounded-2xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0B1933] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Android App Update Policy</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Control Google Play update prompts remotely without rebuilding the app. Mandatory mode blocks app usage only when the server is reachable and the required versionCode is higher than the installed build.
                  </p>
                </div>
                <ToggleSwitch
                  checked={Boolean(draft.appUpdate?.enabled)}
                  onChange={(val) =>
                    setDraft((prev) => ({
                      ...prev,
                      appUpdate: {
                        enabled: val,
                        mode: prev.appUpdate?.mode ?? 'recommended',
                        minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                        latestVersionCode: prev.appUpdate?.latestVersionCode ?? 0,
                        latestVersionName: prev.appUpdate?.latestVersionName,
                        title: prev.appUpdate?.title,
                        message: prev.appUpdate?.message,
                        playStoreUrl:
                          prev.appUpdate?.playStoreUrl ??
                          'https://play.google.com/store/apps/details?id=com.qalb.companion',
                      },
                    }))
                  }
                  label="Enable remote Android update policy"
                />
              </div>

              <div className="rounded-xl border border-amber-300/70 dark:border-amber-400/25 bg-amber-50/75 dark:bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-100">
                <strong>Important:</strong> Never set <em>Minimum Required versionCode</em> higher than the version already published live on Google Play Store. Users offline or experiencing server errors are never locked out.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Update Mode</span>
                  <select
                    value={draft.appUpdate?.mode ?? 'recommended'}
                    onChange={(e) => {
                      const mode =
                        e.target.value === 'mandatory' || e.target.value === 'none'
                          ? e.target.value
                          : 'recommended';
                      setDraft((prev) => ({
                        ...prev,
                        appUpdate: {
                          enabled: Boolean(prev.appUpdate?.enabled),
                          mode,
                          minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                          latestVersionCode: prev.appUpdate?.latestVersionCode ?? 0,
                          latestVersionName: prev.appUpdate?.latestVersionName,
                          title: prev.appUpdate?.title,
                          message: prev.appUpdate?.message,
                          playStoreUrl:
                            prev.appUpdate?.playStoreUrl ??
                            'https://play.google.com/store/apps/details?id=com.qalb.companion',
                        },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm"
                  >
                    <option value="recommended">Recommended (Dismissible)</option>
                    <option value="mandatory">Mandatory (Persistent)</option>
                    <option value="none">None (Play Core only)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Min Required versionCode</span>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={draft.appUpdate?.minRequiredVersionCode ?? 0}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(1000000, Math.floor(Number(e.target.value) || 0)));
                      setDraft((prev) => ({
                        ...prev,
                        appUpdate: {
                          enabled: Boolean(prev.appUpdate?.enabled),
                          mode: prev.appUpdate?.mode ?? 'recommended',
                          minRequiredVersionCode: n,
                          latestVersionCode: Math.max(
                            prev.appUpdate?.latestVersionCode ?? 0,
                            n > 0 ? n : 0
                          ),
                          latestVersionName: prev.appUpdate?.latestVersionName,
                          title: prev.appUpdate?.title,
                          message: prev.appUpdate?.message,
                          playStoreUrl:
                            prev.appUpdate?.playStoreUrl ??
                            'https://play.google.com/store/apps/details?id=com.qalb.companion',
                        },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Latest versionCode</span>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={draft.appUpdate?.latestVersionCode ?? 0}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(1000000, Math.floor(Number(e.target.value) || 0)));
                      setDraft((prev) => ({
                        ...prev,
                        appUpdate: {
                          enabled: Boolean(prev.appUpdate?.enabled),
                          mode: prev.appUpdate?.mode ?? 'recommended',
                          minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                          latestVersionCode: n,
                          latestVersionName: prev.appUpdate?.latestVersionName,
                          title: prev.appUpdate?.title,
                          message: prev.appUpdate?.message,
                          playStoreUrl:
                            prev.appUpdate?.playStoreUrl ??
                            'https://play.google.com/store/apps/details?id=com.qalb.companion',
                        },
                      }));
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Latest Version Name</span>
                  <input
                    type="text"
                    maxLength={32}
                    placeholder="e.g. 3.1.0"
                    value={draft.appUpdate?.latestVersionName ?? ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        appUpdate: {
                          enabled: Boolean(prev.appUpdate?.enabled),
                          mode: prev.appUpdate?.mode ?? 'recommended',
                          minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                          latestVersionCode: prev.appUpdate?.latestVersionCode ?? 0,
                          latestVersionName: e.target.value,
                          title: prev.appUpdate?.title,
                          message: prev.appUpdate?.message,
                          playStoreUrl:
                            prev.appUpdate?.playStoreUrl ??
                            'https://play.google.com/store/apps/details?id=com.qalb.companion',
                        },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3 text-sm font-mono-num"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Custom Popup Title (Optional)</span>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Update Required"
                    value={draft.appUpdate?.title ?? ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        appUpdate: {
                          enabled: Boolean(prev.appUpdate?.enabled),
                          mode: prev.appUpdate?.mode ?? 'recommended',
                          minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                          latestVersionCode: prev.appUpdate?.latestVersionCode ?? 0,
                          latestVersionName: prev.appUpdate?.latestVersionName,
                          title: e.target.value,
                          message: prev.appUpdate?.message,
                          playStoreUrl:
                            prev.appUpdate?.playStoreUrl ??
                            'https://play.google.com/store/apps/details?id=com.qalb.companion',
                        },
                      }))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">Official Play Store URL</span>
                  <input
                    type="url"
                    readOnly
                    value="https://play.google.com/store/apps/details?id=com.qalb.companion"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200/80 dark:border-sky-400/15 bg-slate-100/80 dark:bg-[#060F20] px-3.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">Custom Update Message (Optional)</span>
                <textarea
                  rows={2}
                  maxLength={280}
                  placeholder="Short note shown to users about what this update improves."
                  value={draft.appUpdate?.message ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      appUpdate: {
                        enabled: Boolean(prev.appUpdate?.enabled),
                        mode: prev.appUpdate?.mode ?? 'recommended',
                        minRequiredVersionCode: prev.appUpdate?.minRequiredVersionCode ?? 0,
                        latestVersionCode: prev.appUpdate?.latestVersionCode ?? 0,
                        latestVersionName: prev.appUpdate?.latestVersionName,
                        title: prev.appUpdate?.title,
                        message: e.target.value,
                        playStoreUrl:
                          prev.appUpdate?.playStoreUrl ??
                          'https://play.google.com/store/apps/details?id=com.qalb.companion',
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-sky-400/20 bg-slate-50/70 dark:bg-[#081326] px-3.5 py-2.5 text-sm resize-none"
                />
              </label>

              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-sky-400/10">
                {draft.appUpdate?.enabled
                  ? draft.appUpdate.mode === 'mandatory' &&
                    (draft.appUpdate.minRequiredVersionCode ?? 0) > 0
                    ? `Active: Mandatory update for builds below versionCode ${draft.appUpdate.minRequiredVersionCode}.`
                    : draft.appUpdate.mode === 'recommended' &&
                        (draft.appUpdate.latestVersionCode ?? 0) > 0
                      ? `Active: Recommended prompt for builds below versionCode ${draft.appUpdate.latestVersionCode}.`
                      : 'Enabled — set a versionCode above 0 or rely on Google Play Core priority.'
                  : 'Remote override paused — app uses Google Play Core In-App Updates API automatically.'}
              </p>
            </div>
          )}

          {section === 'content' && <LiveContentAdminSection />}
          {section === 'reels' && <ReelsAdminSection />}
        </div>
      </main>

      {/* Sticky Bottom Publish Bar */}
      <footer className="shrink-0 pb-safe border-t border-slate-200/90 dark:border-sky-400/15 bg-white/95 dark:bg-[#08152B]/95 backdrop-blur-md px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {hasUnsavedChanges ? (
              <span className="text-amber-700 dark:text-amber-300 font-semibold">
                Unsaved changes ready to publish
              </span>
            ) : (
              <span>Live revision #{serverBaseline.overrideRevision} synced with server</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={() => {
                  setDraft(serverBaseline);
                  setPresetInput(serverBaseline.tasbih.targetPresets.join(', '));
                  setFeedback(null);
                }}
                disabled={saving}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                <span>Discard</span>
              </button>
            )}
            <button
              type="button"
              data-testid="admin-publish-bottom"
              onClick={() => void handlePublish()}
              disabled={saving || loading}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Publishing...' : 'Publish Changes'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

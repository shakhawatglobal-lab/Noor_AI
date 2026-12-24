import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleDot,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { TASBIH_PRESET_MAP } from '../../data/tasbihPresets';
import { getTranslations } from '../../i18n/translations';
import { offlineDb } from '../../services/offlineDb';
import type { TasbihItem, TasbihSessionRecord } from '../../types/noor';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { playBeadCollisionSound } from '../../utils/tasbihAudio';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';
import { ErrorBoundary } from '../ui/ErrorBoundary';

function createTasbih3DView() {
  return lazyWithRetry(() => import('./Tasbih3DView'), {
    retries: 2,
    autoReloadOnChunkError: false,
  });
}

const TASBIH_PREFS_KEY = 'noor_tasbih_feedback_prefs_v1';
const TASBIH_DESIGN_KEY = 'noor_tasbih_design_mode_v1';
const TARGET_PRESETS = [33, 99, 100, 1000] as const;
type TasbihDesignMode = 'classic' | '3d';

interface FeedbackSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export function TasbihTool() {
  const { tasbihItems, updateTasbihItems, preferences, appConfig } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);
  const tasbihCfg = appConfig.tasbih;
  const classicEnabled = tasbihCfg.enabledModes.classic !== false;
  const mode3dEnabled = tasbihCfg.enabledModes['3d'] !== false;
  const bothModesEnabled = classicEnabled && mode3dEnabled;
  const effectiveDefaultMode: TasbihDesignMode =
    tasbihCfg.defaultMode === '3d' && mode3dEnabled
      ? '3d'
      : classicEnabled
        ? 'classic'
        : '3d';
  const targetPresets = useMemo(
    () =>
      tasbihCfg.targetPresets && tasbihCfg.targetPresets.length > 0
        ? tasbihCfg.targetPresets
        : [...TARGET_PRESETS],
    [tasbihCfg.targetPresets]
  );

  const [selectedId, setSelectedId] = useState<string>(
    tasbihItems[0]?.id ?? 'tasbih-subhanallah'
  );
  const [undoStack, setUndoStack] = useState<Array<{ id: string; prevCount: number }>>([]);
  const [pulseActive, setPulseActive] = useState(false);
  const [cycleJustCompleted, setCycleJustCompleted] = useState(false);
  const [saveConfirm, setSaveConfirm] = useState(false);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customBengali, setCustomBengali] = useState('');
  const [customTarget, setCustomTarget] = useState(33);

  const [feedbackPrefs, setFeedbackPrefs] = useState<FeedbackSettings>(() => {
    try {
      const raw = window.localStorage.getItem(TASBIH_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FeedbackSettings>;
        return {
          soundEnabled: Boolean(parsed.soundEnabled ?? true),
          vibrationEnabled: Boolean(parsed.vibrationEnabled ?? true),
        };
      }
    } catch {
      // ignore
    }
    return { soundEnabled: true, vibrationEnabled: true };
  });

  const [designMode, setDesignMode] = useState<TasbihDesignMode>(() => {
    try {
      const saved = window.localStorage.getItem(TASBIH_DESIGN_KEY);
      if (saved === '3d' && mode3dEnabled) return '3d';
      if (saved === 'classic' && classicEnabled) return 'classic';
    } catch {
      // ignore
    }
    return effectiveDefaultMode;
  });

  const [Tasbih3DView, setTasbih3DView] = useState(() => createTasbih3DView());
  const [tasbih3DRetryKey, setTasbih3DRetryKey] = useState(0);
  const [hasOpened3D, setHasOpened3D] = useState(() => designMode === '3d');
  const [sessions, setSessions] = useState<TasbihSessionRecord[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (designMode === '3d') {
      setHasOpened3D(true);
    }
  }, [designMode]);

  // Idle-prefetch the 3D Tasbih chunk in the background when Classic mode is shown
  // so first-time switching to 3D mode doesn't wait on network download.
  useEffect(() => {
    if (!mode3dEnabled || hasOpened3D || typeof window === 'undefined') return;
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }

    let cancelled = false;
    const prefetch = () => {
      if (!cancelled) {
        void import('./Tasbih3DView').catch(() => {});
      }
    };

    const ric = (window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    });
    if (typeof ric.requestIdleCallback === 'function') {
      const id = ric.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => {
        cancelled = true;
        ric.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(prefetch, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode3dEnabled, hasOpened3D]);

  const handleToggleSound = useCallback(() => {
    setFeedbackPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }));
  }, []);

  const handleToggleVibration = useCallback(() => {
    setFeedbackPrefs((p) => ({ ...p, vibrationEnabled: !p.vibrationEnabled }));
  }, []);

  useEffect(() => {
    void offlineDb.getTasbihSessions().then(setSessions);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(TASBIH_PREFS_KEY, JSON.stringify(feedbackPrefs));
    } catch {
      // ignore
    }
  }, [feedbackPrefs]);

  useEffect(() => {
    if (designMode === '3d' && !mode3dEnabled && classicEnabled) {
      setDesignMode('classic');
      return;
    }
    if (designMode === 'classic' && !classicEnabled && mode3dEnabled) {
      setDesignMode('3d');
    }
  }, [designMode, classicEnabled, mode3dEnabled]);

  useEffect(() => {
    if (!tasbihCfg.allowCustomDhikr && showCustomForm) {
      setShowCustomForm(false);
    }
  }, [tasbihCfg.allowCustomDhikr, showCustomForm]);

  useEffect(() => {
    if (tasbihItems.length > 0 && !tasbihItems.some((item) => item.id === selectedId)) {
      setSelectedId(tasbihItems[0].id);
    }
  }, [tasbihItems, selectedId]);

  const activeItem: TasbihItem | undefined =
    tasbihItems.find((i) => i.id === selectedId) ?? tasbihItems[0];

  const activePresetMeta = activeItem ? TASBIH_PRESET_MAP.get(activeItem.id) : undefined;

  const progressRatio = useMemo(() => {
    if (!activeItem || activeItem.target <= 0) return 0;
    return Math.min(1, activeItem.count / activeItem.target);
  }, [activeItem]);

  const ringRadius = 122;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);
  const tipAngleRad = (progressRatio * 360 * Math.PI) / 180;
  const tipX = 140 + ringRadius * Math.cos(tipAngleRad);
  const tipY = 140 + ringRadius * Math.sin(tipAngleRad);

  const playClickTone = (isTargetHit: boolean) => {
    if (!feedbackPrefs.soundEnabled || typeof window === 'undefined') return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isTargetHit ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isTargetHit ? 880 : 560, ctx.currentTime);
      gain.gain.setValueAtTime(isTargetHit ? 0.12 : 0.055, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isTargetHit ? 0.22 : 0.06));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isTargetHit ? 0.23 : 0.065));
    } catch {
      // ignore WebAudio denial
    }
  };

  const triggerHaptic = (isTargetHit: boolean) => {
    if (!feedbackPrefs.vibrationEnabled || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(isTargetHit ? [25, 35, 35] : 14);
    }
  };

  const activeItemRef = useRef<TasbihItem | undefined>(activeItem);
  activeItemRef.current = activeItem;
  const feedbackPrefsRef = useRef<FeedbackSettings>(feedbackPrefs);
  feedbackPrefsRef.current = feedbackPrefs;

  const commitIncrement = useCallback(
    (mode: 'classic' | '3d') => {
      const item = activeItemRef.current;
      if (!item) return;
      const prevCount = item.count;
      const nextCount = prevCount + 1;
      const hitTarget = nextCount === item.target;

      if (mode === 'classic') {
        setPulseActive(true);
        window.setTimeout(() => setPulseActive(false), 160);
      }

      if (hitTarget) {
        setCycleJustCompleted(true);
        window.setTimeout(() => setCycleJustCompleted(false), 1800);
      }

      if (mode === '3d') {
        if (feedbackPrefsRef.current.soundEnabled) {
          playBeadCollisionSound(hitTarget);
        }
      } else {
        playClickTone(hitTarget);
      }
      triggerHaptic(hitTarget);

      setUndoStack((prev) => [...prev.slice(-24), { id: item.id, prevCount }]);

      void updateTasbihItems((prev) =>
        prev.map((entry) => {
          if (entry.id !== item.id) return entry;
          const completedSessions = hitTarget
            ? (entry.sessionsCompleted ?? 0) + 1
            : entry.sessionsCompleted ?? 0;
          return {
            ...entry,
            count: nextCount,
            totalLifetime: entry.totalLifetime + 1,
            sessionsCompleted: completedSessions,
            lastCompletedAt: hitTarget ? new Date().toISOString() : entry.lastCompletedAt,
          };
        })
      );

      if (hitTarget) {
        const record: TasbihSessionRecord = {
          id: `ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dhikrId: item.id,
          label: item.label,
          arabic: item.arabic,
          count: nextCount,
          target: item.target,
          completedAt: new Date().toISOString(),
        };
        void offlineDb.saveTasbihSession(record).then(setSessions);
      }
    },
    [updateTasbihItems]
  );

  const handleTap = () => {
    commitIncrement('classic');
  };

  const handleBead3DCommit = useCallback(() => {
    commitIncrement('3d');
  }, [commitIncrement]);

  const handleUndo = () => {
    if (!activeItem || activeItem.count <= 0) return;
    const last = undoStack[undoStack.length - 1];
    const targetPrev = last && last.id === activeItem.id ? last.prevCount : activeItem.count - 1;
    setUndoStack((prev) => prev.slice(0, -1));
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? {
              ...item,
              count: Math.max(0, targetPrev),
              totalLifetime: Math.max(0, item.totalLifetime - 1),
            }
          : item
      )
    );
  };

  const handleReset = () => {
    if (!activeItem) return;
    setCycleJustCompleted(false);
    void updateTasbihItems((prev) =>
      prev.map((item) => (item.id === activeItem.id ? { ...item, count: 0 } : item))
    );
  };

  const handleLogAndNewSession = () => {
    if (!activeItem) return;
    if (activeItem.count > 0) {
      const record: TasbihSessionRecord = {
        id: `ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dhikrId: activeItem.id,
        label: activeItem.label,
        arabic: activeItem.arabic,
        count: activeItem.count,
        target: activeItem.target,
        completedAt: new Date().toISOString(),
      };
      void offlineDb.saveTasbihSession(record).then(setSessions);
    }
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? {
              ...item,
              count: 0,
              sessionsCompleted:
                activeItem.count > 0
                  ? (item.sessionsCompleted ?? 0) + 1
                  : item.sessionsCompleted ?? 0,
              lastCompletedAt: new Date().toISOString(),
            }
          : item
      )
    );
    setSaveConfirm(true);
    window.setTimeout(() => setSaveConfirm(false), 1600);
  };

  const handleTargetChange = (target: number) => {
    if (!activeItem) return;
    void updateTasbihItems((prev) =>
      prev.map((item) => (item.id === activeItem.id ? { ...item, target } : item))
    );
  };

  const handleAddCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customLabel.trim();
    if (!label) return;
    const newItem: TasbihItem = {
      id: `custom-${Date.now()}`,
      label,
      arabic: customArabic.trim() || label,
      bengali: customBengali.trim(),
      meaning: customBengali.trim() || 'Personal Dhikr',
      isPreset: false,
      count: 0,
      target: Math.max(1, Number(customTarget) || 33),
      totalLifetime: 0,
      sessionsCompleted: 0,
    };
    void updateTasbihItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
    setCustomLabel('');
    setCustomArabic('');
    setCustomBengali('');
    setCustomTarget(33);
    setShowCustomForm(false);
  };

  const handleDeleteCustom = (id: string) => {
    const next = tasbihItems.filter((item) => item.id !== id);
    if (next.length === 0) return;
    void updateTasbihItems(next);
    if (selectedId === id) {
      setSelectedId(next[0].id);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <FeatureHeroBanner
        accent="turquoise"
        compact
        arabicTitle="التسبيح والذكر"
        title={t.tasbih.title}
        icon={<RotateCw className="h-5 w-5" />}
        action={
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setFeedbackPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
              aria-label={feedbackPrefs.soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
              title={feedbackPrefs.soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                feedbackPrefs.soundEnabled
                  ? 'bg-emerald-800 border-emerald-800 text-white dark:bg-emerald-600 dark:border-emerald-500'
                  : 'bg-white dark:bg-[#08151A] border-emerald-900/15 dark:border-emerald-400/20 text-[#526D6B] dark:text-[#8FB0AC]'
              }`}
            >
              {feedbackPrefs.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setFeedbackPrefs((p) => ({
                  ...p,
                  vibrationEnabled: !p.vibrationEnabled,
                }))
              }
              aria-label="Toggle Haptics"
              title="Toggle Haptics"
              className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                feedbackPrefs.vibrationEnabled
                  ? 'bg-emerald-800 border-emerald-800 text-white dark:bg-emerald-600 dark:border-emerald-500'
                  : 'bg-white dark:bg-[#08151A] border-emerald-900/15 dark:border-emerald-400/20 text-[#526D6B] dark:text-[#8FB0AC]'
              }`}
            >
              <Vibrate className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {/* Design Mode Selector: Classic Tasbih | 3D Tasbih (shown when both modes are enabled) */}
      {bothModesEnabled && (
        <div className="flex items-center justify-center sm:justify-start">
          <div
            role="tablist"
            aria-label="Tasbih Design Mode"
            className="inline-flex items-center gap-1 rounded-2xl border border-sky-200/85 dark:border-sky-400/20 bg-white/90 dark:bg-[#0D1E3A] p-1 shadow-sm"
          >
            <button
              type="button"
              role="tab"
              aria-selected={designMode === 'classic'}
              onClick={() => {
                setDesignMode('classic');
                try {
                  window.localStorage.setItem(TASBIH_DESIGN_KEY, 'classic');
                } catch {
                  // ignore
                }
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                designMode === 'classic'
                  ? 'bg-gradient-to-r from-[#0F2B52] via-[#1D4ED8] to-[#0D9488] text-white shadow-sm'
                  : 'text-[#395574] dark:text-[#A5C0DC] hover:text-[#0C1E38] dark:hover:text-white'
              }`}
            >
              <CircleDot className="h-3.5 w-3.5 shrink-0" />
              <span>{t.tasbih.classicMode}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={designMode === '3d'}
              onClick={() => {
                setDesignMode('3d');
                try {
                  window.localStorage.setItem(TASBIH_DESIGN_KEY, '3d');
                } catch {
                  // ignore
                }
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                designMode === '3d'
                  ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-violet-600 text-white shadow-sm'
                  : 'text-[#395574] dark:text-[#A5C0DC] hover:text-[#0C1E38] dark:hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{t.tasbih.mode3d}</span>
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Touch-Friendly Dhikr Selection Rail */}
      <div
        role="tablist"
        aria-label="Dhikr presets"
        className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 lg:flex-wrap lg:overflow-visible"
      >
        {tasbihItems.map((item) => {
          const isSelected = item.id === activeItem?.id;
          const isCustom = item.isPreset === false && !TASBIH_PRESET_MAP.has(item.id);
          return (
            <div key={item.id} className="inline-flex items-stretch shrink-0">
              <button
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(item.id)}
                className={`min-h-[48px] px-3.5 py-1.5 flex flex-col items-start justify-center text-left transition-all cursor-pointer select-none border border-b-[3px] active:translate-y-[1px] ${
                  isCustom ? 'rounded-l-2xl' : 'rounded-2xl'
                } ${
                  isSelected
                    ? 'bg-gradient-to-br from-[#0F2B52] via-[#2B2B7B] to-[#0E7478] border-sky-300/60 border-b-[#071328] text-white shadow-[0_10px_20px_-10px_rgba(37,99,235,0.65)]'
                    : 'bg-white/95 dark:bg-[#0D1E3A] border-sky-200/85 dark:border-sky-400/20 border-b-sky-300/80 dark:border-b-[#040B1A] text-[#0C1E38] dark:text-[#F0F7FF] hover:border-teal-400'
                }`}
              >
                <span
                  dir="rtl"
                  className={`font-arabic text-sm leading-snug max-w-[148px] truncate ${
                    isSelected ? 'text-amber-200' : 'text-teal-700 dark:text-cyan-300'
                  }`}
                >
                  {item.arabic}
                </span>
                <span className="text-[11px] font-semibold leading-tight whitespace-nowrap max-w-[155px] truncate">
                  {item.label}
                </span>
              </button>

              {isCustom && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustom(item.id)}
                  aria-label="Remove custom Dhikr"
                  className="min-h-[48px] min-w-[40px] px-2.5 flex items-center justify-center rounded-r-2xl border border-l-0 border-b-[3px] border-sky-200/85 dark:border-sky-400/20 border-b-sky-300/80 dark:border-b-[#040B1A] bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}

        {tasbihCfg.allowCustomDhikr && (
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            className="min-h-[48px] shrink-0 inline-flex items-center gap-1.5 rounded-2xl border border-dashed border-violet-400/70 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.tasbih.newCustom}</span>
          </button>
        )}
      </div>

      {tasbihCfg.allowCustomDhikr && showCustomForm && (
        <SurfaceCard accent="violet" className="p-4 sm:p-5">
          <form
            onSubmit={handleAddCustomDhikr}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Dhikr title (e.g. Ya Hayyu Ya Qayyum)"
              className="min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <input
              type="text"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="Arabic text (optional)"
              className="min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm font-arabic text-right text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <input
              type="text"
              value={customBengali}
              onChange={(e) => setCustomBengali(e.target.value)}
              placeholder="Meaning / Bengali (optional)"
              className="min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={customTarget}
                onChange={(e) => setCustomTarget(Number(e.target.value))}
                aria-label="Custom target count"
                className="w-24 min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <button
                type="submit"
                className="noor-btn-3d flex-1 min-h-[44px] rounded-xl px-4 text-sm font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* MAIN TASBIH DEVICE STAGE (Classic or Lazy-Loaded Interactive 3D Tasbih) */}
      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {hasOpened3D && mode3dEnabled && (
            <div className={designMode === '3d' ? 'lg:col-span-7' : 'hidden'}>
              <ErrorBoundary
                key={`tasbih-3d-eb-${tasbih3DRetryKey}`}
                title="3D Tasbih Temporarily Unavailable"
                description="Your Dhikr counts and history are safe. Retry loading 3D mode or switch to Classic Tasbih."
                resetLabel="Retry 3D Tasbih"
                onReset={() => {
                  setTasbih3DView(() => createTasbih3DView());
                  setTasbih3DRetryKey((k) => k + 1);
                }}
                secondaryAction={
                  classicEnabled ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDesignMode('classic');
                        try {
                          window.localStorage.setItem(TASBIH_DESIGN_KEY, 'classic');
                        } catch {
                          // ignore
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-sky-300/70 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] px-4 py-2.5 text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-teal-400 cursor-pointer transition-colors"
                    >
                      <CircleDot className="h-4 w-4 text-teal-600 dark:text-cyan-300" />
                      Use Classic Tasbih
                    </button>
                  ) : undefined
                }
              >
                <Suspense
                  fallback={
                    <div className="h-[520px] w-full rounded-[32px] border border-teal-300/45 dark:border-cyan-300/20 bg-gradient-to-br from-[#F9FCFF] via-[#E6F6F3] to-[#EFE8FC] dark:from-[#0E2F54] dark:via-[#0E4F61] dark:to-[#2D2260] flex flex-col items-center justify-center gap-3 p-6 text-center">
                      <div className="h-10 w-10 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
                      <p className="text-sm font-semibold text-teal-800 dark:text-amber-200">
                        Loading 3D Tasbih…
                      </p>
                    </div>
                  }
                >
                  <Tasbih3DView
                    activeItem={activeItem}
                    lang={lang}
                    t={t}
                    soundEnabled={feedbackPrefs.soundEnabled}
                    vibrationEnabled={feedbackPrefs.vibrationEnabled}
                    cycleJustCompleted={cycleJustCompleted}
                    saveConfirm={saveConfirm}
                    canUndo={activeItem.count > 0}
                    isActive={designMode === '3d'}
                    targetPresets={targetPresets}
                    onToggleSound={handleToggleSound}
                    onToggleVibration={handleToggleVibration}
                    onCommitBeadCount={handleBead3DCommit}
                    onUndo={handleUndo}
                    onReset={handleReset}
                    onSaveSession={handleLogAndNewSession}
                    onTargetChange={handleTargetChange}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}
          {designMode !== '3d' && (
            /* Sculpted Physical 3D Digital Tasbih Chassis (Existing Classic Design) */
            <div className="lg:col-span-7 flex justify-center">
              <div
                className="relative w-full max-w-[430px] rounded-[40px] border border-sky-200/95 dark:border-sky-400/25 border-b-[6px] border-b-[#B9D1EA] dark:border-b-[#030916] bg-gradient-to-b from-[#FFFFFF] via-[#F1F7FE] to-[#DCEAF9] dark:from-[#162C55] dark:via-[#0E1E3F] dark:to-[#081228] px-4 pt-4 pb-5 sm:px-7 sm:pt-5 sm:pb-6 shadow-[inset_0_2px_0_rgba(255,255,255,0.95),0_26px_54px_-22px_rgba(15,23,42,0.4)] dark:shadow-[inset_0_1.5px_0_rgba(186,230,253,0.18),0_28px_60px_-20px_rgba(0,0,0,0.9)] overflow-hidden"
              >
              {/* Subtle metallic top accent bar */}
              <div className="mx-auto mb-3 h-1 w-14 rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-cyan-400 opacity-85" />

              {/* Recessed Digital Display Window (Active Dhikr + Translation) */}
              <div className="relative rounded-[24px] border border-sky-200/80 dark:border-sky-400/20 bg-gradient-to-b from-[#F8FBFF] to-[#EAF3FD] dark:from-[#071226] dark:to-[#0B1A34] px-4 py-3 text-center shadow-[inset_0_2px_6px_rgba(15,23,42,0.06)] dark:shadow-[inset_0_3px_10px_rgba(0,0,0,0.6)]">
                <p
                  dir="rtl"
                  className="font-arabic text-2xl sm:text-[32px] font-bold leading-[1.75] text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  {activeItem.arabic}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-bold text-teal-700 dark:text-cyan-300">
                    {activeItem.label}
                  </span>
                  <span aria-hidden="true" className="text-amber-500 font-bold">
                    ·
                  </span>
                  <span className="text-[#496584] dark:text-[#98B4D4]">
                    {lang === 'bn' && activeItem.bengali ? activeItem.bengali : activeItem.meaning}
                  </span>
                </div>
              </div>

              {/* Central Large 3D Circular Counting Dial */}
              <div className="relative my-4 sm:my-5 flex items-center justify-center">
                {/* Ambient Resonance Aura on Tap / Cycle Completion */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute h-[252px] w-[252px] sm:h-[296px] sm:w-[296px] rounded-full transition-all duration-200 ${
                    cycleJustCompleted
                      ? 'bg-emerald-400/25 scale-105 shadow-[0_0_64px_rgba(16,185,129,0.52)]'
                      : pulseActive
                        ? 'bg-cyan-400/22 scale-[1.03] shadow-[0_0_50px_rgba(56,189,248,0.42)]'
                        : 'bg-sky-500/5'
                  }`}
                />

                {/* Outer Recessed Ring Bezel */}
                <div className="relative h-[236px] w-[236px] sm:h-[276px] sm:w-[276px] rounded-full p-2 bg-gradient-to-b from-[#D2E3F7] via-[#E8F1FC] to-[#FFFFFF] dark:from-[#050D1E] dark:via-[#0B1933] dark:to-[#18315F] border border-sky-300/70 dark:border-sky-400/25 shadow-[inset_0_4px_12px_rgba(15,23,42,0.16),0_12px_28px_-14px_rgba(2,132,199,0.35)] dark:shadow-[inset_0_6px_16px_rgba(0,0,0,0.8),0_18px_36px_-14px_rgba(0,0,0,0.85)] flex items-center justify-center">
                  <svg
                    viewBox="0 0 280 280"
                    className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="tasbih3dRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#10B981" />
                        <stop offset="38%" stopColor="#06B6D4" />
                        <stop offset="72%" stopColor="#6366F1" />
                        <stop offset="100%" stopColor="#F59E0B" />
                      </linearGradient>
                    </defs>

                    {/* Subtle 33-bead notch track */}
                    <circle
                      cx="140"
                      cy="140"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="12"
                      className="text-sky-900/10 dark:text-sky-300/12"
                    />
                    <circle
                      cx="140"
                      cy="140"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray="2 21.2"
                      className="text-sky-700/20 dark:text-sky-300/20"
                    />

                    {/* Animated Progress Arc */}
                    <circle
                      cx="140"
                      cy="140"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#tasbih3dRingGrad)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-[stroke-dashoffset] duration-200 ease-out"
                    />

                    {progressRatio > 0.01 && (
                      <circle
                        cx={tipX}
                        cy={tipY}
                        r="5.5"
                        fill="#FDE68A"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                  </svg>

                  {/* Physical Raised 3D Counting Dome Button */}
                  <button
                    type="button"
                    onClick={handleTap}
                    aria-label={`${t.tasbih.tapToCount}: ${activeItem.count}`}
                    className={`relative z-10 w-[81%] h-[81%] rounded-full flex flex-col items-center justify-center px-3 select-none cursor-pointer transition-all duration-150 border border-sky-200/90 dark:border-sky-300/30 border-b-[6px] border-b-[#B5CCE7] dark:border-b-[#030A18] bg-[radial-gradient(circle_at_35%_26%,#FFFFFF_0%,#F1F7FF_56%,#D6E6FA_100%)] dark:bg-[radial-gradient(circle_at_35%_24%,#274A88_0%,#122852_58%,#08142C_100%)] shadow-[inset_0_3px_6px_rgba(255,255,255,0.95),0_18px_32px_-12px_rgba(37,99,235,0.4)] dark:shadow-[inset_0_2px_4px_rgba(186,230,253,0.28),0_20px_38px_-12px_rgba(0,0,0,0.88)] active:translate-y-[3px] active:scale-[0.965] active:border-b-[2px] ${
                      pulseActive ? 'translate-y-[3px] scale-[0.965] border-b-[2px]' : 'hover:scale-[1.012]'
                    }`}
                  >
                    {/* Gloss top arc inside dome */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 inset-x-8 h-6 rounded-full bg-white/55 dark:bg-sky-200/10 blur-[1px]"
                    />

                    <span className="font-mono-num text-[58px] sm:text-[68px] font-extrabold leading-none tracking-tight text-[#0C1E38] dark:text-[#F0F7FF] drop-shadow-[0_2px_4px_rgba(15,23,42,0.08)]">
                      {activeItem.count}
                    </span>

                    <span className="font-mono-num mt-1.5 text-sm sm:text-base font-bold text-teal-700 dark:text-amber-300">
                      / {activeItem.target}
                    </span>

                    <span
                      className={`mt-2 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                        cycleJustCompleted
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : 'text-[#496584] dark:text-[#98B4D4]'
                      }`}
                    >
                      {cycleJustCompleted && <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{cycleJustCompleted ? t.tasbih.cycleComplete : t.tasbih.tapToCount}</span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Compact Target Switcher Bar Directly Under Counter Dial */}
              <div className="mb-3.5 flex items-center justify-between gap-2 rounded-2xl border border-sky-200/75 dark:border-sky-400/20 bg-white/75 dark:bg-[#09162D]/85 p-1.5">
                <span className="pl-2 text-[11px] font-semibold text-[#496584] dark:text-[#98B4D4] whitespace-nowrap">
                  {t.tasbih.targetLabel}
                </span>
                <div
                  className={`grid gap-1 flex-1 max-w-[260px] ${
                    targetPresets.length <= 2
                      ? 'grid-cols-2'
                      : targetPresets.length === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-4'
                  }`}
                >
                  {targetPresets.map((targetVal) => {
                    const isActiveTarget = activeItem.target === targetVal;
                    return (
                      <button
                        key={targetVal}
                        type="button"
                        onClick={() => handleTargetChange(targetVal)}
                        className={`min-h-[34px] rounded-xl font-mono-num text-xs font-bold transition-all cursor-pointer ${
                          isActiveTarget
                            ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-600 text-white shadow-sm'
                            : 'text-[#0C1E38] dark:text-sky-100 hover:bg-sky-100/70 dark:hover:bg-sky-500/15'
                        }`}
                      >
                        {targetVal}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Integrated Hardware-Style Action Controls */}
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={activeItem.count <= 0}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-sky-200/90 dark:border-sky-400/20 border-b-[3.5px] border-b-sky-300/90 dark:border-b-[#040B1A] bg-gradient-to-b from-white to-sky-50 dark:from-[#12264B] dark:to-[#0B1933] px-2.5 py-2 text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400 disabled:opacity-40 cursor-pointer active:translate-y-[1.5px] active:border-b-[1.5px] transition-all min-w-0"
                >
                  <Undo2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
                  <span className="truncate">{t.tasbih.undo}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-sky-200/90 dark:border-sky-400/20 border-b-[3.5px] border-b-sky-300/90 dark:border-b-[#040B1A] bg-gradient-to-b from-white to-sky-50 dark:from-[#12264B] dark:to-[#0B1933] px-2.5 py-2 text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-rose-400/60 cursor-pointer active:translate-y-[1.5px] active:border-b-[1.5px] transition-all min-w-0"
                >
                  <RotateCcw className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span className="truncate">{t.tasbih.reset}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogAndNewSession}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-400/70 border-b-[3.5px] border-b-teal-800 bg-gradient-to-b from-emerald-500 via-teal-600 to-cyan-700 px-2.5 py-2 text-xs sm:text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_20px_-10px_rgba(13,148,136,0.7)] hover:brightness-105 cursor-pointer active:translate-y-[1.5px] active:border-b-[1.5px] transition-all min-w-0"
                >
                  <Save className="h-4 w-4 shrink-0" />
                  <span className="truncate">{saveConfirm ? 'Saved ✓' : t.tasbih.saveSession}</span>
                </button>
              </div>
            </div>
          </div>
          )}

          {/* Secondary Compact Statistics & Recent Offline History */}
          <div className="lg:col-span-5 space-y-4">
            <SurfaceCard accent="emerald" className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-400/20 bg-gradient-to-br from-emerald-50/80 to-teal-50/50 dark:from-emerald-950/30 dark:to-[#09152B] p-3.5">
                  <p className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                    {t.tasbih.lifetimeLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF] mt-1">
                    {activeItem.totalLifetime.toLocaleString()}
                  </p>
                </div>

                <div className="rounded-2xl border border-violet-200/80 dark:border-violet-400/20 bg-gradient-to-br from-violet-50/80 to-indigo-50/50 dark:from-violet-950/30 dark:to-[#09152B] p-3.5">
                  <p className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                    {t.tasbih.sessionsLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-violet-700 dark:text-violet-300 mt-1">
                    {activeItem.sessionsCompleted ?? 0}
                  </p>
                </div>
              </div>

              {activePresetMeta?.recommendedCountNote && (
                <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4] pt-2 border-t border-sky-200/70 dark:border-sky-400/15">
                  {activePresetMeta.recommendedCountNote}
                  {activePresetMeta.reference ? ` · ${activePresetMeta.reference}` : ''}
                </p>
              )}
            </SurfaceCard>

            <SurfaceCard accent="violet" className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {t.tasbih.recentSessions}
                </h3>
                <span className="font-mono-num text-xs font-medium text-[#5C7896] dark:text-[#86A4C4]">
                  {sessions.length} saved
                </span>
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Complete a cycle or tap {t.tasbih.saveSession} to record your Dhikr sessions offline.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {sessions.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-sky-200/75 dark:border-sky-400/15 bg-sky-50/70 dark:bg-[#09152B] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                          {s.label}
                        </p>
                        <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                          {new Date(s.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-mono-num font-bold text-teal-700 dark:text-cyan-300 shrink-0">
                        {s.count} / {s.target}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      )}
    </div>
  );
}

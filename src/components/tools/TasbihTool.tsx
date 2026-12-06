import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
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
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const TASBIH_PREFS_KEY = 'noor_tasbih_feedback_prefs_v1';

interface FeedbackSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export function TasbihTool() {
  const { tasbihItems, updateTasbihItems, preferences } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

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

  const [sessions, setSessions] = useState<TasbihSessionRecord[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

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

  const ringRadius = 118;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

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

  const handleTap = () => {
    if (!activeItem) return;
    const prevCount = activeItem.count;
    const nextCount = prevCount + 1;
    const hitTarget = nextCount === activeItem.target;

    setPulseActive(true);
    window.setTimeout(() => setPulseActive(false), 180);

    if (hitTarget) {
      setCycleJustCompleted(true);
      window.setTimeout(() => setCycleJustCompleted(false), 1800);
    }

    playClickTone(hitTarget);
    triggerHaptic(hitTarget);

    setUndoStack((prev) => [...prev.slice(-24), { id: activeItem.id, prevCount }]);

    void updateTasbihItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const completedSessions = hitTarget
          ? (item.sessionsCompleted ?? 0) + 1
          : item.sessionsCompleted ?? 0;
        return {
          ...item,
          count: nextCount,
          totalLifetime: item.totalLifetime + 1,
          sessionsCompleted: completedSessions,
          lastCompletedAt: hitTarget ? new Date().toISOString() : item.lastCompletedAt,
        };
      })
    );

    if (hitTarget) {
      const record: TasbihSessionRecord = {
        id: `ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dhikrId: activeItem.id,
        label: activeItem.label,
        arabic: activeItem.arabic,
        count: nextCount,
        target: activeItem.target,
        completedAt: new Date().toISOString(),
      };
      void offlineDb.saveTasbihSession(record).then(setSessions);
    }
  };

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
    <div className="space-y-6">
      <FeatureHeroBanner
        accent="violet"
        arabicTitle="التسبيح والذكر"
        title={t.tasbih.title}
        subtitle={t.tasbih.subtitle}
        icon={<RotateCw className="h-6 w-6 text-white" />}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setFeedbackPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
              aria-label={feedbackPrefs.soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
              className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border backdrop-blur-md transition-colors cursor-pointer ${
                feedbackPrefs.soundEnabled
                  ? 'bg-white/25 border-white/40 text-white'
                  : 'bg-black/15 border-white/20 text-white/60'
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
              className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border backdrop-blur-md transition-colors cursor-pointer ${
                feedbackPrefs.vibrationEnabled
                  ? 'bg-white/25 border-white/40 text-white'
                  : 'bg-black/15 border-white/20 text-white/60'
              }`}
            >
              <Vibrate className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {/* Dhikr Selector Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {tasbihItems.map((item) => {
          const isSelected = item.id === activeItem?.id;
          const isCustom = item.isPreset === false && !TASBIH_PRESET_MAP.has(item.id);
          return (
            <div key={item.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  isCustom ? 'rounded-l-xl' : 'rounded-xl'
                } ${
                  isSelected
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold shadow-md shadow-violet-500/25'
                    : 'border border-sky-200/80 dark:border-sky-400/20 bg-white/95 dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF] hover:border-violet-400'
                }`}
              >
                {item.label}
              </button>
              {isCustom && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustom(item.id)}
                  aria-label="Remove custom Dhikr"
                  className="min-h-[40px] px-2.5 rounded-r-xl border border-l-0 border-sky-200/80 dark:border-sky-400/20 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-dashed border-violet-400/60 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.tasbih.newCustom}</span>
        </button>
      </div>

      {showCustomForm && (
        <SurfaceCard accent="violet" className="p-5">
          <form onSubmit={handleAddCustomDhikr} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Dhikr title (e.g. Ya Hayyu Ya Qayyum)"
              className="min-h-[42px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <input
              type="text"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="Arabic text (optional)"
              className="min-h-[42px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm font-arabic text-right text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <input
              type="text"
              value={customBengali}
              onChange={(e) => setCustomBengali(e.target.value)}
              placeholder="Meaning / Bengali (optional)"
              className="min-h-[42px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3.5 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={customTarget}
                onChange={(e) => setCustomTarget(Number(e.target.value))}
                className="w-24 min-h-[42px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <button
                type="submit"
                className="noor-btn-3d flex-1 min-h-[42px] rounded-xl px-4 text-sm font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* MAIN ORBITAL COUNTER STAGE */}
      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SurfaceCard accent="violet" className="lg:col-span-8 p-4 sm:p-8 flex flex-col items-center relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 islamic-lattice opacity-35" />

            {/* Active Dhikr Text */}
            <div className="relative z-10 text-center max-w-lg space-y-1.5">
              <p className="font-arabic text-3xl sm:text-4xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {activeItem.arabic}
              </p>
              <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">
                {activeItem.label}
              </p>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                {lang === 'bn' && activeItem.bengali ? activeItem.bengali : activeItem.meaning}
              </p>
            </div>

            {/* Huge 3D Concentric Glowing Touch Button */}
            <div className="relative z-10 my-7 flex items-center justify-center">
              <div
                className={`pointer-events-none absolute -inset-4 rounded-full transition-all duration-200 ${
                  cycleJustCompleted
                    ? 'bg-emerald-400/25 scale-105 shadow-[0_0_65px_rgba(16,185,129,0.55)]'
                    : pulseActive
                      ? 'bg-violet-400/25 scale-[1.03] shadow-[0_0_50px_rgba(139,92,246,0.45)]'
                      : 'bg-sky-500/5'
                }`}
              />

              <button
                type="button"
                onClick={handleTap}
                aria-label={`${t.tasbih.tapToCount}: ${activeItem.count}`}
                className={`relative w-full max-w-[248px] sm:max-w-[288px] aspect-square rounded-full flex items-center justify-center select-none cursor-pointer transition-transform duration-150 ${
                  pulseActive ? 'scale-[0.96]' : 'hover:scale-[1.015] active:scale-[0.96]'
                }`}
              >
                <svg viewBox="0 0 280 280" className="absolute inset-0 w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="tasbihRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#8B5CF6" />
                      <stop offset="50%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="140"
                    cy="140"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-sky-900/10 dark:text-sky-400/15"
                  />
                  <circle
                    cx="140"
                    cy="140"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#tasbihRingGrad)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-[stroke-dashoffset] duration-200 ease-out"
                  />
                </svg>

                {/* Inner Tactile Sphere */}
                <div className="w-[78%] h-[78%] rounded-full bg-gradient-to-br from-[#FFFFFF] via-[#F2F7FF] to-[#DFECFF] dark:from-[#12274F] dark:via-[#0A1834] dark:to-[#060F24] border border-violet-400/40 dark:border-sky-400/35 shadow-[0_18px_40px_-14px_rgba(99,102,241,0.45),inset_0_2px_6px_rgba(255,255,255,0.65)] dark:shadow-[0_22px_45px_-12px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(186,230,253,0.22)] flex flex-col items-center justify-center px-3">
                  <span className="font-mono-num text-5xl sm:text-7xl font-bold tracking-tight text-[#0C1E38] dark:text-[#F0F7FF]">
                    {activeItem.count}
                  </span>
                  <span className="font-mono-num mt-1.5 text-sm font-semibold text-violet-700 dark:text-sky-300">
                    / {activeItem.target}
                  </span>
                  <span className="mt-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#496584] dark:text-[#98B4D4]">
                    {cycleJustCompleted ? t.tasbih.cycleComplete : t.tasbih.tapToCount}
                  </span>
                </div>
              </button>
            </div>

            {cycleJustCompleted && (
              <div className="relative z-10 mb-4 inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.tasbih.cycleComplete}</span>
              </div>
            )}

            {/* Tactile Action Controls */}
            <div className="relative z-10 w-full max-w-md grid grid-cols-3 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={activeItem.count <= 0}
                className="min-h-[44px] inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/75 dark:bg-[#09152B] px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-[#0C1E38] dark:text-[#F0F7FF] hover:border-violet-400 disabled:opacity-40 cursor-pointer min-w-0"
              >
                <Undo2 className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.tasbih.undo}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/75 dark:bg-[#09152B] px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-[#0C1E38] dark:text-[#F0F7FF] hover:border-rose-400/60 cursor-pointer min-w-0"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span className="truncate">{t.tasbih.reset}</span>
              </button>

              <button
                type="button"
                onClick={handleLogAndNewSession}
                className="noor-btn-3d min-h-[44px] inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer min-w-0"
              >
                <Save className="h-4 w-4 shrink-0" />
                <span className="truncate">{saveConfirm ? '✓' : t.tasbih.saveSession}</span>
              </button>
            </div>
          </SurfaceCard>

          {/* Target, Lifetime Stats & Session History */}
          <div className="lg:col-span-4 space-y-4">
            <SurfaceCard accent="violet" className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-sky-200/75 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#09152B] p-3.5">
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    {t.tasbih.lifetimeLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[#0C1E38] dark:text-[#F0F7FF] mt-1">
                    {activeItem.totalLifetime.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-violet-200/80 dark:border-violet-400/20 bg-violet-50/70 dark:bg-violet-950/25 p-3.5">
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    {t.tasbih.sessionsLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-violet-700 dark:text-violet-300 mt-1">
                    {activeItem.sessionsCompleted ?? 0}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                  {t.tasbih.targetLabel}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[33, 99, 100, 1000].map((targetVal) => (
                    <button
                      key={targetVal}
                      type="button"
                      onClick={() => handleTargetChange(targetVal)}
                      className={`min-h-[38px] px-3.5 rounded-xl font-mono-num text-xs font-semibold transition-all cursor-pointer ${
                        activeItem.target === targetVal
                          ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                          : 'border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/60 dark:bg-[#09152B] text-[#0C1E38] dark:text-[#F0F7FF]'
                      }`}
                    >
                      {targetVal}
                    </button>
                  ))}
                </div>
                {activePresetMeta?.recommendedCountNote && (
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] pt-1">
                    {activePresetMeta.recommendedCountNote}
                    {activePresetMeta.reference ? ` (${activePresetMeta.reference})` : ''}
                  </p>
                )}
              </div>
            </SurfaceCard>

            <SurfaceCard accent="violet" className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {t.tasbih.recentSessions}
              </h3>
              {sessions.length === 0 ? (
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Complete a cycle or tap {t.tasbih.saveSession} to record your Dhikr sessions offline.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {sessions.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-sky-200/75 dark:border-sky-400/15 bg-sky-50/70 dark:bg-[#09152B] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                          {s.label}
                        </p>
                        <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                          {new Date(s.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-mono-num font-bold text-violet-700 dark:text-violet-300 shrink-0">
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

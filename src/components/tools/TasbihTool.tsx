import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RotateCcw,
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
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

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
      <SectionHeader
        title={t.tasbih.title}
        subtitle={t.tasbih.subtitle}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setFeedbackPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
              aria-label={feedbackPrefs.soundEnabled ? t.tasbih.soundOn : t.tasbih.soundOff}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-white/90 dark:bg-[#08161C] text-teal-700 dark:text-cyan-300 cursor-pointer"
            >
              {feedbackPrefs.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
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
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                feedbackPrefs.vibrationEnabled
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-teal-700 dark:text-cyan-300'
                  : 'border-cyan-900/15 dark:border-cyan-400/20 bg-white/90 dark:bg-[#08161C] text-slate-400'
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
                    ? 'noor-btn-3d text-white font-semibold'
                    : 'border border-cyan-900/15 dark:border-cyan-400/20 bg-white/90 dark:bg-[#08161C] text-[#071A1E] dark:text-cyan-100 hover:border-cyan-500/45'
                }`}
              >
                {item.label}
              </button>
              {isCustom && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustom(item.id)}
                  aria-label="Remove custom Dhikr"
                  className="min-h-[40px] px-2.5 rounded-r-xl border border-l-0 border-cyan-900/15 dark:border-cyan-400/20 bg-rose-500/10 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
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
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-dashed border-cyan-500/45 bg-cyan-500/5 px-3.5 py-2 text-xs font-semibold text-teal-700 dark:text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.tasbih.newCustom}</span>
        </button>
      </div>

      {showCustomForm && (
        <SurfaceCard className="p-5">
          <form onSubmit={handleAddCustomDhikr} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Dhikr title (e.g. Ya Hayyu Ya Qayyum)"
              className="min-h-[42px] rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#041015] px-3.5 text-sm"
            />
            <input
              type="text"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="Arabic text (optional)"
              className="min-h-[42px] rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#041015] px-3.5 text-sm font-arabic text-right"
            />
            <input
              type="text"
              value={customBengali}
              onChange={(e) => setCustomBengali(e.target.value)}
              placeholder="Meaning / Bengali (optional)"
              className="min-h-[42px] rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#041015] px-3.5 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={customTarget}
                onChange={(e) => setCustomTarget(Number(e.target.value))}
                className="w-24 min-h-[42px] rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#041015] px-3 text-sm font-mono-num"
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

      {/* MAIN FUTURISTIC ORBITAL COUNTER STAGE */}
      {activeItem && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SurfaceCard className="lg:col-span-8 p-6 sm:p-8 flex flex-col items-center relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 islamic-lattice opacity-35" />

            {/* Active Dhikr Text */}
            <div className="relative z-10 text-center max-w-lg space-y-1.5">
              <p className="font-arabic text-3xl sm:text-4xl font-bold text-[#071A1E] dark:text-cyan-50">
                {activeItem.arabic}
              </p>
              <p className="text-sm font-semibold text-teal-700 dark:text-cyan-300">
                {activeItem.label}
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                {lang === 'bn' && activeItem.bengali ? activeItem.bengali : activeItem.meaning}
              </p>
            </div>

            {/* Huge 3D Concentric Glowing Touch Button */}
            <div className="relative z-10 my-7 flex items-center justify-center">
              {/* Outer Pulse Halo */}
              <div
                className={`pointer-events-none absolute -inset-4 rounded-full transition-all duration-200 ${
                  cycleJustCompleted
                    ? 'bg-emerald-400/25 scale-105 shadow-[0_0_65px_rgba(16,185,129,0.55)]'
                    : pulseActive
                      ? 'bg-cyan-400/20 scale-[1.03] shadow-[0_0_50px_rgba(34,211,238,0.45)]'
                      : 'bg-cyan-500/5'
                }`}
              />

              <button
                type="button"
                onClick={handleTap}
                aria-label={`${t.tasbih.tapToCount}: ${activeItem.count}`}
                className={`relative w-64 h-64 sm:w-72 sm:h-72 rounded-full flex items-center justify-center select-none cursor-pointer transition-transform duration-150 ${
                  pulseActive ? 'scale-[0.96]' : 'hover:scale-[1.015] active:scale-[0.96]'
                }`}
              >
                {/* SVG Neon Progress Ring */}
                <svg viewBox="0 0 280 280" className="absolute inset-0 w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="tasbihRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="50%" stopColor="#14B8A6" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                  {/* Background Track */}
                  <circle
                    cx="140"
                    cy="140"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-cyan-900/12 dark:text-cyan-400/15"
                  />
                  {/* Neon Progress Arc */}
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

                {/* Inner 3D Tactile Sphere */}
                <div className="w-52 h-52 sm:w-56 sm:h-56 rounded-full bg-gradient-to-br from-[#FFFFFF] via-[#ECFAF8] to-[#D6F3EE] dark:from-[#0B262F] dark:via-[#06181F] dark:to-[#030D11] border border-cyan-500/35 dark:border-cyan-400/40 shadow-[0_18px_40px_-14px_rgba(8,145,178,0.45),inset_0_2px_6px_rgba(255,255,255,0.45)] dark:shadow-[0_22px_45px_-12px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(165,243,252,0.22)] flex flex-col items-center justify-center px-4">
                  <span className="font-mono-num text-6xl sm:text-7xl font-bold tracking-tight text-[#071A1E] dark:text-white">
                    {activeItem.count}
                  </span>
                  <span className="font-mono-num mt-1.5 text-sm font-semibold text-teal-700 dark:text-cyan-300">
                    / {activeItem.target}
                  </span>
                  <span className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#436468] dark:text-cyan-200/75">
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

            {/* Tactile Modern Action Controls */}
            <div className="relative z-10 w-full max-w-md grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={activeItem.count <= 0}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#051218] px-3 py-2 text-xs sm:text-sm font-medium text-[#071A1E] dark:text-cyan-100 hover:border-cyan-500/50 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="h-4 w-4" />
                <span>{t.tasbih.undo}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-[#F4FAF8] dark:bg-[#051218] px-3 py-2 text-xs sm:text-sm font-medium text-[#071A1E] dark:text-cyan-100 hover:border-rose-400/50 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.tasbih.reset}</span>
              </button>

              <button
                type="button"
                onClick={handleLogAndNewSession}
                className="noor-btn-3d min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>{saveConfirm ? '✓' : t.tasbih.saveSession}</span>
              </button>
            </div>
          </SurfaceCard>

          {/* Target, Lifetime Stats & Session History */}
          <div className="lg:col-span-4 space-y-4">
            <SurfaceCard className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] p-3.5">
                  <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                    {t.tasbih.lifetimeLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[#071A1E] dark:text-cyan-100 mt-1">
                    {activeItem.totalLifetime.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] p-3.5">
                  <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                    {t.tasbih.sessionsLabel}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-teal-700 dark:text-emerald-300 mt-1">
                    {activeItem.sessionsCompleted ?? 0}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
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
                          ? 'noor-btn-3d text-white'
                          : 'border border-cyan-900/15 dark:border-cyan-400/20 bg-[#F4FAF8] dark:bg-[#051218] text-[#071A1E] dark:text-cyan-100'
                      }`}
                    >
                      {targetVal}
                    </button>
                  ))}
                </div>
                {activePresetMeta?.recommendedCountNote && (
                  <p className="text-xs text-[#436468] dark:text-[#8FB4B8] pt-1">
                    {activePresetMeta.recommendedCountNote}
                    {activePresetMeta.reference ? ` (${activePresetMeta.reference})` : ''}
                  </p>
                )}
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#071A1E] dark:text-cyan-50">
                {t.tasbih.recentSessions}
              </h3>
              {sessions.length === 0 ? (
                <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                  Complete a cycle or tap {t.tasbih.saveSession} to record your Dhikr sessions offline.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {sessions.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#071A1E] dark:text-cyan-50 truncate">
                          {s.label}
                        </p>
                        <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
                          {new Date(s.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-mono-num font-bold text-teal-700 dark:text-emerald-300 shrink-0">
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

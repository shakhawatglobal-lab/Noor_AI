import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Vibrate,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { TASBIH_PRESET_MAP } from '../../data/tasbihPresets';
import type { AppLanguage, TasbihItem, TasbihSessionRecord } from '../../types/noor';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

const TASBIH_PREFS_KEY = 'noor_tasbih_feedback_prefs_v1';
const TASBIH_SESSIONS_KEY = 'noor_tasbih_sessions_v1';

interface FeedbackSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    customBtn: string;
    addDhikr: string;
    namePlaceholder: string;
    arabicPlaceholder: string;
    bengaliPlaceholder: string;
    personalTargetLabel: string;
    recommendedCountBadge: string;
    personalTargetBadge: string;
    tapToCount: string;
    targetReached: string;
    undo: string;
    reset: string;
    newSession: string;
    saveProgress: string;
    saved: string;
    soundOn: string;
    soundOff: string;
    vibrateOn: string;
    vibrateOff: string;
    vibrateUnsupported: string;
    soundBlockedNote: string;
    lifetime: string;
    sessions: string;
    recentSessions: string;
    clearSessions: string;
    persistenceNote: string;
    deleteCustom: string;
    cancel: string;
  }
> = {
  en: {
    title: 'Digital Tasbih',
    subtitle: 'Mindful Dhikr counter with verified presets, undo, and personal targets',
    customBtn: 'Custom Dhikr',
    addDhikr: 'Add Custom Dhikr',
    namePlaceholder: 'Dhikr title (e.g. Ya Hayyu Ya Qayyum)',
    arabicPlaceholder: 'Arabic text (optional)',
    bengaliPlaceholder: 'Bengali / meaning (optional)',
    personalTargetLabel: 'Personal target',
    recommendedCountBadge: 'Source-supported count',
    personalTargetBadge: 'Personal target (user-defined)',
    tapToCount: 'Tap to count',
    targetReached: 'Target reached',
    undo: 'Undo',
    reset: 'Reset',
    newSession: 'New Session',
    saveProgress: 'Save',
    saved: 'Saved',
    soundOn: 'Sound On',
    soundOff: 'Sound Off',
    vibrateOn: 'Haptics On',
    vibrateOff: 'Haptics Off',
    vibrateUnsupported: 'Vibration is not supported by this browser or device.',
    soundBlockedNote: 'Audio playback is unavailable or blocked by the browser.',
    lifetime: 'Lifetime',
    sessions: 'Rounds',
    recentSessions: 'Recent Completed Rounds (Browser Local)',
    clearSessions: 'Clear Log',
    persistenceNote:
      'Dhikr counts and lifetime totals save to Noor AI’s local database; completed round history and audio/haptic toggles save in this browser.',
    deleteCustom: 'Remove custom Dhikr',
    cancel: 'Cancel',
  },
  bn: {
    title: 'ডিজিটাল তাসবীহ',
    subtitle: 'যাচাইকৃত যিকির প্রিসেট, আনডু এবং ব্যক্তিগত টার্গেটসহ নির্ভরযোগ্য কাউন্টার',
    customBtn: 'নতুন যিকির',
    addDhikr: 'যিকির যোগ করুন',
    namePlaceholder: 'যিকিরের নাম (যেমন: ইয়া হাইয়্যু ইয়া কাইয়্যুম)',
    arabicPlaceholder: 'আরবি লেখা (ঐচ্ছিক)',
    bengaliPlaceholder: 'বাংলা অর্থ (ঐচ্ছিক)',
    personalTargetLabel: 'ব্যক্তিগত লক্ষ্য',
    recommendedCountBadge: 'হাদিস-সমর্থিত সংখ্যা',
    personalTargetBadge: 'ব্যক্তিগত লক্ষ্য (ব্যবহারকারী নির্ধারিত)',
    tapToCount: 'গুনতে ট্যাপ করুন',
    targetReached: 'লক্ষ্য পূর্ণ হয়েছে',
    undo: 'পিছনে',
    reset: 'রিসেট',
    newSession: 'নতুন সেশন',
    saveProgress: 'সংরক্ষণ',
    saved: 'সংরক্ষিত',
    soundOn: 'সাউন্ড চালু',
    soundOff: 'সাউন্ড বন্ধ',
    vibrateOn: 'ভাইব্রেশন চালু',
    vibrateOff: 'ভাইব্রেশন বন্ধ',
    vibrateUnsupported: 'এই ডিভাইস বা ব্রাউজারে ভাইব্রেশন সমর্থিত নয়।',
    soundBlockedNote: 'ব্রাউজার অডিও প্লেব্যাক ব্লক বা অসমর্থিত করেছে।',
    lifetime: 'মোট যিকির',
    sessions: 'সম্পন্ন রাউন্ড',
    recentSessions: 'সাম্প্রতিক সম্পন্ন সেশন (ব্রাউজারে সংরক্ষিত)',
    clearSessions: 'ইতিহাস মুছুন',
    persistenceNote:
      'যিকির সংখ্যা ও মোট হিসাব নূর এআই-এর লোকাল ডাটাবেজে এবং সম্পন্ন সেশনের তালিকা এই ব্রাউজারে সংরক্ষিত থাকে।',
    deleteCustom: 'কাস্টম যিকির মুছুন',
    cancel: 'বাতিল',
  },
  ar: {
    title: 'المسبحة الرقمية',
    subtitle: 'عدّاد ذكر موثوق مع أذكار مأثورة وأهداف شخصية قابلة للتخصيص',
    customBtn: 'ذكر مخصص',
    addDhikr: 'إضافة ذكر',
    namePlaceholder: 'اسم الذكر',
    arabicPlaceholder: 'النص العربي (اختياري)',
    bengaliPlaceholder: 'المعنى أو الترجمة (اختياري)',
    personalTargetLabel: 'الهدف الشخصي',
    recommendedCountBadge: 'عدد ورد في السنة',
    personalTargetBadge: 'هدف شخصي (من اختيار المستخدم)',
    tapToCount: 'اضغط للتسبيح',
    targetReached: 'اكتمل الهدف',
    undo: 'تراجع',
    reset: 'إعادة ضبط',
    newSession: 'جلسة جديدة',
    saveProgress: 'حفظ',
    saved: 'تم الحفظ',
    soundOn: 'الصوت مفعل',
    soundOff: 'الصوت مكتوم',
    vibrateOn: 'الاهتزاز مفعل',
    vibrateOff: 'الاهتزاز معطل',
    vibrateUnsupported: 'الاهتزاز غير مدعوم في هذا المتصفح أو الجهاز.',
    soundBlockedNote: 'تعذر تشغيل الصوت أو تم حظره بواسطة المتصفح.',
    lifetime: 'الإجمالي',
    sessions: 'الجولات',
    recentSessions: 'سجل الجولات المكتملة (محلي في المتصفح)',
    clearSessions: 'مسح السجل',
    persistenceNote:
      'تُحفظ أعداد التسبيح في قاعدة البيانات المحلية، بينما يُحفظ سجل الجولات وإعدادات الصوت في هذا المتصفح.',
    deleteCustom: 'حذف الذكر المخصص',
    cancel: 'إلغاء',
  },
};

function playTapSound(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  isCompletion: boolean
): boolean {
  if (typeof window === 'undefined') return false;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return false;
  try {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCompletion ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isCompletion ? 660 : 520, now);
    if (isCompletion) {
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    }
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCompletion ? 0.24 : 0.065));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isCompletion ? 0.25 : 0.07));
    return true;
  } catch {
    return false;
  }
}

export function TasbihTool() {
  const { tasbihItems, updateTasbihItems, preferences } = useNoor();
  const lang = preferences.language;
  const copy = COPY[lang] ?? COPY.en;
  const isRtl = lang === 'ar';

  const [selectedId, setSelectedId] = useState<string>(
    tasbihItems[0]?.id ?? 'subhanallah'
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customMeaning, setCustomMeaning] = useState('');
  const [customTarget, setCustomTarget] = useState(33);
  const [targetInput, setTargetInput] = useState('33');
  const [savedNotice, setSavedNotice] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const [undoDepthById, setUndoDepthById] = useState<Record<string, number>>({});
  const [audioWarning, setAudioWarning] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const completedSessionGuardRef = useRef<string | null>(null);

  const vibrationSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const audioSupported =
    typeof window !== 'undefined' &&
    Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
    );

  const [feedback, setFeedback] = useState<FeedbackSettings>(() => {
    try {
      const raw = localStorage.getItem(TASBIH_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FeedbackSettings>;
        return {
          soundEnabled: Boolean(parsed.soundEnabled),
          vibrationEnabled: parsed.vibrationEnabled ?? true,
        };
      }
    } catch {
      // fallback
    }
    return { soundEnabled: false, vibrationEnabled: true };
  });

  const [sessionHistory, setSessionHistory] = useState<TasbihSessionRecord[]>(() => {
    try {
      const raw = localStorage.getItem(TASBIH_SESSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TasbihSessionRecord[];
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(TASBIH_PREFS_KEY, JSON.stringify(feedback));
    } catch {
      // ignore
    }
  }, [feedback]);

  useEffect(() => {
    try {
      localStorage.setItem(TASBIH_SESSIONS_KEY, JSON.stringify(sessionHistory));
    } catch {
      // ignore
    }
  }, [sessionHistory]);

  const activeItem = useMemo(
    () => tasbihItems.find((i) => i.id === selectedId) ?? tasbihItems[0],
    [tasbihItems, selectedId]
  );

  useEffect(() => {
    if (activeItem) {
      setTargetInput(String(activeItem.target));
      setJustCompleted(activeItem.count >= activeItem.target);
    }
  }, [activeItem?.id, activeItem?.target]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && typeof audioCtxRef.current.close === 'function') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const recordSessionCompletion = (item: TasbihItem, reachedCount: number) => {
    const key = `${item.id}:${item.totalLifetime + 1}:${reachedCount}`;
    if (completedSessionGuardRef.current === key) return;
    completedSessionGuardRef.current = key;

    const entry: TasbihSessionRecord = {
      id: `ts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dhikrId: item.id,
      label: item.label,
      arabic: item.arabic,
      count: reachedCount,
      target: item.target,
      completedAt: new Date().toISOString(),
    };
    setSessionHistory((prev) => [entry, ...prev].slice(0, 20));
  };

  const handleIncrement = () => {
    if (!activeItem) return;

    const wasAtOrAboveTarget = activeItem.count >= activeItem.target;
    const nextCount = wasAtOrAboveTarget ? 1 : activeItem.count + 1;
    const hitTargetNow = nextCount === activeItem.target;

    if (feedback.vibrationEnabled && vibrationSupported) {
      try {
        navigator.vibrate(hitTargetNow ? [25, 40, 25] : 14);
      } catch {
        // ignore device rejection
      }
    }

    if (feedback.soundEnabled) {
      const ok = playTapSound(audioCtxRef, hitTargetNow);
      setAudioWarning(!ok);
    }

    setJustCompleted(hitTargetNow);
    setUndoDepthById((prev) => ({
      ...prev,
      [activeItem.id]: (prev[activeItem.id] ?? 0) + 1,
    }));

    if (hitTargetNow) {
      recordSessionCompletion(activeItem, nextCount);
    }

    void updateTasbihItems((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const currAtOrAbove = item.count >= item.target;
        const computedCount = currAtOrAbove ? 1 : item.count + 1;
        const completedNow = computedCount === item.target;
        return {
          ...item,
          count: computedCount,
          totalLifetime: item.totalLifetime + 1,
          sessionsCompleted:
            (item.sessionsCompleted ?? 0) + (completedNow ? 1 : 0),
          lastCompletedAt: completedNow
            ? new Date().toISOString()
            : item.lastCompletedAt,
        };
      })
    );
  };

  const handleUndo = () => {
    if (!activeItem || activeItem.count <= 0) return;
    setJustCompleted(false);
    setUndoDepthById((prev) => ({
      ...prev,
      [activeItem.id]: Math.max(0, (prev[activeItem.id] ?? 0) - 1),
    }));
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? {
              ...item,
              count: Math.max(0, item.count - 1),
              totalLifetime: Math.max(0, item.totalLifetime - 1),
            }
          : item
      )
    );
  };

  const handleReset = () => {
    if (!activeItem) return;
    setJustCompleted(false);
    completedSessionGuardRef.current = null;
    setUndoDepthById((prev) => ({ ...prev, [activeItem.id]: 0 }));
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, count: 0 } : item
      )
    );
  };

  const handleNewSession = () => {
    if (!activeItem) return;
    setJustCompleted(false);
    completedSessionGuardRef.current = null;
    setUndoDepthById((prev) => ({ ...prev, [activeItem.id]: 0 }));
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, count: 0 } : item
      )
    );
  };

  const handleTargetChange = (nextTarget: number) => {
    if (!activeItem) return;
    const clamped = Math.max(1, Math.min(100_000, Math.floor(nextTarget)));
    setTargetInput(String(clamped));
    setJustCompleted(activeItem.count >= clamped);
    void updateTasbihItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, target: clamped } : item
      )
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customLabel.trim();
    if (!label) return;
    const safeTarget = Math.max(
      1,
      Math.min(100_000, Math.floor(Number(customTarget) || 33))
    );
    const newItem: TasbihItem = {
      id: `custom-${Date.now()}`,
      label,
      arabic: customArabic.trim() || label,
      bengali: customMeaning.trim() || label,
      meaning: customMeaning.trim() || 'User-created custom Dhikr',
      isPreset: false,
      count: 0,
      target: safeTarget,
      totalLifetime: 0,
      sessionsCompleted: 0,
    };
    void updateTasbihItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
    setCustomLabel('');
    setCustomArabic('');
    setCustomMeaning('');
    setCustomTarget(33);
    setCustomOpen(false);
  };

  const handleDeleteCustom = (id: string) => {
    if (TASBIH_PRESET_MAP.has(id)) return;
    const nextList = tasbihItems.filter((item) => item.id !== id);
    void updateTasbihItems(nextList);
    if (selectedId === id) {
      setSelectedId(nextList[0]?.id ?? 'subhanallah');
    }
  };

  const handleExplicitSave = async () => {
    await updateTasbihItems(tasbihItems);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  if (!activeItem) return null;

  const presetMeta = TASBIH_PRESET_MAP.get(activeItem.id);
  const isSourceSupportedTarget =
    Boolean(presetMeta?.recommendedCount) &&
    activeItem.target === presetMeta?.recommendedCount;

  const progress = Math.min(1, activeItem.count / Math.max(1, activeItem.target));
  const circumference = 2 * Math.PI * 86;
  const strokeDashoffset = circumference * (1 - progress);
  const canUndo = activeItem.count > 0;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      <SectionHeader
        title={copy.title}
        subtitle={copy.subtitle}
        action={
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] px-3.5 py-2 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{customOpen ? copy.cancel : copy.customBtn}</span>
          </button>
        }
      />

      {/* Custom Dhikr Form */}
      {customOpen && (
        <SurfaceCard className="p-5">
          <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder={copy.namePlaceholder}
              required
              maxLength={120}
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
            />
            <input
              type="text"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder={copy.arabicPlaceholder}
              dir="rtl"
              maxLength={300}
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-arabic"
            />
            <input
              type="text"
              value={customMeaning}
              onChange={(e) => setCustomMeaning(e.target.value)}
              placeholder={copy.bengaliPlaceholder}
              maxLength={200}
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
            />
            <input
              type="number"
              min={1}
              max={100000}
              value={customTarget}
              onChange={(e) => setCustomTarget(Math.max(1, Number(e.target.value) || 1))}
              aria-label={copy.personalTargetLabel}
              placeholder="33"
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-sm font-medium cursor-pointer"
            >
              {copy.addDhikr}
            </button>
          </form>
        </SurfaceCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dhikr Selector List */}
        <SurfaceCard className="lg:col-span-5 divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
          {tasbihItems.map((item) => {
            const active = item.id === activeItem.id;
            const isPreset = TASBIH_PRESET_MAP.has(item.id);
            const subtitle =
              lang === 'bn' && item.bengali
                ? item.bengali
                : item.meaning || item.bengali;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 px-4 py-3.5 transition-colors ${
                  active
                    ? 'bg-[#EEF4F0] dark:bg-[#142B22]'
                    : 'hover:bg-[#F7F9F7] dark:hover:bg-[#12251D]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className="flex-1 min-w-0 text-start flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] truncate">
                      {subtitle} · {copy.lifetime}:{' '}
                      <span className="font-mono-num">{item.totalLifetime}</span>
                    </p>
                  </div>
                  <span className="font-arabic text-lg text-[#0D4A38] dark:text-emerald-300 shrink-0 max-w-[140px] truncate">
                    {item.arabic}
                  </span>
                </button>
                {!isPreset && (
                  <button
                    type="button"
                    aria-label={copy.deleteCustom}
                    onClick={() => handleDeleteCustom(item.id)}
                    className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[#788B83] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </SurfaceCard>

        {/* Tactile Counter Surface */}
        <SurfaceCard className="lg:col-span-7 p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
          <div className="space-y-1.5 max-w-xl">
            <p className="font-arabic text-2xl sm:text-3xl leading-relaxed text-[#0D4A38] dark:text-emerald-300">
              {activeItem.arabic}
            </p>
            <h3 className="font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              {activeItem.label}
            </h3>
            {activeItem.transliteration && (
              <p className="text-xs italic text-[#4F635B] dark:text-[#9CB3A8]">
                {activeItem.transliteration}
              </p>
            )}
            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              {lang === 'bn' && activeItem.bengali ? activeItem.bengali : activeItem.meaning}
            </p>
            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] pt-0.5">
              <span>{copy.lifetime}: </span>
              <span className="font-mono-num font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                {activeItem.totalLifetime}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{copy.sessions}: </span>
              <span className="font-mono-num font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                {activeItem.sessionsCompleted ?? 0}
              </span>
            </p>
            <p className="text-[11px] text-[#5F736B] dark:text-[#8CA398]">
              {isSourceSupportedTarget
                ? `${copy.recommendedCountBadge} · ${presetMeta?.reference}`
                : `${copy.personalTargetBadge} (${activeItem.target})${
                    presetMeta?.reference ? ` · Text source: ${presetMeta.reference}` : ''
                  }`}
            </p>
          </div>

          {/* Target Completion Banner */}
          {justCompleted && (
            <div
              role="status"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {copy.targetReached} ({activeItem.count}/{activeItem.target})
              </span>
            </div>
          )}

          {/* Interactive Tap Ring */}
          <button
            type="button"
            onClick={handleIncrement}
            aria-label={`Increment ${activeItem.label} count`}
            className="relative h-56 w-56 sm:h-60 sm:w-60 rounded-full flex items-center justify-center cursor-pointer select-none touch-manipulation active:scale-[0.97] transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/40"
          >
            <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                strokeWidth="10"
                className="stroke-[#E4ECE6] dark:stroke-[#1B3329]"
              />
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="stroke-[#0D4A38] dark:stroke-emerald-400 transition-all duration-150"
              />
            </svg>

            <div className="flex flex-col items-center">
              <span className="font-mono-num text-5xl font-bold text-[#0D261E] dark:text-[#ECF3EF]">
                {activeItem.count}
              </span>
              <span className="mt-1 font-mono-num text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                / {activeItem.target}
              </span>
              <span className="mt-2 text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
                {copy.tapToCount}
              </span>
            </div>
          </button>

          {/* Personal Target Selection & Feedback Controls */}
          <div className="w-full space-y-4 pt-4 border-t border-[#E4E8E3] dark:border-[#1D352B]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[33, 34, 99, 100].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTargetChange(t)}
                    className={`min-h-[40px] px-3 rounded-lg font-mono-num text-xs font-medium cursor-pointer ${
                      activeItem.target === t
                        ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                        : 'bg-[#EEF3EF] dark:bg-[#173026] text-[#4F635B] dark:text-[#9CB3A8]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
                <div className="flex items-center gap-1.5 ms-1">
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={targetInput}
                    aria-label={copy.personalTargetLabel}
                    onChange={(e) => setTargetInput(e.target.value)}
                    onBlur={() => {
                      const parsed = Number(targetInput);
                      if (Number.isFinite(parsed) && parsed >= 1) {
                        handleTargetChange(parsed);
                      } else {
                        setTargetInput(String(activeItem.target));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const parsed = Number(targetInput);
                        if (Number.isFinite(parsed) && parsed >= 1) {
                          handleTargetChange(parsed);
                        }
                      }
                    }}
                    className="w-20 min-h-[40px] rounded-lg border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-2.5 text-xs font-mono-num text-center"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  title={`Undo (${undoDepthById[activeItem.id] ?? 0} recent taps)`}
                  className="min-h-[44px] px-3 rounded-xl border border-[#D7DDD7] dark:border-[#244135] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7F4] dark:hover:bg-[#152B22] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>{copy.undo}</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[44px] px-3 rounded-xl border border-[#D7DDD7] dark:border-[#244135] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7F4] dark:hover:bg-[#152B22] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.reset}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNewSession}
                  className="min-h-[44px] px-3 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] text-[#0D4A38] dark:text-emerald-300 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {copy.newSession}
                </button>
                <button
                  type="button"
                  onClick={() => void handleExplicitSave()}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savedNotice ? copy.saved : copy.saveProgress}</span>
                </button>
              </div>
            </div>

            {/* Honest Sound & Vibration Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!audioSupported}
                  onClick={() => {
                    setAudioWarning(false);
                    setFeedback((prev) => ({
                      ...prev,
                      soundEnabled: !prev.soundEnabled,
                    }));
                  }}
                  className={`min-h-[40px] px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    feedback.soundEnabled && audioSupported
                      ? 'border-[#0D4A38] dark:border-emerald-500 text-[#0D4A38] dark:text-emerald-300 bg-[#EEF3EF] dark:bg-[#173026]'
                      : 'border-[#DCE2DC] dark:border-[#1D352B] text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {feedback.soundEnabled && audioSupported ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {feedback.soundEnabled && audioSupported ? copy.soundOn : copy.soundOff}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!vibrationSupported}
                  onClick={() =>
                    setFeedback((prev) => ({
                      ...prev,
                      vibrationEnabled: !prev.vibrationEnabled,
                    }))
                  }
                  className={`min-h-[40px] px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    feedback.vibrationEnabled && vibrationSupported
                      ? 'border-[#0D4A38] dark:border-emerald-500 text-[#0D4A38] dark:text-emerald-300 bg-[#EEF3EF] dark:bg-[#173026]'
                      : 'border-[#DCE2DC] dark:border-[#1D352B] text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  <Vibrate className="h-3.5 w-3.5" />
                  <span>
                    {feedback.vibrationEnabled && vibrationSupported
                      ? copy.vibrateOn
                      : copy.vibrateOff}
                  </span>
                </button>
              </div>

              {!vibrationSupported && (
                <span className="text-[11px] text-[#5F736B] dark:text-[#8CA398]">
                  {copy.vibrateUnsupported}
                </span>
              )}
              {audioWarning && (
                <span className="text-[11px] text-amber-700 dark:text-amber-300">
                  {copy.soundBlockedNote}
                </span>
              )}
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Session History & Persistence Disclosure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-7 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              {copy.recentSessions}
            </h3>
            {sessionHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setSessionHistory([])}
                className="text-xs text-[#4F635B] dark:text-[#9CB3A8] hover:underline cursor-pointer"
              >
                {copy.clearSessions}
              </button>
            )}
          </div>
          {sessionHistory.length === 0 ? (
            <p className="text-xs text-[#5F736B] dark:text-[#8CA398]">
              Complete a Dhikr target round to record it here.
            </p>
          ) : (
            <div className="divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
              {sessionHistory.slice(0, 8).map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#0D261E] dark:text-[#ECF3EF] truncate block">
                      {s.label}
                    </span>
                    <span className="text-[11px] text-[#5F736B] dark:text-[#8CA398]">
                      {new Date(s.completedAt).toLocaleString()}
                    </span>
                  </div>
                  <span className="font-mono-num font-semibold text-[#0D4A38] dark:text-emerald-300 shrink-0">
                    {s.count}/{s.target}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 p-5 text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]">
          <p>{copy.persistenceNote}</p>
        </SurfaceCard>
      </div>
    </div>
  );
}

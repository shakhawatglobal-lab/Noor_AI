import React, { useState } from 'react';
import { Plus, RotateCcw, Save } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { TasbihItem } from '../../types/noor';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function TasbihTool() {
  const { tasbihItems, updateTasbihItems } = useNoor();
  const [selectedId, setSelectedId] = useState<string>(
    tasbihItems[0]?.id ?? 'subhanallah'
  );
  const [customOpen, setCustomOpen] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customTarget, setCustomTarget] = useState(33);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeItem =
    tasbihItems.find((i) => i.id === selectedId) ?? tasbihItems[0];

  const handleIncrement = () => {
    if (!activeItem) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(15);
    }
    const nextCount = activeItem.count + 1;
    const updated = tasbihItems.map((item) =>
      item.id === activeItem.id
        ? {
            ...item,
            count: nextCount > item.target ? 1 : nextCount,
            totalLifetime: item.totalLifetime + 1,
          }
        : item
    );
    void updateTasbihItems(updated);
  };

  const handleReset = () => {
    if (!activeItem) return;
    const updated = tasbihItems.map((item) =>
      item.id === activeItem.id ? { ...item, count: 0 } : item
    );
    void updateTasbihItems(updated);
  };

  const handleTargetChange = (target: number) => {
    if (!activeItem || target < 1) return;
    const updated = tasbihItems.map((item) =>
      item.id === activeItem.id ? { ...item, target } : item
    );
    void updateTasbihItems(updated);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLabel.trim()) return;
    const newItem: TasbihItem = {
      id: `custom-${Date.now()}`,
      label: customLabel.trim(),
      arabic: customArabic.trim() || customLabel.trim(),
      bengali: customLabel.trim(),
      meaning: 'Custom Dhikr',
      count: 0,
      target: Math.max(1, customTarget),
      totalLifetime: 0,
    };
    const updated = [...tasbihItems, newItem];
    void updateTasbihItems(updated);
    setSelectedId(newItem.id);
    setCustomLabel('');
    setCustomArabic('');
    setCustomTarget(33);
    setCustomOpen(false);
  };

  const handleExplicitSave = async () => {
    await updateTasbihItems(tasbihItems);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  if (!activeItem) return null;

  const progress = Math.min(1, activeItem.count / Math.max(1, activeItem.target));
  const circumference = 2 * Math.PI * 86;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Digital Tasbih"
        subtitle="Mindful Dhikr counter with custom targets and automatic progress saving"
        action={
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] px-3.5 py-2 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Custom Dhikr</span>
          </button>
        }
      />

      {/* Custom Dhikr Form */}
      {customOpen && (
        <SurfaceCard className="p-5">
          <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Dhikr name (e.g. La ilaha illallah)"
              required
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
            />
            <input
              type="text"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="Arabic text (optional)"
              dir="rtl"
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-arabic"
            />
            <input
              type="number"
              min={1}
              max={10000}
              value={customTarget}
              onChange={(e) => setCustomTarget(Number(e.target.value))}
              placeholder="Target"
              className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-sm font-medium cursor-pointer"
            >
              Add Dhikr
            </button>
          </form>
        </SurfaceCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dhikr Selector List */}
        <SurfaceCard className="lg:col-span-5 divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
          {tasbihItems.map((item) => {
            const active = item.id === activeItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full px-5 py-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EEF4F0] dark:bg-[#142B22]'
                    : 'hover:bg-[#F7F9F7] dark:hover:bg-[#12251D]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] truncate">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] truncate">
                    {item.meaning} · Total {item.totalLifetime}
                  </p>
                </div>
                <span className="font-arabic text-xl text-[#0D4A38] dark:text-emerald-300 shrink-0">
                  {item.arabic}
                </span>
              </button>
            );
          })}
        </SurfaceCard>

        {/* Tactile Counter Surface */}
        <SurfaceCard className="lg:col-span-7 p-6 sm:p-8 flex flex-col items-center text-center space-y-6">
          <div>
            <p className="font-arabic text-3xl sm:text-4xl text-[#0D4A38] dark:text-emerald-300">
              {activeItem.arabic}
            </p>
            <h3 className="mt-2 font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              {activeItem.label}
            </h3>
            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              {activeItem.meaning} · Lifetime count:{' '}
              <span className="font-mono-num font-semibold">
                {activeItem.totalLifetime}
              </span>
            </p>
          </div>

          {/* Interactive Tap Ring */}
          <button
            type="button"
            onClick={handleIncrement}
            aria-label={`Increment ${activeItem.label} count`}
            className="relative h-56 w-56 rounded-full flex items-center justify-center cursor-pointer active:scale-[0.97] transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/40"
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
                of {activeItem.target}
              </span>
              <span className="mt-2 text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
                Tap to count
              </span>
            </div>
          </button>

          {/* Target Presets & Controls */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E4E8E3] dark:border-[#1D352B]">
            <div className="flex items-center gap-1.5">
              {[33, 34, 99, 100].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTargetChange(t)}
                  className={`min-h-[38px] px-3 rounded-lg font-mono-num text-xs font-medium cursor-pointer ${
                    activeItem.target === t
                      ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                      : 'bg-[#EEF3EF] dark:bg-[#173026] text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#D7DDD7] dark:border-[#244135] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7F4] dark:hover:bg-[#152B22] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExplicitSave()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savedNotice ? 'Saved' : 'Save Progress'}</span>
              </button>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}

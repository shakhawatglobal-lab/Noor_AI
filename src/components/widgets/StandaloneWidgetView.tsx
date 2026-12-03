import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  MapPin,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import {
  buildWidgetShareUrl,
  normalizeWidgetPreferences,
  WIDGET_THEMES,
} from '../../utils/prayerWidgetUtils';
import { copyToClipboard } from '../../utils/shareUtils';
import type { WidgetSize, WidgetThemeId } from '../../types/noor';
import { IslamicCalligraphyBackdrop } from '../layout/IslamicCalligraphyBackdrop';
import { PrayerWidgetCard } from './PrayerWidgetCard';

interface StandaloneWidgetViewProps {
  onExitWidgetMode: () => void;
  onOpenPrayerSettings: () => void;
}

export function StandaloneWidgetView({
  onExitWidgetMode,
  onOpenPrayerSettings,
}: StandaloneWidgetViewProps) {
  const { preferences, updatePreferences, prayerTimes } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);
  const { isStandalone, isIos, canPromptNative, promptInstall } = usePWAInstall();

  const widgetPrefs = normalizeWidgetPreferences(preferences.widgetPreferences);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installHint, setInstallHint] = useState<string | null>(null);

  const handleSizeChange = (size: WidgetSize) => {
    void updatePreferences({
      widgetPreferences: { ...widgetPrefs, size },
    });
  };

  const handleThemeChange = (theme: WidgetThemeId) => {
    void updatePreferences({
      widgetPreferences: { ...widgetPrefs, theme },
    });
  };

  const handlePinOrInstall = async () => {
    setInstallHint(null);
    const outcome = await promptInstall();
    if (outcome === 'ios_instructions') {
      setInstallHint(
        `${t.profile.iosInstallStep1} ${t.profile.iosInstallStep2}`
      );
    } else if (outcome === 'manual_instructions') {
      setInstallHint(
        'Open browser menu -> "Add to Home screen" or "Install app" while on this Prayer Widget screen to pin it directly.'
      );
    }
  };

  const handleCopyUrl = async () => {
    const res = await copyToClipboard(buildWidgetShareUrl());
    if (res.ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#02080E] text-[#ECFEFF] flex flex-col justify-between px-4 py-5 sm:px-6 sm:py-8">
      <IslamicCalligraphyBackdrop />

      {/* Atmospheric Futuristic Gradient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(65%_50%_at_50%_20%,rgba(34,211,238,0.16),transparent_65%),radial-gradient(50%_45%_at_80%_80%,rgba(139,92,246,0.14),transparent_65%),radial-gradient(50%_45%_at_15%_85%,rgba(16,185,129,0.14),transparent_65%)]"
      />

      {/* Top Action Bar */}
      <header className="relative z-10 mx-auto w-full max-w-xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExitWidgetMode}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-400/25 bg-[#061822]/85 backdrop-blur-md px-3.5 py-2 text-xs sm:text-sm font-medium text-cyan-100 hover:border-cyan-300/55 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180 shrink-0" />
          <span>{t.widget.exitWidgetMode}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPrayerSettings}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-[#061822]/85 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-cyan-200 hover:border-cyan-300/55 transition-colors cursor-pointer whitespace-nowrap"
        >
          <MapPin className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
          <span className="truncate max-w-[140px]">
            {prayerTimes?.location.city ?? preferences.location.city}
          </span>
          <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-300/75 shrink-0" />
        </button>
      </header>

      {/* Center: Hero Live Futuristic Islamic Prayer Widget */}
      <main className="relative z-10 mx-auto w-full max-w-xl flex-1 flex flex-col items-center justify-center py-6 gap-6">
        <PrayerWidgetCard
          size={widgetPrefs.size}
          theme={widgetPrefs.theme}
          showProgress={widgetPrefs.showProgress}
          showStatus={widgetPrefs.showStatus}
        />

        {/* Quick Size & Palette Controls */}
        <div className="w-full max-w-[440px] rounded-2xl border border-cyan-400/20 bg-[#05141E]/85 backdrop-blur-xl p-3.5 space-y-3">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#030D14]">
            {(
              [
                { id: 'compact', label: t.widget.sizeCompact },
                { id: 'medium', label: t.widget.sizeMedium },
                { id: 'expanded', label: t.widget.sizeExpanded },
              ] as Array<{ id: WidgetSize; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSizeChange(opt.id)}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  widgetPrefs.size === opt.id
                    ? 'bg-gradient-to-r from-emerald-500/25 to-cyan-500/25 text-cyan-100 border border-cyan-300/40'
                    : 'text-cyan-200/65 hover:text-cyan-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              {(Object.keys(WIDGET_THEMES) as WidgetThemeId[]).map((id) => {
                const themeDef = WIDGET_THEMES[id];
                const active = widgetPrefs.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={themeDef.name}
                    title={themeDef.name}
                    onClick={() => handleThemeChange(id)}
                    className={`h-8 w-8 rounded-lg bg-gradient-to-br ${themeDef.swatchClass} transition-transform cursor-pointer flex items-center justify-center ${
                      active
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#05141E] scale-105'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5 text-[#030B12] stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {!isStandalone && (
                <button
                  type="button"
                  onClick={() => void handlePinOrInstall()}
                  className="noor-btn-3d min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {canPromptNative ? (
                    <Download className="h-3.5 w-3.5" />
                  ) : (
                    <Smartphone className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isIos ? 'Pin to Home Screen' : 'Pin Widget App'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="min-h-[40px] px-3 rounded-xl border border-cyan-400/25 bg-[#08202D] text-xs font-medium text-cyan-100 inline-flex items-center gap-1.5 hover:border-cyan-300/50 cursor-pointer whitespace-nowrap"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-cyan-300" />
                )}
                <span>{copiedUrl ? 'Copied' : t.widget.copyWidgetLink}</span>
              </button>
            </div>
          </div>

          {installHint && (
            <p className="text-xs leading-relaxed text-cyan-100/85 border-t border-cyan-400/15 pt-2.5">
              {installHint}
            </p>
          )}
        </div>
      </main>

      <footer className="relative z-10 text-center text-[11px] text-cyan-200/55 pb-safe">
        {t.appName} · {prayerTimes?.method ?? preferences.calculationMethod} ·{' '}
        {prayerTimes?.madhab ?? preferences.madhab}
      </footer>
    </div>
  );
}

import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  ImageDown,
  Monitor,
  Settings,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { usePWAInstall } from '../../services/pwa';
import {
  buildWidgetShareUrl,
  computePrayerWindowProgress,
  formatWidgetCountdown,
  getLocalizedPrayerLabel,
  normalizeWidgetPreferences,
  WIDGET_THEMES,
} from '../../utils/prayerWidgetUtils';
import { copyToClipboard } from '../../utils/shareUtils';
import type { WidgetSize, WidgetThemeId } from '../../types/noor';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';
import { PrayerWidgetCard } from './PrayerWidgetCard';

interface PrayerWidgetHubProps {
  onLaunchStandaloneWidget: () => void;
}

export function PrayerWidgetHub({
  onLaunchStandaloneWidget,
}: PrayerWidgetHubProps) {
  const { preferences, updatePreferences, prayerTimes, openTool } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);
  const { isStandalone, isIos, canPromptNative, promptInstall } = usePWAInstall();

  const widgetPrefs = normalizeWidgetPreferences(preferences.widgetPreferences);
  const [installNotice, setInstallNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [snapshotStatus, setSnapshotStatus] = useState<string | null>(null);

  const patchWidgetPrefs = (patch: Partial<typeof widgetPrefs>) => {
    void updatePreferences({
      widgetPreferences: { ...widgetPrefs, ...patch },
    });
  };

  const handleInstallClick = async () => {
    setInstallNotice(null);
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setInstallNotice(
        'Noor AI installed. Long-press the app icon on Android or open "?widget=prayer" to pin the Prayer Widget shortcut.'
      );
    } else if (outcome === 'ios_instructions') {
      setInstallNotice(
        `${t.profile.iosInstallStep1} ${t.profile.iosInstallStep2}`
      );
    } else if (outcome === 'manual_instructions') {
      setInstallNotice(
        'Open your browser menu and choose "Install App" or "Add to Home Screen". Tip: open Standalone Widget View first so your shortcut launches directly into the widget.'
      );
    }
  };

  const handleCopyWidgetUrl = async () => {
    const res = await copyToClipboard(buildWidgetShareUrl());
    if (res.ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } else if (res.error) {
      setInstallNotice(res.error);
    }
  };

  const handleDownloadSnapshotCard = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const themeDef = WIDGET_THEMES[widgetPrefs.theme];
      const nextPrayer = prayerTimes?.nextPrayer;
      const countdown = formatWidgetCountdown(nextPrayer?.timeIso);
      const progress = computePrayerWindowProgress(prayerTimes);
      const nextName = getLocalizedPrayerLabel(nextPrayer, lang);
      const city = prayerTimes?.location.city ?? preferences.location.city;
      const country = prayerTimes?.location.country ?? preferences.location.country;

      // Obsidian cosmic background
      const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
      bg.addColorStop(0, '#030B12');
      bg.addColorStop(0.55, '#051923');
      bg.addColorStop(1, '#060A18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1080);

      // Luminous radial accents
      const glowTop = ctx.createRadialGradient(220, 180, 30, 220, 180, 520);
      glowTop.addColorStop(0, `${themeDef.ringStopStart}40`);
      glowTop.addColorStop(1, 'transparent');
      ctx.fillStyle = glowTop;
      ctx.fillRect(0, 0, 1080, 1080);

      const glowBot = ctx.createRadialGradient(860, 880, 30, 860, 880, 520);
      glowBot.addColorStop(0, `${themeDef.ringStopEnd}38`);
      glowBot.addColorStop(1, 'transparent');
      ctx.fillStyle = glowBot;
      ctx.fillRect(0, 0, 1080, 1080);

      // Outer gradient border frame
      ctx.strokeStyle = themeDef.ringStopMid;
      ctx.lineWidth = 5;
      ctx.strokeRect(56, 56, 968, 968);

      // Top metadata: Brand + Location
      ctx.fillStyle = '#ECFEFF';
      ctx.font = 'bold 40px Georgia, serif';
      ctx.fillText('Noor AI', 110, 150);

      ctx.fillStyle = '#A5F3FC';
      ctx.font = '500 30px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${city}, ${country}`, 970, 150);
      ctx.textAlign = 'left';

      // Center hero labels
      ctx.fillStyle = '#67E8F9';
      ctx.font = '600 28px sans-serif';
      ctx.fillText(t.widget.nextPrayerLabel.toUpperCase(), 110, 340);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 96px Georgia, serif';
      ctx.fillText(nextName, 110, 445);

      if (nextPrayer?.nameArabic) {
        ctx.fillStyle = '#FCD34D';
        ctx.font = '54px serif';
        ctx.textAlign = 'right';
        ctx.fillText(nextPrayer.nameArabic, 970, 435);
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = themeDef.ringStopMid;
      ctx.font = 'bold 124px monospace';
      ctx.fillText(countdown.formatted, 110, 610);

      if (prayerTimes?.currentPrayerStatus) {
        ctx.fillStyle = '#BAE6FD';
        ctx.font = '30px sans-serif';
        ctx.fillText(prayerTimes.currentPrayerStatus.slice(0, 58), 110, 690);
      }

      // Progress track
      ctx.fillStyle = 'rgba(165, 243, 252, 0.16)';
      ctx.fillRect(110, 810, 860, 16);
      const barGrad = ctx.createLinearGradient(110, 810, 970, 810);
      barGrad.addColorStop(0, themeDef.ringStopStart);
      barGrad.addColorStop(0.5, themeDef.ringStopMid);
      barGrad.addColorStop(1, themeDef.ringStopEnd);
      ctx.fillStyle = barGrad;
      ctx.fillRect(110, 810, Math.max(40, (860 * progress.elapsedPercent) / 100), 16);

      // Bottom time & method
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 44px monospace';
      ctx.fillText(
        `${t.widget.scheduledTimeLabel}: ${nextPrayer?.formattedTime ?? '--:--'}`,
        110,
        925
      );
      ctx.fillStyle = '#99F6E4';
      ctx.font = '28px sans-serif';
      ctx.fillText(
        `${prayerTimes?.method ?? preferences.calculationMethod} · ${prayerTimes?.madhab ?? preferences.madhab}`,
        110,
        975
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `noor-prayer-widget-${(nextName || 'salah').toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setSnapshotStatus('Widget PNG card downloaded.');
      window.setTimeout(() => setSnapshotStatus(null), 2600);
    } catch {
      setSnapshotStatus('Unable to generate snapshot image in this browser.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.widget.title}
        subtitle={t.widget.subtitle}
        action={
          <button
            type="button"
            onClick={() => openTool('prayer-times')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 bg-white/90 dark:bg-[#071B22] px-4 py-2 text-xs font-semibold text-teal-800 dark:text-cyan-200 hover:border-cyan-400/50 cursor-pointer whitespace-nowrap"
          >
            <Settings className="h-4 w-4" />
            <span>{t.widget.customizeLocation}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Interactive Widget Customizer + Live Mobile Home Screen Simulator */}
        <SurfaceCard className="lg:col-span-6 p-5 sm:p-6 space-y-5">
          {/* Widget Size Selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-cyan-300">
              Widget Layout Size
            </p>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-cyan-950/5 dark:bg-[#041016]">
              {(
                [
                  { id: 'compact', label: t.widget.sizeCompact },
                  { id: 'medium', label: t.widget.sizeMedium },
                  { id: 'expanded', label: t.widget.sizeExpanded },
                ] as Array<{ id: WidgetSize; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => patchWidgetPrefs({ size: item.id })}
                  className={`min-h-[42px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    widgetPrefs.size === item.id
                      ? 'bg-white dark:bg-[#0B2530] text-teal-800 dark:text-cyan-200 shadow-sm border border-cyan-500/25'
                      : 'text-[#436468] dark:text-[#8FB4B8] hover:text-[#071A1E] dark:hover:text-cyan-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color Palette Selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-cyan-300">
              Luminous Gradient Theme
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(WIDGET_THEMES) as WidgetThemeId[]).map((id) => {
                const preset = WIDGET_THEMES[id];
                const active = widgetPrefs.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => patchWidgetPrefs({ theme: id })}
                    className={`min-h-[44px] flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-cyan-500 dark:border-cyan-300 bg-cyan-500/12 text-[#071A1E] dark:text-white'
                        : 'border-cyan-900/12 dark:border-cyan-400/20 text-[#436468] dark:text-[#8FB4B8] hover:border-cyan-500/40'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-md bg-gradient-to-br ${preset.swatchClass} shrink-0`}
                    />
                    <span className="truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Display Layer Switches */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                patchWidgetPrefs({ showProgress: !widgetPrefs.showProgress })
              }
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                widgetPrefs.showProgress
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                  : 'border-cyan-900/15 dark:border-cyan-400/20 text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              <Check className={`h-3.5 w-3.5 ${widgetPrefs.showProgress ? 'opacity-100' : 'opacity-30'}`} />
              <span>Progress Indicator</span>
            </button>

            <button
              type="button"
              onClick={() =>
                patchWidgetPrefs({ showStatus: !widgetPrefs.showStatus })
              }
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                widgetPrefs.showStatus
                  ? 'border-cyan-500/45 bg-cyan-500/12 text-teal-800 dark:text-cyan-200'
                  : 'border-cyan-900/15 dark:border-cyan-400/20 text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              <Check className={`h-3.5 w-3.5 ${widgetPrefs.showStatus ? 'opacity-100' : 'opacity-30'}`} />
              <span>Prayer Status</span>
            </button>
          </div>

          {/* Authentic Mobile Home Screen Canvas Preview */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between text-xs text-[#436468] dark:text-[#8FB4B8]">
              <span className="font-medium">{t.widget.mobilePreviewLabel}</span>
              <span>Synced with live schedule</span>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-[radial-gradient(90%_65%_at_25%_15%,rgba(34,211,238,0.22),transparent_60%),radial-gradient(80%_60%_at_80%_80%,rgba(139,92,246,0.22),transparent_60%),linear-gradient(170deg,#030A13_0%,#061826_55%,#040A16_100%)] p-4 sm:p-6">
              {/* Simulated Mobile Phone Top Bar */}
              <div className="mb-4 flex items-center justify-between text-[11px] font-mono-num text-cyan-100/75">
                <span>
                  {new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span>{prayerTimes?.location.city ?? preferences.location.city}</span>
              </div>

              {/* Live Futuristic Prayer Widget */}
              <PrayerWidgetCard
                size={widgetPrefs.size}
                theme={widgetPrefs.theme}
                showProgress={widgetPrefs.showProgress}
                showStatus={widgetPrefs.showStatus}
              />

              {/* Simulated Home Screen App Icon Row */}
              <div className="mt-5 grid grid-cols-4 gap-3 max-w-[320px] mx-auto pt-3 border-t border-white/10">
                {[
                  { label: t.nav.quran, icon: BookOpen, action: () => openTool('overview') },
                  { label: t.home.qiblaLabel, icon: Compass, action: () => openTool('qibla') },
                  { label: t.home.tasbihLabel, icon: Sparkles, action: () => openTool('tasbih') },
                  {
                    label: t.widget.customizeLocation,
                    icon: Settings,
                    action: () => openTool('prayer-times'),
                  },
                ].map((dockItem) => {
                  const Icon = dockItem.icon;
                  return (
                    <button
                      key={dockItem.label}
                      type="button"
                      onClick={dockItem.action}
                      className="flex flex-col items-center gap-1 text-center cursor-pointer group"
                    >
                      <span className="h-11 w-11 rounded-2xl border border-cyan-300/25 bg-[#08202C]/80 backdrop-blur-md flex items-center justify-center text-cyan-200 group-hover:border-cyan-300/60 transition-colors">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[10px] text-cyan-100/80 truncate max-w-full">
                        {dockItem.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SurfaceCard>

        {/* RIGHT: Mobile Widget Installation Experience */}
        <div className="lg:col-span-6 space-y-5">
          <SurfaceCard className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                  Pin to Mobile Home Screen
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
                  Install Noor AI as an offline-ready mobile app with quick home-screen shortcuts, or launch Standalone Widget Mode to pin a dedicated live Prayer Widget icon directly on iPhone &amp; Android.
                </p>
              </div>
              {isStandalone && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.profile.installedBadge}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLaunchStandaloneWidget}
                className="noor-btn-3d min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span>{t.widget.launchWidgetMode}</span>
              </button>

              {!isStandalone ? (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="min-h-[46px] px-4 rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-xs sm:text-sm font-semibold text-teal-800 dark:text-cyan-200 hover:bg-cyan-500/20 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>
                    {canPromptNative
                      ? t.widget.installAppShortcut
                      : isIos
                        ? t.profile.iosInstallTitle
                        : t.profile.installButton}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleCopyWidgetUrl()}
                  className="min-h-[46px] px-4 rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-xs sm:text-sm font-semibold text-teal-800 dark:text-cyan-200 hover:bg-cyan-500/20 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {copiedLink ? t.widget.linkCopied : t.widget.copyWidgetLink}
                  </span>
                </button>
              )}

              {!isStandalone && (
                <button
                  type="button"
                  onClick={() => void handleCopyWidgetUrl()}
                  className="min-h-[44px] px-4 rounded-xl border border-cyan-900/15 dark:border-cyan-400/20 text-xs font-medium text-[#071A1E] dark:text-cyan-100 hover:bg-cyan-500/10 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {copiedLink ? t.widget.linkCopied : t.widget.copyWidgetLink}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadSnapshotCard}
                className="min-h-[44px] px-4 rounded-xl border border-cyan-900/15 dark:border-cyan-400/20 text-xs font-medium text-[#071A1E] dark:text-cyan-100 hover:bg-cyan-500/10 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ImageDown className="h-4 w-4 shrink-0" />
                <span>{t.widget.saveWallpaperCard}</span>
              </button>
            </div>

            {(installNotice || snapshotStatus) && (
              <p className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#071A1E] dark:text-cyan-100">
                {installNotice || snapshotStatus}
              </p>
            )}
          </SurfaceCard>

          {/* Platform-Specific Home Screen Setup Steps */}
          <SurfaceCard className="p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h4>{t.widget.androidStepsTitle}</h4>
              </div>
              <ol className="space-y-1.5 text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8] list-decimal list-inside">
                <li>
                  Tap <strong>{t.widget.installAppShortcut}</strong> above (or Chrome menu -&gt; Add to Home Screen).
                </li>
                <li>
                  Once installed, long-press the <strong>Noor AI</strong> icon on your Android home screen and drag the <strong>Prayer HUD</strong> shortcut onto your home screen.
                </li>
                <li>
                  Tapping it opens your live Salah countdown directly without waiting for splash animation.
                </li>
              </ol>
            </div>

            <div className="border-t border-cyan-900/10 dark:border-cyan-400/15 pt-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                <Smartphone className="h-4 w-4 text-cyan-600 dark:text-cyan-300 shrink-0" />
                <h4>{t.widget.iosStepsTitle}</h4>
              </div>
              <ol className="space-y-1.5 text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8] list-decimal list-inside">
                <li>
                  Tap <strong>{t.widget.launchWidgetMode}</strong> so the URL switches cleanly to <code className="font-mono-num">?widget=prayer</code>.
                </li>
                <li>
                  Tap Safari&apos;s <strong>Share</strong> icon, scroll down, and choose <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Name it <strong>Prayer HUD</strong> — opening it launches directly into the futuristic widget screen.
                </li>
              </ol>
            </div>

            <div className="border-t border-cyan-900/10 dark:border-cyan-400/15 pt-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                <Monitor className="h-4 w-4 text-violet-600 dark:text-violet-300 shrink-0" />
                <h4>{t.widget.desktopStepsTitle}</h4>
              </div>
              <p className="text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
                Install Noor AI from Chrome or Edge&apos;s address bar, then right-click the Dock or Taskbar icon and select <strong>Prayer Time Widget</strong> to launch the compact HUD anytime, offline or online.
              </p>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}

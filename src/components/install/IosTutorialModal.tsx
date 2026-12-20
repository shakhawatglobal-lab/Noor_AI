import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  PlusSquare,
  RotateCcw,
  Share,
  X,
} from 'lucide-react';
import type { InstallCenterTranslations } from '../../i18n/installTranslations';
import type { DeviceInstallProfile } from '../../services/pwa';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { getDisplayInstallHost, getDisplayInstallUrl } from '../../utils/installRoute';

interface IosTutorialModalProps {
  isOpen: boolean;
  initialStep?: number;
  t: InstallCenterTranslations;
  shareUrl: string;
  deviceProfile: DeviceInstallProfile;
  onClose: () => void;
}

export function IosTutorialModal({
  isOpen,
  initialStep = 0,
  t,
  shareUrl,
  deviceProfile,
  onClose,
}: IosTutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(initialStep);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const displayHost = getDisplayInstallHost(shareUrl);
  const displayInstallUrl = getDisplayInstallUrl(shareUrl);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(Math.max(0, Math.min(3, initialStep)));
      setCopiedUrl(false);
    }
  }, [isOpen, initialStep]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((prev) => Math.min(3, prev + (t.dir === 'rtl' ? -1 : 1)));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((prev) => Math.max(0, prev + (t.dir === 'rtl' ? 1 : -1)));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, t.dir]);

  if (!isOpen) return null;

  const currentStep = t.tutorial.steps[stepIndex];
  const needsSafariRedirect = deviceProfile.isIos && !deviceProfile.isIosSafari;
  const PrevIcon = t.dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = t.dir === 'rtl' ? ChevronLeft : ChevronRight;

  const handleCopyForSafari = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2600);
      }
    } catch {
      // Fallback ignored gracefully
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="noor-ios-tutorial-title"
      dir={t.dir}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#030D24]/82 backdrop-blur-md p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border border-cyan-300/35 bg-gradient-to-b from-[#071D46] via-[#061536] to-[#040E27] text-white shadow-[0_24px_70px_rgba(0,212,255,0.28)] pb-safe">
        {/* Top Glow Accent */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyan-400/18 to-transparent" />

        {/* Header */}
        <div className="relative px-5 pt-5 pb-3 flex items-start justify-between gap-3 border-b border-cyan-300/15">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
              <Compass className="h-3.5 w-3.5" />
              <span>{t.tutorial.badge}</span>
            </span>
            <h2
              id="noor-ios-tutorial-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold text-white"
            >
              {t.tutorial.title}
            </h2>
            <p className="mt-0.5 text-xs text-sky-100/75 leading-relaxed">
              {t.tutorial.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.tutorial.skipButton}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-cyan-300/25 bg-white/10 hover:bg-white/15 flex items-center justify-center text-sky-100 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative px-5 py-4 space-y-4">
          {/* Unsupported iOS Browser Warning (Chrome / Firefox / Edge / In-App WebView on iPhone/iPad) */}
          {needsSafariRedirect && (
            <div className="rounded-2xl border border-amber-300/45 bg-amber-500/14 p-3.5 text-xs space-y-2">
              <div className="flex items-start gap-2 text-amber-200 font-semibold">
                <ExternalLink className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{t.tutorial.unsupportedTitle}</span>
              </div>
              <p className="text-amber-100/85 leading-relaxed">{t.tutorial.unsupportedBody}</p>
              <button
                type="button"
                onClick={() => void handleCopyForSafari()}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 text-[#04102B] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-amber-300 transition-colors"
              >
                {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedUrl ? t.tutorial.copiedSafariLink : t.tutorial.copySafariLink}</span>
              </button>
            </div>
          )}

          {/* Interactive Step Progress Dots */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-cyan-300 font-mono-num">
                {t.tutorial.stepPrefix} {stepIndex + 1} {t.tutorial.ofLabel} 4
              </span>
              <button
                type="button"
                onClick={() => setStepIndex(0)}
                className="inline-flex items-center gap-1 text-xs text-sky-200/80 hover:text-white cursor-pointer py-1 px-2"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.tutorial.restartButton}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`${t.tutorial.stepPrefix} ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === stepIndex
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-500 shadow-[0_0_12px_rgba(34,211,238,0.85)]'
                      : idx < stepIndex
                        ? 'bg-emerald-400/80'
                        : 'bg-white/15 hover:bg-white/25'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Realistic Visual iPhone Safari Illustration Stage */}
          <div
            dir="ltr"
            className="rounded-2xl border border-cyan-300/30 bg-gradient-to-b from-[#0A2558] to-[#04112E] p-4 shadow-inner overflow-hidden"
          >
            {stepIndex === 0 && (
              <div className="space-y-3">
                <div className="mx-auto max-w-[280px] rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                  <div className="flex items-center justify-between text-[10px] text-sky-100/75 pb-2">
                    <span>9:41</span>
                    <span className="font-semibold text-cyan-300">Safari</span>
                    <span>5G</span>
                  </div>
                  <div className="rounded-xl bg-[#071A3F] border border-cyan-400/55 px-3 py-2.5 flex items-center gap-2.5 shadow-[0_0_20px_rgba(34,211,238,0.28)]">
                    <Compass className="h-5 w-5 text-cyan-300 shrink-0" />
                    <span className="text-[11px] font-mono-num text-white truncate">
                      {displayInstallUrl}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {stepIndex === 1 && (
              <div className="space-y-3">
                <div className="mx-auto max-w-[280px] rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-md space-y-3">
                  <div className="h-14 rounded-xl bg-gradient-to-r from-sky-500/20 to-cyan-500/20 border border-cyan-300/25 flex items-center px-3 gap-2.5">
                    <img
                      src={resolvePublicAsset('qalb-logo.jpg')}
                      alt="QALB"
                      className="h-8 w-8 rounded-lg object-cover bg-[#FDFBF7]"
                    />
                    <div className="text-left">
                      <p className="text-xs font-bold text-white">QALB</p>
                      <p className="text-[10px] text-cyan-200">Install QALB</p>
                    </div>
                  </div>
                  {/* iPhone Safari Bottom Toolbar */}
                  <div className="rounded-xl bg-[#071A3F] border border-white/15 px-4 py-2 flex items-center justify-between text-sky-200/70">
                    <ChevronLeft className="h-4 w-4" />
                    <ChevronRight className="h-4 w-4 opacity-40" />
                    <div className="relative flex items-center justify-center rounded-xl bg-blue-500 px-3 py-1.5 text-white shadow-[0_0_22px_rgba(59,130,246,0.9)] ring-2 ring-cyan-300">
                      <Share className="h-4 w-4" />
                    </div>
                    <div className="h-4 w-4 rounded border border-current opacity-60" />
                    <div className="h-4 w-4 rounded-sm border border-current opacity-60" />
                  </div>
                </div>
              </div>
            )}

            {stepIndex === 2 && (
              <div className="mx-auto max-w-[290px] rounded-2xl border border-white/25 bg-[#F2F6FC] text-[#0C1E38] p-3 shadow-xl space-y-2.5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-slate-200">
                  <img
                    src={resolvePublicAsset('pwa-192x192.png')}
                    alt=""
                    className="h-9 w-9 rounded-xl shadow-sm"
                  />
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-bold truncate">QALB — Install Center</p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {displayHost}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-white px-3 py-2 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Copy</span>
                  <Copy className="h-3.5 w-3.5" />
                </div>
                <div className="rounded-xl bg-blue-600 text-white px-3 py-2.5 text-xs font-bold flex items-center justify-between shadow-lg ring-2 ring-cyan-300">
                  <span>Add to Home Screen</span>
                  <PlusSquare className="h-4 w-4 shrink-0" />
                </div>
              </div>
            )}

            {stepIndex === 3 && (
              <div className="mx-auto max-w-[290px] rounded-2xl border border-white/25 bg-[#F2F6FC] text-[#0C1E38] p-3 shadow-xl space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Cancel</span>
                  <span className="font-bold">Add to Home Screen</span>
                  <span className="rounded-lg bg-blue-600 px-2.5 py-1 text-white font-bold shadow-[0_0_16px_rgba(37,99,235,0.65)]">
                    Add
                  </span>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-white p-2.5">
                  <img
                    src={resolvePublicAsset('pwa-192x192.png')}
                    alt=""
                    className="h-11 w-11 rounded-2xl shadow-md ring-1 ring-cyan-400/50"
                  />
                  <div className="text-left">
                    <p className="text-sm font-bold text-[#0C1E38]">QALB</p>
                    <p className="text-[10px] text-slate-500 font-mono-num">
                      {displayHost}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step Text Explanation */}
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-white">
              {stepIndex + 1}. {currentStep.title}
            </h3>
            <p className="text-sm font-medium text-cyan-200">{currentStep.summary}</p>
            <p className="text-xs text-sky-100/80 leading-relaxed">{currentStep.detail}</p>
            {stepIndex === 3 && (
              <p className="pt-1 text-[11px] text-emerald-300/95 leading-relaxed">
                {t.tutorial.completionNote}
              </p>
            )}
          </div>

          {/* Footer Navigation Controls */}
          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-cyan-300/15">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              className="min-h-[44px] px-4 rounded-xl border border-cyan-300/30 bg-white/10 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer hover:bg-white/15"
            >
              <PrevIcon className="h-4 w-4 shrink-0" />
              <span>{t.tutorial.prevButton}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-sky-200/80 hover:text-white cursor-pointer"
            >
              {t.tutorial.skipButton}
            </button>

            {stepIndex < 3 ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.min(3, prev + 1))}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_0_22px_rgba(37,99,235,0.65)] cursor-pointer hover:brightness-110"
              >
                <span>{t.tutorial.nextButton}</span>
                <NextIcon className="h-4 w-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_0_22px_rgba(16,185,129,0.55)] cursor-pointer hover:brightness-110"
              >
                <Check className="h-4 w-4 shrink-0" />
                <span>{t.tutorial.doneButton}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

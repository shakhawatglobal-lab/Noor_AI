import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Compass, X } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { pickLocalizedText } from '../../data/appUpdates';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function FeatureWalkthroughBanner() {
  const {
    preferences,
    activeWalkthrough,
    advanceWalkthroughStep,
    finishWalkthrough,
    navigateAnnouncementRoute,
  } = useNoor();

  const [highlightRect, setHighlightRect] = useState<SpotlightRect | null>(null);
  const lang = preferences.language ?? 'en';

  const step = activeWalkthrough?.announcement.walkthroughSteps?.[
    activeWalkthrough.stepIndex
  ];
  const totalSteps = activeWalkthrough?.announcement.walkthroughSteps?.length ?? 0;
  const currentStepIndex = activeWalkthrough?.stepIndex ?? 0;

  useEffect(() => {
    if (!step?.targetSelector) {
      setHighlightRect(null);
      return;
    }

    let rafId = 0;
    let scrolledOnce = false;

    const measure = () => {
      const el = document.querySelector(step.targetSelector!) as HTMLElement | null;
      if (!el) {
        setHighlightRect(null);
        return;
      }
      if (!scrolledOnce) {
        scrolledOnce = true;
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch {
          // ignore smooth scroll unavailability
        }
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setHighlightRect(null);
        return;
      }
      setHighlightRect({
        top: Math.max(4, rect.top - 6),
        left: Math.max(4, rect.left - 6),
        width: rect.width + 12,
        height: rect.height + 12,
      });
    };

    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    };

    const timer = window.setTimeout(measure, 160);
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [step?.targetSelector, step?.id]);

  if (!activeWalkthrough || !step) {
    return null;
  }

  const isLastStep = currentStepIndex >= totalSteps - 1;
  const stepTitle = pickLocalizedText(step.title, lang);
  const stepDesc = pickLocalizedText(step.description, lang);
  const stepPrefix =
    lang === 'bn'
      ? `ধাপ ${currentStepIndex + 1} / ${totalSteps}`
      : lang === 'ar'
        ? `الخطوة ${currentStepIndex + 1} من ${totalSteps}`
        : `Step ${currentStepIndex + 1} of ${totalSteps}`;
  const finishLabel =
    lang === 'bn' ? 'বুঝেছি · শেষ করুন' : lang === 'ar' ? 'تم · إنهاء' : 'Got It';
  const nextLabel =
    lang === 'bn' ? 'পরবর্তী ধাপ' : lang === 'ar' ? 'الخطوة التالية' : 'Next Step';
  const closeLabel =
    lang === 'bn' ? 'গাইড বন্ধ করুন' : lang === 'ar' ? 'إغلاق الدليل' : 'Close guide';

  return (
    <>
      {/* Non-blocking glowing spotlight ring around target UI control */}
      {highlightRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-2xl ring-2 ring-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.22),0_0_28px_rgba(14,165,233,0.45)] transition-all duration-200"
          style={{
            top: `${highlightRect.top}px`,
            left: `${highlightRect.left}px`,
            width: `${highlightRect.width}px`,
            height: `${highlightRect.height}px`,
          }}
        />
      )}

      {/* Floating Guide Card (respects bottom nav safe-area) */}
      <aside
        role="region"
        aria-label="Feature walkthrough"
        data-testid="feature-walkthrough-banner"
        className="fixed z-50 bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] lg:bottom-6 inset-x-3 sm:inset-x-auto sm:end-6 sm:w-[410px] rounded-2xl border border-emerald-400/55 dark:border-cyan-400/35 bg-white/95 dark:bg-[#091B36]/96 backdrop-blur-xl shadow-[0_22px_50px_-14px_rgba(6,78,59,0.45)] p-4 text-[#0C1E38] dark:text-[#F0F7FF]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Compass className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {stepPrefix} · {pickLocalizedText(activeWalkthrough.announcement.title, lang)}
              </p>
              <h3 className="text-sm font-bold leading-snug mt-0.5">{stepTitle}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={finishWalkthrough}
            aria-label={closeLabel}
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5C7896] dark:text-[#98B4D4] hover:bg-sky-500/10 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#425E7D] dark:text-[#A3BFE0]">
          {stepDesc}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          {step.actionRoute && step.actionLabel ? (
            <button
              type="button"
              onClick={() => {
                navigateAnnouncementRoute(step.actionRoute!);
                finishWalkthrough();
              }}
              className="min-h-[40px] px-3.5 rounded-xl border border-sky-300/70 dark:border-sky-400/30 bg-sky-50 dark:bg-[#10264A] text-xs font-semibold text-sky-800 dark:text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{pickLocalizedText(step.actionLabel, lang)}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          ) : (
            <span className="text-[11px] font-medium text-[#5C7896] dark:text-[#86A4C4]">
              Noor AI v{activeWalkthrough.announcement.version}
            </span>
          )}

          <button
            type="button"
            data-testid="walkthrough-next-finish-btn"
            onClick={() => {
              if (isLastStep) {
                finishWalkthrough();
              } else {
                advanceWalkthroughStep();
              }
            }}
            className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isLastStep ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{finishLabel}</span>
              </>
            ) : (
              <>
                <span>{nextLabel}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

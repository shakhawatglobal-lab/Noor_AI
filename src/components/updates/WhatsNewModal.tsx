import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  CATEGORY_LABELS,
  pickLocalizedText,
} from '../../data/appUpdates';
import { NOTIFICATION_ONBOARDING_DISMISSED_KEY } from '../notifications/NotificationOnboardingModal';
import { resolvePublicAsset } from '../../utils/assetUrl';

function isNotificationOnboardingPotentiallyOpen(): boolean {
  if (typeof window === 'undefined') return false;
  if (
    document.querySelector('[aria-labelledby="noor-notification-onboarding-title"]') !==
    null
  ) {
    return true;
  }
  return false;
}

function isOtherDialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.querySelector('[role="dialog"]:not([data-whats-new-modal="true"])') !== null
  );
}

export function WhatsNewModal() {
  const {
    preferences,
    loadingState,
    activeTab,
    adhanPlayerState,
    notificationPermission,
    pendingPopupAnnouncement,
    activeWalkthrough,
    exploreWhatsNewAnnouncement,
    skipWhatsNewAnnouncement,
    deferWhatsNewAnnouncement,
  } = useNoor();

  const [readyToPresent, setReadyToPresent] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const lang = preferences.language ?? 'en';
  const isAudioBusy =
    adhanPlayerState.status === 'playing' || adhanPlayerState.status === 'loading';
  const isReadingActive = activeTab === 'quran';

  // Wait calmly so we never collide with SplashScreen, NotificationOnboardingModal,
  // active Quran reading, active walkthroughs, or live Adhan playback.
  useEffect(() => {
    if (
      loadingState ||
      !pendingPopupAnnouncement ||
      activeWalkthrough ||
      isAudioBusy ||
      isReadingActive
    ) {
      setReadyToPresent(false);
      return;
    }

    let onboardingDismissed = false;
    try {
      onboardingDismissed =
        window.localStorage.getItem(NOTIFICATION_ONBOARDING_DISMISSED_KEY) === '1' ||
        notificationPermission === 'granted';
    } catch {
      onboardingDismissed = notificationPermission === 'granted';
    }

    const evaluateEligibility = () => {
      if (isNotificationOnboardingPotentiallyOpen() || isOtherDialogOpen()) {
        setReadyToPresent(false);
        return;
      }
      // If NotificationOnboardingModal has not been dismissed yet and permission isn't granted,
      // wait slightly longer so NotificationOnboarding mounts cleanly first if eligible.
      setReadyToPresent(true);
    };

    const delayMs = onboardingDismissed ? 1050 : 2100;
    const timer = window.setTimeout(evaluateEligibility, delayMs);
    const interval = window.setInterval(() => {
      if (isNotificationOnboardingPotentiallyOpen() || isOtherDialogOpen()) {
        setReadyToPresent(false);
      } else {
        setReadyToPresent(true);
      }
    }, 900);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [
    loadingState,
    pendingPopupAnnouncement,
    activeWalkthrough,
    isAudioBusy,
    isReadingActive,
    notificationPermission,
  ]);

  useEffect(() => {
    setImageFailed(false);
  }, [pendingPopupAnnouncement?.id]);

  const shouldShow =
    readyToPresent &&
    Boolean(pendingPopupAnnouncement) &&
    !loadingState &&
    !activeWalkthrough &&
    !isAudioBusy &&
    !isReadingActive;

  useEffect(() => {
    if (!shouldShow || !pendingPopupAnnouncement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void deferWhatsNewAnnouncement(pendingPopupAnnouncement.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shouldShow, pendingPopupAnnouncement, deferWhatsNewAnnouncement]);

  // Prevent background page scroll on mobile while modal is open
  useEffect(() => {
    if (!shouldShow || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [shouldShow]);

  if (!shouldShow || !pendingPopupAnnouncement || typeof document === 'undefined') {
    return null;
  }

  const announcement = pendingPopupAnnouncement;
  const title = pickLocalizedText(announcement.title, lang);
  const description = pickLocalizedText(announcement.description, lang);
  const highlights = announcement.highlights[lang] ?? announcement.highlights.en;
  const categoryLabel = pickLocalizedText(
    CATEGORY_LABELS[announcement.category],
    lang
  );
  const targetLabel = pickLocalizedText(announcement.targetLabel, lang);

  const modalHeading =
    lang === 'bn'
      ? 'নূর এআই-তে নতুন যা এসেছে'
      : lang === 'ar'
        ? 'ما الجديد في نور AI'
        : "What's New in Noor AI";
  const newLabel = lang === 'bn' ? 'নতুন আপডেট' : lang === 'ar' ? 'جديد' : 'New Release';
  const exploreLabel =
    lang === 'bn'
      ? 'ফিচার দেখুন'
      : lang === 'ar'
        ? 'استكشف الميزة'
        : 'Explore Feature';
  const laterLabel =
    lang === 'bn' ? 'পরে দেখবো' : lang === 'ar' ? 'ربما لاحقاً' : 'Maybe Later';
  const skipLabel = lang === 'bn' ? 'এড়িয়ে যান' : lang === 'ar' ? 'تخطي' : 'Skip';

  const isPremium3D = preferences.appTheme === 'premium-3d';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="noor-whats-new-modal-title"
      data-whats-new-modal="true"
      data-announcement-id={announcement.id}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#041023]/68 backdrop-blur-md noor-whats-new-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          void deferWhatsNewAnnouncement(announcement.id);
        }
      }}
    >
      <div
        className={`relative flex flex-col w-full max-w-lg rounded-[26px] overflow-hidden border transition-transform duration-200 noor-whats-new-dialog ${
          isPremium3D
            ? 'border-white/75 dark:border-cyan-400/30 bg-white/95 dark:bg-[#081A36]/96 shadow-[0_32px_70px_-18px_rgba(2,132,199,0.55),inset_0_1px_0_rgba(255,255,255,0.9)]'
            : 'border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09172E] shadow-2xl shadow-sky-950/35'
        }`}
      >
        {/* Pinned Top Modal Header */}
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#064E4B] via-[#0B5D7A] to-[#11428F] px-4 py-3.5 sm:px-5 sm:py-4 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-cyan-300/25 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-emerald-400/20 blur-2xl"
          />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-sky-500 p-1.5 shadow-[0_8px_20px_-6px_rgba(20,184,166,0.75)] border border-white/40 flex items-center justify-center shrink-0">
                <img
                  src={resolvePublicAsset('icon.svg')}
                  alt=""
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-cyan-200/95 tracking-wide truncate">
                  {modalHeading}
                </p>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-white/85 mt-0.5 tabular-nums">
                  <span className="font-semibold text-emerald-200">{newLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>v{announcement.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>{categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{announcement.releaseDate}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void deferWhatsNewAnnouncement(announcement.id)}
              aria-label={laterLabel}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Internally Scrollable Announcement Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y p-4 sm:p-5 space-y-3.5">
          {announcement.image && !imageFailed && (
            <div className="relative h-32 sm:h-40 w-full rounded-2xl overflow-hidden border border-sky-200/70 dark:border-cyan-400/20 bg-[#07264B]/80 shrink-0">
              <img
                src={resolvePublicAsset(announcement.image)}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061A38]/85 via-[#061A38]/20 to-transparent" />
              <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2 text-[11px] font-medium text-cyan-100">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{targetLabel}</span>
                </span>
                <span className="tabular-nums opacity-90 shrink-0">
                  Noor AI v{announcement.version}
                </span>
              </div>
            </div>
          )}

          {(!announcement.image || imageFailed) && (
            <div className="rounded-2xl border border-sky-200/80 dark:border-cyan-400/20 bg-sky-50/80 dark:bg-[#0D2140] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-sky-900 dark:text-cyan-100">
              <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
              <span className="truncate font-medium">{targetLabel}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <h2
              id="noor-whats-new-modal-title"
              className="font-display text-lg sm:text-xl font-bold leading-snug text-[#0C1E38] dark:text-[#F0F7FF] text-balance"
            >
              {title}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-[#425E7D] dark:text-[#A3BFE0]">
              {description}
            </p>
          </div>

          {highlights.length > 0 && (
            <ul className="space-y-2 pt-0.5">
              {highlights.map((bullet, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E3B5A] dark:text-[#DCEBFF]"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Sticky/Pinned Action Footer inside Popup */}
        <div className="shrink-0 border-t border-sky-200/70 dark:border-sky-400/20 bg-white/95 dark:bg-[#09172E]/95 px-4 py-3.5 sm:px-5 sm:py-4 space-y-2">
          <button
            type="button"
            data-testid="whats-new-explore-btn"
            onClick={() =>
              void exploreWhatsNewAnnouncement(announcement, { fromPopup: true })
            }
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-600 hover:brightness-105 text-white text-sm font-bold px-5 py-2.5 shadow-[0_12px_26px_-10px_rgba(13,148,136,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{exploreLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" />
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="whats-new-later-btn"
              onClick={() => void deferWhatsNewAnnouncement(announcement.id)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-sky-400/25 bg-sky-50/75 dark:bg-[#0E203D] hover:bg-sky-100/80 dark:hover:bg-[#142B50] text-[#18385C] dark:text-[#D5E7FA] text-xs sm:text-sm font-semibold px-3 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 text-sky-600 dark:text-cyan-300 shrink-0" />
              <span>{laterLabel}</span>
            </button>

            <button
              type="button"
              data-testid="whats-new-skip-btn"
              onClick={() => void skipWhatsNewAnnouncement(announcement.id)}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0A172E] hover:bg-slate-50 dark:hover:bg-[#102240] text-[#496584] dark:text-[#98B4D4] text-xs sm:text-sm font-semibold px-3 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{skipLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}


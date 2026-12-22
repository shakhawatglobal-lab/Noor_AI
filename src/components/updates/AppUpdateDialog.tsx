import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Clock,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  checkForAndroidPlayUpdate,
  choosePreferredUpdateMode,
  completeDownloadedFlexibleUpdate,
  dismissUpdatePrompt,
  isAndroidNativeApp,
  isVersionDismissedOrSnoozed,
  openPlayStoreListing,
  readUpdateStorageState,
  shouldSuppressUpdatePrompt,
  startAndroidUpdate,
  subscribePlayUpdateState,
  type PlayStoreUpdateInfo,
  type PlayUpdateStateEventDetail,
} from '../../services/androidAppUpdate';
import { resolvePublicAsset } from '../../utils/assetUrl';

function isAnotherDialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.querySelector('[role="dialog"]:not([data-app-update-modal="true"])') !== null
  );
}

interface DialogCopy {
  badge: string;
  titleAvailable: string;
  titleDownloaded: string;
  bodyAvailable: string;
  bodyDownloaded: string;
  safeNote: string;
  currentLabel: string;
  newBuildLabel: string;
  updateNow: string;
  restartNow: string;
  openStore: string;
  later: string;
  downloading: string;
  cancelledMsg: string;
  storeUnavailableMsg: string;
  offlineMsg: string;
}

function getDialogCopy(lang: string): DialogCopy {
  if (lang === 'bn') {
    return {
      badge: 'গুগল প্লে আপডেট',
      titleAvailable: 'QALB আপডেট পাওয়া গেছে',
      titleDownloaded: 'আপডেট ইনস্টল করার জন্য প্রস্তুত',
      bodyAvailable:
        'Google Play-তে QALB-এর একটি নতুন সংস্করণ এসেছে। আরও ভালো অভিজ্ঞতা ও নিরাপত্তার জন্য আপডেট করুন।',
      bodyDownloaded:
        'নতুন সংস্করণটি ডাউনলোড হয়ে গেছে। আপডেট সম্পন্ন করতে আপনার সুবিধামতো অ্যাপটি রিস্টার্ট করুন।',
      safeNote:
        'আপনার কুরআন অগ্রগতি, বুকমার্ক, তাসবিহ ইতিহাস, সেটিংস ও অ্যাকাউন্ট সম্পূর্ণ নিরাপদ থাকবে।',
      currentLabel: 'বর্তমান সংস্করণ',
      newBuildLabel: 'নতুন বিল্ড',
      updateNow: 'এখনই আপডেট করুন',
      restartNow: 'আপডেট সম্পন্ন করতে রিস্টার্ট করুন',
      openStore: 'Google Play খুলুন',
      later: 'পরে',
      downloading: 'আপডেট ডাউনলোড হচ্ছে...',
      cancelledMsg: 'আপডেট বাতিল করা হয়েছে। আপনি পরে আবার চেষ্টা করতে পারেন।',
      storeUnavailableMsg:
        'এই ডিভাইসে সরাসরি ইন-অ্যাপ আপডেট পাওয়া যায়নি। Google Play স্টোর থেকে আপডেট করার চেষ্টা করুন।',
      offlineMsg: 'আপডেট ডাউনলোড করতে ইন্টারনেট সংযোগ প্রয়োজন।',
    };
  }
  if (lang === 'ar') {
    return {
      badge: 'تحديث Google Play',
      titleAvailable: 'يتوفر تحديث لتطبيق QALB',
      titleDownloaded: 'التحديث جاهز للتثبيت',
      bodyAvailable:
        'يتوفر إصدار جديد من تطبيق QALB على Google Play مع تحسينات وإصلاحات مهمة.',
      bodyDownloaded:
        'تم تنزيل الإصدار الجديد بنجاح. أعد تشغيل التطبيق لإكمال التحديث عندما تكون جاهزاً.',
      safeNote:
        'سيبقى تقدمك في القرآن والعلامات المرجعية وسجل التسبيح والإعدادات وحسابك محفوظة بالكامل.',
      currentLabel: 'الإصدار الحالي',
      newBuildLabel: 'الإصدار الجديد',
      updateNow: 'التحديث الآن',
      restartNow: 'إعادة التشغيل للتحديث',
      openStore: 'فتح Google Play',
      later: 'لاحقاً',
      downloading: 'جارٍ تنزيل التحديث...',
      cancelledMsg: 'تم إلغاء التحديث. يمكنك المحاولة مرة أخرى لاحقاً.',
      storeUnavailableMsg:
        'تعذر بدء التحديث داخل التطبيق. يمكنك التحديث مباشرة من Google Play.',
      offlineMsg: 'يلزم الاتصال بالإنترنت لتنزيل التحديث.',
    };
  }
  return {
    badge: 'Google Play Update',
    titleAvailable: 'QALB Update Available',
    titleDownloaded: 'Update Ready to Install',
    bodyAvailable:
      'A newer version of QALB is available on Google Play with the latest improvements and fixes.',
    bodyDownloaded:
      'The new version has finished downloading. Restart QALB whenever you are ready to apply it.',
    safeNote:
      'Your Quran progress, bookmarks, Tasbih history, preferences, and account remain completely safe.',
    currentLabel: 'Installed',
    newBuildLabel: 'New build',
    updateNow: 'Update Now',
    restartNow: 'Restart to Update',
    openStore: 'Open Google Play',
    later: 'Later',
    downloading: 'Downloading update...',
    cancelledMsg: 'Update cancelled. You can update whenever you are ready.',
    storeUnavailableMsg:
      'In-app update is unavailable on this device. You can update directly from Google Play.',
    offlineMsg: 'Connect to the internet to download this update.',
  };
}

export function AppUpdateDialog() {
  const {
    preferences,
    loadingState,
    activeTab,
    activeTool,
    adhanPlayerState,
    activeWalkthrough,
  } = useNoor();

  const [updateInfo, setUpdateInfo] = useState<PlayStoreUpdateInfo | null>(null);
  const [downloadState, setDownloadState] = useState<PlayUpdateStateEventDetail | null>(null);
  const [readyToPresent, setReadyToPresent] = useState(false);
  const [isActionPending, setIsActionPending] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'info' | 'warning';
    message: string;
    showStoreFallback?: boolean;
  } | null>(null);
  const [sessionDismissedCode, setSessionDismissedCode] = useState<number | null>(null);
  const checkInFlightRef = useRef(false);

  const isNativeAndroid = isAndroidNativeApp();
  const lang = preferences.language ?? 'en';
  const copy = getDialogCopy(lang);
  const isAudioBusy =
    adhanPlayerState.status === 'playing' || adhanPlayerState.status === 'loading';

  const runCheck = useCallback(async () => {
    if (!isNativeAndroid || checkInFlightRef.current) return;
    checkInFlightRef.current = true;
    try {
      const info = await checkForAndroidPlayUpdate();
      if (info.downloaded || info.inProgress || info.available) {
        setUpdateInfo(info);
        setFeedback(null);
      }
    } finally {
      checkInFlightRef.current = false;
    }
  }, [isNativeAndroid]);

  // Check once on app launch after initial loading completes, and on foreground resume
  // (service enforces a 24h cooldown so checks never spam the user or Play Store).
  useEffect(() => {
    if (!isNativeAndroid || loadingState) return;
    const launchTimer = window.setTimeout(() => {
      void runCheck();
    }, 3200);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runCheck();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(launchTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isNativeAndroid, loadingState, runCheck]);

  // Listen to native Flexible download progress / cancellation / downloaded events.
  useEffect(() => {
    if (!isNativeAndroid) return;
    return subscribePlayUpdateState((detail) => {
      setDownloadState(detail);
      if (detail.downloaded) {
        setUpdateInfo((prev) =>
          prev ? { ...prev, downloaded: true, inProgress: false } : prev
        );
        setFeedback(null);
        setIsActionPending(false);
        setSessionDismissedCode(null);
      } else if (detail.cancelled) {
        setIsActionPending(false);
        setFeedback({ kind: 'info', message: copy.cancelledMsg });
      } else if (detail.failed) {
        setIsActionPending(false);
        setFeedback({
          kind: 'warning',
          message: copy.storeUnavailableMsg,
          showStoreFallback: true,
        });
      }
    });
  }, [isNativeAndroid, copy.cancelledMsg, copy.storeUnavailableMsg]);

  const candidateVersionCode = updateInfo?.availableVersionCode ?? null;
  const isDownloaded = Boolean(updateInfo?.downloaded || downloadState?.downloaded);

  // Calmly wait so we never interrupt worship sessions, Quran reading, prayer times,
  // active Tasbih, live Adhan audio, walkthroughs, or other dialogs.
  useEffect(() => {
    if (!isNativeAndroid || !updateInfo) {
      setReadyToPresent(false);
      return;
    }

    const eligibleByState =
      isDownloaded ||
      ((updateInfo.available || updateInfo.inProgress) &&
        candidateVersionCode !== null &&
        sessionDismissedCode !== candidateVersionCode &&
        !isVersionDismissedOrSnoozed(readUpdateStorageState(), candidateVersionCode));

    if (!eligibleByState) {
      setReadyToPresent(false);
      return;
    }

    const evaluate = () => {
      const suppressed = shouldSuppressUpdatePrompt({
        loadingState,
        activeWalkthrough: Boolean(activeWalkthrough),
        isAudioBusy,
        activeTab,
        activeTool,
        otherDialogOpen: isAnotherDialogOpen(),
      });
      setReadyToPresent(!suppressed);
    };

    const initialTimer = window.setTimeout(evaluate, 1100);
    const pollTimer = window.setInterval(evaluate, 1200);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(pollTimer);
    };
  }, [
    isNativeAndroid,
    updateInfo,
    isDownloaded,
    candidateVersionCode,
    sessionDismissedCode,
    loadingState,
    activeWalkthrough,
    isAudioBusy,
    activeTab,
    activeTool,
  ]);

  const handleDismissLater = useCallback(() => {
    if (candidateVersionCode !== null) {
      dismissUpdatePrompt(candidateVersionCode);
      setSessionDismissedCode(candidateVersionCode);
    } else if (updateInfo?.currentVersionCode) {
      setSessionDismissedCode(updateInfo.currentVersionCode);
    }
    setFeedback(null);
    setReadyToPresent(false);
  }, [candidateVersionCode, updateInfo]);

  const handleOpenStore = useCallback(async () => {
    setIsActionPending(true);
    try {
      const result = await openPlayStoreListing();
      if (!result.ok) {
        setFeedback({
          kind: 'warning',
          message: copy.storeUnavailableMsg,
        });
      }
    } finally {
      setIsActionPending(false);
    }
  }, [copy.storeUnavailableMsg]);

  const handlePrimaryAction = useCallback(async () => {
    if (!updateInfo) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setFeedback({ kind: 'warning', message: copy.offlineMsg });
      return;
    }

    setIsActionPending(true);
    setFeedback(null);
    try {
      if (isDownloaded) {
        const res = await completeDownloadedFlexibleUpdate();
        if (!res.completed) {
          setFeedback({
            kind: 'warning',
            message: copy.storeUnavailableMsg,
            showStoreFallback: true,
          });
        }
        return;
      }

      const preferredMode = choosePreferredUpdateMode(updateInfo);
      const startRes = await startAndroidUpdate(preferredMode);
      if (startRes.started) {
        return;
      }
      if (startRes.cancelled) {
        setFeedback({ kind: 'info', message: copy.cancelledMsg });
        return;
      }
      if (startRes.fallbackToStore) {
        const storeRes = await openPlayStoreListing();
        if (!storeRes.ok) {
          setFeedback({
            kind: 'warning',
            message: copy.storeUnavailableMsg,
          });
        } else {
          setFeedback({
            kind: 'info',
            message: copy.storeUnavailableMsg,
            showStoreFallback: true,
          });
        }
      } else {
        setFeedback({
          kind: 'warning',
          message: copy.storeUnavailableMsg,
          showStoreFallback: true,
        });
      }
    } finally {
      setIsActionPending(false);
    }
  }, [
    updateInfo,
    isDownloaded,
    copy.offlineMsg,
    copy.cancelledMsg,
    copy.storeUnavailableMsg,
  ]);

  const shouldShow = isNativeAndroid && readyToPresent && Boolean(updateInfo);

  useEffect(() => {
    if (!shouldShow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismissLater();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shouldShow, handleDismissLater]);

  useEffect(() => {
    if (!shouldShow || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [shouldShow]);

  if (!shouldShow || !updateInfo || typeof document === 'undefined') {
    return null;
  }

  const isDownloading = downloadState?.status === 'downloading';
  const progressPercent =
    isDownloading &&
    downloadState?.totalBytesToDownload &&
    downloadState.totalBytesToDownload > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((downloadState.bytesDownloaded ?? 0) /
                downloadState.totalBytesToDownload) *
                100
            )
          )
        )
      : null;

  const isPremium3D = preferences.appTheme === 'premium-3d';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qalb-app-update-title"
      data-app-update-modal="true"
      className="fixed inset-0 z-[92] flex items-center justify-center bg-[#061830]/68 backdrop-blur-md p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismissLater();
        }
      }}
    >
      <div
        className={`relative flex flex-col w-full max-w-md rounded-[26px] overflow-hidden border transition-transform duration-200 ${
          isPremium3D
            ? 'border-[#D99B2B]/45 dark:border-amber-300/30 bg-[#FDFBF7] dark:bg-[#081A36] shadow-[0_32px_72px_-18px_rgba(9,43,103,0.55),inset_0_1px_0_rgba(255,255,255,0.95)]'
            : 'border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09172E] shadow-2xl shadow-[#092B67]/35'
        }`}
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-[#092B67] via-[#0B6878] to-[#0D9488] px-5 py-4 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-8 h-32 w-32 rounded-full bg-amber-300/20 blur-2xl"
          />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-11 w-11 rounded-2xl bg-[#FDFBF7] p-0.5 border border-[#D99B2B]/55 shadow-md flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={resolvePublicAsset('qalb-logo.jpg')}
                  alt="QALB"
                  className="h-full w-full object-cover rounded-[12px]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider uppercase text-amber-200/95">
                  {copy.badge}
                </p>
                <h2
                  id="qalb-app-update-title"
                  className="font-display text-lg font-bold leading-snug text-white truncate"
                >
                  {isDownloaded ? copy.titleDownloaded : copy.titleAvailable}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissLater}
              aria-label={copy.later}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-4 space-y-3.5 text-sm">
          <p className="leading-relaxed text-[#1E3B5A] dark:text-[#DCEBFF]">
            {isDownloaded ? copy.bodyDownloaded : copy.bodyAvailable}
          </p>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200/80 dark:border-sky-400/20 bg-slate-50/80 dark:bg-[#0D2140]/80 px-3 py-2">
              <p className="text-[#5C7896] dark:text-[#98B4D4]">{copy.currentLabel}</p>
              <p className="font-semibold text-[#092B67] dark:text-[#F0F7FF] tabular-nums mt-0.5">
                v{updateInfo.currentVersionName || '1.0.0'} ({updateInfo.currentVersionCode})
              </p>
            </div>
            <div className="rounded-xl border border-teal-200/80 dark:border-teal-400/25 bg-teal-50/75 dark:bg-teal-950/35 px-3 py-2">
              <p className="text-[#0B6878] dark:text-teal-200">{copy.newBuildLabel}</p>
              <p className="font-semibold text-[#092B67] dark:text-teal-100 tabular-nums mt-0.5">
                {candidateVersionCode !== null ? `Build ${candidateVersionCode}` : 'Google Play'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-400/20 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2.5 text-xs leading-snug text-emerald-900 dark:text-emerald-100">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>{copy.safeNote}</span>
          </div>

          {isDownloading && (
            <div className="space-y-1.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0D2140] px-3 py-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#0B6878] dark:text-sky-200">
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  {copy.downloading}
                </span>
                {progressPercent !== null && (
                  <span className="tabular-nums">{progressPercent}%</span>
                )}
              </div>
              <div className="h-1.5 w-full rounded-full bg-sky-200/80 dark:bg-sky-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0B6878] to-[#0D9488] transition-all duration-300"
                  style={{ width: `${progressPercent ?? 25}%` }}
                />
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-snug ${
                feedback.kind === 'warning'
                  ? 'border-amber-300/80 dark:border-amber-400/30 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100'
                  : 'border-sky-200/80 dark:border-sky-400/25 bg-sky-50/80 dark:bg-[#0D2140] text-[#1E3B5A] dark:text-[#DCEBFF]'
              }`}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{feedback.message}</span>
            </div>
          )}
        </div>

        <div className="border-t border-sky-200/60 dark:border-sky-400/20 bg-white/95 dark:bg-[#09172E]/95 px-5 py-3.5 space-y-2">
          <button
            type="button"
            disabled={isActionPending || isDownloading}
            onClick={() => void handlePrimaryAction()}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#092B67] via-[#0B6878] to-[#0D9488] hover:brightness-105 disabled:opacity-60 text-white text-sm font-bold px-5 py-2.5 shadow-[0_12px_26px_-10px_rgba(13,148,136,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {isDownloaded ? (
              <RefreshCw className="h-4 w-4 shrink-0" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span>{isDownloaded ? copy.restartNow : copy.updateNow}</span>
          </button>

          <div className={`grid gap-2 ${feedback?.showStoreFallback ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {feedback?.showStoreFallback && (
              <button
                type="button"
                disabled={isActionPending}
                onClick={() => void handleOpenStore()}
                className="min-h-[42px] rounded-xl border border-sky-200 dark:border-sky-400/25 bg-sky-50/75 dark:bg-[#0E203D] hover:bg-sky-100/80 dark:hover:bg-[#142B50] text-[#0B6878] dark:text-cyan-200 text-xs font-semibold px-3 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.openStore}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDismissLater}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/15 bg-white dark:bg-[#0A172E] hover:bg-slate-50 dark:hover:bg-[#102240] text-[#496584] dark:text-[#98B4D4] text-xs font-semibold px-3 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.later}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

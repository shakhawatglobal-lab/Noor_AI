import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Info,
  LayoutGrid,
  MapPin,
  Plus,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  dismissNativeWidgetPromo,
  getNativeWidgetPromoState,
  isAndroidNativeWidgetPlatform,
  markNativeWidgetPromoShown,
  OPEN_WIDGET_PROMO_EVENT,
  requestPinNativePrayerWidget,
  shouldShowWidgetPromoDecision,
  subscribeWidgetPinEvents,
  type PrayerWidgetVariant,
  type WidgetPromoState,
} from '../../services/nativeWidgetBridge';
import { resolvePublicAsset } from '../../utils/assetUrl';

function isAnotherDialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.querySelector('[role="dialog"]:not([data-widget-promo-modal="true"])') !== null
  );
}

interface PromoCopy {
  badge: string;
  title: string;
  subtitle: string;
  sizeLabel: string;
  sizeSmall: string;
  sizeMedium: string;
  sizeLarge: string;
  nextLabel: string;
  countdownSampleLabel: string;
  addWidget: string;
  requesting: string;
  addAnother: string;
  maybeLater: string;
  done: string;
  confirmPromptNote: string;
  alreadyAddedNote: string;
  confirmedAddedNote: string;
  manualFallbackTitle: string;
  manualFallbackBody: string;
  webInfoBody: string;
  savedDataNote: string;
}

function getPromoCopy(lang: string): PromoCopy {
  if (lang === 'bn') {
    return {
      badge: 'হোম স্ক্রিন উইজেট',
      title: 'আপনার নামাজের সময়, সরাসরি হোম স্ক্রিনে',
      subtitle:
        'প্রতিটি নামাজের সাথে যুক্ত থাকুন। QALB না খুলেই আজকের নামাজের সময় এবং পরবর্তী নামাজের কাউন্টডাউন দেখুন।',
      sizeLabel: 'উইজেটের আকার',
      sizeSmall: '২×২',
      sizeMedium: '৪×২',
      sizeLarge: '৪×৪',
      nextLabel: 'পরবর্তী নামাজ',
      countdownSampleLabel: 'লাইভ কাউন্টডাউন',
      addWidget: 'উইজেট যোগ করুন',
      requesting: 'লঞ্চার খোলা হচ্ছে...',
      addAnother: 'আরও একটি আকার যোগ করুন',
      maybeLater: 'পরে দেখব',
      done: 'সম্পন্ন',
      confirmPromptNote:
        'হোম স্ক্রিনে যোগ করতে আপনার ফোনের লঞ্চার পপআপে নিশ্চিত করুন।',
      alreadyAddedNote:
        'QALB Prayer Times উইজেট আপনার হোম স্ক্রিনে যুক্ত আছে। চাইলে আরেকটি আকারও যোগ করতে পারেন।',
      confirmedAddedNote:
        'আলহামদুলিল্লাহ! QALB Prayer Times উইজেট আপনার হোম স্ক্রিনে সফলভাবে যুক্ত হয়েছে।',
      manualFallbackTitle: 'হাতে উইজেট যোগ করার নিয়ম',
      manualFallbackBody:
        'হোম স্ক্রিনে খালি জায়গায় চেপে ধরুন → Widgets → QALB → Prayer Times টেনে হোম স্ক্রিনে রাখুন।',
      webInfoBody:
        'হোম স্ক্রিন উইজেট অ্যান্ড্রয়েড QALB অ্যাপে কাজ করে। অ্যাপ ইনস্টল করলে হোম স্ক্রিনে চেপে ধরে Widgets → QALB থেকে এটি যোগ করা যাবে।',
      savedDataNote:
        'আপনার কুরআন অগ্রগতি, বুকমার্ক, তাসবিহ ও সেটিংস সম্পূর্ণ নিরাপদ থাকবে।',
    };
  }
  if (lang === 'ar') {
    return {
      badge: 'ويدجت الشاشة الرئيسية',
      title: 'أوقات صلاتك، مباشرة على الشاشة الرئيسية',
      subtitle:
        'ابقَ على تواصل مع كل صلاة. شاهد مواقيت اليوم والعد التنازلي للصلاة القادمة دون فتح QALB.',
      sizeLabel: 'حجم الويدجت',
      sizeSmall: '2×2',
      sizeMedium: '4×2',
      sizeLarge: '4×4',
      nextLabel: 'الصلاة القادمة',
      countdownSampleLabel: 'عد تنازلي مباشر',
      addWidget: 'إضافة الويدجت',
      requesting: 'جارٍ طلب التأكيد...',
      addAnother: 'إضافة حجم آخر',
      maybeLater: 'ربما لاحقاً',
      done: 'تم',
      confirmPromptNote:
        'يرجى التأكيد من نافذة مشغل الشاشة الرئيسية لإضافة الويدجت.',
      alreadyAddedNote:
        'ويدجت مواقيت الصلاة مضاف بالفعل إلى شاشتك الرئيسية. يمكنك إضافة حجم آخر في أي وقت.',
      confirmedAddedNote:
        'تمت إضافة ويدجت مواقيت الصلاة من QALB إلى شاشتك الرئيسية بنجاح.',
      manualFallbackTitle: 'طريقة الإضافة يدوياً',
      manualFallbackBody:
        'اضغط مطولاً على الشاشة الرئيسية → Widgets → QALB → اسحب مواقيت الصلاة إلى الشاشة.',
      webInfoBody:
        'يتوفر ويدجت الشاشة الرئيسية داخل تطبيق QALB على أندرويد. بعد التثبيت يمكنك إضافته من قائمة الويدجت.',
      savedDataNote:
        'تبقى قراءتك للقرآن وعلاماتك المرجعية وسجل التسبيح وإعداداتك محفوظة بالكامل.',
    };
  }
  return {
    badge: 'Home Screen Widget',
    title: 'Your Prayer Times, Right on Home Screen',
    subtitle:
      'Stay connected to every prayer. See today’s prayer times and the next prayer countdown without opening QALB.',
    sizeLabel: 'Widget size',
    sizeSmall: '2×2',
    sizeMedium: '4×2',
    sizeLarge: '4×4',
    nextLabel: 'Next prayer',
    countdownSampleLabel: 'Live countdown',
    addWidget: 'Add Widget',
    requesting: 'Requesting...',
    addAnother: 'Add Another Size',
    maybeLater: 'Maybe Later',
    done: 'Done',
    confirmPromptNote:
      'Confirm in your launcher prompt to place the widget on your home screen.',
    alreadyAddedNote:
      'The QALB Prayer Times widget is already on your home screen. You can add another size anytime.',
    confirmedAddedNote:
      'QALB Prayer Times widget has been added to your home screen.',
    manualFallbackTitle: 'Add manually from your launcher',
    manualFallbackBody:
      'Long-press your home screen → Widgets → QALB → drag Prayer Times onto your screen.',
    webInfoBody:
      'Home Screen Widgets are available in the QALB Android app. Once installed, you can add them directly from your Android widget picker.',
    savedDataNote:
      'Your Quran progress, bookmarks, Tasbih history, and settings stay completely safe.',
  };
}

type FeedbackState =
  | { kind: 'awaiting_confirm'; text: string }
  | { kind: 'confirmed'; text: string }
  | { kind: 'already_added'; text: string }
  | { kind: 'fallback'; title: string; text: string }
  | null;

export function WidgetPromoModal() {
  const {
    preferences,
    prayerTimes,
    loadingState,
    activeWalkthrough,
    adhanPlayerState,
  } = useNoor();

  const [isOpen, setIsOpen] = useState(false);
  const [openSource, setOpenSource] = useState<'auto' | 'manual'>('auto');
  const [selectedVariant, setSelectedVariant] = useState<PrayerWidgetVariant>('medium');
  const [promoState, setPromoState] = useState<WidgetPromoState | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const autoCheckedRef = useRef(false);
  const markedShownRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);

  const isAndroidNative = isAndroidNativeWidgetPlatform();
  const lang = preferences.language ?? 'en';
  const copy = getPromoCopy(lang);
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const isAudioBusy =
    adhanPlayerState.status === 'playing' || adhanPlayerState.status === 'loading';

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  // Re-open anytime from Settings via custom event
  useEffect(() => {
    const onManualOpen = () => {
      void (async () => {
        const state = await getNativeWidgetPromoState();
        setPromoState(state);
        setOpenSource('manual');
        if (!isAndroidNative) {
          setFeedback({
            kind: 'fallback',
            title: copy.manualFallbackTitle,
            text: copy.webInfoBody,
          });
        } else if (state?.hasWidget) {
          setFeedback({
            kind: 'already_added',
            text: copy.alreadyAddedNote,
          });
        } else if (state && !state.isPinSupported) {
          setFeedback({
            kind: 'fallback',
            title: copy.manualFallbackTitle,
            text: copy.manualFallbackBody,
          });
        } else {
          setFeedback(null);
        }
        setIsOpen(true);
      })();
    };

    window.addEventListener(OPEN_WIDGET_PROMO_EVENT, onManualOpen);
    return () => {
      window.removeEventListener(OPEN_WIDGET_PROMO_EVENT, onManualOpen);
    };
  }, [
    isAndroidNative,
    copy.manualFallbackTitle,
    copy.manualFallbackBody,
    copy.webInfoBody,
    copy.alreadyAddedNote,
  ]);

  // Listen for confirmed Android pin callback or resume widget detection
  useEffect(() => {
    if (!isAndroidNative) return;
    return subscribeWidgetPinEvents({
      onPinned: () => {
        setIsRequesting(false);
        setPromoState((prev) =>
          prev
            ? { ...prev, hasWidget: true, addedFlag: true, shouldShowPromo: false }
            : prev
        );
        setFeedback({
          kind: 'confirmed',
          text: copy.confirmedAddedNote,
        });
      },
      onStatusChanged: ({ hasWidget }) => {
        if (!hasWidget) return;
        setPromoState((prev) =>
          prev
            ? { ...prev, hasWidget: true, addedFlag: true, shouldShowPromo: false }
            : prev
        );
        setFeedback((prev) => {
          if (prev?.kind === 'awaiting_confirm') {
            return { kind: 'confirmed', text: copy.confirmedAddedNote };
          }
          return prev;
        });
      },
    });
  }, [isAndroidNative, copy.confirmedAddedNote]);

  // One-time automatic launch check on native Android after splash & other dialogs settle
  useEffect(() => {
    if (!isAndroidNative || loadingState || autoCheckedRef.current) return;

    const attemptAutoOpen = async (attemptsLeft: number) => {
      if (autoCheckedRef.current) return;

      // Never interrupt active walkthrough, live Adhan audio, or mandatory/onboarding dialogs
      if (activeWalkthrough || isAudioBusy || isAnotherDialogOpen()) {
        if (attemptsLeft > 0) {
          retryTimerRef.current = window.setTimeout(() => {
            void attemptAutoOpen(attemptsLeft - 1);
          }, 2500);
        }
        return;
      }

      const state = await getNativeWidgetPromoState();
      if (!state) return;

      setPromoState(state);
      const decision = shouldShowWidgetPromoDecision({
        platform: state.isAndroid ? 'android' : 'web',
        installedVersionCode: state.installedVersionCode,
        lastShownVersionCode: state.lastShownVersionCode,
        lastDismissedVersionCode: state.lastDismissedVersionCode,
        hasWidget: state.hasWidget,
        addedFlag: state.addedFlag,
      });

      autoCheckedRef.current = true;
      if (!decision.shouldShow) return;

      setOpenSource('auto');
      setFeedback(
        state.isPinSupported
          ? null
          : {
              kind: 'fallback',
              title: copy.manualFallbackTitle,
              text: copy.manualFallbackBody,
            }
      );
      setIsOpen(true);
      if (!markedShownRef.current) {
        markedShownRef.current = true;
        void markNativeWidgetPromoShown();
      }
    };

    // Wait 2.6s so AppUpdateDialog (1.2s) always takes precedence when an update is required
    retryTimerRef.current = window.setTimeout(() => {
      void attemptAutoOpen(12);
    }, 2600);

    return clearRetryTimer;
  }, [
    isAndroidNative,
    loadingState,
    activeWalkthrough,
    isAudioBusy,
    copy.manualFallbackTitle,
    copy.manualFallbackBody,
    clearRetryTimer,
  ]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setIsRequesting(false);
    if (openSource === 'auto' && isAndroidNative && feedback?.kind !== 'confirmed') {
      void dismissNativeWidgetPromo();
    }
  }, [openSource, isAndroidNative, feedback?.kind]);

  const handleAddWidget = useCallback(async () => {
    if (isRequesting) return;

    if (!isAndroidNative) {
      setFeedback({
        kind: 'fallback',
        title: copy.manualFallbackTitle,
        text: copy.webInfoBody,
      });
      return;
    }

    setIsRequesting(true);
    try {
      const res = await requestPinNativePrayerWidget(selectedVariant);
      if (res.requested) {
        // Honest status: Android launcher still requires user confirmation
        setFeedback({
          kind: 'awaiting_confirm',
          text: copy.confirmPromptNote,
        });
      } else {
        setFeedback({
          kind: 'fallback',
          title: copy.manualFallbackTitle,
          text: copy.manualFallbackBody,
        });
      }
    } finally {
      setIsRequesting(false);
    }
  }, [
    isRequesting,
    isAndroidNative,
    selectedVariant,
    copy.manualFallbackTitle,
    copy.manualFallbackBody,
    copy.webInfoBody,
    copy.confirmPromptNote,
  ]);

  // Intercept Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  // Intercept Android hardware/gesture Back button
  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      handleClose();
    };
    window.addEventListener('qalb:back', onBack);
    return () => window.removeEventListener('qalb:back', onBack);
  }, [isOpen, handleClose]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const previewData = useMemo(() => {
    const city = preferences.location.city || 'QALB';
    const next = prayerTimes?.nextPrayer;
    const obligatory = (prayerTimes?.prayers ?? []).filter((p) => p.key !== 'sunrise');
    let countdown = '--:--';
    if (next?.timeIso) {
      const diffMs = Math.max(0, new Date(next.timeIso).getTime() - Date.now());
      if (Number.isFinite(diffMs)) {
        const totalMinutes = Math.floor(diffMs / 60000);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        countdown = `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
      }
    }
    const resolveName = (p: { name: string; nameArabic: string; nameBengali: string }) =>
      lang === 'bn' ? p.nameBengali || p.name : lang === 'ar' ? p.nameArabic || p.name : p.name;

    const fallbackRows = [
      { key: 'fajr', name: 'Fajr', nameArabic: 'الفجر', nameBengali: 'ফজর', formattedTime: '--:--' },
      { key: 'dhuhr', name: 'Dhuhr', nameArabic: 'الظهر', nameBengali: 'যোহর', formattedTime: '--:--' },
      { key: 'asr', name: 'Asr', nameArabic: 'العصر', nameBengali: 'আসর', formattedTime: '--:--' },
      { key: 'maghrib', name: 'Maghrib', nameArabic: 'المغرب', nameBengali: 'মাগরিব', formattedTime: '--:--' },
      { key: 'isha', name: 'Isha', nameArabic: 'العشاء', nameBengali: 'ইশা', formattedTime: '--:--' },
    ];
    const rows =
      obligatory.length > 0
        ? obligatory.slice(0, 5).map((p) => ({
            key: p.key,
            name: resolveName(p),
            formattedTime: p.formattedTime,
            isNext: next?.key === p.key,
          }))
        : fallbackRows.map((p, idx) => ({
            key: p.key,
            name: resolveName(p),
            formattedTime: p.formattedTime,
            isNext: idx === 1,
          }));

    return {
      city,
      dateLabel: prayerTimes?.locationDateFormatted || '',
      nextName: next ? resolveName(next) : copy.nextLabel,
      nextTime: next?.formattedTime || '--:--',
      countdown,
      rows,
    };
  }, [preferences.location.city, prayerTimes, copy.nextLabel, lang]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const isConfirmed = feedback?.kind === 'confirmed';
  const showFallbackOnly =
    feedback?.kind === 'fallback' && (!isAndroidNative || promoState?.isPinSupported === false);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qalb-widget-promo-title"
      data-widget-promo-modal="true"
      className="fixed inset-0 z-[88] flex items-center justify-center bg-[#061830]/72 backdrop-blur-md p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className={`relative flex flex-col w-full max-w-md rounded-[26px] overflow-hidden border transition-transform duration-200 ${
          isPremium3D
            ? 'border-[#D99B2B]/45 dark:border-amber-300/30 bg-[#FDFBF7] dark:bg-[#081A36] shadow-[0_32px_72px_-18px_rgba(9,43,103,0.58),inset_0_1px_0_rgba(255,255,255,0.95)]'
            : 'border-teal-300/55 dark:border-teal-400/25 bg-white dark:bg-[#09172E] shadow-2xl shadow-[#092B67]/35'
        }`}
      >
        {/* Header */}
        <div className="relative overflow-hidden px-5 pt-4 pb-5 text-white bg-gradient-to-br from-[#072B47] via-[#0B5D63] to-[#0D9488]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-8 h-36 w-36 rounded-full bg-amber-300/22 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-cyan-200/18 blur-2xl"
          />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-2xl bg-[#FDFBF7] p-0.5 border border-[#D99B2B]/65 shadow-md flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={resolvePublicAsset('qalb-logo.jpg')}
                  alt="QALB"
                  className="h-full w-full object-cover rounded-[12px]"
                />
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-amber-200/95">
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                  <span>{copy.badge}</span>
                </p>
                <h2
                  id="qalb-widget-promo-title"
                  className="font-display text-[17px] font-bold leading-snug text-white mt-0.5"
                >
                  {copy.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label={copy.maybeLater}
              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/14 hover:bg-white/24 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Live Home Screen Widget Preview */}
          <div className="relative z-10 mt-4 flex justify-center">
            <div
              className={`rounded-2xl border border-white/25 bg-[#072638]/82 backdrop-blur-sm shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45)] p-3 text-white transition-all duration-200 ${
                selectedVariant === 'small'
                  ? 'w-[172px]'
                  : selectedVariant === 'large'
                    ? 'w-full'
                    : 'w-full'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-teal-100/90">
                <span className="inline-flex items-center gap-1 truncate font-medium">
                  <MapPin className="h-3 w-3 text-amber-300 shrink-0" />
                  <span className="truncate">{previewData.city}</span>
                </span>
                {selectedVariant !== 'small' && previewData.dateLabel && (
                  <span className="truncate text-amber-200/90 font-medium">
                    {previewData.dateLabel}
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-teal-200/80">
                    {copy.nextLabel}
                  </p>
                  <p className="font-display text-base font-bold text-white truncate">
                    {previewData.nextName}{' '}
                    <span className="text-amber-300 font-mono-num text-sm">
                      {previewData.nextTime}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-teal-400/20 border border-teal-300/30 px-2 py-0.5 text-[10px] font-mono-num font-semibold text-teal-100">
                  {previewData.countdown}
                </span>
              </div>

              {selectedVariant === 'medium' && (
                <div className="mt-2.5 grid grid-cols-5 gap-1 pt-2 border-t border-white/12 text-center">
                  {previewData.rows.map((row) => (
                    <div
                      key={row.key}
                      className={`rounded-lg px-0.5 py-1 ${
                        row.isNext
                          ? 'bg-teal-400/24 ring-1 ring-amber-300/55'
                          : 'bg-white/[0.04]'
                      }`}
                    >
                      <p
                        className={`text-[9px] truncate ${
                          row.isNext ? 'text-amber-200 font-semibold' : 'text-teal-100/75'
                        }`}
                      >
                        {row.name}
                      </p>
                      <p className="text-[10px] font-mono-num font-semibold text-white mt-0.5 leading-none">
                        {row.formattedTime.replace(/\s?(AM|PM)$/i, '')}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {selectedVariant === 'large' && (
                <div className="mt-2.5 space-y-1 pt-2 border-t border-white/12">
                  {previewData.rows.map((row) => (
                    <div
                      key={row.key}
                      className={`flex items-center justify-between rounded-lg px-2 py-1 text-[11px] ${
                        row.isNext
                          ? 'bg-teal-400/24 ring-1 ring-amber-300/55 text-white font-semibold'
                          : 'text-teal-100/85'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.isNext ? 'bg-amber-300' : 'bg-teal-300/40'
                          }`}
                        />
                        {row.name}
                      </span>
                      <span className="font-mono-num">{row.formattedTime}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3.5 text-sm">
          <p className="leading-relaxed text-[#1E3B5A] dark:text-[#DCEBFF]">
            {copy.subtitle}
          </p>

          {/* Compact Size Selector */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-sky-400/20 bg-slate-50/80 dark:bg-[#0D2140]/75 px-3 py-2">
            <span className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
              {copy.sizeLabel}
            </span>
            <div className="inline-flex items-center gap-1 rounded-lg bg-white/90 dark:bg-[#08152C] p-0.5 border border-slate-200/80 dark:border-sky-400/20">
              {(
                [
                  { id: 'small', label: copy.sizeSmall },
                  { id: 'medium', label: copy.sizeMedium },
                  { id: 'large', label: copy.sizeLarge },
                ] as Array<{ id: PrayerWidgetVariant; label: string }>
              ).map((opt) => {
                const active = selectedVariant === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedVariant(opt.id)}
                    className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#0B5D63] to-[#0D9488] text-white shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {feedback?.kind === 'confirmed' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-300/80 dark:border-emerald-400/35 bg-emerald-50/80 dark:bg-emerald-950/35 px-3 py-2.5 text-xs leading-snug text-emerald-900 dark:text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {feedback?.kind === 'already_added' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-400/25 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2.5 text-xs leading-snug text-emerald-900 dark:text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {feedback?.kind === 'awaiting_confirm' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/85 dark:border-sky-400/30 bg-sky-50/80 dark:bg-[#0D2140] px-3 py-2.5 text-xs leading-snug text-[#0B4F6C] dark:text-sky-100">
              <Info className="h-4 w-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {feedback?.kind === 'fallback' && (
            <div className="rounded-xl border border-amber-300/75 dark:border-amber-400/30 bg-amber-50/75 dark:bg-amber-950/30 px-3 py-2.5 text-xs leading-snug text-amber-950 dark:text-amber-100 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span>{feedback.title}</span>
              </p>
              <p className="text-amber-900/90 dark:text-amber-100/90">{feedback.text}</p>
            </div>
          )}

          <p className="text-[11px] text-[#5C7896] dark:text-[#8FB0D4] leading-snug">
            {copy.savedDataNote}
          </p>
        </div>

        {/* Actions */}
        <div className="border-t border-teal-200/50 dark:border-sky-400/18 bg-white/95 dark:bg-[#09172E]/95 px-5 py-3.5 space-y-2">
          {isConfirmed ? (
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#072B47] via-[#0B5D63] to-[#0D9488] hover:brightness-105 text-white text-sm font-bold px-5 py-2.5 shadow-[0_12px_26px_-10px_rgba(13,148,136,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{copy.done}</span>
            </button>
          ) : showFallbackOnly ? (
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#072B47] via-[#0B5D63] to-[#0D9488] hover:brightness-105 text-white text-sm font-bold px-5 py-2.5 shadow-[0_12px_26px_-10px_rgba(13,148,136,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>{copy.done}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="widget-promo-add-btn"
                disabled={isRequesting}
                onClick={() => void handleAddWidget()}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-[#072B47] via-[#0B5D63] to-[#0D9488] hover:brightness-105 disabled:opacity-60 text-white text-sm font-bold px-5 py-2.5 shadow-[0_12px_26px_-10px_rgba(13,148,136,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>
                  {isRequesting
                    ? copy.requesting
                    : promoState?.hasWidget
                      ? copy.addAnother
                      : copy.addWidget}
                </span>
              </button>

              <button
                type="button"
                data-testid="widget-promo-later-btn"
                onClick={handleClose}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-sky-400/18 bg-white dark:bg-[#0A172E] hover:bg-slate-50 dark:hover:bg-[#102240] text-[#496584] dark:text-[#98B4D4] text-xs font-semibold px-3 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.maybeLater}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

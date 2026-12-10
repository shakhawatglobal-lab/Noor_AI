import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Loader2,
  Settings,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useNoor, type OnboardingNotificationOutcome } from '../../context/NoorContext';
import type { AppLanguage } from '../../types/noor';

export const NOTIFICATION_ONBOARDING_DISMISSED_KEY = 'noor_notification_onboarding_dismissed_v1';

interface ModalCopy {
  title: string;
  subtitle: string;
  allowBtn: string;
  laterBtn: string;
  enablingBtn: string;
  featurePrayersTitle: string;
  featurePrayersDesc: string;
  featurePreTitle: string;
  featurePreDesc: string;
  featureDuaTitle: string;
  featureDuaDesc: string;
  privacyNote: string;
  fullPushTitle: string;
  fullPushBody: string;
  openAppTitle: string;
  openAppBodyVapid: string;
  openAppBodyUnsupported: string;
  iosTitle: string;
  iosBody: string;
  deniedTitle: string;
  deniedBody: string;
  dismissedTitle: string;
  dismissedBody: string;
  continueBtn: string;
  openSettingsBtn: string;
  retryBtn: string;
}

const MODAL_COPY: Record<AppLanguage, ModalCopy> = {
  en: {
    title: 'Never Miss a Prayer',
    subtitle:
      'Receive timely Adhan alerts, gentle 5-minute prayer reminders, and daily Morning, Evening & Night Dua prompts.',
    allowBtn: 'Allow Notifications',
    laterBtn: 'Maybe Later',
    enablingBtn: 'Enabling...',
    featurePrayersTitle: 'All 5 Daily Salah & Adhan Alerts',
    featurePrayersDesc: 'Fajr, Dhuhr, Asr, Maghrib & Isha notifications enabled cleanly',
    featurePreTitle: '5-Minute Pre-Prayer Reminder',
    featurePreDesc: 'Calm preparation notice 5 minutes before each Salah enters',
    featureDuaTitle: 'Daily Morning, Evening & Night Duas',
    featureDuaDesc: '07:00 Morning, 17:00 Evening & 21:00 Sleep Adhkar reminders',
    privacyNote: 'Schedules are computed privately from your location. Pause or customize anytime in Settings.',
    fullPushTitle: 'Notifications Enabled!',
    fullPushBody:
      'All 5 daily prayers, 5-minute pre-prayer alerts, Adhan playback, and Morning/Evening/Night Dua reminders are active and synced for background push.',
    openAppTitle: 'Open-App Alerts Enabled',
    openAppBodyVapid:
      'Permission is granted and your 5 prayers, 5-minute reminders, and Dua schedules are active while Noor AI is open. Closed-app background push requires server VAPID keys.',
    openAppBodyUnsupported:
      'Permission is granted for active browser sessions, though background PushManager delivery is not supported in this browser.',
    iosTitle: 'Add to Home Screen Required on iOS',
    iosBody:
      'Apple requires web apps to be added to your Home Screen before Web Push notifications can activate. Tap Share → Add to Home Screen, then reopen Noor AI from your Home Screen.',
    deniedTitle: 'Notifications Are Blocked',
    deniedBody:
      'Your browser or device currently blocks notifications for this site. Open your browser’s site permissions (lock/tune icon in the address bar) and set Notifications to Allow.',
    dismissedTitle: 'Permission Prompt Closed',
    dismissedBody:
      'Notification permission was not granted yet. You can allow alerts now or configure them anytime in Settings.',
    continueBtn: 'Continue to Noor AI',
    openSettingsBtn: 'Open Notification Settings',
    retryBtn: 'Try Again',
  },
  bn: {
    title: 'কোনো নামাজ মিস করবেন না',
    subtitle:
      'সঠিক সময়ে আযান সতর্কতা, নামাজের ৫ মিনিট আগে রিমাইন্ডার এবং সকাল-সন্ধ্যা-রাতের দোয়ার নোটিফিকেশন পান।',
    allowBtn: 'নোটিফিকেশন চালু করুন',
    laterBtn: 'পরে দেখব',
    enablingBtn: 'চালু হচ্ছে...',
    featurePrayersTitle: '৫ ওয়াক্ত নামাজ ও আযান সতর্কতা',
    featurePrayersDesc: 'ফজর, যোহর, আসর, মাগরিব ও ইশার ওয়াক্তের নোটিফিকেশন',
    featurePreTitle: 'নামাজের ৫ মিনিট আগে রিমাইন্ডার',
    featurePreDesc: 'প্রতি ওয়াক্তের আগে প্রস্তুতির শান্ত সতর্কতা',
    featureDuaTitle: 'সকাল, সন্ধ্যা ও রাতের দোয়া রিমাইন্ডার',
    featureDuaDesc: 'সকাল ০৭:০০, বিকাল ১৭:০০ ও রাত ২১:০০-এ যিকির ও দোয়া স্মরণ',
    privacyNote: 'সব হিসাব আপনার লোকেশন অনুযায়ী নিরাপদে হয়। সেটিংস থেকে যেকোনো সময় পরিবর্তন করা যাবে।',
    fullPushTitle: 'নোটিফিকেশন চালু হয়েছে!',
    fullPushBody:
      '৫ ওয়াক্ত নামাজ, ৫ মিনিট আগের রিমাইন্ডার, আযান এবং সকাল-সন্ধ্যা-রাতের দোয়া সতর্কতা ব্যাকগ্রাউন্ড পুশসহ সক্রিয় হয়েছে।',
    openAppTitle: 'অ্যাপ-ভিত্তিক সতর্কতা চালু হয়েছে',
    openAppBodyVapid:
      'ব্রাউজার অনুমতি মিলেছে এবং নামাজ ও দোয়ার সময়সূচী সেভ হয়েছে। অ্যাপ বন্ধ অবস্থায় ব্যাকগ্রাউন্ড পুশের জন্য সার্ভার VAPID কী প্রয়োজন।',
    openAppBodyUnsupported:
      'অ্যাপ খোলা থাকা অবস্থায় নোটিফিকেশন চালু হয়েছে, তবে এই ব্রাউজার ব্যাকগ্রাউন্ড পুশ সমর্থন করে না।',
    iosTitle: 'iPhone/iPad-এ হোম স্ক্রিন যোগ করুন',
    iosBody:
      'iOS-এ নোটিফিকেশন পেতে Safari-র Share → Add to Home Screen চাপুন এবং হোম স্ক্রিন থেকে Noor AI খুলুন।',
    deniedTitle: 'নোটিফিকেশন ব্লক করা আছে',
    deniedBody:
      'ব্রাউজার বা ডিভাইস থেকে এই সাইটের নোটিফিকেশন বন্ধ করা আছে। অ্যাড্রেস বারের সাইট সেটিংস থেকে Notifications → Allow করে দিন।',
    dismissedTitle: 'অনুমতি সম্পূর্ণ হয়নি',
    dismissedBody:
      'এখনো নোটিফিকেশন অনুমতি দেওয়া হয়নি। চাইলে আবার চেষ্টা করুন অথবা পরে সেটিংস থেকে চালু করুন।',
    continueBtn: 'নূর এআই-তে যান',
    openSettingsBtn: 'নোটিফিকেশন সেটিংস খুলুন',
    retryBtn: 'আবার চেষ্টা করুন',
  },
  ar: {
    title: 'لا تفوّت صلاةً بعد اليوم',
    subtitle:
      'احصل على تنبيهات الأذان في وقتها، وتذكير قبل الصلاة بـ 5 دقائق، وتنبيهات أذكار الصباح والمساء والنوم.',
    allowBtn: 'السماح بالإشعارات',
    laterBtn: 'ربما لاحقاً',
    enablingBtn: 'جارٍ التفعيل...',
    featurePrayersTitle: 'تنبيهات الصلوات الخمس والأذان',
    featurePrayersDesc: 'تفعيل إشعارات الفجر والظهر والعصر والمغرب والعشاء',
    featurePreTitle: 'تذكير قبل الصلاة بـ 5 دقائق',
    featurePreDesc: 'تنبيه هادئ للاستعداد قبل دخول وقت كل صلاة',
    featureDuaTitle: 'تذكيرات أذكار الصباح والمساء والنوم',
    featureDuaDesc: 'مواعيد يومية 07:00 صباحاً و17:00 مساءً و21:00 ليلاً',
    privacyNote: 'تُحسب المواعيد بخصوصية وفق موقعك ويمكنك تعديلها في أي وقت من الإعدادات.',
    fullPushTitle: 'تم تفعيل الإشعارات بنجاح!',
    fullPushBody:
      'تم تفعيل تنبيهات الصلوات الخمس وتذكير الـ 5 دقائق والأذان وأذكار اليوم مع مزامنة الإشعارات في الخلفية.',
    openAppTitle: 'تم تفعيل تنبيهات التطبيق المفتوح',
    openAppBodyVapid:
      'تم منح الإذن وحفظ جدول الصلوات والأذكار أثناء فتح التطبيق. يتطلب الإرسال في الخلفية إعداد مفاتيح VAPID على الخادم.',
    openAppBodyUnsupported:
      'تم تفعيل الإشعارات أثناء الجلسة الحالية، لكن هذا المتصفح لا يدعم إشعارات الخلفية عند إغلاق التطبيق.',
    iosTitle: 'أضف التطبيق إلى الشاشة الرئيسية على iOS',
    iosBody:
      'يتطلب نظام Apple إضافة التطبيق إلى الشاشة الرئيسية عبر مشاركة ← إضافة إلى الشاشة الرئيسية لتفعيل إشعارات الويب.',
    deniedTitle: 'الإشعارات محظورة في المتصفح',
    deniedBody:
      'المتصفح يحظر الإشعارات لهذا الموقع حالياً. افتح أذونات الموقع من شريط العنوان وقم بتفعيل خيار الإشعارات (Allow).',
    dismissedTitle: 'لم يكتمل طلب الإذن',
    dismissedBody:
      'لم يتم منح إذن الإشعارات بعد. يمكنك المحاولة مرة أخرى الآن أو الضبط لاحقاً من الإعدادات.',
    continueBtn: 'المتابعة إلى نور AI',
    openSettingsBtn: 'فتح إعدادات الإشعارات',
    retryBtn: 'إعادة المحاولة',
  },
};

function readDismissedFlag(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(NOTIFICATION_ONBOARDING_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissedFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATION_ONBOARDING_DISMISSED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function NotificationOnboardingModal() {
  const {
    preferences,
    notificationPermission,
    enableNotificationsFromOnboarding,
    openNotificationSettings,
  } = useNoor();

  const [visible, setVisible] = useState<boolean>(() => {
    if (readDismissedFlag()) return false;
    return notificationPermission !== 'granted';
  });
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<OnboardingNotificationOutcome | null>(null);
  const interactionStartedRef = React.useRef(false);

  useEffect(() => {
    // Auto-hide only if permission became granted externally before user interacted with this modal
    if (!interactionStartedRef.current && !submitting && !outcome && notificationPermission === 'granted') {
      writeDismissedFlag();
      setVisible(false);
    }
  }, [notificationPermission, outcome, submitting]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        writeDismissedFlag();
        setVisible(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, submitting]);

  if (!visible) return null;

  const copy = MODAL_COPY[preferences.language] ?? MODAL_COPY.en;

  const handleDismiss = () => {
    writeDismissedFlag();
    setVisible(false);
  };

  const handleOpenSettings = () => {
    writeDismissedFlag();
    setVisible(false);
    openNotificationSettings();
  };

  const handleAllow = async () => {
    interactionStartedRef.current = true;
    setSubmitting(true);
    try {
      const result = await enableNotificationsFromOnboarding();
      setOutcome(result);
      if (result.permission === 'granted' || result.permission === 'denied') {
        writeDismissedFlag();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderOutcomeView = (result: OnboardingNotificationOutcome) => {
    if (result.permission === 'granted') {
      const fullBackground = Boolean(result.subscribedToServer);
      const bodyText = fullBackground
        ? copy.fullPushBody
        : result.reason === 'push_manager_unsupported'
          ? copy.openAppBodyUnsupported
          : copy.openAppBodyVapid;

      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                {fullBackground ? copy.fullPushTitle : copy.openAppTitle}
              </h4>
              <p className="text-xs leading-relaxed text-[#35506E] dark:text-[#C8DCF0]">
                {bodyText}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleDismiss}
              className="noor-btn-3d flex-1 min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer"
            >
              {copy.continueBtn}
            </button>
            <button
              type="button"
              onClick={handleOpenSettings}
              className="min-h-[44px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#E2EEFF] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-sky-50 dark:hover:bg-[#102246]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{copy.openSettingsBtn}</span>
            </button>
          </div>
        </div>
      );
    }

    if (result.reason === 'ios_needs_home_screen' || result.reason === 'ios_too_old') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3">
            <Smartphone className="h-5 w-5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-amber-800 dark:text-amber-200">
                {copy.iosTitle}
              </h4>
              <p className="text-xs leading-relaxed text-[#35506E] dark:text-[#C8DCF0]">
                {copy.iosBody}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleDismiss}
              className="noor-btn-3d flex-1 min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer"
            >
              {copy.continueBtn}
            </button>
            <button
              type="button"
              onClick={handleOpenSettings}
              className="min-h-[44px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#E2EEFF] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{copy.openSettingsBtn}</span>
            </button>
          </div>
        </div>
      );
    }

    if (result.permission === 'denied' || result.reason === 'permission_denied') {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-rose-800 dark:text-rose-200">
                {copy.deniedTitle}
              </h4>
              <p className="text-xs leading-relaxed text-[#35506E] dark:text-[#C8DCF0]">
                {copy.deniedBody}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleOpenSettings}
              className="noor-btn-3d flex-1 min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              <span>{copy.openSettingsBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#496584] dark:text-[#B4CCE6] cursor-pointer"
            >
              {copy.continueBtn}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4 flex items-start gap-3">
          <Bell className="h-5 w-5 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.dismissedTitle}
            </h4>
            <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {copy.dismissedBody}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAllow()}
            className="noor-btn-3d flex-1 min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <BellRing className="h-4 w-4" />
            <span>{copy.retryBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[44px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#496584] dark:text-[#B4CCE6] cursor-pointer"
          >
            {copy.laterBtn}
          </button>
        </div>
      </div>
    );
  };

  const isPremium3D = preferences.appTheme === 'premium-3d';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="noor-notification-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B1A]/70 backdrop-blur-sm animate-fade-in"
    >
      <div
        className={`relative w-full max-w-md overflow-hidden rounded-3xl border shadow-2xl ${
          isPremium3D
            ? 'border-white/80 dark:border-cyan-400/35 bg-gradient-to-b from-white/95 to-[#EBF5FE]/95 dark:from-[#0F244A]/95 dark:to-[#081632]/98 backdrop-blur-xl shadow-cyan-950/35'
            : 'border-sky-300/50 dark:border-sky-400/25 bg-white dark:bg-[#0B172F] shadow-sky-950/40'
        }`}
      >
        {/* Top Islamic Mosque Arch Header */}
        <div
          className={`relative overflow-hidden px-6 pt-6 pb-5 text-white ${
            isPremium3D
              ? 'bg-gradient-to-br from-emerald-500 via-teal-600 to-blue-700'
              : 'bg-gradient-to-br from-emerald-600 via-teal-600 to-sky-700'
          }`}
        >
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close notification onboarding"
            className="absolute top-3.5 right-3.5 h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-8">
            <div className="h-14 w-14 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0 shadow-lg">
              <svg
                viewBox="0 0 48 48"
                className="h-9 w-9 text-amber-200"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M24 6C24 6 14 14 14 23V35H34V23C34 14 24 6 24 6Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  fill="rgba(255,255,255,0.14)"
                />
                <path
                  d="M19 35V28.5C19 25.7 21.2 23.5 24 23.5C26.8 23.5 29 25.7 29 28.5V35"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M27.5 8.5A4.2 4.2 0 1 1 22.8 14.3A3.4 3.4 0 1 0 27.5 8.5Z"
                  fill="currentColor"
                />
                <path
                  d="M9 36H39"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <h2
                id="noor-notification-onboarding-title"
                className="font-display text-xl font-bold leading-tight text-white"
              >
                {copy.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-emerald-50/90">
                {copy.subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-5">
          {outcome ? (
            renderOutcomeView(outcome)
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-50/60 dark:bg-emerald-950/25 p-3">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <BellRing className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {copy.featurePrayersTitle}
                    </p>
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] mt-0.5">
                      {copy.featurePrayersDesc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-sky-500/20 bg-sky-50/60 dark:bg-sky-950/25 p-3">
                  <div className="h-9 w-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                    <Clock className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {copy.featurePreTitle}
                    </p>
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] mt-0.5">
                      {copy.featurePreDesc}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-amber-500/20 bg-amber-50/60 dark:bg-amber-950/20 p-3">
                  <div className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {copy.featureDuaTitle}
                    </p>
                    <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] mt-0.5">
                      {copy.featureDuaDesc}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleAllow()}
                  className="noor-btn-3d w-full min-h-[48px] px-5 rounded-2xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-sky-600/25 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{copy.enablingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Bell className="h-4 w-4" />
                      <span>{copy.allowBtn}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDismiss}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-sky-300/50 dark:border-sky-400/20 text-xs font-semibold text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-[#102246] cursor-pointer disabled:opacity-50"
                >
                  {copy.laterBtn}
                </button>
              </div>

              <p className="text-[11px] leading-relaxed text-center text-[#5B7594] dark:text-[#89A7C9]">
                {copy.privacyNote}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

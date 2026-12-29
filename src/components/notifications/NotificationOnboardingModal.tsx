import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Loader2, X } from 'lucide-react';
import { useNoor, type OnboardingNotificationOutcome } from '../../context/NoorContext';
import {
  canOpenDeviceNotificationSettings,
  canUseNativeNotificationPlugin,
  getRealNotificationPermissionState,
  openDeviceNotificationSettings,
} from '../../services/prayerNotifications';
import type { AppLanguage } from '../../types/noor';

export const NOTIFICATION_ONBOARDING_DISMISSED_KEY = 'noor_notification_onboarding_dismissed_v1';

interface ModalCopy {
  title: string;
  description: string;
  enableBtn: string;
  enablingBtn: string;
  laterBtn: string;
  closeLabel: string;
  okBtn: string;
  doneBtn: string;
  enabledTitle: string;
  enabledPushDesc: string;
  enabledOpenAppDesc: string;
  deniedDesc: string;
  openSettingsBtn: string;
  iosHomeScreenDesc: string;
  iosTooOldDesc: string;
  unsupportedDesc: string;
  nativeUpdateDesc: string;
}

const MODAL_COPY: Record<AppLanguage, ModalCopy> = {
  en: {
    title: 'Enable Prayer Alerts',
    description: 'Get Adhan and daily prayer reminders.',
    enableBtn: 'Enable Notifications',
    enablingBtn: 'Enabling...',
    laterBtn: 'Maybe Later',
    closeLabel: 'Close',
    okBtn: 'OK',
    doneBtn: 'Done',
    enabledTitle: 'Alerts Enabled',
    enabledPushDesc: 'Prayer and daily reminders are active.',
    enabledOpenAppDesc: 'Alerts are active while QALB is open.',
    deniedDesc: 'Notifications are blocked. Enable them in your device settings.',
    openSettingsBtn: 'Open Settings',
    iosHomeScreenDesc: 'Add QALB to your Home Screen first to enable alerts.',
    iosTooOldDesc: 'Notifications require iOS 16.4 or newer.',
    unsupportedDesc: 'Notifications are not supported in this browser.',
    nativeUpdateDesc: 'Update QALB to enable device notifications.',
  },
  bn: {
    title: 'নামাজের সতর্কতা চালু করুন',
    description: 'আযান ও দৈনিক নামাজের রিমাইন্ডার পান।',
    enableBtn: 'নোটিফিকেশন চালু করুন',
    enablingBtn: 'চালু হচ্ছে...',
    laterBtn: 'পরে দেখব',
    closeLabel: 'বন্ধ করুন',
    okBtn: 'ঠিক আছে',
    doneBtn: 'সম্পন্ন',
    enabledTitle: 'সতর্কতা চালু হয়েছে',
    enabledPushDesc: 'নামাজ ও দৈনিক রিমাইন্ডার সক্রিয় আছে।',
    enabledOpenAppDesc: 'QALB খোলা থাকা অবস্থায় সতর্কতা সক্রিয় থাকবে।',
    deniedDesc: 'নোটিফিকেশন বন্ধ করা আছে। আপনার ডিভাইস সেটিংস থেকে চালু করুন।',
    openSettingsBtn: 'সেটিংস খুলুন',
    iosHomeScreenDesc: 'সতর্কতা পেতে প্রথমে QALB হোম স্ক্রিনে যোগ করুন।',
    iosTooOldDesc: 'নোটিফিকেশনের জন্য iOS 16.4 বা নতুন সংস্করণ প্রয়োজন।',
    unsupportedDesc: 'এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।',
    nativeUpdateDesc: 'ডিভাইস নোটিফিকেশন চালু করতে QALB আপডেট করুন।',
  },
  ar: {
    title: 'تفعيل تنبيهات الصلاة',
    description: 'احصل على الأذان وتذكيرات الصلاة اليومية.',
    enableBtn: 'تفعيل الإشعارات',
    enablingBtn: 'جارٍ التفعيل...',
    laterBtn: 'ربما لاحقاً',
    closeLabel: 'إغلاق',
    okBtn: 'حسناً',
    doneBtn: 'تم',
    enabledTitle: 'تم تفعيل التنبيهات',
    enabledPushDesc: 'تنبيهات الصلاة والتذكيرات اليومية نشطة.',
    enabledOpenAppDesc: 'التنبيهات نشطة أثناء فتح التطبيق.',
    deniedDesc: 'الإشعارات محظورة. فعّلها من إعدادات جهازك.',
    openSettingsBtn: 'فتح الإعدادات',
    iosHomeScreenDesc: 'أضف التطبيق إلى الشاشة الرئيسية أولاً لتفعيل التنبيهات.',
    iosTooOldDesc: 'تتطلب الإشعارات إصدار iOS 16.4 أو أحدث.',
    unsupportedDesc: 'الإشعارات غير مدعومة في هذا المتصفح.',
    nativeUpdateDesc: 'حدّث التطبيق لتفعيل إشعارات الجهاز.',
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
  } = useNoor();

  const [visible, setVisible] = useState<boolean>(() => {
    if (readDismissedFlag()) return false;
    if (canUseNativeNotificationPlugin()) return false;
    return notificationPermission === 'default';
  });
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<OnboardingNotificationOutcome | null>(null);
  const interactionStartedRef = useRef(false);
  const submittingRef = useRef(false);

  // On native Android, resolve real OS POST_NOTIFICATIONS state before showing to avoid flicker
  useEffect(() => {
    if (readDismissedFlag() || !canUseNativeNotificationPlugin()) return;
    let cancelled = false;
    void getRealNotificationPermissionState().then((perm) => {
      if (cancelled || interactionStartedRef.current) return;
      if (perm === 'granted') {
        writeDismissedFlag();
        setVisible(false);
      } else if (perm === 'default') {
        setVisible(true);
      } else {
        setVisible(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-hide if permission became granted or blocked externally before user interacted
  useEffect(() => {
    if (interactionStartedRef.current || submitting || outcome) return;
    if (notificationPermission === 'granted') {
      writeDismissedFlag();
      setVisible(false);
    } else if (notificationPermission === 'denied' || notificationPermission === 'unsupported') {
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
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const canOpenDeviceSettings = canOpenDeviceNotificationSettings();

  const handleClose = () => {
    writeDismissedFlag();
    setVisible(false);
  };

  const handleOpenDeviceSettings = async () => {
    writeDismissedFlag();
    setVisible(false);
    await openDeviceNotificationSettings();
  };

  const handleEnable = async () => {
    if (submittingRef.current) return;
    interactionStartedRef.current = true;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await enableNotificationsFromOnboarding();
      writeDismissedFlag();

      // If the user dismissed the system prompt without denying, close cleanly without an error block
      if (result.permission === 'default' && result.reason === 'permission_dismissed') {
        setVisible(false);
        return;
      }

      setOutcome(result);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const isGranted = outcome?.permission === 'granted';
  const isDenied = outcome?.permission === 'denied' || outcome?.reason === 'permission_denied';
  const isIosNeedsHomeScreen = outcome?.reason === 'ios_needs_home_screen';
  const isIosTooOld = outcome?.reason === 'ios_too_old';
  const isNativeUnavailable = outcome?.reason === 'native_unavailable';
  const isUnsupported = outcome?.reason === 'unsupported_browser' || outcome?.permission === 'unsupported';

  let description = copy.description;
  if (isGranted) {
    description = outcome?.subscribedToServer ? copy.enabledPushDesc : copy.enabledOpenAppDesc;
  } else if (isDenied) {
    description = copy.deniedDesc;
  } else if (isIosNeedsHomeScreen) {
    description = copy.iosHomeScreenDesc;
  } else if (isIosTooOld) {
    description = copy.iosTooOldDesc;
  } else if (isNativeUnavailable) {
    description = copy.nativeUpdateDesc;
  } else if (isUnsupported) {
    description = copy.unsupportedDesc;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="noor-notification-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B1A]/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        className={`relative w-full max-w-[340px] rounded-2xl border p-5 shadow-2xl ${
          isPremium3D
            ? 'border-white/80 dark:border-cyan-400/30 bg-white/95 dark:bg-[#0B1B36]/96 backdrop-blur-xl shadow-cyan-950/30'
            : 'border-sky-200/80 dark:border-sky-400/25 bg-white dark:bg-[#0B172F] shadow-sky-950/35'
        }`}
      >
        <button
          type="button"
          onClick={handleClose}
          disabled={submitting}
          aria-label={copy.closeLabel}
          className="absolute top-3 right-3 h-8 w-8 rounded-full flex items-center justify-center text-[#5B7594] dark:text-[#89A7C9] hover:bg-sky-500/10 transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div
            className={`h-11 w-11 rounded-2xl flex items-center justify-center mb-3 ${
              isGranted
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'bg-teal-500/12 text-teal-600 dark:text-teal-300'
            }`}
          >
            {isGranted ? <CheckCircle2 className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </div>

          <h2
            id="noor-notification-onboarding-title"
            className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF] px-4"
          >
            {isGranted ? copy.enabledTitle : copy.title}
          </h2>

          <p className="mt-1.5 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4] px-1">
            {description}
          </p>

          <div className="mt-4 w-full flex flex-col gap-2">
            {!outcome && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleEnable()}
                  className="noor-btn-3d w-full min-h-[42px] px-4 rounded-xl text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? copy.enablingBtn : copy.enableBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClose}
                  className="w-full min-h-[34px] text-xs font-medium text-[#5B7594] dark:text-[#89A7C9] hover:text-[#0C1E38] dark:hover:text-[#E2EEFF] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copy.laterBtn}
                </button>
              </>
            )}

            {isGranted && (
              <button
                type="button"
                onClick={handleClose}
                className="noor-btn-3d w-full min-h-[42px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer"
              >
                {copy.doneBtn}
              </button>
            )}

            {isDenied && (
              <>
                {canOpenDeviceSettings && (
                  <button
                    type="button"
                    onClick={() => void handleOpenDeviceSettings()}
                    className="noor-btn-3d w-full min-h-[42px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer"
                  >
                    {copy.openSettingsBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className={
                    canOpenDeviceSettings
                      ? 'w-full min-h-[34px] text-xs font-medium text-[#5B7594] dark:text-[#89A7C9] hover:text-[#0C1E38] dark:hover:text-[#E2EEFF] cursor-pointer'
                      : 'noor-btn-3d w-full min-h-[42px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer'
                  }
                >
                  {copy.okBtn}
                </button>
              </>
            )}

            {outcome && !isGranted && !isDenied && (
              <button
                type="button"
                onClick={handleClose}
                className="noor-btn-3d w-full min-h-[42px] px-4 rounded-xl text-white text-sm font-semibold cursor-pointer"
              >
                {copy.okBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

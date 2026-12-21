import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Monitor,
  PlusSquare,
  Share,
  Share2,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { INSTALL_TRANSLATIONS } from '../../i18n/installTranslations';
import {
  type DeviceInstallProfile,
  type PlatformCardId,
  usePWAInstall,
} from '../../services/pwa';
import type { AppLanguage } from '../../types/noor';
import { resolvePublicAsset } from '../../utils/assetUrl';
import { getShareableInstallUrl, navigateToMainApp } from '../../utils/installRoute';
import { IosTutorialModal } from './IosTutorialModal';
import { FooterMosqueSilhouette, MosqueHeroArtwork } from './MosqueHeroArtwork';
import { RealQrCode } from './RealQrCode';

function AndroidLogoSvg({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M21.2 14.3 17 7a1.5 1.5 0 0 0-2.6 1.5l4.3 7.4A19.6 19.6 0 0 0 12 31h40a19.6 19.6 0 0 0-6.7-15.1l4.3-7.4A1.5 1.5 0 0 0 47 7l-4.2 7.3A19.8 19.8 0 0 0 32 11a19.8 19.8 0 0 0-10.8 3.3ZM23 23.5a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4Zm18 0a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4Z" />
      <rect x="12" y="33" width="40" height="20" rx="5" />
      <rect x="4" y="33" width="6" height="17" rx="3" />
      <rect x="54" y="33" width="6" height="17" rx="3" />
    </svg>
  );
}

function AppleLogoSvg({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M48.5 34.4c-.1-7.2 5.9-10.7 6.2-10.9-3.4-4.9-8.6-5.6-10.5-5.7-4.4-.5-8.7 2.6-10.9 2.6-2.3 0-5.7-2.6-9.4-2.5-4.8.1-9.3 2.8-11.8 7.1-5.1 8.8-1.3 21.8 3.6 28.9 2.4 3.5 5.3 7.4 9 7.3 3.7-.1 5.1-2.3 9.5-2.3 4.4 0 5.7 2.3 9.5 2.2 3.9-.1 6.4-3.5 8.8-7 2.8-4 3.9-7.9 4-8.1-.1-.1-7.9-3-8-11.5ZM41.2 12.8c2-2.4 3.3-5.8 3-9.2-2.9.1-6.5 1.9-8.5 4.3-1.8 2.1-3.4 5.5-3 8.8 3.2.3 6.5-1.6 8.5-3.9Z" />
    </svg>
  );
}

function WindowsLogoSvg({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 15.2 29.8 12v18.4H8V15.2Zm24.4-3.6L56 8v22.4H32.4V11.6ZM8 33.4h21.8V52L8 48.8V33.4Zm24.4 0H56V56l-23.6-3.6V33.4Z" />
    </svg>
  );
}

function getDetectedLabel(
  profile: DeviceInstallProfile,
  t: (typeof INSTALL_TRANSLATIONS)['en']
): string {
  const deviceMap: Record<DeviceInstallProfile['deviceKind'], string> = {
    'android-phone': t.deviceNames.androidPhone,
    'android-tablet': t.deviceNames.androidTablet,
    iphone: t.deviceNames.iphone,
    ipad: t.deviceNames.ipad,
    'windows-pc': t.deviceNames.windowsPc,
    mac: t.deviceNames.mac,
    desktop: t.deviceNames.desktop,
    unknown: t.deviceNames.unknown,
  };
  const browserName = t.browserNames[profile.browser] ?? t.browserNames.other;
  return `${deviceMap[profile.deviceKind]} · ${browserName}`;
}

export function InstallCenterPage() {
  const { preferences, updatePreferences } = useNoor();
  const lang: AppLanguage = preferences.language;
  const t = INSTALL_TRANSLATIONS[lang];

  const {
    isNativeApp,
    isStandalone,
    isInstalled,
    canPromptNative,
    installOutcome,
    deviceProfile,
    promptInstall,
  } = usePWAInstall();

  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialInitialStep, setTutorialInitialStep] = useState(0);
  const [activeFallbackCard, setActiveFallbackCard] = useState<'android' | 'windows' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedLinkFeedback, setSharedLinkFeedback] = useState(false);

  const shareUrl = useMemo(() => getShareableInstallUrl(), []);
  const detectedSummary = useMemo(() => getDetectedLabel(deviceProfile, t), [deviceProfile, t]);

  const handleLanguageChange = (nextLang: AppLanguage) => {
    void updatePreferences({ language: nextLang });
  };

  const handleOpenApp = () => {
    navigateToMainApp();
  };

  const handleNativeInstallAction = async (platform: 'android' | 'windows') => {
    const matchesCurrentPlatform =
      (platform === 'android' && deviceProfile.isAndroid) ||
      (platform === 'windows' && (deviceProfile.isWindows || deviceProfile.isDesktop));

    if (isInstalled && matchesCurrentPlatform) {
      handleOpenApp();
      return;
    }

    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        setActiveFallbackCard(null);
      } else if (outcome === 'manual_instructions') {
        setActiveFallbackCard(platform);
      }
      return;
    }

    setActiveFallbackCard((prev) => (prev === platform ? null : platform));
  };

  const handleOpenIosGuide = (step = 0) => {
    if (isStandalone && deviceProfile.isIos) {
      handleOpenApp();
      return;
    }
    setTutorialInitialStep(step);
    setTutorialOpen(true);
  };

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2400);
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const el = document.createElement('textarea');
      el.value = shareUrl;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Clipboard blocked
    }
  };

  const handleShareInstallUrl = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.heroTitle,
          text: `${t.brandTitle} — ${t.heroSubtitle}`,
          url: shareUrl,
        });
        setSharedLinkFeedback(true);
        window.setTimeout(() => setSharedLinkFeedback(false), 2400);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyShareLink();
  };

  const BackArrow = t.dir === 'rtl' ? ArrowRight : ArrowLeft;
  const recommended: PlatformCardId = deviceProfile.recommendedPlatform;
  const androidInstalledOnThisDevice = isInstalled && deviceProfile.isAndroid;
  const iosInstalledOnThisDevice = isStandalone && deviceProfile.isIos;
  const windowsInstalledOnThisDevice =
    isInstalled && (deviceProfile.isWindows || deviceProfile.isDesktop);

  if (isNativeApp) {
    const nativeTitle =
      lang === 'bn'
        ? 'আপনি QALB অ্যাপ ব্যবহার করছেন'
        : lang === 'ar'
          ? 'أنت تستخدم تطبيق قلب'
          : "You're using the QALB app";
    const nativeBody =
      lang === 'bn'
        ? 'কোরআন, নামাজের সময়, কিবলা কম্পাস এবং আপনার সংরক্ষিত ডেটা এই ডিভাইসেই প্রস্তুত আছে। ব্রাউজার থেকে আলাদাভাবে ইনস্টল করার প্রয়োজন নেই।'
        : lang === 'ar'
          ? 'القرآن الكريم ومواقيت الصلاة والقبلة وبياناتك المحفوظة جاهزة داخل التطبيق دون حاجة إلى التثبيت عبر المتصفح.'
          : 'Your Quran library, prayer times, Qibla compass, and saved data are already available right here inside the app. No browser installation is needed.';
    const shareLabel =
      lang === 'bn'
        ? 'ওয়েব লিংক শেয়ার করুন'
        : lang === 'ar'
          ? 'مشاركة رابط الويب'
          : 'Share web link';

    return (
      <div
        dir={t.dir}
        className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#FDFBF7] dark:bg-[#081A18] text-[#14231E] dark:text-[#EDF5F1] px-5 py-10 pt-safe pb-safe"
      >
        <div className="w-full max-w-md rounded-3xl border border-[#E5DEC9] dark:border-[#1E443B] bg-white/95 dark:bg-[#0F2A24]/95 p-6 sm:p-8 text-center shadow-[0_20px_50px_-20px_rgba(11,79,74,0.25)] space-y-5">
          <div className="mx-auto h-20 w-20 rounded-[22px] border border-[#C9A24B]/55 bg-[#FDFBF7] p-1 shadow-sm overflow-hidden">
            <img
              src={resolvePublicAsset('qalb-logo.jpg')}
              alt={t.brandTitle}
              className="h-full w-full rounded-[17px] object-cover"
            />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0B4F4A] dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.installedBannerTitle}</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B4F4A] dark:text-[#F4EFE3]">
              {nativeTitle}
            </h1>
            <p className="text-sm leading-relaxed text-[#4F615B] dark:text-[#B9CFC6]">
              {nativeBody}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleOpenApp}
              className="min-h-[46px] px-5 rounded-full bg-[#0B4F4A] hover:bg-[#0E625C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <BackArrow className="h-4 w-4 shrink-0" />
              <span>{t.backToApp}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShareInstallUrl()}
              className="min-h-[46px] px-4 rounded-full border border-[#D8CEB3] dark:border-[#2C5A4E] bg-[#FDFBF7] dark:bg-[#13332C] text-[#0B4F4A] dark:text-[#E6F1EC] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {sharedLinkFeedback ? (
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
              ) : (
                <Share2 className="h-4 w-4 shrink-0" />
              )}
              <span>{sharedLinkFeedback ? t.qrPanel.sharedFeedback : shareLabel}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={t.dir}
      className="relative min-h-[100dvh] flex flex-col overflow-x-clip text-[#071A3C] bg-[#0B2D62]"
      style={{
        background:
          'linear-gradient(180deg, #04102B 0%, #092B67 20%, #A6E3FC 38%, #B2E9FD 74%, #1A7EC3 90%, #041333 100%)',
      }}
    >
      {/* HERO & ATMOSPHERIC MOSQUE SCENE */}
      <section className="relative overflow-hidden pb-52 sm:pb-72 md:pb-80">
        <MosqueHeroArtwork />

        {/* Compact Top Utility Strip (Back to App + Language Switcher) */}
        <header className="relative z-10 pt-safe px-safe">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleOpenApp}
              className="min-h-[40px] px-3.5 rounded-full border border-cyan-300/40 bg-[#05163B]/75 backdrop-blur-md text-xs font-semibold text-cyan-100 hover:bg-[#082257] hover:border-cyan-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BackArrow className="h-3.5 w-3.5 shrink-0" />
              <span>{t.backToApp}</span>
            </button>

            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-full border border-cyan-300/40 bg-[#05163B]/75 backdrop-blur-md p-1 gap-0.5"
            >
              {(
                [
                  { id: 'en', label: 'EN' },
                  { id: 'bn', label: 'বাংলা' },
                  { id: 'ar', label: 'العربية' },
                ] as const
              ).map((item) => {
                const active = lang === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLanguageChange(item.id)}
                    aria-pressed={active}
                    className={`min-h-[32px] px-2.5 sm:px-3 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-[#04102B] shadow-[0_0_12px_rgba(34,211,238,0.65)]'
                        : 'text-sky-100/85 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Reference Hero Lockup & Headline */}
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 pt-4 sm:pt-6">
          <div className="flex items-center justify-between gap-3">
            {/* QALB App Icon + Brand Lockup */}
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="absolute -inset-1.5 rounded-[22px] bg-gradient-to-tr from-[#FDE68A]/70 via-teal-400/50 to-amber-300/75 blur-md opacity-90" />
                <div className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-[20px] border-2 border-[#E9C46A]/90 bg-[#FDFBF7] p-0.5 shadow-[0_0_26px_rgba(234,179,8,0.4)] overflow-hidden">
                  <img
                    src={resolvePublicAsset('qalb-logo.jpg')}
                    alt={t.brandTitle}
                    className="h-full w-full rounded-[16px] object-cover"
                  />
                </div>
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-[#B8F2FF] to-[#38BDF8] drop-shadow-[0_4px_14px_rgba(4,16,43,0.7)] truncate">
                  {t.brandTitle}
                </h2>
                <p className="text-xs sm:text-base font-medium text-sky-100/95 drop-shadow-[0_2px_8px_rgba(4,16,43,0.85)] truncate">
                  {t.brandSubtitle}
                </p>
              </div>
            </div>

            {/* PWA App Security Badge */}
            <div className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/75 bg-[#061A42]/88 backdrop-blur-md px-3 sm:px-3.5 py-1.5 shadow-[0_0_18px_rgba(34,211,238,0.45)]">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap">
                {t.pwaBadge}
              </span>
            </div>
          </div>

          {/* Center Hero Headline & Supporting Text (positioned in dark night sky above mosque) */}
          <div className="mt-5 sm:mt-7 text-center max-w-2xl mx-auto px-2">
            <h1 className="font-display text-[clamp(2rem,5.2vw,3.35rem)] font-bold leading-[1.12] tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-[#FEF7DA] to-[#FDE68A] drop-shadow-[0_4px_22px_rgba(4,16,43,0.92)] [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="mt-1.5 sm:mt-2 text-sm sm:text-lg font-medium text-sky-50 drop-shadow-[0_2px_12px_rgba(4,16,43,0.95)] [text-wrap:balance]">
              {t.heroSubtitle}
            </p>
          </div>
        </div>
      </section>

      {/* MAIN INSTALLATION CENTER BODY (Luminous Cyan/Ice Glass Section + QR Panel + Benefits) */}
      <main className="relative z-20 -mt-12 sm:-mt-16 flex-1 pb-10">
        <div className="mx-auto max-w-5xl px-3.5 sm:px-6 space-y-7 sm:space-y-9">
          {/* Standalone / Confirmed Installed State Banner */}
          {(isStandalone || installOutcome === 'accepted' || isInstalled) && (
            <div
              role="status"
              className="rounded-3xl border border-emerald-300/80 bg-gradient-to-r from-[#062C47]/95 via-[#073A54]/95 to-[#062C47]/95 backdrop-blur-xl p-4 sm:p-5 text-white shadow-[0_14px_38px_-10px_rgba(16,185,129,0.55)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="h-11 w-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    {isStandalone ? t.installedBannerTitle : t.installedConfirmTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-emerald-100/90 leading-relaxed">
                    {isStandalone ? t.installedBannerBody : t.installedConfirmBody}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenApp}
                className="min-h-[44px] px-5 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 text-[#04182B] text-xs sm:text-sm font-bold shadow-[0_0_22px_rgba(52,211,153,0.65)] hover:brightness-105 transition cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{t.openAppButton}</span>
              </button>
            </div>
          )}

          {installOutcome === 'dismissed' && !isInstalled && (
            <div
              role="status"
              className="rounded-2xl border border-amber-300/70 bg-[#08224B]/90 backdrop-blur-md px-4 py-3 text-xs text-amber-100 flex items-center gap-2 shadow-lg"
            >
              <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
              <span>{t.dismissedNote}</span>
            </div>
          )}

          {/* CHOOSE YOUR DEVICE FROSTED GLASS CONTAINER */}
          <div className="relative pt-4">
            {/* Overlapping Glowing Cyan Capsule Header */}
            <div className="flex justify-center -mb-4 relative z-20">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/80 bg-gradient-to-r from-[#0C6CBD] via-[#1CA3EC] to-[#0C6CBD] px-6 py-1.5 text-xs sm:text-sm font-bold text-white shadow-[0_6px_22px_rgba(14,165,233,0.65)] whitespace-nowrap">
                <span>{t.chooseDeviceHeading}</span>
              </div>
            </div>

            {/* Luminous Frosted Outer Frame */}
            <div className="rounded-[28px] border border-white/85 bg-gradient-to-b from-white/55 via-[#DDF4FF]/65 to-[#CBEFFD]/75 backdrop-blur-xl p-3 pt-7 sm:p-5 sm:pt-8 shadow-[0_20px_54px_-12px_rgba(6,95,158,0.42),inset_0_1px_0_rgba(255,255,255,0.95)] space-y-4">
              {/* Smart Auto-Detection Line (clean unboxed text) */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#154273]">
                <span>{t.detectedLabel}:</span>
                <span className="font-bold text-[#07264D]">{detectedSummary}</span>
              </div>

              {/* Three First-Class Installation Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
                {/* 1. ANDROID CARD */}
                <article
                  data-platform-card="android"
                  className={`relative overflow-hidden rounded-[22px] p-3.5 sm:p-5 flex flex-col justify-between text-center transition-transform duration-200 ${
                    recommended === 'android'
                      ? 'ring-2 ring-emerald-400 shadow-[0_14px_34px_-10px_rgba(16,185,129,0.45)]'
                      : 'border border-white/90 shadow-[0_10px_28px_-12px_rgba(15,65,120,0.28)]'
                  }`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(232,248,255,0.92) 100%)',
                  }}
                >
                  {/* Subtle Watermark Silhouette */}
                  <div className="pointer-events-none absolute -right-3 top-5 opacity-[0.07] text-emerald-700">
                    <AndroidLogoSvg className="h-24 w-24 sm:h-28 sm:w-28" />
                  </div>

                  <div className="relative z-10 flex flex-col items-center">
                    {recommended === 'android' && (
                      <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        {t.recommendedTag}
                      </span>
                    )}
                    <div className="h-11 w-11 sm:h-12 sm:w-12 flex items-center justify-center text-[#78C257] drop-shadow-sm">
                      <AndroidLogoSvg className="h-10 w-10 sm:h-11 sm:w-11" />
                    </div>
                    <h3 className="mt-1.5 text-base sm:text-xl font-bold text-[#081F44]">
                      {t.android.title}
                    </h3>
                    <p className="mt-1 text-[11.5px] sm:text-xs text-[#2B4B75] leading-snug min-h-[2.1rem] flex items-center justify-center">
                      {t.android.description}
                    </p>
                  </div>

                  <div className="relative z-10 mt-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleNativeInstallAction('android')}
                      disabled={installOutcome === 'prompting'}
                      className="w-full min-h-[44px] px-3 sm:px-4 rounded-full text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-70 whitespace-nowrap shadow-[0_8px_22px_-4px_rgba(16,185,129,0.75)]"
                      style={{
                        background: 'linear-gradient(180deg, #16C876 0%, #059656 100%)',
                      }}
                    >
                      {androidInstalledOnThisDevice ? (
                        <ExternalLink className="h-4 w-4 shrink-0" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {androidInstalledOnThisDevice
                          ? t.openAppButton
                          : installOutcome === 'prompting'
                            ? t.android.installingButton
                            : canPromptNative
                              ? t.android.installButton
                              : t.android.installButton}
                      </span>
                    </button>

                    <div className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-[#184B3C]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span>{t.android.trustLabel}</span>
                    </div>
                  </div>
                </article>

                {/* 2. IPHONE / IOS CARD */}
                <article
                  data-platform-card="ios"
                  className={`relative overflow-hidden rounded-[22px] p-3.5 sm:p-5 flex flex-col justify-between text-center transition-transform duration-200 ${
                    recommended === 'ios'
                      ? 'ring-2 ring-sky-400 shadow-[0_14px_34px_-10px_rgba(14,165,233,0.48)]'
                      : 'border border-white/90 shadow-[0_10px_28px_-12px_rgba(15,65,120,0.28)]'
                  }`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(232,248,255,0.92) 100%)',
                  }}
                >
                  {/* Subtle Watermark Silhouette */}
                  <div className="pointer-events-none absolute -right-3 top-5 opacity-[0.07] text-sky-900">
                    <AppleLogoSvg className="h-24 w-24 sm:h-28 sm:w-28" />
                  </div>

                  <div className="relative z-10 flex flex-col items-center">
                    {recommended === 'ios' && (
                      <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                        {t.recommendedTag}
                      </span>
                    )}
                    <div className="h-11 w-11 sm:h-12 sm:w-12 flex items-center justify-center text-[#0B172A] drop-shadow-sm">
                      <AppleLogoSvg className="h-10 w-10 sm:h-11 sm:w-11" />
                    </div>
                    <h3 className="mt-1.5 text-base sm:text-xl font-bold text-[#081F44]">
                      {t.ios.title}
                    </h3>
                    <p className="mt-1 text-[11.5px] sm:text-xs text-[#2B4B75] leading-snug min-h-[2.1rem] flex items-center justify-center">
                      {t.ios.description}
                    </p>
                  </div>

                  <div className="relative z-10 mt-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleOpenIosGuide(0)}
                      className="w-full min-h-[44px] px-3 sm:px-4 rounded-full text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:brightness-105 active:scale-[0.98] whitespace-nowrap shadow-[0_8px_22px_-4px_rgba(0,119,255,0.75)]"
                      style={{
                        background: 'linear-gradient(180deg, #1698FF 0%, #0066E8 100%)',
                      }}
                    >
                      {iosInstalledOnThisDevice ? (
                        <ExternalLink className="h-4 w-4 shrink-0" />
                      ) : (
                        <PlusSquare className="h-4 w-4 shrink-0" />
                      )}
                      <span>{iosInstalledOnThisDevice ? t.openAppButton : t.ios.guideButton}</span>
                    </button>

                    <p className="text-[11px] font-semibold text-[#1B426F]">
                      {t.ios.trustLabel}
                    </p>
                  </div>
                </article>

                {/* 3. WINDOWS PC CARD (First-class equal card on desktop, crisp full-width featured card below Android/iOS on narrow phones) */}
                <article
                  data-platform-card="windows"
                  className={`col-span-2 md:col-span-1 relative overflow-hidden rounded-[22px] p-4 sm:p-5 flex flex-col justify-between text-center transition-transform duration-200 ${
                    recommended === 'windows'
                      ? 'ring-2 ring-indigo-400 shadow-[0_14px_34px_-10px_rgba(99,102,241,0.42)]'
                      : 'border border-white/90 shadow-[0_10px_28px_-12px_rgba(15,65,120,0.28)]'
                  }`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(235,244,255,0.92) 100%)',
                  }}
                >
                  {/* Subtle Watermark Silhouette */}
                  <div className="pointer-events-none absolute -right-3 top-5 opacity-[0.07] text-indigo-700">
                    <WindowsLogoSvg className="h-24 w-24 sm:h-28 sm:w-28" />
                  </div>

                  <div className="relative z-10 flex flex-col items-center">
                    {recommended === 'windows' && (
                      <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        {t.recommendedTag}
                      </span>
                    )}
                    <div className="h-11 w-11 sm:h-12 sm:w-12 flex items-center justify-center text-[#0094E8] drop-shadow-sm">
                      <WindowsLogoSvg className="h-9 w-9 sm:h-10 sm:w-10" />
                    </div>
                    <h3 className="mt-1.5 text-base sm:text-xl font-bold text-[#081F44]">
                      {t.windows.title}
                    </h3>
                    <p className="mt-1 text-[11.5px] sm:text-xs text-[#2B4B75] leading-snug min-h-[2.1rem] flex items-center justify-center">
                      {t.windows.description}
                    </p>
                  </div>

                  <div className="relative z-10 mt-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleNativeInstallAction('windows')}
                      disabled={installOutcome === 'prompting'}
                      className="w-full min-h-[44px] px-3 sm:px-4 rounded-full text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:brightness-105 active:scale-[0.98] disabled:opacity-70 whitespace-nowrap shadow-[0_8px_22px_-4px_rgba(79,70,229,0.72)]"
                      style={{
                        background:
                          'linear-gradient(135deg, #6366F1 0%, #3B82F6 52%, #06B6D4 100%)',
                      }}
                    >
                      {windowsInstalledOnThisDevice ? (
                        <ExternalLink className="h-4 w-4 shrink-0" />
                      ) : (
                        <Monitor className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {windowsInstalledOnThisDevice
                          ? t.openAppButton
                          : installOutcome === 'prompting'
                            ? t.windows.installingButton
                            : t.windows.installButton}
                      </span>
                    </button>

                    <p className="text-[11px] font-semibold text-[#233B6E]">
                      {t.windows.trustLabel}
                    </p>
                  </div>
                </article>
              </div>

              {/* Honest Browser Fallback Instructions when native beforeinstallprompt isn't available */}
              {activeFallbackCard === 'android' && (
                <div
                  role="region"
                  aria-label={t.android.fallbackTitle}
                  className="rounded-2xl border border-emerald-400/50 bg-[#062442] text-white p-4 sm:p-5 space-y-2.5 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-emerald-300">
                      <AndroidLogoSvg className="h-5 w-5" />
                      <span>{t.android.fallbackTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveFallbackCard(null)}
                      aria-label={t.android.closeFallback}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <ol className="space-y-1.5 text-xs text-sky-100/90 list-decimal list-inside">
                    {t.android.fallbackSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {activeFallbackCard === 'windows' && (
                <div
                  role="region"
                  aria-label={t.windows.fallbackTitle}
                  className="rounded-2xl border border-cyan-400/50 bg-[#06204A] text-white p-4 sm:p-5 space-y-3 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                      <Monitor className="h-5 w-5" />
                      <span>{t.windows.fallbackTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveFallbackCard(null)}
                      aria-label={t.windows.closeFallback}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-cyan-300/20 bg-white/5 p-3 space-y-1.5">
                      <p className="font-bold text-cyan-200">{t.windows.edgeLabel}</p>
                      <ol className="space-y-1 text-sky-100/85 list-decimal list-inside">
                        {t.windows.edgeSteps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="rounded-xl border border-indigo-300/20 bg-white/5 p-3 space-y-1.5">
                      <p className="font-bold text-indigo-200">{t.windows.chromeLabel}</p>
                      <ol className="space-y-1 text-sky-100/85 list-decimal list-inside">
                        {t.windows.chromeSteps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                  <p className="text-[11px] text-cyan-200/85">{t.windows.pwaNote}</p>
                </div>
              )}
            </div>
          </div>

          {/* QUICK INSTALLATION GUIDE FOR IPHONE (Horizontal 4-Step Connected Cards) */}
          <section aria-labelledby="quick-iphone-guide-heading" className="space-y-5">
            <div className="flex items-center gap-3 px-2">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#0B4A8B]/40" />
              <h2
                id="quick-iphone-guide-heading"
                className="text-center text-sm sm:text-base font-bold text-[#072351] [text-wrap:balance]"
              >
                {t.quickIos.heading}
              </h2>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#0B4A8B]/40" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => handleOpenIosGuide(idx)}
                    className="group relative w-full h-full min-h-[126px] rounded-2xl border border-white/90 bg-white/88 hover:bg-white p-3 pt-5 flex flex-col items-center justify-between text-center shadow-[0_10px_24px_-12px_rgba(10,60,120,0.3)] hover:shadow-[0_14px_28px_-10px_rgba(14,165,233,0.45)] transition-all cursor-pointer"
                  >
                    {/* Blue Circular Step Badge Peeking Above Top Edge */}
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-gradient-to-b from-[#259DFF] to-[#006BE0] border-2 border-white text-[11px] font-bold text-white flex items-center justify-center shadow-md font-mono-num">
                      {idx + 1}
                    </span>

                    <p className="text-xs font-bold text-[#0A2552] leading-tight">
                      {t.quickIos.steps[idx]}
                    </p>

                    <div className="mt-2.5 flex items-center justify-center">
                      {idx === 0 && (
                        <span className="h-11 w-11 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#0284C7] p-1 shadow-md flex items-center justify-center">
                          <Compass className="h-7 w-7 text-white" />
                        </span>
                      )}
                      {idx === 1 && (
                        <span className="h-11 w-11 rounded-xl border border-sky-200 bg-sky-50 flex items-center justify-center text-[#0284C7] shadow-sm">
                          <Share className="h-6 w-6" />
                        </span>
                      )}
                      {idx === 2 && (
                        <span className="h-11 w-11 rounded-xl border border-sky-200 bg-sky-50 flex items-center justify-center text-[#0284C7] shadow-sm">
                          <PlusSquare className="h-6 w-6" />
                        </span>
                      )}
                      {idx === 3 && (
                        <span className="h-12 w-12 rounded-xl border border-[#E9C46A]/85 bg-[#FDFBF7] p-0.5 shadow-[0_0_16px_rgba(234,179,8,0.4)] flex items-center justify-center overflow-hidden">
                          <img
                            src={resolvePublicAsset('qalb-logo.jpg')}
                            alt=""
                            className="h-full w-full rounded-[9px] object-cover"
                          />
                        </span>
                      )}
                    </div>
                  </button>

                  {idx < 3 && (
                    <ChevronRight
                      aria-hidden="true"
                      className={`hidden md:block absolute -right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0C4A88] z-10 ${
                        t.dir === 'rtl' ? 'rotate-180 -left-3.5 right-auto' : ''
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* DESKTOP QR CODE DARK NAVY PANEL */}
          <section
            aria-labelledby="desktop-qr-heading"
            className="relative overflow-hidden rounded-[24px] border border-cyan-300/60 bg-gradient-to-r from-[#06183D] via-[#0B2962] to-[#051536] p-4 sm:p-5 text-white shadow-[0_18px_46px_-10px_rgba(6,24,61,0.75),0_0_26px_-8px_rgba(34,211,238,0.5)]"
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-5">
              {/* Left: Real Scannable QR Code */}
              <div className="flex items-center gap-4 w-full sm:w-auto">
                <RealQrCode value={shareUrl} size={104} label={t.qrPanel.heading} />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-cyan-300">
                    <Monitor className="h-5 w-5 shrink-0" />
                    <h2 id="desktop-qr-heading" className="text-base sm:text-lg font-bold text-white">
                      {t.qrPanel.heading}
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-sky-100/90 leading-snug">
                    {t.qrPanel.description}
                  </p>
                  <p
                    dir="ltr"
                    className="text-[11px] font-mono-num text-cyan-200/85 truncate max-w-[260px] sm:max-w-xs"
                  >
                    {shareUrl}
                  </p>
                </div>
              </div>

              {/* Right: Copy Link + Native Web Share Controls */}
              <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-2xl border border-cyan-300/60 bg-white/10 hover:bg-white/18 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(34,211,238,0.22)]"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-300 shrink-0" />
                  ) : (
                    <Copy className="h-4 w-4 text-cyan-300 shrink-0" />
                  )}
                  <span>{copiedLink ? t.qrPanel.copiedButton : t.qrPanel.copyButton}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShareInstallUrl()}
                  aria-label={t.qrPanel.shareButton}
                  className="min-h-[44px] px-4 rounded-2xl border border-sky-300/45 bg-gradient-to-r from-sky-500/80 to-cyan-500/80 hover:brightness-110 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                >
                  {sharedLinkFeedback ? (
                    <Check className="h-4 w-4 shrink-0" />
                  ) : (
                    <Share2 className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {sharedLinkFeedback ? t.qrPanel.sharedFeedback : t.qrPanel.shareButton}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* FOUR NEON BENEFIT INDICATORS */}
          <section aria-label="Benefits" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            {t.benefits.map((benefit, index) => {
              const iconConfig = [
                {
                  Icon: ShieldCheck,
                  ring: 'border-emerald-300/60 bg-emerald-500/18 text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.45)]',
                },
                {
                  Icon: Zap,
                  ring: 'border-cyan-300/60 bg-cyan-500/18 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.45)]',
                },
                {
                  Icon: WifiOff,
                  ring: 'border-sky-300/60 bg-sky-500/18 text-sky-200 shadow-[0_0_18px_rgba(56,189,248,0.45)]',
                },
                {
                  Icon: Heart,
                  ring: 'border-violet-300/60 bg-violet-500/18 text-violet-300 shadow-[0_0_18px_rgba(167,139,250,0.45)]',
                },
              ][index];

              const IconComp = iconConfig.Icon;
              return (
                <div
                  key={benefit.title}
                  className="rounded-2xl border border-cyan-300/35 bg-[#061D46]/88 backdrop-blur-md px-3 py-2.5 flex items-center gap-2.5 text-white shadow-md"
                >
                  <span
                    className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${iconConfig.ring}`}
                  >
                    <IconComp className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white leading-tight">
                      {benefit.title}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-sky-200/85 leading-snug">
                      {benefit.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      {/* DECORATIVE ILLUMINATED FOOTER */}
      <footer className="relative overflow-hidden pt-16 pb-6 pb-safe text-center text-white">
        <FooterMosqueSilhouette />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pt-12">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-cyan-200/60" />
            <p className="font-display text-sm sm:text-base font-medium tracking-wide text-sky-100 drop-shadow-[0_2px_8px_rgba(4,16,43,0.9)]">
              {t.footerTagline}
            </p>
            <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-cyan-200/60" />
          </div>
        </div>
      </footer>

      {/* Interactive 4-Step iOS Safari Installation Modal */}
      <IosTutorialModal
        isOpen={tutorialOpen}
        initialStep={tutorialInitialStep}
        t={t}
        shareUrl={shareUrl}
        deviceProfile={deviceProfile}
        onClose={() => setTutorialOpen(false)}
      />
    </div>
  );
}

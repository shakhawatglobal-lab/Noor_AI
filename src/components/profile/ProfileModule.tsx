import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  HardDrive,
  Heart,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { CURRENT_APP_VERSION } from '../../data/appUpdates';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import { getTranslations } from '../../i18n/translations';
import { api } from '../../services/api';
import {
  getAudioCachedSurahNumbers,
  getOfflineSurahNumbers,
} from '../../services/offlineQuran';
import { usePWAInstall } from '../../services/pwa';
import type { BookmarkType } from '../../types/noor';
import { navigateToInstallCenter } from '../../utils/installRoute';
import {
  copyToClipboard,
  formatSavedItemShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import { ArabicStyleSelector } from '../settings/ArabicStyleSelector';
import { EmptyState, FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

export function ProfileModule() {
  const {
    preferences,
    prayerTimes,
    setActiveTab,
    bookmarks,
    toggleBookmark,
    favorites,
    toggleFavorite,
    readingProgress,
    openSurah,
    openTool,
    openWhatsNewCenter,
    unreadAnnouncementsCount,
    prayerLogs,
    tasbihItems,
    quizAttempts,
    learningProgress,
    isOnline,
    syncStatus,
    lastSyncedAt,
    authUser,
    authConfig,
    authLoading,
    authError,
    clearAuthError,
    pendingMergeSummary,
    loginWithEmail,
    registerWithEmail,
    loginWithGooglePopup,
    logoutAccount,
    confirmGuestMerge,
    dismissGuestMergeAndUseCloud,
    syncNow,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const { isStandalone, isIos, canPromptNative, promptInstall } = usePWAInstall();

  const [savedCollection, setSavedCollection] = useState<'bookmarks' | 'favorites'>('bookmarks');
  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | BookmarkType>('all');
  const [savedSearch, setSavedSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const [installHelpMode, setInstallHelpMode] = useState<
    'ios_instructions' | 'manual_instructions' | null
  >(null);

  const [offlineSurahCount, setOfflineSurahCount] = useState(4);
  const [audioSurahCount, setAudioSurahCount] = useState(0);

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [accountNotice, setAccountNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [sSet, aSet] = await Promise.all([
        getOfflineSurahNumbers(),
        Promise.resolve(getAudioCachedSurahNumbers()),
      ]);
      if (active) {
        setOfflineSurahCount(sSet.size);
        setAudioSurahCount(aSet.size);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const todayKey = getLocationDateKey(
    prayerTimes?.timezone ?? preferences.location.timezone
  );
  const todayLog = prayerLogs[todayKey];
  const todayPrayersDone = todayLog
    ? [
        todayLog.fajr,
        todayLog.dhuhr,
        todayLog.asr,
        todayLog.maghrib,
        todayLog.isha,
      ].filter(Boolean).length
    : 0;

  const totalTasbihLifetime = useMemo(
    () => tasbihItems.reduce((sum, item) => sum + item.totalLifetime, 0),
    [tasbihItems]
  );

  const filteredSavedItems = useMemo(() => {
    const sourceList = savedCollection === 'bookmarks' ? bookmarks : favorites;
    const qRaw = savedSearch.trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    return sourceList.filter((item) => {
      if (bookmarkFilter !== 'all' && item.type !== bookmarkFilter) return false;
      if (!qRaw) return true;
      return (
        item.title.toLowerCase().includes(qLower) ||
        item.subtitle.toLowerCase().includes(qLower) ||
        (item.translation?.toLowerCase().includes(qLower) ?? false) ||
        (item.translation?.includes(qRaw) ?? false) ||
        (item.reference?.toLowerCase().includes(qLower) ?? false) ||
        (item.arabic?.includes(qRaw) ?? false) ||
        (qNormAr.length > 0 &&
          Boolean(item.arabic) &&
          normalizeArabicForSearch(item.arabic!).includes(qNormAr))
      );
    });
  }, [savedCollection, bookmarks, favorites, bookmarkFilter, savedSearch]);

  const handleInstallClick = async () => {
    const outcome = await promptInstall();
    if (outcome === 'ios_instructions' || outcome === 'manual_instructions') {
      setInstallHelpMode(outcome);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setAccountNotice(null);
    if (authTab === 'login') {
      const ok = await loginWithEmail(emailInput, passwordInput);
      if (ok) {
        setPasswordInput('');
        setAccountNotice('Signed in and synchronized.');
      }
    } else {
      const ok = await registerWithEmail(nameInput, emailInput, passwordInput);
      if (ok) {
        setPasswordInput('');
        setAccountNotice('Account created and linked safely.');
      }
    }
  };

  const handlePasswordResetCheck = async () => {
    clearAuthError();
    setAccountNotice(null);
    if (!emailInput.trim()) {
      setAccountNotice('Enter your email above to check password reset availability.');
      return;
    }
    try {
      await api.auth.requestPasswordReset(emailInput.trim());
      setAccountNotice('Password reset instructions sent.');
    } catch (err) {
      setAccountNotice(
        err instanceof Error
          ? err.message
          : 'Automated reset email is not configured on this server yet.'
      );
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountNotice(null);
    try {
      await api.auth.changePassword({
        currentPassword: currentPasswordInput || undefined,
        newPassword: newPasswordInput,
      });
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setShowChangePassword(false);
      setAccountNotice('Account password updated securely.');
    } catch (err) {
      setAccountNotice(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    }
  };

  const handleCopySaved = async (item: {
    id: string;
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await copyToClipboard(formatSavedItemShareText(item));
    if (res.ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } else if (res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  const handleShareSaved = async (item: {
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await shareIslamicText({
      title: item.title,
      text: formatSavedItemShareText(item),
    });
    if (res.method === 'clipboard') {
      setShareNote('Copied to clipboard for sharing.');
      setTimeout(() => setShareNote(null), 2500);
    } else if (res.method === 'failed' && res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <FeatureHeroBanner
        accent="royal"
        arabicTitle="حِسَابِي وَمَكْتَبَتِي"
        title={t.profile.title}
        subtitle={t.profile.subtitle}
        icon={<User className="h-6 w-6 text-white" />}
        action={
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/30 px-3.5 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>
        }
      />

      {/* What's New & App Updates Entry Card */}
      <SurfaceCard
        accent="emerald"
        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <span className="relative h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-600 text-white shadow-md shadow-teal-500/25 flex items-center justify-center shrink-0">
            <Bell className="h-5 w-5" />
            {unreadAnnouncementsCount > 0 && (
              <span
                data-testid="profile-whats-new-badge"
                className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] px-1 rounded-full bg-amber-400 text-[#09182D] text-[10px] font-extrabold tabular-nums flex items-center justify-center shadow"
              >
                {unreadAnnouncementsCount}
              </span>
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
              <span className="font-bold text-[#0C1E38] dark:text-[#F0F7FF] text-sm">
                {preferences.language === 'bn'
                  ? 'নূর এআই আপডেট ও নতুন ফিচার'
                  : preferences.language === 'ar'
                    ? 'تحديثات نور AI وما الجديد'
                    : "What's New in Noor AI"}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">v{CURRENT_APP_VERSION}</span>
              {unreadAnnouncementsCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {unreadAnnouncementsCount} new
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4] mt-0.5 truncate">
              {preferences.language === 'bn'
                ? 'প্রকৃতি-সংযুক্ত হোম থিম, 3D মুসহাফ পৃষ্ঠা উল্টানো ও নতুন ফিচার দেখুন'
                : preferences.language === 'ar'
                  ? 'استكشف المظهر الطبيعي وتقليب صفحات المصحف وتحديثات التطبيق'
                  : 'Explore Nature-Integrated Home, 3D Mushaf page turning & recent releases'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="profile-open-whats-new-btn"
          onClick={openWhatsNewCenter}
          className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 text-white text-xs font-bold shadow-sm hover:brightness-105 transition-all cursor-pointer shrink-0"
        >
          {preferences.language === 'bn'
            ? 'আপডেট কেন্দ্র খুলুন'
            : preferences.language === 'ar'
              ? 'افتح مركز التحديثات'
              : "Open What's New"}
        </button>
      </SurfaceCard>

      {/* Top Colorful Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SurfaceCard accent="sky" className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">Salah Today</p>
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shadow-sm">
              <Sun className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
            {todayPrayersDone} / 5
          </p>
        </SurfaceCard>

        <SurfaceCard accent="emerald" className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">Quran Progress</p>
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <button
            type="button"
            onClick={() => openSurah(readingProgress.surahNumber)}
            className="text-start font-display text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer truncate block w-full"
            title={`${readingProgress.surahNameEnglish} · ${readingProgress.ayahNumber}`}
          >
            {readingProgress.surahNameEnglish} · {readingProgress.ayahNumber}
          </button>
        </SurfaceCard>

        <SurfaceCard accent="violet" className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
              {t.profile.lifetimeTasbih}
            </p>
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
            {totalTasbihLifetime.toLocaleString()}
          </p>
        </SurfaceCard>

        <SurfaceCard accent="amber" className="p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
              Learning &amp; Quizzes
            </p>
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
              <Award className="h-4 w-4" />
            </span>
          </div>
          <button
            type="button"
            onClick={() => openTool('quiz')}
            className="text-start cursor-pointer group flex items-baseline justify-between gap-2"
          >
            <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0C1E38] dark:text-[#F0F7FF] group-hover:text-amber-600 dark:group-hover:text-amber-300">
              {learningProgress.completedTopicIds.length}/27
            </span>
            <span className="font-mono-num text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
              {quizAttempts.length} quizzes
            </span>
          </button>
        </SurfaceCard>
      </div>

      {/* Prominent "Get Noor AI / Install App" & Offline Storage Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <SurfaceCard accent="sky" className="p-4 sm:p-6 islamic-lattice flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {t.profile.installTitle}
                </h3>
                {isStandalone && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {t.profile.installedBadge}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                {t.profile.installSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isStandalone && (
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>
                  {canPromptNative
                    ? t.profile.installButton
                    : isIos
                      ? t.profile.iosInstallTitle
                      : t.profile.installButton}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={navigateToInstallCenter}
              className="min-h-[44px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>
                {preferences.language === 'bn'
                  ? 'ইনস্টল ও শেয়ার পেজ'
                  : preferences.language === 'ar'
                    ? 'مركز التثبيت والمشاركة'
                    : 'Install & Share Center'}
              </span>
            </button>
            <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
              Works offline after first visit · Prayer Times, Qibla, Tasbih &amp; Cached Quran
            </span>
          </div>

          {installHelpMode && (
            <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3.5 text-xs space-y-1.5 text-[#0C1E38] dark:text-sky-100">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {installHelpMode === 'ios_instructions'
                    ? t.profile.iosInstallTitle
                    : t.profile.installTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setInstallHelpMode(null)}
                  className="text-xs underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              {installHelpMode === 'ios_instructions' ? (
                <div className="space-y-1 text-[#35506E] dark:text-sky-100/80">
                  <p>{t.profile.iosInstallStep1}</p>
                  <p>{t.profile.iosInstallStep2}</p>
                </div>
              ) : (
                <p className="text-[#35506E] dark:text-sky-100/80">
                  {t.profile.manualInstallHint}
                </p>
              )}
            </div>
          )}
        </SurfaceCard>

        {/* Offline Storage Status Card */}
        <SurfaceCard accent="emerald" className="p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {t.profile.offlineDataTitle}
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  IndexedDB local sanctuary ·{' '}
                  {isOnline ? t.status.online : t.status.offline}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                isOnline
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Cloud className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              <span>
                {syncStatus === 'syncing'
                  ? t.status.syncing
                  : !isOnline
                    ? t.status.offline
                    : syncStatus === 'sync_error'
                      ? 'Sync retry'
                      : t.status.synced}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 text-center">
            <div className="rounded-xl border border-emerald-400/20 dark:border-emerald-400/20 p-2 sm:p-3 bg-emerald-50/50 dark:bg-[#09182D]">
              <p className="font-mono-num text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {offlineSurahCount}
              </p>
              <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                {t.profile.cachedSurahsCount}
              </p>
            </div>
            <div className="rounded-xl border border-sky-400/20 dark:border-sky-400/20 p-2 sm:p-3 bg-sky-50/50 dark:bg-[#09182D]">
              <p className="font-mono-num text-base sm:text-lg font-bold text-sky-700 dark:text-sky-300">
                {audioSurahCount}
              </p>
              <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                {t.profile.cachedAudioCount}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-400/20 dark:border-indigo-400/20 p-2 sm:p-3 bg-indigo-50/50 dark:bg-[#09182D]">
              <p className="font-mono-num text-base sm:text-lg font-bold text-indigo-700 dark:text-indigo-300">
                {Object.keys(prayerLogs).length}
              </p>
              <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                {t.profile.salahDaysLogged}
              </p>
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Optional Account, Guest Merge Prompt & Sync Card */}
      <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {t.profile.accountTitle}
              </h3>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                {authUser
                  ? `${authUser.name} (${authUser.email}) · ${authUser.authProvider === 'google' ? 'Google' : 'Email'}`
                  : t.profile.guestBadge}
              </p>
            </div>
          </div>

          {authUser && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void syncNow()}
                className="min-h-[38px] px-3.5 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-700 dark:text-sky-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.profile.syncNowBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutAccount()}
                className="min-h-[38px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.profile.logoutBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Pending Guest -> Account Merge Confirmation */}
        {pendingMergeSummary && authUser && (
          <div className="rounded-2xl border-2 border-sky-400/45 bg-sky-500/10 p-4 space-y-3">
            <h4 className="text-sm font-semibold text-[#0C1E38] dark:text-sky-100">
              {t.profile.mergeTitle}
            </h4>
            <p className="text-xs leading-relaxed text-[#35506E] dark:text-sky-100/80">
              {t.profile.mergeBody}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono-num text-sky-800 dark:text-sky-200">
              <span>Bookmarks: {pendingMergeSummary.guestBookmarksCount}</span>
              <span>· Favorites: {pendingMergeSummary.guestFavoritesCount}</span>
              <span>· Salah Days: {pendingMergeSummary.guestPrayerDaysCount}</span>
              <span>· Dhikr: {pendingMergeSummary.guestTasbihLifetime}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void confirmGuestMerge('latest')}
                className="noor-btn-3d min-h-[40px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
              >
                {t.profile.mergeConfirmBtn}
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void dismissGuestMergeAndUseCloud()}
                className="min-h-[40px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-medium text-[#496584] dark:text-[#98B4D4] cursor-pointer"
              >
                {t.profile.mergeSkipBtn}
              </button>
            </div>
          </div>
        )}

        {(authError || accountNotice) && (
          <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-xs text-[#0C1E38] dark:text-sky-100 flex items-center justify-between gap-2">
            <span>{authError || accountNotice}</span>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setAccountNotice(null);
              }}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {authUser ? (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
              <span>{t.profile.logoutNote}</span>
              {lastSyncedAt && (
                <span className="font-mono-num">
                  Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowChangePassword((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 px-3 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {authUser.hasPassword ? 'Change Account Password' : 'Set Local Password'}
              </span>
            </button>

            {showChangePassword && (
              <form
                onSubmit={(e) => void handleChangePassword(e)}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1"
              >
                {authUser.hasPassword && (
                  <input
                    type="password"
                    required
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    placeholder="Current password"
                    className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                  />
                )}
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="New password (8+ chars)"
                  className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                />
                <button
                  type="submit"
                  className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
                >
                  Save Password
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {t.profile.guestDescription}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    authTab === 'login'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {t.profile.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    authTab === 'register'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {t.profile.registerTab}
                </button>
              </div>

              {authConfig?.googleOAuthConfigured ? (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void loginWithGooglePopup()}
                  className="w-full sm:w-auto min-h-[40px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400/60 disabled:opacity-50 cursor-pointer text-center"
                >
                  {t.profile.continueGoogle}
                </button>
              ) : (
                <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                  Google Sign-In requires GOOGLE_CLIENT_ID &amp; GOOGLE_CLIENT_SECRET
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => void handleAuthSubmit(e)}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              {authTab === 'register' && (
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={t.profile.nameLabel}
                  aria-label={t.profile.nameLabel}
                  className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                />
              )}
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={t.profile.emailLabel}
                aria-label={t.profile.emailLabel}
                className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <input
                type="password"
                required
                minLength={8}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={t.profile.passwordLabel}
                aria-label={t.profile.passwordLabel}
                className="min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="noor-btn-3d min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {authTab === 'login' ? (
                  <>
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{t.profile.signInBtn}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t.profile.createAccountBtn}</span>
                  </>
                )}
              </button>
            </form>

            {authTab === 'login' && (
              <div className="flex items-center justify-between text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                <button
                  type="button"
                  onClick={() => void handlePasswordResetCheck()}
                  className="underline hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                >
                  Forgot password?
                </button>
                {!isOnline && <span>Connect briefly to sign in or register.</span>}
              </div>
            )}
          </div>
        )}
      </SurfaceCard>

      {/* Global Arabic Display Style & Centralized Settings Hub Shortcut */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <SurfaceCard accent="violet" className="p-4 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              {preferences.language === 'bn'
                ? 'আরবি ফন্ট স্টাইল (গ্লোবাল)'
                : 'Global Arabic Typography Style'}
            </h3>
            <p className="mt-1 text-xs text-[#496584] dark:text-[#98B4D4]">
              {preferences.language === 'bn'
                ? 'কুরআন, দোয়া, হাদিস ও বুকমার্কের আরবি লেখা নূরানী বা স্ট্যান্ডার্ড শৈলীতে দেখুন'
                : 'Applies globally across Digital Quran, Duas, Hadiths & Bookmarks'}
            </p>
          </div>
          <ArabicStyleSelector />
        </SurfaceCard>

        <SurfaceCard accent="sky" className="p-4 sm:p-6 flex flex-col justify-between gap-4 islamic-lattice">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-sky-400 to-teal-500 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {preferences.language === 'bn'
                  ? 'সব সেটিংস এক জায়গায়'
                  : 'All App Preferences & Controls'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                Theme, language, GPS &amp; prayer methods, Quran reading layers, Adhan audio, browser alerts, and offline PDF storage are now organized cleanly inside Settings.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-sky-300/40 dark:border-sky-400/20 px-3 py-2.5 bg-sky-50/60 dark:bg-[#09152B]">
              <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">Theme &amp; Language</span>
              <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] capitalize">
                {preferences.appTheme === 'premium-3d' ? 'Noor Premium 3D' : 'Classic Noor'} · {preferences.theme} · {preferences.language.toUpperCase()}
              </p>
            </div>
            <div className="rounded-xl border border-sky-300/40 dark:border-sky-400/20 px-3 py-2.5 bg-sky-50/60 dark:bg-[#09152B]">
              <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">Location &amp; Method</span>
              <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                {preferences.location.city} · {preferences.madhab}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            <span>
              {preferences.language === 'bn' ? 'সেটিংস খুলুন' : 'Open Centralized Settings'}
            </span>
          </button>
        </SurfaceCard>
      </div>

      {/* Saved Bookmarks & Favorites Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              Saved Library ({bookmarks.length} {t.profile.savedBookmarks} · {favorites.length}{' '}
              {t.profile.savedFavorites})
            </h3>
            <p className="text-xs text-[#5C7896] dark:text-[#86A4C4] mt-0.5">
              {authUser
                ? 'Stored locally in IndexedDB and synced to your personal account.'
                : 'Stored locally offline in IndexedDB and SQLite guest storage.'}
            </p>
          </div>

          <div className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
            <button
              type="button"
              onClick={() => setSavedCollection('bookmarks')}
              className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                savedCollection === 'bookmarks'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedCollection('favorites');
                if (bookmarkFilter === 'ai_answer') setBookmarkFilter('all');
              }}
              className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                savedCollection === 'favorites'
                  ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-sm'
                  : 'text-[#496584] dark:text-[#98B4D4]'
              }`}
            >
              <Heart className="h-3.5 w-3.5 shrink-0" />
              <span>Favorites ({favorites.length})</span>
            </button>
          </div>
        </div>

        {/* Search Saved Items + Type Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5C7896] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={savedSearch}
              onChange={(e) => setSavedSearch(e.target.value)}
              placeholder={`Search saved ${savedCollection} in English, বাংলা, العربية, or reference...`}
              aria-label="Search saved library"
              className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            {savedSearch && (
              <button
                type="button"
                onClick={() => setSavedSearch('')}
                aria-label="Clear saved search"
                className="absolute ltr:right-1.5 rtl:left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5C7896] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ayah', label: 'Quran' },
                { id: 'dua', label: 'Dua' },
                { id: 'hadith', label: 'Hadith' },
                ...(savedCollection === 'bookmarks'
                  ? [{ id: 'ai_answer' as const, label: 'AI Answers' }]
                  : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBookmarkFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  bookmarkFilter === tab.id
                    ? 'noor-btn-3d text-white'
                    : 'bg-sky-100/80 dark:bg-[#09152B] text-[#496584] dark:text-[#98B4D4]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {shareNote && (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {shareNote}
          </p>
        )}

        {filteredSavedItems.length === 0 ? (
          <EmptyState
            title={`No ${savedCollection} matched`}
            description={
              savedSearch
                ? 'Try clearing your search filter or switching tabs.'
                : 'Save Duas, Hadiths, Quran Ayahs, or Noor AI answers to keep them organized here.'
            }
            action={
              <button
                type="button"
                onClick={() => openSurah(readingProgress.surahNumber)}
                className="noor-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Open Quran</span>
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSavedItems.map((item) => (
              <SurfaceCard
                key={item.id}
                accent={savedCollection === 'bookmarks' ? 'amber' : 'orange'}
                className="p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                        {savedCollection === 'bookmarks' ? (
                          <Bookmark className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        ) : (
                          <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                        )}
                        <span className="truncate">{item.subtitle}</span>
                      </p>
                      <h4 className="mt-1 text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                        {item.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove from ${savedCollection}`}
                      onClick={() => {
                        if (savedCollection === 'bookmarks') {
                          void toggleBookmark(item as (typeof bookmarks)[number]);
                        } else {
                          void toggleFavorite(item as (typeof favorites)[number]);
                        }
                      }}
                      className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C7896] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {item.arabic && (
                    <p
                      dir="rtl"
                      className="font-arabic text-xl text-right text-[#0C1E38] dark:text-[#F0F7FF]"
                    >
                      {item.arabic}
                    </p>
                  )}

                  {item.translation && (
                    <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4] whitespace-pre-line line-clamp-4">
                      {item.translation}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4] truncate max-w-full">
                    {item.reference ?? ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopySaved(item)}
                      aria-label={`Copy ${item.title}`}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareSaved(item)}
                      aria-label={`Share ${item.title}`}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-500/10 dark:hover:bg-sky-400/15 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

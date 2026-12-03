import React, { useEffect, useMemo, useState } from 'react';
import {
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
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import { getTranslations } from '../../i18n/translations';
import { api } from '../../services/api';
import {
  getAudioCachedSurahNumbers,
  getOfflineSurahNumbers,
} from '../../services/offlineQuran';
import { usePWAInstall } from '../../services/pwa';
import type { AppLanguage, BookmarkType } from '../../types/noor';
import {
  copyToClipboard,
  formatSavedItemShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function ProfileModule() {
  const {
    preferences,
    prayerTimes,
    updatePreferences,
    toggleTheme,
    bookmarks,
    toggleBookmark,
    favorites,
    toggleFavorite,
    readingProgress,
    openSurah,
    openTool,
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

  // PWA Install instruction modal state
  const [installHelpMode, setInstallHelpMode] = useState<
    'ios_instructions' | 'manual_instructions' | null
  >(null);

  // Offline inventory counts
  const [offlineSurahCount, setOfflineSurahCount] = useState(4);
  const [audioSurahCount, setAudioSurahCount] = useState(0);

  // Optional Account Forms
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
      <SectionHeader title={t.profile.title} subtitle={t.profile.subtitle} />

      {/* Top Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <SurfaceCard className="p-4 sm:p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-[#436468] dark:text-[#8FB4B8]">Salah Today</p>
          <p className="mt-2 font-mono-num text-2xl sm:text-3xl font-bold text-[#071A1E] dark:text-[#E6F7F8]">
            {todayPrayersDone} / 5
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-[#436468] dark:text-[#8FB4B8]">Quran Progress</p>
          <button
            type="button"
            onClick={() => openSurah(readingProgress.surahNumber)}
            className="mt-2 text-start font-display text-base sm:text-lg font-semibold text-teal-700 dark:text-cyan-300 hover:underline cursor-pointer truncate block w-full"
            title={`${readingProgress.surahNameEnglish} · ${readingProgress.ayahNumber}`}
          >
            {readingProgress.surahNameEnglish} · {readingProgress.ayahNumber}
          </button>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-[#436468] dark:text-[#8FB4B8]">
            {t.profile.lifetimeTasbih}
          </p>
          <p className="mt-2 font-mono-num text-2xl sm:text-3xl font-bold text-[#071A1E] dark:text-[#E6F7F8]">
            {totalTasbihLifetime.toLocaleString()}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-4 sm:p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-[#436468] dark:text-[#8FB4B8]">
            Learning &amp; Quizzes
          </p>
          <button
            type="button"
            onClick={() => openTool('quiz')}
            className="mt-2 text-start cursor-pointer group flex items-baseline justify-between gap-2"
          >
            <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#071A1E] dark:text-[#E6F7F8] group-hover:text-teal-700 dark:group-hover:text-cyan-300">
              {learningProgress.completedTopicIds.length}/27
            </span>
            <span className="font-mono-num text-xs text-[#436468] dark:text-[#8FB4B8]">
              {quizAttempts.length} quizzes
            </span>
          </button>
        </SurfaceCard>
      </div>

      {/* Prominent "Get Noor AI / Install App" & Offline Storage Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-6 islamic-lattice flex flex-col justify-between gap-4 border-cyan-500/25">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-teal-700 dark:text-cyan-300 shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                  {t.profile.installTitle}
                </h3>
                {isStandalone && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {t.profile.installedBadge}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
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
              onClick={() => openTool('prayer-widget')}
              className="min-h-[44px] px-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-semibold text-teal-800 dark:text-cyan-200 hover:bg-cyan-500/20 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>{t.widget.openWidgetStudio}</span>
            </button>
            <span className="text-[11px] text-[#5A7A7E] dark:text-[#7FA4A8]">
              Works offline after first visit · Prayer Times, Qibla, Tasbih &amp; Cached Quran
            </span>
          </div>

          {installHelpMode && (
            <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3.5 text-xs space-y-1.5 text-[#071A1E] dark:text-cyan-100">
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
                <div className="space-y-1 text-[#233F43] dark:text-cyan-100/80">
                  <p>{t.profile.iosInstallStep1}</p>
                  <p>{t.profile.iosInstallStep2}</p>
                </div>
              ) : (
                <p className="text-[#233F43] dark:text-cyan-100/80">
                  {t.profile.manualInstallHint}
                </p>
              )}
            </div>
          )}
        </SurfaceCard>

        {/* Offline Storage Status Card */}
        <SurfaceCard className="p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                <HardDrive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                  {t.profile.offlineDataTitle}
                </h3>
                <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                  IndexedDB local sanctuary ·{' '}
                  {isOnline ? t.status.online : t.status.offline}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                isOnline
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Cloud className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              <span>
                {syncStatus === 'syncing'
                  ? t.status.syncing
                  : isOnline
                    ? t.status.synced
                    : t.status.offline}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 p-2.5 bg-teal-50/40 dark:bg-[#05141A]">
              <p className="font-mono-num text-lg font-bold text-teal-700 dark:text-cyan-300">
                {offlineSurahCount}
              </p>
              <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
                {t.profile.cachedSurahsCount}
              </p>
            </div>
            <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 p-2.5 bg-teal-50/40 dark:bg-[#05141A]">
              <p className="font-mono-num text-lg font-bold text-teal-700 dark:text-cyan-300">
                {audioSurahCount}
              </p>
              <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
                {t.profile.cachedAudioCount}
              </p>
            </div>
            <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 p-2.5 bg-teal-50/40 dark:bg-[#05141A]">
              <p className="font-mono-num text-lg font-bold text-teal-700 dark:text-cyan-300">
                {Object.keys(prayerLogs).length}
              </p>
              <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
                {t.profile.salahDaysLogged}
              </p>
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Optional Account, Guest Merge Prompt & Sync Card */}
      <SurfaceCard className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-teal-700 dark:text-cyan-300 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                {t.profile.accountTitle}
              </h3>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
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
                disabled={!isOnline || authLoading}
                onClick={() => void syncNow()}
                className="min-h-[38px] px-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-xs font-semibold text-teal-700 dark:text-cyan-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.profile.syncNowBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutAccount()}
                className="min-h-[38px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.profile.logoutBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Pending Guest -> Account Merge Confirmation */}
        {pendingMergeSummary && authUser && (
          <div className="rounded-2xl border-2 border-cyan-500/45 bg-cyan-500/10 p-4 space-y-3">
            <h4 className="text-sm font-semibold text-[#071A1E] dark:text-cyan-100">
              {t.profile.mergeTitle}
            </h4>
            <p className="text-xs leading-relaxed text-[#233F43] dark:text-cyan-100/80">
              {t.profile.mergeBody}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono-num text-teal-800 dark:text-cyan-200">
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
                className="min-h-[40px] px-4 rounded-xl border border-teal-500/25 dark:border-cyan-500/25 text-xs font-medium text-[#436468] dark:text-[#8FB4B8] cursor-pointer"
              >
                {t.profile.mergeSkipBtn}
              </button>
            </div>
          </div>
        )}

        {(authError || accountNotice) && (
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-[#071A1E] dark:text-cyan-100 flex items-center justify-between gap-2">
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
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#436468] dark:text-[#8FB4B8]">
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
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-teal-500/20 dark:border-cyan-500/25 px-3 text-xs font-medium text-[#071A1E] dark:text-[#E6F7F8] cursor-pointer"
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
                    className="min-h-[42px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-xs"
                  />
                )}
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="New password (8+ chars)"
                  className="min-h-[42px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-xs"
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
            <p className="text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
              {t.profile.guestDescription}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-teal-500/10 dark:bg-[#081C23]">
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-white dark:bg-[#113542] text-teal-700 dark:text-cyan-300 shadow-sm'
                      : 'text-[#436468] dark:text-[#8FB4B8]'
                  }`}
                >
                  {t.profile.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-white dark:bg-[#113542] text-teal-700 dark:text-cyan-300 shadow-sm'
                      : 'text-[#436468] dark:text-[#8FB4B8]'
                  }`}
                >
                  {t.profile.registerTab}
                </button>
              </div>

              {authConfig?.googleOAuthConfigured ? (
                <button
                  type="button"
                  disabled={!isOnline || authLoading}
                  onClick={() => void loginWithGooglePopup()}
                  className="min-h-[40px] px-4 rounded-xl border border-teal-500/25 dark:border-cyan-500/30 bg-white dark:bg-[#061820] text-xs font-semibold text-[#071A1E] dark:text-[#E6F7F8] hover:border-cyan-400/60 disabled:opacity-50 cursor-pointer"
                >
                  {t.profile.continueGoogle}
                </button>
              ) : (
                <span className="text-[11px] text-[#5A7A7E] dark:text-[#7FA4A8]">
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
                  className="min-h-[42px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-xs text-[#071A1E] dark:text-[#E6F7F8]"
                />
              )}
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={t.profile.emailLabel}
                aria-label={t.profile.emailLabel}
                className="min-h-[42px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-xs text-[#071A1E] dark:text-[#E6F7F8]"
              />
              <input
                type="password"
                required
                minLength={8}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={t.profile.passwordLabel}
                aria-label={t.profile.passwordLabel}
                className="min-h-[42px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-xs text-[#071A1E] dark:text-[#E6F7F8]"
              />
              <button
                type="submit"
                disabled={!isOnline || authLoading}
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
              <div className="flex items-center justify-between text-[11px] text-[#5A7A7E] dark:text-[#7FA4A8]">
                <button
                  type="button"
                  onClick={() => void handlePasswordResetCheck()}
                  className="underline hover:text-teal-700 dark:hover:text-cyan-300 cursor-pointer"
                >
                  Forgot password?
                </button>
                {!isOnline && <span>Connect briefly to sign in or register.</span>}
              </div>
            )}
          </div>
        )}
      </SurfaceCard>

      {/* Preferences Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
            {t.profile.appearanceTitle} &amp; {t.profile.languageTitle}
          </h3>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#071A1E] dark:text-[#E6F7F8]">
                Theme Mode
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                Switch between futuristic dark obsidian and serene frost light themes
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] px-4 rounded-xl border border-teal-500/20 dark:border-cyan-500/25 inline-flex items-center gap-2 text-xs font-semibold text-[#071A1E] dark:text-[#E6F7F8] hover:border-cyan-400/50 cursor-pointer shrink-0"
            >
              {preferences.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>{t.profile.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-teal-700" />
                  <span>{t.profile.darkMode}</span>
                </>
              )}
            </button>
          </div>

          <div>
            <p className="text-sm font-medium text-[#071A1E] dark:text-[#E6F7F8] mb-2">
              {t.profile.languageTitle}
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-teal-500/10 dark:bg-[#081C23] border border-teal-500/15 dark:border-cyan-500/20">
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'bn', label: 'বাংলা' },
                  { id: 'ar', label: 'العربية' },
                ] as Array<{ id: AppLanguage; label: string }>
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => void updatePreferences({ language: lang.id })}
                  className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    preferences.language === lang.id
                      ? 'bg-white dark:bg-[#113542] text-teal-700 dark:text-cyan-300 shadow-sm'
                      : 'text-[#436468] dark:text-[#8FB4B8]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
            Prayer Location &amp; Alerts
          </h3>

          <div>
            <label className="block text-xs font-medium text-[#436468] dark:text-[#8FB4B8] mb-1.5">
              Default City
            </label>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-teal-700 dark:text-cyan-300 shrink-0" />
              <select
                value={
                  PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)
                    ? preferences.location.city
                    : 'custom'
                }
                onChange={(e) => {
                  const chosen = PRESET_LOCATIONS.find(
                    (l) => l.city === e.target.value
                  );
                  if (chosen) void updatePreferences({ location: chosen });
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white dark:bg-[#041117] px-3 text-sm text-[#071A1E] dark:text-[#E6F7F8]"
              >
                {!PRESET_LOCATIONS.some((l) => l.city === preferences.location.city) && (
                  <option value="custom">
                    {preferences.location.city} ({preferences.location.country})
                  </option>
                )}
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.city} value={loc.city}>
                    {loc.city}, {loc.country}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#071A1E] dark:text-[#E6F7F8]">
                Islamic Event Reminders
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                Ramadan, Eid, Ashura &amp; Day of Arafah notices
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({
                  notifications: {
                    ...preferences.notifications,
                    islamicEvents: !preferences.notifications.islamicEvents,
                  },
                })
              }
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                preferences.notifications.islamicEvents
                  ? 'noor-btn-3d text-white'
                  : 'border border-teal-500/20 dark:border-cyan-500/25 text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              {preferences.notifications.islamicEvents && (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {preferences.notifications.islamicEvents ? 'Enabled' : 'Disabled'}
              </span>
            </button>
          </div>

          <div className="pt-3 border-t border-teal-500/15 dark:border-cyan-500/15 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#071A1E] dark:text-[#E6F7F8]">
                Adhan Audio &amp; Sound Controls
              </p>
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                Select full Adhan recordings, volume, and per-prayer audio
              </p>
            </div>
            <button
              type="button"
              onClick={() => openTool('prayer-times')}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-500/12 dark:bg-cyan-500/15 border border-teal-500/25 dark:border-cyan-400/25 text-xs font-semibold text-teal-700 dark:text-cyan-300 cursor-pointer shrink-0"
            >
              Adhan Settings
            </button>
          </div>
        </SurfaceCard>
      </div>

      {/* Saved Bookmarks & Favorites Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
              Saved Library ({bookmarks.length} {t.profile.savedBookmarks} · {favorites.length}{' '}
              {t.profile.savedFavorites})
            </h3>
            <p className="text-xs text-[#5A7A7E] dark:text-[#7FA4A8] mt-0.5">
              {authUser
                ? 'Stored locally in IndexedDB and synced to your personal account.'
                : 'Stored locally offline in IndexedDB and SQLite guest storage.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-teal-500/10 dark:bg-[#081C23] border border-teal-500/15 dark:border-cyan-500/20 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSavedCollection('bookmarks')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                savedCollection === 'bookmarks'
                  ? 'bg-white dark:bg-[#113542] text-teal-700 dark:text-cyan-300 shadow-sm'
                  : 'text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedCollection('favorites');
                if (bookmarkFilter === 'ai_answer') setBookmarkFilter('all');
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                savedCollection === 'favorites'
                  ? 'bg-white dark:bg-[#113542] text-teal-700 dark:text-cyan-300 shadow-sm'
                  : 'text-[#436468] dark:text-[#8FB4B8]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>Favorites ({favorites.length})</span>
            </button>
          </div>
        </div>

        {/* Search Saved Items + Type Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5A7A7E] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={savedSearch}
              onChange={(e) => setSavedSearch(e.target.value)}
              placeholder={`Search saved ${savedCollection} in English, বাংলা, العربية, or reference...`}
              aria-label="Search saved library"
              className="w-full min-h-[44px] rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white/95 dark:bg-[#07181E] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#071A1E] dark:text-[#E6F7F8]"
            />
            {savedSearch && (
              <button
                type="button"
                onClick={() => setSavedSearch('')}
                aria-label="Clear saved search"
                className="absolute ltr:right-1.5 rtl:left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5A7A7E] cursor-pointer"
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
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  bookmarkFilter === tab.id
                    ? 'noor-btn-3d text-white'
                    : 'bg-teal-500/10 dark:bg-[#081C23] text-[#436468] dark:text-[#8FB4B8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {shareNote && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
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
              <SurfaceCard key={item.id} className="p-5 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-teal-700 dark:text-cyan-300 flex items-center gap-1.5">
                        {savedCollection === 'bookmarks' ? (
                          <Bookmark className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                        )}
                        <span className="truncate">{item.subtitle}</span>
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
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
                      className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#5A7A7E] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {item.arabic && (
                    <p
                      dir="rtl"
                      className="font-arabic text-xl text-right text-[#071A1E] dark:text-[#E6F7F8]"
                    >
                      {item.arabic}
                    </p>
                  )}

                  {item.translation && (
                    <p className="text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8] whitespace-pre-line line-clamp-4">
                      {item.translation}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-teal-500/10 dark:border-cyan-500/15 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-[#5A7A7E] dark:text-[#7FA4A8] truncate">
                    {item.reference ?? ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopySaved(item)}
                      aria-label={`Copy ${item.title}`}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#436468] dark:text-[#8FB4B8] hover:bg-teal-500/10 dark:hover:bg-cyan-500/15 cursor-pointer"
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
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#436468] dark:text-[#8FB4B8] hover:bg-teal-500/10 dark:hover:bg-cyan-500/15 cursor-pointer"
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

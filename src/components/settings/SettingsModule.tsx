import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Check,
  Cloud,
  Database,
  Download,
  FileText,
  Globe,
  HardDrive,
  HelpCircle,
  Info,
  Languages,
  MapPin,
  Moon,
  Navigation,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Type,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  ADHAN_TRACKS,
  getAdhanTrackById,
  normalizeAdhanSettings,
} from '../../data/adhanCatalog';
import { CURRENT_APP_VERSION } from '../../data/appUpdates';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import { getPrintedQuranEditionById } from '../../data/printedQuranEditions';
import { getTranslations } from '../../i18n/translations';
import {
  adhanPlayer,
  getCachedAdhanTrackIds,
} from '../../services/adhanPlayer';
import { formatLocationLabel } from '../../services/locationService';
import {
  clearOfflineQuranCaches,
  getAudioCachedSurahNumbers,
  getOfflineSurahNumbers,
} from '../../services/offlineQuran';
import {
  previewGentleChime,
  triggerPrayerAudioAndNotification,
} from '../../services/prayerNotifications';
import {
  clearAllPrintedQuranDownloads,
  deleteEditionDownload,
  formatBytes,
  getDeviceStorageEstimate,
  subscribePrintedQuranRecords,
  type PrintedQuranRecord,
} from '../../services/printedQuranStorage';
import type {
  AdhanAudioMode,
  AppLanguage,
  CalculationMethodId,
  FontScale,
  MadhabId,
  ObligatoryPrayerKey,
  QuranLayoutMode,
  SettingsDeepLinkSection,
} from '../../types/noor';
import { resolveBrandMediaUrl } from '../../utils/appConfig';
import { resolvePublicAsset } from '../../utils/assetUrl';
import {
  MAX_GUEST_BACKUP_BYTES,
  parseAndValidateGuestBackup,
  triggerGuestBackupDownload,
  type GuestBackupSummary,
  type QalbGuestBackupPayload,
} from '../../utils/guestBackup';
import { usePrefersReducedMotion } from '../../utils/heroSceneTransition';
import { navigateToInstallCenter } from '../../utils/installRoute';
import {
  CALCULATION_METHOD_OPTIONS,
  getAsrMadhabLabel,
  getCalculationMethodLabel,
  resolvePrayerDefaultsForLocation,
} from '../../utils/prayerMethodResolver';
import { SurfaceCard } from '../ui/CommonUI';
import { WhatsNewCenterSection } from '../updates/WhatsNewCenterSection';
import { ArabicStyleSelector } from './ArabicStyleSelector';
import {
  DetailSubpageHeader,
  MenuCategoryGroup,
  MenuListRow,
} from './MenuListUI';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { QalbInfoSubpage } from './QalbInfoSubpages';
import { ThemeSelectorCard } from './ThemeSelectorCard';
import { UserAvatar } from '../profile/UserAvatar';

type SettingsScreen = 'index' | SettingsDeepLinkSection;

interface SettingsRowDef {
  id: SettingsDeepLinkSection;
  category: 'preferences' | 'prayer' | 'quran' | 'data' | 'about';
  label: string;
  subtitle?: string;
  valueHint?: string;
  badgeCount?: number;
  keywords: string;
  icon: React.ReactNode;
  testId?: string;
}

export function SettingsModule() {
  const {
    preferences,
    updatePreferences,
    updateAdhanSettings,
    toggleTheme,
    prayerTimes,
    readingProgress,
    learningProgress,
    quizAttempts,
    openSurah,
    openPrintedQuran,
    openTool,
    setActiveTab,
    locationStatus,
    refreshAutoLocation,
    requestedSettingsSection,
    clearRequestedSettingsSection,
    unreadAnnouncementsCount,
    adhanPlayerState,
    authUser,
    isOnline,
    syncStatus,
    lastSyncedAt,
    syncNow,
    profileDisplayName,
    hasCustomProfileName,
    profileAvatarUrl,
    appConfig,
    isFeatureEnabled,
    exportGuestBackup,
    importAndMergeGuestBackup,
  } = useNoor();
  const t = getTranslations(preferences.language);
  const lang = preferences.language;
  const brandName = appConfig.branding.appName || 'QALB';
  const brandLogoSrc = resolveBrandMediaUrl(appConfig.branding.logoUrl);
  const brandTagline = appConfig.branding.tagline || 'Connect Your Heart to Faith';
  const adhanEnabled = isFeatureEnabled('adhan');
  const learningEnabled = isFeatureEnabled('learning') || isFeatureEnabled('quiz');
  const printedQuranEnabled = isFeatureEnabled('printed-quran');
  const quranEnabled = isFeatureEnabled('quran');
  const offlineSyncEnabled = isFeatureEnabled('offline-sync');
  const adhan = normalizeAdhanSettings(preferences.adhanSettings, preferences.notifications);

  const [selectedScreen, setSelectedScreen] = useState<SettingsScreen>(() =>
    requestedSettingsSection ?? 'index'
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    payload: QalbGuestBackupPayload;
    summary: GuestBackupSummary;
    fileName: string;
  } | null>(null);
  const [applyBackupPreferences, setApplyBackupPreferences] = useState(false);

  const handleExportBackup = async () => {
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const payload = await exportGuestBackup();
      const fileName = triggerGuestBackupDownload(payload);
      setBackupFeedback({
        kind: 'success',
        message: `Exported ${fileName}. Your original data on this browser remains unchanged.`,
      });
    } catch (err) {
      setBackupFeedback({
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to export local backup right now.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleBackupFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackupFeedback(null);
    setPendingBackup(null);

    if (file.size > MAX_GUEST_BACKUP_BYTES) {
      setBackupFeedback({
        kind: 'error',
        message: 'Backup file exceeds the 5 MB safety limit.',
      });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseAndValidateGuestBackup(text);
      if (parsed.ok === false) {
        setBackupFeedback({ kind: 'error', message: parsed.error });
        return;
      }
      setApplyBackupPreferences(false);
      setPendingBackup({
        payload: parsed.payload,
        summary: parsed.summary,
        fileName: file.name,
      });
    } catch {
      setBackupFeedback({
        kind: 'error',
        message: 'Unable to read the selected JSON backup file.',
      });
    }
  };

  const handleConfirmBackupMerge = async () => {
    if (!pendingBackup) return;
    setBackupBusy(true);
    setBackupFeedback(null);
    try {
      const stats = await importAndMergeGuestBackup(pendingBackup.payload, {
        applyPreferences: applyBackupPreferences,
      });
      setPendingBackup(null);
      setBackupFeedback({
        kind: 'success',
        message: `Merged safely: +${stats.bookmarksAdded} bookmarks (${stats.bookmarksTotal} total), +${stats.favoritesAdded} favorites, +${stats.prayerDaysAdded} prayer days, +${stats.tasbihSessionsAdded} Tasbih sessions, +${stats.quizAttemptsAdded} quiz attempts, ${stats.completedLessonsTotal} completed lessons.${stats.preferencesApplied ? ' Saved preferences applied.' : ''}${stats.printedQuranUpdated > 0 ? ` Updated progress on ${stats.printedQuranUpdated} offline Mushaf edition(s).` : ''} Existing records were kept intact.`,
      });
    } catch (err) {
      setBackupFeedback({
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to merge the selected backup file.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  useEffect(() => {
    if (requestedSettingsSection) {
      setSelectedScreen(requestedSettingsSection);
      clearRequestedSettingsSection();
    }
  }, [requestedSettingsSection, clearRequestedSettingsSection]);

  const [pdfRecords, setPdfRecords] = useState<Record<string, PrintedQuranRecord>>({});
  const [storageEst, setStorageEst] = useState<{
    usedBytes: number;
    quotaBytes: number;
    supported: boolean;
  }>({ usedBytes: 0, quotaBytes: 0, supported: false });
  const [offlineSurahCount, setOfflineSurahCount] = useState(0);
  const [audioSurahCount, setAudioSurahCount] = useState(0);
  const [cachedAdhanCount, setCachedAdhanCount] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [clearingKey, setClearingKey] = useState<string | null>(null);

  const refreshStorageStats = async () => {
    const [surahs, est, adhanIds] = await Promise.all([
      getOfflineSurahNumbers(),
      getDeviceStorageEstimate(),
      getCachedAdhanTrackIds(),
    ]);
    setOfflineSurahCount(surahs.size);
    setAudioSurahCount(getAudioCachedSurahNumbers().size);
    setStorageEst(est);
    setCachedAdhanCount(adhanIds.length);
  };

  useEffect(() => {
    const unsub = subscribePrintedQuranRecords((next) => {
      setPdfRecords(next);
      void refreshStorageStats();
    });
    void refreshStorageStats();
    return unsub;
  }, []);

  const downloadedPdfs = useMemo(
    () => Object.values(pdfRecords).filter((r) => r.status === 'completed' || r.downloadedBytes > 0),
    [pdfRecords]
  );

  const handleTestAdhan = () => {
    if (adhan.playbackMode === 'chime') {
      previewGentleChime(adhan.volume, adhan.muted);
      return;
    }
    const nextPrayer = prayerTimes?.nextPrayer;
    const prayerKey =
      nextPrayer && nextPrayer.key !== 'sunrise'
        ? (nextPrayer.key as ObligatoryPrayerKey)
        : 'dhuhr';
    const trackId = adhan.perPrayer[prayerKey]?.adhanTrackId;
    const resolvedTrack = getAdhanTrackById(
      trackId && trackId !== 'default' ? trackId : adhan.defaultTrackId
    );
    if (adhan.playbackMode === 'silent') {
      void adhanPlayer.playTrack({
        track: resolvedTrack,
        volume: adhan.volume,
        muted: adhan.muted,
        contextLabel: `Test Adhan · ${resolvedTrack.title}`,
        kind: 'test',
      });
      return;
    }
    triggerPrayerAudioAndNotification({
      prayerName: nextPrayer?.name ?? 'Dhuhr',
      prayerKey,
      formattedTime: nextPrayer?.formattedTime ?? 'Now',
      city: preferences.location.city,
      method: preferences.calculationMethod,
      madhab: preferences.madhab,
      locationDate: prayerTimes?.locationDate ?? 'test',
      sendBrowserNotification: false,
      adhanEnabledForPrayer: true,
      adhanSettings: { ...adhan, globalEnabled: true },
      kind: 'test',
    });
  };

  const handleResetDisplayDefaults = async () => {
    await updatePreferences({
      theme: 'dark',
      arabicStyle: 'nurani',
      quranShowArabic: true,
      quranShowBengali: true,
      quranShowEnglish: false,
      quranShowBengaliTranslit: true,
      quranShowEnglishTranslit: false,
      quranArabicSize: 'lg',
      quranBengaliSize: 'md',
      quranEnglishSize: 'md',
      quranTranslitSize: 'md',
      quranLayout: 'comfortable',
      hijriAdjustment: 0,
      heroAnimationEnabled: true,
    });
    setStatusNote('Display, typography, and reading layers restored to defaults safely.');
    setTimeout(() => setStatusNote(null), 3500);
  };

  const handleClearQuranCache = async () => {
    setClearingKey('quran');
    try {
      await clearOfflineQuranCaches();
      await refreshStorageStats();
      setStatusNote(
        'Cleared cached Digital Quran Surahs & Ayah audio. Your bookmarks, prayer logs, and downloaded PDFs remain untouched.'
      );
    } finally {
      setClearingKey(null);
      setTimeout(() => setStatusNote(null), 4000);
    }
  };

  const handleClearPrintedPdfs = async () => {
    setClearingKey('pdfs');
    try {
      await clearAllPrintedQuranDownloads();
      await refreshStorageStats();
      setStatusNote('Removed all downloaded Printed Quran PDF files from local storage.');
    } finally {
      setClearingKey(null);
      setTimeout(() => setStatusNote(null), 4000);
    }
  };

  const isDetectingLocation =
    locationStatus === 'detecting' || locationStatus === 'geocoding';
  const locDisplay = formatLocationLabel(preferences.location);

  const hijriOffsetVal = preferences.hijriAdjustment ?? 0;
  const hijriLabel =
    hijriOffsetVal === 0 ? '0 days' : hijriOffsetVal > 0 ? `+${hijriOffsetVal} day` : `${hijriOffsetVal} day`;
  const languageLabel =
    lang === 'bn' ? 'বাংলা (LTR)' : lang === 'ar' ? 'العربية (RTL)' : 'English (LTR)';
  const themeLabel =
    preferences.appTheme === 'premium-3d' ? 'QALB Premium 3D' : 'Classic QALB';
  const playbackModeLabel =
    adhan.playbackMode === 'full_adhan'
      ? 'Full Adhan'
      : adhan.playbackMode === 'chime'
        ? 'Soft Chime'
        : 'Silent';

  const translationCount = [
    preferences.quranShowBengali,
    preferences.quranShowEnglish,
  ].filter(Boolean).length;

  const pronunciationCount = [
    preferences.quranShowBengaliTranslit,
    preferences.quranShowEnglishTranslit,
  ].filter(Boolean).length;

  const menuRows: SettingsRowDef[] = useMemo(
    () => [
      // PREFERENCES
      {
        id: 'appearance',
        category: 'preferences',
        label: lang === 'bn' ? 'থিম ও অ্যাপের ধরন' : lang === 'ar' ? 'المظهر والثيم' : 'Theme',
        valueHint: `${themeLabel} · ${preferences.theme === 'dark' ? 'Dark' : 'Light'}`,
        keywords:
          'theme themes appearance classic premium 3d dark light color mode hero animation water clouds wind',
        icon: <Palette className="h-[18px] w-[18px]" />,
        testId: 'settings-row-appearance',
      },
      {
        id: 'language',
        category: 'preferences',
        label: lang === 'bn' ? 'ভাষা ও অঞ্চল' : lang === 'ar' ? 'اللغة' : 'Language',
        valueHint: languageLabel,
        keywords: 'language english bengali bangla arabic rtl ltr region',
        icon: <Globe className="h-[18px] w-[18px]" />,
        testId: 'settings-row-language',
      },

      // PRAYER & LOCATION
      {
        id: 'location',
        category: 'prayer',
        label:
          lang === 'bn'
            ? 'অবস্থান ও হিসাবের পদ্ধতি'
            : lang === 'ar'
              ? 'الموقع وطريقة الحساب'
              : 'Location & Calculation Method',
        valueHint: `${preferences.location.city} · ${preferences.madhab}`,
        keywords: 'gps location city preset calculation method hanafi shafi madhab asr',
        icon: <MapPin className="h-[18px] w-[18px]" />,
        testId: 'settings-row-location',
      },
      {
        id: 'audio',
        category: 'prayer',
        label:
          lang === 'bn'
            ? 'নামাজের সময় ও আযান অডিও'
            : lang === 'ar'
              ? 'أوقات الصلاة والأذان'
              : 'Prayer Time Settings',
        valueHint: playbackModeLabel,
        keywords: 'prayer time adhan audio volume mute sound chime silent reciter test',
        icon: <Volume2 className="h-[18px] w-[18px]" />,
        testId: 'settings-row-audio',
      },
      {
        id: 'notifications',
        category: 'prayer',
        label:
          lang === 'bn'
            ? 'আযান ও নোটিফিকেশন'
            : lang === 'ar'
              ? 'الإشعارات والتنبيهات'
              : 'Adhan & Notifications',
        valueHint:
          preferences.notifications.browserEnabled ? 'Enabled' : 'Open-app Alerts',
        keywords: 'adhan notification push alert dua morning evening night pre-prayer reminder',
        icon: <Bell className="h-[18px] w-[18px]" />,
        testId: 'settings-row-notifications',
      },
      {
        id: 'hijri',
        category: 'prayer',
        label:
          lang === 'bn'
            ? 'হিজরি তারিখ সমন্বয়'
            : lang === 'ar'
              ? 'تعديل التاريخ الهجري'
              : 'Hijri Adjustment',
        valueHint: hijriLabel,
        keywords: 'hijri moon calendar sighting offset adjustment day',
        icon: <Moon className="h-[18px] w-[18px]" />,
        testId: 'settings-row-hijri',
      },

      // QURAN & LEARNING
      {
        id: 'quran-style',
        category: 'quran',
        label:
          lang === 'bn'
            ? 'কুরআন ও আরবি ফন্ট পছন্দ'
            : lang === 'ar'
              ? 'تفضيلات القرآن والخط'
              : 'Quran Preferences',
        valueHint: `${preferences.arabicStyle === 'standard' ? 'Standard' : 'Nurani'} · ${preferences.quranLayout}`,
        keywords: 'quran arabic style nurani standard typography size layout density mushaf',
        icon: <BookOpen className="h-[18px] w-[18px]" />,
        testId: 'settings-row-quran-style',
      },
      {
        id: 'quran-translation',
        category: 'quran',
        label:
          lang === 'bn'
            ? 'অনুবাদ সেটিংস'
            : lang === 'ar'
              ? 'إعدادات الترجمة'
              : 'Translation Settings',
        valueHint: `${translationCount} active`,
        keywords: 'translation bangla bengali english size scale quran layers',
        icon: <Languages className="h-[18px] w-[18px]" />,
        testId: 'settings-row-quran-translation',
      },
      {
        id: 'quran-pronunciation',
        category: 'quran',
        label:
          lang === 'bn'
            ? 'উচ্চারণ ও তাজবিদ নির্দেশিকা'
            : lang === 'ar'
              ? 'إعدادات النطق الصوتي'
              : 'Pronunciation Settings',
        valueHint: `${pronunciationCount} active`,
        keywords: 'pronunciation transliteration bangla english size scale',
        icon: <Type className="h-[18px] w-[18px]" />,
        testId: 'settings-row-quran-pronunciation',
      },
      {
        id: 'learning',
        category: 'quran',
        label:
          lang === 'bn'
            ? 'ইসলামিক শিক্ষা ও কুইজ'
            : lang === 'ar'
              ? 'تفضيلات التعلم والاختبارات'
              : 'Learning Preferences',
        valueHint: `${learningProgress.completedTopicIds.length}/27 · ${quizAttempts.length} quizzes`,
        keywords: 'learning topics quiz progress education',
        icon: <Award className="h-[18px] w-[18px]" />,
        testId: 'settings-row-learning',
      },

      // APP & DATA
      {
        id: 'account',
        category: 'data',
        label:
          lang === 'bn'
            ? 'ব্যাকআপ ও ক্লাউড সিঙ্ক'
            : lang === 'ar'
              ? 'النسخ الاحتياطي والمزامنة'
              : 'Backup & Restore',
        valueHint: hasCustomProfileName
          ? `${profileDisplayName} · ${authUser ? 'Cloud Synced' : 'Local'}`
          : authUser
            ? 'Cloud Synced'
            : 'Local Sanctuary',
        keywords: 'backup restore cloud sync account guest reset defaults',
        icon: <Cloud className="h-[18px] w-[18px]" />,
        testId: 'settings-row-account',
      },
      {
        id: 'storage',
        category: 'data',
        label:
          lang === 'bn'
            ? 'স্টোরেজ ও অফলাইন ডেটা'
            : lang === 'ar'
              ? 'إدارة التخزين والتنزيلات'
              : 'Data Management & Offline Storage',
        valueHint: `${offlineSurahCount} Surahs · ${downloadedPdfs.length} PDFs`,
        keywords: 'storage data export cache clear delete pdf offline download quota',
        icon: <HardDrive className="h-[18px] w-[18px]" />,
        testId: 'settings-row-storage',
      },

      // ABOUT & SUPPORT
      {
        id: 'about',
        category: 'about',
        label: lang === 'bn' ? 'QALB সম্পর্কে' : lang === 'ar' ? 'عن قلب' : 'About QALB',
        valueHint: `v${CURRENT_APP_VERSION}`,
        keywords: 'about qalb version sources attribution',
        icon: <Info className="h-[18px] w-[18px]" />,
        testId: 'settings-row-about',
      },
      {
        id: 'whats-new',
        category: 'about',
        label: lang === 'bn' ? 'নতুন কী এসেছে' : lang === 'ar' ? 'ما الجديد' : "What's New",
        badgeCount: unreadAnnouncementsCount,
        keywords: 'whats new updates changelog releases features announcements',
        icon: <Sparkles className="h-[18px] w-[18px]" />,
        testId: 'settings-section-tab-whats-new',
      },
      {
        id: 'help',
        category: 'about',
        label: lang === 'bn' ? 'সহায়তা ও গাইড' : lang === 'ar' ? 'المساعدة والدعم' : 'Help & Support',
        keywords: 'help support guide troubleshoot push notifications pwa offline',
        icon: <HelpCircle className="h-[18px] w-[18px]" />,
        testId: 'settings-row-help',
      },
      {
        id: 'privacy',
        category: 'about',
        label: lang === 'bn' ? 'গোপনীয়তা নীতি' : lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy',
        keywords: 'privacy policy local data gps security',
        icon: <ShieldCheck className="h-[18px] w-[18px]" />,
        testId: 'settings-row-privacy',
      },
      {
        id: 'terms',
        category: 'about',
        label:
          lang === 'bn'
            ? 'শর্তাবলী ও উৎস'
            : lang === 'ar'
              ? 'الشروط والأحكام'
              : 'Terms & Conditions',
        keywords: 'terms conditions licensing sources king fahd quran',
        icon: <FileText className="h-[18px] w-[18px]" />,
        testId: 'settings-row-terms',
      },
    ],
    [
      lang,
      themeLabel,
      preferences.theme,
      languageLabel,
      preferences.location.city,
      preferences.madhab,
      playbackModeLabel,
      preferences.notifications.browserEnabled,
      hijriLabel,
      preferences.arabicStyle,
      preferences.quranLayout,
      translationCount,
      pronunciationCount,
      learningProgress.completedTopicIds.length,
      quizAttempts.length,
      authUser,
      offlineSurahCount,
      downloadedPdfs.length,
      unreadAnnouncementsCount,
    ]
  );

  const filteredRows = useMemo(() => {
    const enabledRows = menuRows.filter((r) => {
      if ((r.id === 'audio' || r.id === 'notifications') && !adhanEnabled) return false;
      if (r.id === 'learning' && !learningEnabled) return false;
      if (
        (r.id === 'quran-style' || r.id === 'quran-translation' || r.id === 'quran-pronunciation') &&
        !quranEnabled
      ) {
        return false;
      }
      if (r.id === 'storage' && !offlineSyncEnabled && !printedQuranEnabled) return false;
      return true;
    });
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enabledRows;
    return enabledRows.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.keywords.includes(q) ||
        (r.valueHint?.toLowerCase().includes(q) ?? false)
    );
  }, [
    menuRows,
    searchQuery,
    adhanEnabled,
    learningEnabled,
    quranEnabled,
    offlineSyncEnabled,
    printedQuranEnabled,
  ]);

  const categories: Array<{
    key: SettingsRowDef['category'];
    title: string;
  }> = [
    {
      key: 'preferences',
      title: lang === 'bn' ? 'পছন্দসমূহ' : lang === 'ar' ? 'التفضيلات' : 'Preferences',
    },
    {
      key: 'prayer',
      title:
        lang === 'bn'
          ? 'নামাজ ও অবস্থান'
          : lang === 'ar'
            ? 'الصلاة والموقع'
            : 'Prayer & Location',
    },
    {
      key: 'quran',
      title:
        lang === 'bn'
          ? 'কুরআন ও শিক্ষা'
          : lang === 'ar'
            ? 'القرآن والتعلم'
            : 'Quran & Learning',
    },
    {
      key: 'data',
      title: lang === 'bn' ? 'অ্যাপ ও ডেটা' : lang === 'ar' ? 'التطبيق والبيانات' : 'App & Data',
    },
    {
      key: 'about',
      title:
        lang === 'bn'
          ? 'তথ্য ও সহায়তা'
          : lang === 'ar'
            ? 'حول التطبيق والدعم'
            : 'About & Support',
    },
  ];

  const backLabel =
    lang === 'bn' ? 'সেটিংস' : lang === 'ar' ? 'الإعدادات' : 'Settings';

  const getDetailTitle = (screen: SettingsDeepLinkSection): { title: string; subtitle: string } => {
    switch (screen) {
      case 'appearance':
        return {
          title: 'Theme & Appearance',
          subtitle: 'Choose Classic QALB or QALB Premium 3D, plus Light or Dark mode',
        };
      case 'language':
        return {
          title: 'Language & Region',
          subtitle: 'Switch interface language and text direction (LTR / RTL)',
        };
      case 'location':
        return {
          title: 'Location & Calculation Method',
          subtitle: 'GPS detection, city presets, calculation authority, and Asr madhab',
        };
      case 'hijri':
        return {
          title: 'Hijri Adjustment',
          subtitle: 'Align Hijri calendar dates with local moon sighting (-1 / 0 / +1 day)',
        };
      case 'audio':
        return {
          title: 'Prayer Time Settings & Audio',
          subtitle: 'Adhan playback mode, reciter choice, and in-app volume',
        };
      case 'notifications':
        return {
          title: 'Adhan & Notifications',
          subtitle: 'Background Web Push, pre-prayer reminders, and Daily Dua alerts',
        };
      case 'quran':
        return {
          title: 'Quran & Reading Settings',
          subtitle: 'Arabic typography, translations, pronunciation guides, and layout',
        };
      case 'quran-style':
        return {
          title: 'Quran Preferences',
          subtitle: 'Arabic script style, text size, layout density, and reading shortcuts',
        };
      case 'quran-translation':
        return {
          title: 'Translation Settings',
          subtitle: 'Show or hide Bengali & English translations and adjust text scale',
        };
      case 'quran-pronunciation':
        return {
          title: 'Pronunciation Settings',
          subtitle: 'Show or hide Bengali & English transliteration guides and size',
        };
      case 'learning':
        return {
          title: 'Learning Preferences',
          subtitle: 'Islamic Learning & Quiz progress overview and quick resume',
        };
      case 'account':
        return {
          title: 'Backup & Restore',
          subtitle: 'Cloud synchronization status, account management, and default restore',
        };
      case 'storage':
        return {
          title: 'Data Management & Offline Storage',
          subtitle: 'Manage downloaded Printed Quran PDFs, cached Surahs, and audio',
        };
      case 'whats-new':
        return {
          title: "What's New in QALB",
          subtitle: 'Recent feature updates, release notes, and guided walkthroughs',
        };
      case 'about':
        return {
          title: 'About QALB',
          subtitle: 'Official brand mission, version info, and verified Islamic engines',
        };
      case 'privacy':
        return {
          title: 'Privacy Policy',
          subtitle: 'Local-first IndexedDB protection and transparent permission usage',
        };
      case 'terms':
        return {
          title: 'Terms & Conditions',
          subtitle: 'Verified Quran/Hadith attribution, open licensing, and advisories',
        };
      case 'help':
        return {
          title: 'Help & Support',
          subtitle: 'Offline PWA usage, push notification setup, and prayer calculation tips',
        };
    }
  };

  if (selectedScreen !== 'index') {
    const meta = getDetailTitle(selectedScreen);
    return (
      <div className="max-w-3xl mx-auto pb-12">
        <div className="rounded-[28px] bg-[#FDFBF7]/96 dark:bg-[#08152C]/92 border border-[#E5E9F0] dark:border-sky-400/18 p-4 sm:p-6 shadow-[0_14px_38px_-24px_rgba(9,43,103,0.16)] space-y-5">
          <DetailSubpageHeader
            title={meta.title}
            subtitle={meta.subtitle}
            backLabel={backLabel}
            onBack={() => setSelectedScreen('index')}
            testId="settings-back-btn"
          />

          {statusNote && (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
              <span>{statusNote}</span>
              <button
                type="button"
                onClick={() => setStatusNote(null)}
                className="underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* THEME & APPEARANCE */}
          {selectedScreen === 'appearance' && (
            <div className="space-y-5">
              <ThemeSelectorCard />

              <SurfaceCard accent="sky" className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                      Color Mode (Light / Dark)
                    </p>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      Switch independently between Midnight Sapphire Dark and Warm Milky Light
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="settings-toggle-light-dark-btn"
                    onClick={toggleTheme}
                    className="min-h-[42px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] inline-flex items-center gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400/60 cursor-pointer"
                  >
                    {preferences.theme === 'dark' ? (
                      <>
                        <Sun className="h-4 w-4 text-amber-400" />
                        <span>{t.profile.lightMode}</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 text-indigo-600" />
                        <span>{t.profile.darkMode}</span>
                      </>
                    )}
                  </button>
                </div>

                <HeroAnimationPreferenceRow
                  enabled={preferences.heroAnimationEnabled !== false}
                  onToggle={() =>
                    void updatePreferences({
                      heroAnimationEnabled: !(preferences.heroAnimationEnabled !== false),
                    })
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
                  <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4]">
                    Restore default typography and display settings without affecting bookmarks or prayer logs.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleResetDisplayDefaults()}
                    className="min-h-[38px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 hover:border-sky-400 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Display Defaults</span>
                  </button>
                </div>
              </SurfaceCard>
            </div>
          )}

          {/* LANGUAGE */}
          {selectedScreen === 'language' && (
            <SurfaceCard accent="turquoise" className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-teal-600 text-white flex items-center justify-center shrink-0">
                  <Globe className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                    App Language &amp; Document Direction
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    Updates interface navigation, headings, and LTR / RTL layout direction immediately
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {(
                  [
                    {
                      id: 'en',
                      label: 'English (LTR)',
                      desc: 'Left-to-right English interface with verified translations',
                    },
                    {
                      id: 'bn',
                      label: 'বাংলা (LTR)',
                      desc: 'বাংলা ইন্টারফেস ও সহজপাঠ্য কুরআন-হাদিস নির্দেশিকা',
                    },
                    {
                      id: 'ar',
                      label: 'العربية (RTL)',
                      desc: 'واجهة عربية كاملة باتجاه من اليمين إلى اليسار',
                    },
                  ] as Array<{ id: AppLanguage; label: string; desc: string }>
                ).map((opt) => {
                  const selected = preferences.language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`settings-lang-${opt.id}`}
                      onClick={() => void updatePreferences({ language: opt.id })}
                      className={`w-full min-h-[56px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-start cursor-pointer transition-all ${
                        selected
                          ? 'border-[#0D9488] bg-teal-500/10 dark:border-cyan-400 dark:bg-cyan-500/12'
                          : 'border-[#E5E9F0] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                          {opt.label}
                        </p>
                        <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4]">{opt.desc}</p>
                      </div>
                      {selected && <Check className="h-5 w-5 text-[#0D9488] dark:text-cyan-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </SurfaceCard>
          )}

          {/* LOCATION & CALCULATION METHOD */}
          {selectedScreen === 'location' && (
            <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Active: {locDisplay.displayFull}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4] font-mono-num">
                    {preferences.location.latitude.toFixed(4)}°,{' '}
                    {preferences.location.longitude.toFixed(4)}° ·{' '}
                    {preferences.location.timezone ?? 'Local'} ({preferences.location.source ?? 'preset'})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void refreshAutoLocation({ userInitiated: true })}
                  disabled={isDetectingLocation}
                  className="noor-btn-3d min-h-[40px] px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <Navigation className={`h-3.5 w-3.5 ${isDetectingLocation ? 'animate-pulse' : ''}`} />
                  <span>{isDetectingLocation ? 'Detecting GPS...' : 'Detect GPS Location'}</span>
                </button>
              </div>

              <label className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer">
                <span>Automatic GPS Location Detection</span>
                <input
                  type="checkbox"
                  checked={preferences.locationAutoMode !== false}
                  onChange={(e) =>
                    void updatePreferences({ locationAutoMode: e.target.checked })
                  }
                  className="h-4 w-4 accent-sky-600"
                />
              </label>

              {(() => {
                const locationRecommendation = resolvePrayerDefaultsForLocation(
                  preferences.location
                );
                const calcAuto = preferences.calculationMethodAutoMode !== false;
                const madhabAuto = preferences.madhabAutoMode !== false;

                return (
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label
                        htmlFor="settings-city-select"
                        className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5"
                      >
                        Manual City Preset
                      </label>
                      <select
                        id="settings-city-select"
                        value={
                          preferences.location.source === 'preset' &&
                          PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)
                            ? preferences.location.city
                            : 'custom'
                        }
                        onChange={(e) => {
                          const chosen = PRESET_LOCATIONS.find(
                            (l) => l.city === e.target.value
                          );
                          if (chosen) {
                            void updatePreferences({
                              location: chosen,
                              locationAutoMode: false,
                            });
                          }
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
                      >
                        {preferences.location.source !== 'preset' && (
                          <option value="custom">{locDisplay.displayFull}</option>
                        )}
                        {PRESET_LOCATIONS.map((loc) => (
                          <option key={loc.city} value={loc.city}>
                            {loc.city}, {loc.country}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="settings-method-select"
                          className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]"
                        >
                          Prayer Calculation Method
                        </label>
                        <div className="inline-flex rounded-lg bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20 p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              void updatePreferences({ calculationMethodAutoMode: true })
                            }
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
                              calcAuto
                                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                                : 'text-[#496584] dark:text-[#98B4D4]'
                            }`}
                          >
                            Auto
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updatePreferences({ calculationMethodAutoMode: false })
                            }
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
                              !calcAuto
                                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                                : 'text-[#496584] dark:text-[#98B4D4]'
                            }`}
                          >
                            Manual
                          </button>
                        </div>
                      </div>
                      <select
                        id="settings-method-select"
                        value={preferences.calculationMethod}
                        onChange={(e) =>
                          void updatePreferences({
                            calculationMethod: e.target.value as CalculationMethodId,
                            calculationMethodAutoMode: false,
                          })
                        }
                        className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
                      >
                        {CALCULATION_METHOD_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                        {calcAuto
                          ? `Auto for ${locationRecommendation.regionLabel} · ${getCalculationMethodLabel(
                              preferences.calculationMethod
                            )}`
                          : `Manual · Recommended: ${getCalculationMethodLabel(
                              locationRecommendation.method
                            )}`}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
                          Asr Shadow Convention (Asr only)
                        </span>
                        <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                          {madhabAuto ? 'Auto' : 'Manual'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                        <button
                          type="button"
                          onClick={() => void updatePreferences({ madhabAutoMode: true })}
                          className={`min-h-[40px] px-2 py-1 rounded-lg text-xs font-semibold text-center cursor-pointer transition-all ${
                            madhabAuto
                              ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                              : 'text-[#496584] dark:text-[#98B4D4]'
                          }`}
                        >
                          Auto
                        </button>
                        {(['Shafi', 'Hanafi'] as MadhabId[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              void updatePreferences({ madhab: m, madhabAutoMode: false })
                            }
                            className={`min-h-[40px] px-2 py-1 rounded-lg text-xs font-semibold text-center cursor-pointer transition-all ${
                              !madhabAuto && preferences.madhab === m
                                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                                : 'text-[#496584] dark:text-[#98B4D4]'
                            }`}
                          >
                            {m === 'Shafi' ? 'Standard (1×)' : 'Hanafi (2×)'}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                        Active: {getAsrMadhabLabel(preferences.madhab)}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </SurfaceCard>
          )}

          {/* HIJRI ADJUSTMENT */}
          {selectedScreen === 'hijri' && (
            <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#092B67] to-[#0D9488] text-white flex items-center justify-center shrink-0">
                  <Moon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Hijri Calendar Sighting Offset
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    Adjust Hijri dates across Home and Islamic Calendar to match your local crescent announcement
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                {([-1, 0, 1] as const).map((offset) => (
                  <button
                    key={offset}
                    type="button"
                    data-testid={`settings-hijri-${offset}`}
                    onClick={() => void updatePreferences({ hijriAdjustment: offset })}
                    className={`min-h-[44px] px-2 py-1 rounded-lg text-xs sm:text-sm font-mono-num font-semibold text-center cursor-pointer transition-all ${
                      hijriOffsetVal === offset
                        ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                        : 'text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    {offset === 0 ? '0 days' : offset > 0 ? `+${offset} day` : `${offset} day`}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                <p className="text-xs text-[#5C7896] dark:text-[#8FB0D4]">
                  Current adjustment: <strong>{hijriLabel}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => openTool('calendar')}
                  className="min-h-[40px] px-4 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                >
                  Open Hijri &amp; Moon Calendar
                </button>
              </div>
            </SurfaceCard>
          )}

          {/* AUDIO / PRAYER TIME SETTINGS */}
          {selectedScreen === 'audio' && (
            <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Adhan &amp; Prayer Time Audio
                  </h3>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                    Global Adhan playback mode, default reciter, and in-app volume
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openTool('prayer-times')}
                  className="min-h-[38px] px-3.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 text-xs font-semibold text-indigo-700 dark:text-sky-300 cursor-pointer"
                >
                  Per-Prayer Adhan Matrix
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-4 py-3">
                <span className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  Play Adhan at Prayer Time
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={adhan.globalEnabled}
                  onClick={() =>
                    void updateAdhanSettings({ globalEnabled: !adhan.globalEnabled })
                  }
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    adhan.globalEnabled
                      ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                      : 'border border-sky-300/60 dark:border-sky-400/25 text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {adhan.globalEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                  Playback Mode
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                  {(
                    [
                      { id: 'full_adhan', label: 'Full Adhan' },
                      { id: 'chime', label: 'Soft Chime' },
                      { id: 'silent', label: 'Silent' },
                    ] as Array<{ id: AdhanAudioMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void updateAdhanSettings({ playbackMode: m.id })}
                      className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-semibold text-center cursor-pointer transition-all ${
                        adhan.playbackMode === m.id
                          ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                          : 'text-[#496584] dark:text-[#98B4D4]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-adhan-track"
                  className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5"
                >
                  Default Adhan Reciter
                </label>
                <select
                  id="settings-adhan-track"
                  value={adhan.defaultTrackId}
                  onChange={(e) =>
                    void updateAdhanSettings({ defaultTrackId: e.target.value })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs sm:text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  {ADHAN_TRACKS.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title} — {track.reciter}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void updateAdhanSettings({ muted: !adhan.muted })}
                  aria-label={adhan.muted ? 'Unmute Adhan' : 'Mute Adhan'}
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] flex items-center justify-center cursor-pointer shrink-0"
                >
                  {adhan.muted ? (
                    <VolumeX className="h-4 w-4 text-rose-500" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-300" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={adhan.volume}
                  onChange={(e) =>
                    void updateAdhanSettings({ volume: Number(e.target.value) })
                  }
                  aria-label="In-app Adhan volume"
                  className="flex-1 min-w-[120px] accent-sky-600"
                />
                <span className="w-10 text-right font-mono-num text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] shrink-0">
                  {adhan.volume}%
                </span>
                {adhanPlayerState.status === 'playing' ||
                adhanPlayerState.status === 'loading' ? (
                  <button
                    type="button"
                    onClick={() => adhanPlayer.stop()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Square className="h-3 w-3" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleTestAdhan}
                    className="min-h-[40px] px-4 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-800 dark:text-sky-200 cursor-pointer shrink-0"
                  >
                    Test Adhan
                  </button>
                )}
              </div>
            </SurfaceCard>
          )}

          {/* NOTIFICATIONS */}
          {selectedScreen === 'notifications' && <NotificationSettingsSection />}

          {/* QURAN STYLE / PREFERENCES (and combined legacy 'quran' deep link) */}
          {(selectedScreen === 'quran-style' || selectedScreen === 'quran') && (
            <div className="space-y-4">
              <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      Arabic Display Script &amp; Layout
                    </h3>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      Applies across Digital Quran, Duas, Hadiths, and Bookmarks
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openSurah(readingProgress.surahNumber)}
                      className="min-h-[38px] px-3.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      Resume {readingProgress.surahNameEnglish}
                    </button>
                    <button
                      type="button"
                      onClick={openPrintedQuran}
                      className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-semibold shadow-sm cursor-pointer"
                    >
                      Printed Quran PDFs
                    </button>
                  </div>
                </div>

                <ArabicStyleSelector />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                  <ScaleOptionRow
                    label="Arabic Text Scale"
                    options={['sm', 'md', 'lg', 'xl']}
                    value={preferences.quranArabicSize}
                    onChange={(v) =>
                      void updatePreferences({ quranArabicSize: v as FontScale })
                    }
                  />
                  <ScaleOptionRow
                    label="Reading Layout Density"
                    options={['comfortable', 'compact']}
                    value={preferences.quranLayout}
                    onChange={(v) =>
                      void updatePreferences({ quranLayout: v as QuranLayoutMode })
                    }
                  />
                </div>
              </SurfaceCard>

              {selectedScreen === 'quran' && (
                <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-4">
                  <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                    Translation &amp; Pronunciation Layers
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        { key: 'quranShowArabic', label: 'Arabic Text', val: preferences.quranShowArabic },
                        { key: 'quranShowBengali', label: 'বাংলা অনুবাদ', val: preferences.quranShowBengali },
                        { key: 'quranShowEnglish', label: 'English Translation', val: preferences.quranShowEnglish },
                        {
                          key: 'quranShowBengaliTranslit',
                          label: 'বাংলা উচ্চারণ',
                          val: preferences.quranShowBengaliTranslit,
                        },
                        {
                          key: 'quranShowEnglishTranslit',
                          label: 'English Transliteration',
                          val: preferences.quranShowEnglishTranslit,
                        },
                      ] as const
                    ).map((layer) => (
                      <button
                        key={layer.key}
                        type="button"
                        aria-pressed={layer.val}
                        onClick={() => void updatePreferences({ [layer.key]: !layer.val })}
                        className={`min-h-[44px] px-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold cursor-pointer transition-all ${
                          layer.val
                            ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                            : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        <span>{layer.label}</span>
                        {layer.val && <Check className="h-4 w-4 text-emerald-500" />}
                      </button>
                    ))}
                  </div>
                </SurfaceCard>
              )}
            </div>
          )}

          {/* TRANSLATION SETTINGS */}
          {selectedScreen === 'quran-translation' && (
            <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-4">
              <div className="space-y-2.5">
                {(
                  [
                    { key: 'quranShowArabic', label: 'Show Arabic Ayah Text', val: preferences.quranShowArabic },
                    { key: 'quranShowBengali', label: 'Show বাংলা অনুবাদ (Muhiuddin Khan)', val: preferences.quranShowBengali },
                    { key: 'quranShowEnglish', label: 'Show English Translation (Saheeh International)', val: preferences.quranShowEnglish },
                  ] as const
                ).map((layer) => (
                  <button
                    key={layer.key}
                    type="button"
                    aria-pressed={layer.val}
                    onClick={() => void updatePreferences({ [layer.key]: !layer.val })}
                    className={`w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
                      layer.val
                        ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                        : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    <span>{layer.label}</span>
                    {layer.val && <Check className="h-4 w-4 text-emerald-500" />}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                <ScaleOptionRow
                  label="বাংলা অনুবাদ Size"
                  options={['sm', 'md', 'lg']}
                  value={preferences.quranBengaliSize}
                  onChange={(v) =>
                    void updatePreferences({ quranBengaliSize: v as 'sm' | 'md' | 'lg' })
                  }
                />
                <ScaleOptionRow
                  label="English Size"
                  options={['sm', 'md', 'lg']}
                  value={preferences.quranEnglishSize}
                  onChange={(v) =>
                    void updatePreferences({ quranEnglishSize: v as 'sm' | 'md' | 'lg' })
                  }
                />
              </div>
            </SurfaceCard>
          )}

          {/* PRONUNCIATION SETTINGS */}
          {selectedScreen === 'quran-pronunciation' && (
            <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-4">
              <div className="space-y-2.5">
                {(
                  [
                    {
                      key: 'quranShowBengaliTranslit',
                      label: 'Show বাংলা উচ্চারণ (Bengali Transliteration)',
                      val: preferences.quranShowBengaliTranslit,
                    },
                    {
                      key: 'quranShowEnglishTranslit',
                      label: 'Show English Transliteration',
                      val: preferences.quranShowEnglishTranslit,
                    },
                  ] as const
                ).map((layer) => (
                  <button
                    key={layer.key}
                    type="button"
                    aria-pressed={layer.val}
                    onClick={() => void updatePreferences({ [layer.key]: !layer.val })}
                    className={`w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-xs sm:text-sm font-semibold cursor-pointer transition-all ${
                      layer.val
                        ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                        : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    <span>{layer.label}</span>
                    {layer.val && <Check className="h-4 w-4 text-emerald-500" />}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                <ScaleOptionRow
                  label="Pronunciation Text Scale"
                  options={['sm', 'md', 'lg']}
                  value={preferences.quranTranslitSize}
                  onChange={(v) =>
                    void updatePreferences({ quranTranslitSize: v as 'sm' | 'md' | 'lg' })
                  }
                />
              </div>
            </SurfaceCard>
          )}

          {/* LEARNING PREFERENCES */}
          {selectedScreen === 'learning' && (
            <SurfaceCard accent="amber" className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl border border-amber-400/25 p-3.5 bg-amber-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-xl font-bold text-amber-700 dark:text-amber-300">
                    {learningProgress.completedTopicIds.length} / 27
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">Lessons Completed</p>
                </div>
                <div className="rounded-xl border border-sky-400/25 p-3.5 bg-sky-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-xl font-bold text-sky-700 dark:text-sky-300">
                    {quizAttempts.length}
                  </p>
                  <p className="text-xs text-[#496584] dark:text-[#98B4D4]">Quiz Attempts</p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                Learning guides and quiz explanations automatically display in your selected app language ({languageLabel}) and Arabic display style ({preferences.arabicStyle === 'standard' ? 'Standard' : 'Nurani'}).
              </p>

              <button
                type="button"
                onClick={() => openTool('quiz')}
                className="noor-btn-3d min-h-[44px] w-full sm:w-auto px-5 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Open Islamic Learning &amp; Quizzes
              </button>
            </SurfaceCard>
          )}

          {/* BACKUP & RESTORE */}
          {selectedScreen === 'account' && (
            <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-4">
              <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    size="md"
                    src={profileAvatarUrl}
                    name={profileDisplayName}
                    showInitials={hasCustomProfileName}
                  />
                  <div className="space-y-0.5 text-xs min-w-0">
                    <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                      {authUser
                        ? `${profileDisplayName} (${authUser.email})`
                        : hasCustomProfileName
                          ? `${profileDisplayName} · Local Guest`
                          : 'Local Guest Mode Active'}
                    </p>
                    <p className="text-[#496584] dark:text-[#98B4D4]">
                      {authUser
                        ? `Cloud sync status: ${syncStatus}${lastSyncedAt ? ` · Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}`
                        : 'Bookmarks, prayer logs, and settings stay saved locally in IndexedDB on this device.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {authUser && isOnline && (
                    <button
                      type="button"
                      onClick={() => void syncNow()}
                      className="min-h-[38px] px-3 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-700 dark:text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Sync Now</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="noor-btn-3d min-h-[38px] px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Manage Account in Profile</span>
                  </button>
                </div>
              </div>

              {/* Non-Destructive Guest JSON Backup Export / Import & Merge */}
              <div className="rounded-xl border border-emerald-300/45 dark:border-emerald-400/20 bg-emerald-50/45 dark:bg-[#081A22]/70 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-xl">
                    <h4 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      Portable Backup &amp; Migration (JSON)
                    </h4>
                    <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                      Move Guest Mode progress safely between the Noor-AI URL and QALB without deleting original records. Exports exclude passwords, tokens, and large PDF blobs.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={backupBusy}
                      onClick={() => void handleExportBackup()}
                      className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export Backup</span>
                    </button>
                    <button
                      type="button"
                      disabled={backupBusy}
                      onClick={() => backupFileInputRef.current?.click()}
                      className="min-h-[38px] px-3.5 rounded-xl border border-emerald-400/45 bg-white/70 dark:bg-[#0C2135] text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import &amp; Merge</span>
                    </button>
                    <input
                      ref={backupFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleBackupFileSelected(e)}
                      className="hidden"
                      aria-label="Import QALB JSON backup file"
                    />
                  </div>
                </div>

                {pendingBackup && (
                  <div className="rounded-xl border border-sky-300/60 dark:border-sky-400/30 bg-white/90 dark:bg-[#0B1B33] p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                          Ready to merge: {pendingBackup.fileName}
                        </p>
                        <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                          Exported from {pendingBackup.summary.sourceOrigin} ·{' '}
                          {new Date(pendingBackup.summary.exportedAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingBackup(null)}
                        className="text-[#496584] hover:text-[#0C1E38] dark:text-[#98B4D4] dark:hover:text-white cursor-pointer"
                        aria-label="Cancel backup import"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[11px] font-mono-num text-[#2C4766] dark:text-[#B9CEE6]">
                      Bookmarks: {pendingBackup.summary.bookmarksCount} · Favorites:{' '}
                      {pendingBackup.summary.favoritesCount} · Prayer days:{' '}
                      {pendingBackup.summary.prayerDaysCount} · Tasbih total:{' '}
                      {pendingBackup.summary.tasbihLifetimeTotal} · Sessions:{' '}
                      {pendingBackup.summary.tasbihSessionsCount} · Quizzes:{' '}
                      {pendingBackup.summary.quizAttemptsCount} · Lessons:{' '}
                      {pendingBackup.summary.completedLessonsCount}
                    </p>
                    {pendingBackup.summary.hasPreferences && (
                      <label className="flex items-center gap-2 text-xs text-[#2C4766] dark:text-[#B9CEE6] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applyBackupPreferences}
                          onChange={(e) => setApplyBackupPreferences(e.target.checked)}
                          className="h-4 w-4 rounded border-sky-400 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>Also apply saved preferences, location &amp; tool settings</span>
                      </label>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={() => void handleConfirmBackupMerge()}
                        className="noor-btn-3d min-h-[36px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Merge Safely</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingBackup(null)}
                        className="min-h-[36px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {backupFeedback && (
                  <p
                    role={backupFeedback.kind === 'error' ? 'alert' : 'status'}
                    className={`rounded-lg px-3 py-2 text-xs ${
                      backupFeedback.kind === 'success'
                        ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30'
                        : 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-400/30'
                    }`}
                  >
                    {backupFeedback.message}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] max-w-xl">
                  Resetting display defaults restores default typography, theme, and reading layers without deleting bookmarks, prayer logs, or offline PDFs.
                </p>
                <button
                  type="button"
                  onClick={() => void handleResetDisplayDefaults()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 hover:border-sky-400/60 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Display Defaults</span>
                </button>
              </div>
            </SurfaceCard>
          )}

          {/* STORAGE & OFFLINE DOWNLOADS */}
          {selectedScreen === 'storage' && (
            <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-600 text-white flex items-center justify-center shrink-0">
                    <Database className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                      Device Offline Storage
                    </h3>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      Printed Quran PDFs, cached Surahs, Ayah audio, and Adhan tracks
                    </p>
                  </div>
                </div>

                {storageEst.supported && storageEst.quotaBytes > 0 && (
                  <span className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-mono-num text-sky-800 dark:text-sky-200">
                    Used: {formatBytes(storageEst.usedBytes)} / {formatBytes(storageEst.quotaBytes)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
                <div className="rounded-xl border border-emerald-400/20 p-2 sm:p-3 bg-emerald-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-300">
                    {downloadedPdfs.length}
                  </p>
                  <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    Printed PDFs
                  </p>
                </div>
                <div className="rounded-xl border border-sky-400/20 p-2 sm:p-3 bg-sky-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg sm:text-xl font-bold text-sky-700 dark:text-sky-300">
                    {offlineSurahCount}
                  </p>
                  <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    Cached Surahs
                  </p>
                </div>
                <div className="rounded-xl border border-indigo-400/20 p-2 sm:p-3 bg-indigo-50/50 dark:bg-[#09182D]">
                  <p className="font-mono-num text-lg sm:text-xl font-bold text-indigo-700 dark:text-indigo-300">
                    {audioSurahCount} · {cachedAdhanCount}
                  </p>
                  <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">
                    Audio · Adhans
                  </p>
                </div>
              </div>

              {downloadedPdfs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
                    Saved Printed Quran Editions on Device
                  </p>
                  <div className="divide-y divide-sky-200/60 dark:divide-sky-400/15 rounded-xl border border-sky-300/45 dark:border-sky-400/20 overflow-hidden">
                    {downloadedPdfs.map((rec) => {
                      const ed = getPrintedQuranEditionById(rec.editionId);
                      return (
                        <div
                          key={rec.editionId}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-white/60 dark:bg-[#09152B]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                              {ed ? ed.titleEnglish : rec.editionId}
                            </p>
                            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] font-mono-num">
                              {formatBytes(rec.downloadedBytes)} · {rec.status}
                              {rec.lastPage > 1 ? ` · Page ${rec.lastPage}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void deleteEditionDownload(rec.editionId)}
                            aria-label={`Remove ${ed?.titleEnglish ?? rec.editionId}`}
                            className="min-h-[36px] px-2.5 rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                {printedQuranEnabled && (
                  <button
                    type="button"
                    onClick={openPrintedQuran}
                    className="min-h-[40px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <HardDrive className="h-3.5 w-3.5" />
                    <span>Manage in Printed Quran Library</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={clearingKey !== null}
                  onClick={() => void handleClearQuranCache()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Cached Surahs &amp; Ayah Audio</span>
                </button>

                {downloadedPdfs.length > 0 && (
                  <button
                    type="button"
                    disabled={clearingKey !== null}
                    onClick={() => void handleClearPrintedPdfs()}
                    className="min-h-[40px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete All Downloaded PDFs</span>
                  </button>
                )}
              </div>
            </SurfaceCard>
          )}

          {/* WHAT'S NEW */}
          {selectedScreen === 'whats-new' && <WhatsNewCenterSection />}

          {/* ABOUT / PRIVACY / TERMS / HELP */}
          {(selectedScreen === 'about' ||
            selectedScreen === 'privacy' ||
            selectedScreen === 'terms' ||
            selectedScreen === 'help') && (
            <QalbInfoSubpage
              kind={selectedScreen}
              onOpenWhatsNew={() => setSelectedScreen('whats-new')}
              onResetDisplayDefaults={() => void handleResetDisplayDefaults()}
              resetStatusNote={statusNote}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-12">
      <div className="rounded-[28px] bg-[#FDFBF7]/96 dark:bg-[#08152C]/92 border border-[#E5E9F0] dark:border-sky-400/18 p-4 sm:p-6 shadow-[0_14px_38px_-24px_rgba(9,43,103,0.16)] space-y-6">
        {/* Clean Minimal Centered QALB Header & 4 Quick Icon Actions */}
        <header className="relative pt-2 pb-4 border-b border-emerald-900/10 dark:border-emerald-300/14 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            aria-label="Back to Home"
            title="Back to Home"
            className="absolute start-0 top-1 h-9 w-9 rounded-full flex items-center justify-center text-[#0B4F4A] dark:text-[#9FDAD0] hover:bg-[#0B4F4A]/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-[18px] w-[18px] rtl:rotate-180" />
          </button>
          <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden border border-emerald-900/15 dark:border-emerald-300/20 bg-[#FCFBF7] p-0.5 shadow-sm">
            <img
              src={brandLogoSrc}
              alt={brandName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.dataset.fallbackApplied) return;
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = resolvePublicAsset('qalb-logo.jpg');
              }}
              className="h-full w-full object-cover rounded-[13px]"
            />
          </div>

          <h1 className="mt-2.5 font-display text-xl sm:text-2xl font-bold tracking-[0.04em] text-emerald-950 dark:text-[#ECF6F4]">
            {brandName}
          </h1>
          <p className="text-xs font-medium text-[#526D6B] dark:text-[#8FB0AC] mt-0.5">
            {lang === 'bn'
              ? 'অ্যাপ সেটিংস ও পছন্দসমূহ'
              : lang === 'ar'
                ? 'إعدادات تطبيق قلب'
                : `Settings · ${brandTagline}`}
          </p>

          {/* 4 Quick Working Action Circles */}
          <div className="mt-3.5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
              }
              title={
                preferences.theme === 'dark' ? t.profile.lightMode : t.profile.darkMode
              }
              className="h-11 w-11 rounded-full bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E4E8EE] dark:border-sky-400/20 text-[#092B67] dark:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSelectedScreen('whats-new')}
              aria-label="What's New"
              title="What's New"
              className="relative h-11 w-11 rounded-full bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E4E8EE] dark:border-sky-400/20 text-[#0B6878] dark:text-cyan-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadAnnouncementsCount > 0 && (
                <span
                  data-testid="settings-whats-new-badge"
                  className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white flex items-center justify-center tabular-nums"
                >
                  {unreadAnnouncementsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={navigateToInstallCenter}
              aria-label="Install and Share QALB"
              title="Install and Share QALB"
              className="h-11 w-11 rounded-full bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border border-[#E4E8EE] dark:border-sky-400/20 text-[#092B67] dark:text-cyan-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Share2 className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              aria-label="Search settings"
              aria-expanded={searchOpen}
              title="Search settings"
              className={`h-11 w-11 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                searchOpen
                  ? 'bg-[#092B67] border-[#092B67] text-white dark:bg-cyan-500 dark:border-cyan-400 dark:text-[#041023]'
                  : 'bg-[#F1F3F6] hover:bg-[#E7ECF2] dark:bg-[#0D1E3A] dark:hover:bg-[#13294E] border-[#E4E8EE] dark:border-sky-400/20 text-[#092B67] dark:text-sky-200'
              }`}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
          </div>

          {searchOpen && (
            <div className="relative z-10 mt-4 w-full">
              <Search className="h-4 w-4 text-[#5C7896] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'সেটিংস খুঁজুন (থিম, ভাষা, GPS, আযান, হিজরি)...'
                    : 'Filter settings (e.g. Theme, Language, GPS, Hijri, PDF)...'
                }
                aria-label="Search settings"
                className="w-full min-h-[44px] rounded-2xl border border-emerald-900/15 dark:border-emerald-300/20 bg-white dark:bg-[#09152B] ltr:pl-10 ltr:pr-10 rtl:pr-10 rtl:pl-10 text-sm text-[#0C1E38] dark:text-[#F0F7FF] shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear settings search"
                  className="absolute ltr:right-2 rtl:left-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center text-[#5C7896] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </header>

        {/* Categorized Settings Rows */}
        <div className="space-y-6">
          {categories.map((cat) => {
            const items = filteredRows.filter((r) => r.category === cat.key);
            if (items.length === 0) return null;
            return (
              <MenuCategoryGroup key={cat.key} title={cat.title}>
                {items.map((row) => (
                  <MenuListRow
                    key={row.id}
                    testId={row.testId}
                    icon={row.icon}
                    label={row.label}
                    valueHint={row.valueHint}
                    badgeCount={row.badgeCount}
                    onClick={() => setSelectedScreen(row.id)}
                  />
                ))}
              </MenuCategoryGroup>
            );
          })}

          {filteredRows.length === 0 && (
            <div className="rounded-2xl border border-[#E5E9F0] dark:border-sky-400/20 bg-[#F1F3F6] dark:bg-[#0D1E3A] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                No settings matched &ldquo;{searchQuery}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-[#0B6878] dark:text-cyan-300 underline cursor-pointer"
              >
                Show all settings
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ScaleOptionRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 px-3 sm:px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white/60 dark:bg-[#09152B]">
      <span className="text-xs font-semibold text-[#0C1E38] dark:text-[#E2EEFF]">{label}</span>
      <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-sky-100/80 dark:bg-[#0D1E3A]">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold uppercase cursor-pointer transition-all ${
              value === opt
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

function HeroAnimationPreferenceRow({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
          Hero Scene Animation
        </p>
        <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
          Subtle water ripples, drifting clouds, gentle palm breeze, and warm mosque glow on Home
        </p>
        {prefersReducedMotion && enabled && (
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
            Paused automatically because your device has Reduce Motion enabled.
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle Hero Scene Animation"
        data-testid="settings-toggle-hero-animation-btn"
        onClick={onToggle}
        className="min-h-[44px] px-3 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] inline-flex items-center gap-2.5 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400/60 cursor-pointer shrink-0"
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
            enabled ? 'bg-emerald-500' : 'bg-slate-400/60 dark:bg-slate-600'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              enabled ? 'translate-x-4.5' : 'translate-x-0.5'
            }`}
          />
        </span>
        <span>{enabled ? 'Enabled' : 'Static'}</span>
      </button>
    </div>
  );
}

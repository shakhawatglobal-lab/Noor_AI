import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  Cloud,
  Database,
  Globe,
  HardDrive,
  Info,
  MapPin,
  Moon,
  Navigation,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Square,
  Sun,
  Trash2,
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
import { previewGentleChime, triggerPrayerAudioAndNotification } from '../../services/prayerNotifications';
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
} from '../../types/noor';
import {
  CALCULATION_METHOD_OPTIONS,
  getAsrMadhabLabel,
  getCalculationMethodLabel,
  resolvePrayerDefaultsForLocation,
} from '../../utils/prayerMethodResolver';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';
import { ArabicStyleSelector } from './ArabicStyleSelector';
import { NotificationSettingsSection } from './NotificationSettingsSection';
import { ThemeSelectorCard } from './ThemeSelectorCard';
import { WhatsNewCenterSection } from '../updates/WhatsNewCenterSection';

type SectionKey =
  | 'all'
  | 'whats-new'
  | 'appearance'
  | 'language'
  | 'location'
  | 'quran'
  | 'audio'
  | 'notifications'
  | 'account'
  | 'storage'
  | 'about';

export function SettingsModule() {
  const {
    preferences,
    updatePreferences,
    updateAdhanSettings,
    toggleTheme,
    prayerTimes,
    readingProgress,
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
  } = useNoor();
  const t = getTranslations(preferences.language);
  const lang = preferences.language;
  const adhan = normalizeAdhanSettings(preferences.adhanSettings, preferences.notifications);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState<SectionKey>(() =>
    requestedSettingsSection ?? 'all'
  );

  useEffect(() => {
    if (requestedSettingsSection) {
      setSelectedSection(requestedSettingsSection);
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

  const sectionDefs: Array<{
    id: Exclude<SectionKey, 'all'>;
    label: string;
    keywords: string;
  }> = [
    {
      id: 'whats-new',
      label:
        lang === 'bn'
          ? 'নতুন কী এসেছে'
          : lang === 'ar'
            ? 'ما الجديد'
            : "What's New",
      keywords:
        'whats new update updates release changelog features announcements version',
    },
    {
      id: 'appearance',
      label: lang === 'bn' ? 'অ্যাপিয়ারেন্স ও থিম' : lang === 'ar' ? 'المظهر والثيمات' : 'Appearance & Themes',
      keywords: 'theme themes 3d classic premium noor dark light arabic font style nurani standard typography size layout',
    },
    {
      id: 'language',
      label: lang === 'bn' ? 'ভাষা ও অঞ্চল' : 'Language & Region',
      keywords: 'language english bengali bangla arabic rtl ltr region',
    },
    {
      id: 'location',
      label: lang === 'bn' ? 'অবস্থান ও নামাজ' : 'Location & Prayer',
      keywords: 'gps location city preset calculation method hanafi shafi madhab hijri adjustment',
    },
    {
      id: 'quran',
      label: lang === 'bn' ? 'কুরআন ও পাঠ' : 'Quran & Reading',
      keywords: 'quran arabic bengali english transliteration layers printed pdf mushaf script',
    },
    {
      id: 'audio',
      label: lang === 'bn' ? 'আযান ও অডিও' : 'Audio',
      keywords: 'adhan volume mute sound chime silent test recording track',
    },
    {
      id: 'notifications',
      label: lang === 'bn' ? 'বিজ্ঞপ্তি ও সতর্কতা' : 'Notifications & Alerts',
      keywords:
        'notification push browser alert dua morning evening night pre-prayer 5 min fajr dhuhr asr maghrib isha reminder ios android',
    },
    {
      id: 'account',
      label: lang === 'bn' ? 'অ্যাকাউন্ট ও গোপনীয়তা' : 'Account & Privacy',
      keywords: 'account sign in google guest sync privacy reset defaults',
    },
    {
      id: 'storage',
      label: lang === 'bn' ? 'স্টোরেজ ও ডাউনলোড' : 'Storage & Downloads',
      keywords: 'storage quota offline cache pdf download clear delete surah audio',
    },
    {
      id: 'about',
      label: lang === 'bn' ? 'তথ্য ও সহায়তা' : 'About & Support',
      keywords: 'about version verified sources king fahd quran attribution offline support',
    },
  ];

  const visibleSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return new Set(
      sectionDefs
        .filter((s) => {
          if (selectedSection !== 'all' && s.id !== selectedSection) return false;
          if (!q) return true;
          return s.label.toLowerCase().includes(q) || s.keywords.includes(q);
        })
        .map((s) => s.id)
    );
  }, [searchQuery, selectedSection]);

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

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <FeatureHeroBanner
        accent="sky"
        arabicTitle="الإِعْدَادَاتُ"
        title={lang === 'bn' ? 'কেন্দ্রীভূত সেটিংস' : 'Application Settings'}
        subtitle={
          lang === 'bn'
            ? 'নূর এআই-এর থিম, আরবি ফন্ট, নামাজের হিসাব, অডিও, অফলাইন স্টোরেজ ও গোপনীয়তা এক জায়গায় নিয়ন্ত্রণ করুন'
            : 'All visual, Arabic typography, prayer calculation, Quran, audio, notification, and offline storage preferences in one organized place'
        }
        icon={<Settings className="h-6 w-6 text-white" />}
      />

      {/* Search & Category Filter Bar */}
      <SurfaceCard accent="sky" className="p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#5C7896] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'সেটিংস খুঁজুন (যেমন: আরবি ফন্ট, GPS, আযান, PDF, থিম)...'
                : 'Search settings (e.g. Arabic style, GPS, Adhan, PDF, theme, Hijri)...'
            }
            aria-label="Search settings"
            className="w-full min-h-[44px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] ltr:pl-10 ltr:pr-10 rtl:pr-10 rtl:pl-10 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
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

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSection('all')}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
              selectedSection === 'all'
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white border-transparent shadow-sm'
                : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            All Categories
          </button>
          {sectionDefs.map((s) => (
            <button
              key={s.id}
              type="button"
              data-testid={`settings-section-tab-${s.id}`}
              onClick={() => setSelectedSection(s.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                selectedSection === s.id
                  ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white border-transparent shadow-sm'
                  : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4] hover:border-sky-400/60'
              }`}
            >
              <span>{s.label}</span>
              {s.id === 'whats-new' && unreadAnnouncementsCount > 0 && (
                <span
                  data-testid="settings-whats-new-badge"
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                    selectedSection === 'whats-new'
                      ? 'bg-white/25 text-white'
                      : 'bg-emerald-500 text-white'
                  }`}
                >
                  {unreadAnnouncementsCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </SurfaceCard>

      {selectedSection === 'all' && unreadAnnouncementsCount > 0 && (
        <div className="rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-sky-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <p className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
              {lang === 'bn'
                ? `${unreadAnnouncementsCount}টি নতুন ফিচার ও আপডেট যুক্ত হয়েছে`
                : lang === 'ar'
                  ? `يوجد ${unreadAnnouncementsCount} تحديثات وميزات جديدة بانتظارك`
                  : `${unreadAnnouncementsCount} new Noor AI update${unreadAnnouncementsCount === 1 ? '' : 's'} ready to explore`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSection('whats-new')}
            className="min-h-[36px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            {lang === 'bn' ? 'আপডেট দেখুন' : lang === 'ar' ? 'عرض التحديثات' : "View What's New"}
          </button>
        </div>
      )}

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

      {/* A. Appearance & Display */}
      {visibleSections.has('appearance') && (
        <SurfaceCard accent="violet" className="p-4 sm:p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/25 flex items-center justify-center shrink-0">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                Appearance &amp; Themes
              </h3>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                App visual theme, light/dark color mode, Arabic typography, and reading scale
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
            <ThemeSelectorCard />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
            <div>
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                App Color Theme
              </p>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                Switch between Midnight Sapphire dark and Sunlit Sky light mode
              </p>
            </div>
            <button
              type="button"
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

          <div className="space-y-2.5 pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
            <div>
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                Global Arabic Display Style
              </p>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                Applies across Digital Quran, Duas, Hadiths, Bookmarks, and Arabic cards (never alters Downloaded Printed PDF pages)
              </p>
            </div>
            <ArabicStyleSelector />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-sky-200/60 dark:border-sky-400/15">
            <ScaleOptionRow
              label="Arabic Text Scale"
              options={['sm', 'md', 'lg', 'xl']}
              value={preferences.quranArabicSize}
              onChange={(v) => void updatePreferences({ quranArabicSize: v as FontScale })}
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
      )}

      {/* B. Language & Region */}
      {visibleSections.has('language') && (
        <SurfaceCard accent="turquoise" className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-teal-600 text-white shadow-md shadow-teal-500/25 flex items-center justify-center shrink-0">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                Language &amp; Region
              </h3>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                Changes interface copy and switches document direction (LTR / RTL) cleanly
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/45 dark:border-sky-400/20">
            {(
              [
                { id: 'en', label: 'English (LTR)' },
                { id: 'bn', label: 'বাংলা (LTR)' },
                { id: 'ar', label: 'العربية (RTL)' },
              ] as Array<{ id: AppLanguage; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void updatePreferences({ language: opt.id })}
                className={`min-h-[42px] px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-sm font-semibold leading-tight text-center cursor-pointer transition-all ${
                  preferences.language === opt.id
                    ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* C. Location & Prayer */}
      {visibleSections.has('location') && (
        <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  Location &amp; Prayer Calculation
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Automatic GPS detection, calculation convention, Asr madhab &amp; Hijri offset
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void refreshAutoLocation({ userInitiated: true })}
              disabled={isDetectingLocation}
              className="noor-btn-3d min-h-[40px] px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Navigation
                className={`h-3.5 w-3.5 ${isDetectingLocation ? 'animate-pulse' : ''}`}
              />
              <span>{isDetectingLocation ? 'Detecting GPS...' : 'Detect GPS Location'}</span>
            </button>
          </div>

          <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                Active: {locDisplay.displayFull}
              </p>
              <p className="text-[#496584] dark:text-[#98B4D4] font-mono-num">
                {preferences.location.latitude.toFixed(4)}°,{' '}
                {preferences.location.longitude.toFixed(4)}° ·{' '}
                {preferences.location.timezone ?? 'Local'} ({preferences.location.source ?? 'preset'})
              </p>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.locationAutoMode !== false}
                onChange={(e) =>
                  void updatePreferences({ locationAutoMode: e.target.checked })
                }
                className="h-4 w-4 accent-sky-600"
              />
              <span>Auto GPS Detection</span>
            </label>
          </div>

          {(() => {
            const locationRecommendation = resolvePrayerDefaultsForLocation(preferences.location);
            const calcAuto = preferences.calculationMethodAutoMode !== false;
            const madhabAuto = preferences.madhabAutoMode !== false;

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      const chosen = PRESET_LOCATIONS.find((l) => l.city === e.target.value);
                      if (chosen) {
                        void updatePreferences({ location: chosen, locationAutoMode: false });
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
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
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
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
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
                      : `Manual · Recommended for ${locationRecommendation.regionLabel}: ${getCalculationMethodLabel(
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
                      className={`min-h-[38px] px-1 sm:px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center cursor-pointer transition-all ${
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
                        className={`min-h-[38px] px-1 sm:px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center cursor-pointer transition-all ${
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
                    Active: {getAsrMadhabLabel(preferences.madhab)} ·{' '}
                    {madhabAuto
                      ? `Auto for ${locationRecommendation.regionLabel}`
                      : `Manual override (Recommended: ${getAsrMadhabLabel(
                          locationRecommendation.madhab
                        )})`}
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5">
                    Hijri Calendar Sighting Offset
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-300/40 dark:border-sky-400/20">
                    {([-1, 0, 1] as const).map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => void updatePreferences({ hijriAdjustment: offset })}
                        className={`min-h-[38px] px-1 sm:px-2 py-1 rounded-lg text-[11px] sm:text-xs font-mono-num font-semibold leading-tight text-center cursor-pointer transition-all ${
                          (preferences.hijriAdjustment ?? 0) === offset
                            ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                            : 'text-[#496584] dark:text-[#98B4D4]'
                        }`}
                      >
                        {offset === 0 ? '0 days' : offset > 0 ? `+${offset} day` : `${offset} day`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </SurfaceCard>
      )}

      {/* D. Quran & Reading */}
      {visibleSections.has('quran') && (
        <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  Quran &amp; Reading
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Independent verse layers, text scales, and Printed Quran Library access
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                Open Printed Quran PDFs
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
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
            <ScaleOptionRow
              label="Pronunciation Size"
              options={['sm', 'md', 'lg']}
              value={preferences.quranTranslitSize}
              onChange={(v) =>
                void updatePreferences({ quranTranslitSize: v as 'sm' | 'md' | 'lg' })
              }
            />
          </div>
        </SurfaceCard>
      )}

      {/* E. Audio (Adhan) */}
      {visibleSections.has('audio') && (
        <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
                <Volume2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  Adhan &amp; Audio
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Prayer time audio mode, recording choice, and in-app playback volume
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openTool('prayer-times')}
              className="min-h-[38px] px-3.5 rounded-xl border border-indigo-400/35 bg-indigo-500/10 text-xs font-semibold text-indigo-700 dark:text-sky-300 cursor-pointer"
            >
              Per-Prayer Adhan Matrix
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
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
                      className={`min-h-[36px] px-1 sm:px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold leading-tight text-center cursor-pointer transition-all ${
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
            </div>

            <div className="space-y-3">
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
                  className="w-full min-h-[42px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] px-3 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  {ADHAN_TRACKS.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title} — {track.reciter}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => void updateAdhanSettings({ muted: !adhan.muted })}
                  aria-label={adhan.muted ? 'Unmute Adhan' : 'Mute Adhan'}
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#09152B] flex items-center justify-center cursor-pointer shrink-0"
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
                  className="flex-1 min-w-[110px] accent-sky-600"
                />
                <span className="w-10 text-right font-mono-num text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] shrink-0">
                  {adhan.volume}%
                </span>
                {adhanPlayerState.status === 'playing' ||
                adhanPlayerState.status === 'loading' ? (
                  <button
                    type="button"
                    onClick={() => adhanPlayer.stop()}
                    className="min-h-[38px] px-3 rounded-xl bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Square className="h-3 w-3" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleTestAdhan}
                    className="min-h-[38px] px-3.5 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-800 dark:text-sky-200 cursor-pointer shrink-0"
                  >
                    Test
                  </button>
                )}
              </div>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* F. Notifications & Alerts */}
      {visibleSections.has('notifications') && <NotificationSettingsSection />}

      {/* G. Account & Privacy */}
      {visibleSections.has('account') && (
        <SurfaceCard accent="royal" className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                Account &amp; Privacy
              </h3>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                Sync status, account access, and local-first privacy guarantees
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {authUser ? `${authUser.name} (${authUser.email})` : 'Local Guest Mode Active'}
              </p>
              <p className="text-[#496584] dark:text-[#98B4D4]">
                {authUser
                  ? `Cloud sync status: ${syncStatus}${lastSyncedAt ? ` · Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}`
                  : 'Bookmarks, prayer logs, and settings stay stored locally in IndexedDB on this device.'}
              </p>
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
            <p className="text-xs text-[#496584] dark:text-[#98B4D4] max-w-xl">
              Your GPS location coordinates and prayer calculations run locally in your browser without ads or analytics trackers. Resetting display defaults never deletes your bookmarks, prayer logs, or offline PDFs.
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

      {/* H. Storage & Downloads */}
      {visibleSections.has('storage') && (
        <SurfaceCard accent="emerald" className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                  Storage &amp; Offline Downloads
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Manage Printed Quran PDFs, cached Surahs, Ayah audio, and browser storage quota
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
              <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">Printed PDFs</p>
            </div>
            <div className="rounded-xl border border-sky-400/20 p-2 sm:p-3 bg-sky-50/50 dark:bg-[#09182D]">
              <p className="font-mono-num text-lg sm:text-xl font-bold text-sky-700 dark:text-sky-300">
                {offlineSurahCount}
              </p>
              <p className="text-[10px] sm:text-[11px] leading-tight text-[#496584] dark:text-[#98B4D4]">Cached Surahs</p>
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
            <button
              type="button"
              onClick={openPrintedQuran}
              className="min-h-[40px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HardDrive className="h-3.5 w-3.5" />
              <span>Manage in Printed Quran Library</span>
            </button>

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

      {/* I. About & Support */}
      {visibleSections.has('about') && (
        <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-sky-400 to-teal-500 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                About Noor AI &amp; Verified Sources
              </h3>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                Offline-First Islamic Companion · PWA Ready
              </p>
            </div>
          </div>

          <div className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4] space-y-2">
            <p>
              <strong>Digital Texts &amp; Prayers:</strong> Astronomical prayer calculations run locally via the Adhan engine. Quran text layers use verified Uthmani Arabic, Muhiuddin Khan Bengali translation, and Saheeh International English translation.
            </p>
            <p>
              <strong>Printed Quran Library:</strong> Only open-licensed or authorized free distributions (King Fahd Complex Mushaf Madinah, Maktaba Yasin CC BY-NC-ND 3.0 15-Line Tajweedi Mushaf, Internet Archive open editions) are linked for direct download. Commercial print editions without an official free PDF (such as Emdadia Library Dhaka editions) are respectfully marked <em>Source Required / Coming Soon</em> with an option to import your own legal local PDF.
            </p>
            <p className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300 font-semibold">
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span>
                Web Note: Browser notifications &amp; automatic Adhan audio require the Noor AI tab or installed PWA to remain open or permitted by your OS.
              </span>
            </p>
          </div>
        </SurfaceCard>
      )}

      {/* J. What's New & Feature Updates */}
      {visibleSections.has('whats-new') && <WhatsNewCenterSection />}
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

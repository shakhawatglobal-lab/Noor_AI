import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Download,
  HardDrive,
  Info,
  Loader2,
  MapPin,
  Music,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  ADHAN_TRACKS,
  DEFAULT_ADHAN_TRACK_ID,
  getAdhanTrackById,
  normalizeAdhanSettings,
} from '../../data/adhanCatalog';
import {
  adhanPlayer,
  cacheAdhanTrackOffline,
  cancelAdhanDownload,
  getCachedAdhanStorageStats,
  isOfflineAudioStorageSupported,
  removeAdhanTrackOffline,
  subscribeAdhanDownloadStates,
  type AdhanDownloadProgress,
} from '../../services/adhanPlayer';
import {
  canUseNativeNotificationPlugin,
  getNativePrayerAlarmStatus,
  NOTIFICATION_PLATFORM_LIMITATION,
  openBatteryOptimizationSettings,
  openDeviceNotificationSettings,
  openExactAlarmSettings,
  playNativeAdhanTest,
  previewGentleChime,
  stopNativeAdhanPlayback,
  triggerPrayerAudioAndNotification,
  type NativePrayerAlarmStatus,
} from '../../services/prayerNotifications';
import type {
  AdhanAudioMode,
  AdhanTrack,
  ObligatoryPrayerKey,
} from '../../types/noor';
import { formatBytes } from '../../services/printedQuranStorage';
import { SurfaceCard } from '../ui/CommonUI';

const PRAYER_META: Array<{
  key: ObligatoryPrayerKey;
  en: string;
  bn: string;
  ar: string;
}> = [
  { key: 'fajr', en: 'Fajr', bn: 'ফজর', ar: 'الفجر' },
  { key: 'dhuhr', en: 'Dhuhr', bn: 'যোহর', ar: 'الظهر' },
  { key: 'asr', en: 'Asr', bn: 'আসর', ar: 'العصر' },
  { key: 'maghrib', en: 'Maghrib', bn: 'মাগরিব', ar: 'المغرب' },
  { key: 'isha', en: 'Isha', bn: 'ইশা', ar: 'العشاء' },
];

type LibraryFilter = 'all' | 'haramain' | 'classic' | 'downloaded';

const COPY = {
  en: {
    heading: 'Adhan Audio',
    masterAdhan: 'Adhan at Prayer Time',
    browserAlerts: 'Browser Notifications',
    playbackMode: 'Sound Mode',
    fullAdhan: 'Full Adhan',
    softChime: 'Soft Chime',
    silentMode: 'Silent',
    volumeLabel: 'Adhan Volume',
    volumeNotice:
      'Controls QALB’s in-app audio volume (0–100%). Browsers cannot change device system volume.',
    testAdhan: 'Test Adhan',
    stopAdhan: 'Stop Adhan',
    recordingsHeading: 'Adhan Recordings',
    play: 'Preview',
    pause: 'Pause',
    resume: 'Resume',
    setDefault: 'Set Default',
    selectedDefault: 'Default',
    downloadOffline: 'Download',
    downloadedLabel: 'Saved',
    perPrayerHeading: 'Per-Prayer Alerts',
    limitationsHeading: 'Platform & Offline Info',
  },
  bn: {
    heading: 'আযান অডিও',
    masterAdhan: 'নামাজের সময় আযান',
    browserAlerts: 'ব্রাউজার নোটিফিকেশন',
    playbackMode: 'শব্দের ধরন',
    fullAdhan: 'পূর্ণ আযান',
    softChime: 'মৃদু ধ্বনি',
    silentMode: 'নীরব',
    volumeLabel: 'আযান ভলিউম',
    volumeNotice:
      'এটি শুধু অ্যাপের ভেতরের ভলিউম (০–১০০%) নিয়ন্ত্রণ করে। ব্রাউজার ডিভাইসের সিস্টেম ভলিউম বদলাতে পারে না।',
    testAdhan: 'আযান পরীক্ষা',
    stopAdhan: 'থামান',
    recordingsHeading: 'আযান রেকর্ডিং',
    play: 'শুনুন',
    pause: 'বিরতি',
    resume: 'চালু করুন',
    setDefault: 'ডিফল্ট করুন',
    selectedDefault: 'ডিফল্ট',
    downloadOffline: 'ডাউনলোড',
    downloadedLabel: 'সংরক্ষিত',
    perPrayerHeading: 'ওয়াক্তভিত্তিক সতর্কতা',
    limitationsHeading: 'প্ল্যাটফর্ম ও অফলাইন তথ্য',
  },
  ar: {
    heading: 'صوت الأذان',
    masterAdhan: 'الأذان عند دخول الوقت',
    browserAlerts: 'تنبيهات المتصفح',
    playbackMode: 'وضع الصوت',
    fullAdhan: 'أذان كامل',
    softChime: 'نغمة هادئة',
    silentMode: 'صامت',
    volumeLabel: 'مستوى الصوت',
    volumeNotice:
      'يتحكم في صوت المشغّل داخل التطبيق فقط (٠–١٠٠٪). لا يمكن للمتصفحات تعديل صوت النظام.',
    testAdhan: 'تجربة الأذان',
    stopAdhan: 'إيقاف',
    recordingsHeading: 'تسجيلات الأذان',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    resume: 'استئناف',
    setDefault: 'تعيين كافتراضي',
    selectedDefault: 'افتراضي',
    downloadOffline: 'تحميل',
    downloadedLabel: 'محفوظ',
    perPrayerHeading: 'تنبيهات كل صلاة',
    limitationsHeading: 'معلومات المنصة والعمل دون اتصال',
  },
} as const;

function formatTrackDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function AdhanSettingsPanel() {
  const {
    preferences,
    prayerTimes,
    updateAdhanSettings,
    notificationPermission,
    scheduledNotificationCount,
    scheduledAdhanCount,
    enableBrowserNotifications,
    disableWebPush,
    adhanPlayerState,
  } = useNoor();

  const lang = preferences.language ?? 'en';
  const copy = COPY[lang];
  const adhan = normalizeAdhanSettings(
    preferences.adhanSettings,
    preferences.notifications
  );

  const [cachedIds, setCachedIds] = useState<string[]>([]);
  const [cachedTotalBytes, setCachedTotalBytes] = useState<number>(0);
  const [downloadStates, setDownloadStates] = useState<
    Record<string, AdhanDownloadProgress>
  >({});
  const [deletingTrackId, setDeletingTrackId] = useState<string | null>(null);
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [nativeAlarmStatus, setNativeAlarmStatus] =
    useState<NativePrayerAlarmStatus | null>(null);

  const offlineSupported = isOfflineAudioStorageSupported();
  const isNativeAndroidPlugin = canUseNativeNotificationPlugin();

  const refreshCachedStats = async () => {
    const stats = await getCachedAdhanStorageStats();
    setCachedIds(stats.cachedIds);
    setCachedTotalBytes(stats.totalBytes);
  };

  const refreshNativeStatus = async () => {
    if (!isNativeAndroidPlugin) return;
    const status = await getNativePrayerAlarmStatus();
    setNativeAlarmStatus(status);
  };

  useEffect(() => {
    void refreshCachedStats();
    void refreshNativeStatus();
    return subscribeAdhanDownloadStates(setDownloadStates);
  }, []);

  const filteredTracks = useMemo(() => {
    if (libraryFilter === 'downloaded') {
      return ADHAN_TRACKS.filter((t) => cachedIds.includes(t.id));
    }
    if (libraryFilter === 'haramain') {
      return ADHAN_TRACKS.filter((t) =>
        ['adhan-makkah-haram', 'adhan-madinah-nabawi', 'adhan-egyptian-harak'].includes(
          t.id
        )
      );
    }
    if (libraryFilter === 'classic') {
      return ADHAN_TRACKS.filter(
        (t) =>
          !['adhan-makkah-haram', 'adhan-madinah-nabawi', 'adhan-egyptian-harak'].includes(
            t.id
          )
      );
    }
    return ADHAN_TRACKS;
  }, [libraryFilter, cachedIds]);

  const handleBrowserAlertsToggle = async () => {
    if (
      preferences.notifications.browserEnabled &&
      notificationPermission === 'granted'
    ) {
      await disableWebPush();
      return;
    }
    await enableBrowserNotifications();
  };

  const handlePreviewToggle = (track: AdhanTrack) => {
    void adhanPlayer.togglePreviewTrack({
      track,
      volume: adhan.volume,
      muted: adhan.muted,
      fallbackTrack: getAdhanTrackById(DEFAULT_ADHAN_TRACK_ID),
    });
  };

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

    triggerPrayerAudioAndNotification({
      prayerName: nextPrayer?.name ?? 'Test Prayer',
      prayerKey,
      formattedTime: nextPrayer?.formattedTime ?? 'Now',
      city: preferences.location.city,
      method: preferences.calculationMethod,
      madhab: preferences.madhab,
      locationDate: prayerTimes?.locationDate ?? 'test',
      sendBrowserNotification:
        Boolean(preferences.notifications.browserEnabled) &&
        notificationPermission === 'granted',
      adhanEnabledForPrayer: true,
      adhanSettings: {
        ...adhan,
        globalEnabled: true,
        playbackMode: adhan.playbackMode === 'silent' ? 'full_adhan' : adhan.playbackMode,
      },
      kind: 'test',
    });

    if (adhan.playbackMode === 'silent') {
      if (isNativeAndroidPlugin) {
        void playNativeAdhanTest({
          title: `Test Adhan · ${resolvedTrack.title}`,
          body: 'Offline bundled Adhan playback',
          trackId: resolvedTrack.id,
          volume: adhan.volume,
          muted: adhan.muted,
        }).then(() => void refreshNativeStatus());
        return;
      }
      void adhanPlayer.playTrack({
        track: resolvedTrack,
        volume: adhan.volume,
        muted: adhan.muted,
        contextLabel: `Test Adhan · ${resolvedTrack.title}`,
        kind: 'test',
      });
    } else if (isNativeAndroidPlugin) {
      setTimeout(() => void refreshNativeStatus(), 350);
    }
  };

  const handleStopAllAdhan = () => {
    adhanPlayer.stop();
    if (isNativeAndroidPlugin) {
      void stopNativeAdhanPlayback().then(() => void refreshNativeStatus());
    }
  };

  const handleDownloadTrack = async (track: AdhanTrack) => {
    try {
      await cacheAdhanTrackOffline(track);
      await refreshCachedStats();
    } catch {
      // Error state is surfaced on the track card via downloadStates
    }
  };

  const handleDeleteDownloadedTrack = async (track: AdhanTrack) => {
    setDeletingTrackId(track.id);
    try {
      await removeAdhanTrackOffline(track);
      await refreshCachedStats();
    } finally {
      setDeletingTrackId(null);
    }
  };

  const permissionStatusText =
    notificationPermission === 'granted'
      ? preferences.notifications.browserEnabled
        ? `Granted · ${scheduledNotificationCount} alert(s) scheduled`
        : 'Permission granted (browser popups paused)'
      : notificationPermission === 'denied'
        ? 'Blocked in browser site settings'
        : notificationPermission === 'unsupported'
          ? 'Browser Notifications API unsupported'
          : 'Not enabled yet';

  const defaultTrack = getAdhanTrackById(adhan.defaultTrackId);

  return (
    <div className="space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-6">
        {/* Header & Test Controls */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-sky-600 text-white shadow-md shadow-teal-500/20 flex items-center justify-center shrink-0">
              <Music className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.heading}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestAdhan}
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{copy.testAdhan}</span>
            </button>

            {(adhanPlayerState.status !== 'idle' || nativeAlarmStatus?.isAdhanPlaying) && (
              <button
                type="button"
                onClick={handleStopAllAdhan}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{copy.stopAdhan}</span>
              </button>
            )}
          </div>
        </div>

        {isNativeAndroidPlugin && nativeAlarmStatus && (
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                Offline Native Android Alarms · {nativeAlarmStatus.scheduledCount} queued (7 days)
              </p>
              <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                Notifications: {nativeAlarmStatus.permission === 'granted' ? 'Allowed' : 'Blocked'}
                {' · '}
                Exact Alarms: {nativeAlarmStatus.exactAlarmAllowed ? 'Allowed' : 'Restricted'}
                {' · '}
                Battery: {nativeAlarmStatus.batteryOptimizationIgnored ? 'Unrestricted' : 'Optimized'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {nativeAlarmStatus.permission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void openDeviceNotificationSettings()}
                  className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Allow Alerts
                </button>
              )}
              {nativeAlarmStatus.sdkInt >= 31 && !nativeAlarmStatus.exactAlarmAllowed && (
                <button
                  type="button"
                  onClick={() => void openExactAlarmSettings()}
                  className="min-h-[34px] px-3 rounded-lg bg-amber-600 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Exact Alarms
                </button>
              )}
              {!nativeAlarmStatus.batteryOptimizationIgnored && (
                <button
                  type="button"
                  onClick={() => void openBatteryOptimizationSettings()}
                  className="min-h-[34px] px-3 rounded-lg border border-sky-400/35 bg-sky-500/10 text-sky-800 dark:text-sky-200 text-[11px] font-semibold cursor-pointer"
                >
                  Battery
                </button>
              )}
            </div>
          </div>
        )}

        {/* Master Toggles & Sound Mode */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-4 border-t border-sky-200/70 dark:border-sky-400/15">
          {/* Master Adhan Playback Toggle */}
          <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {copy.masterAdhan}
              </p>
              <p className="mt-0.5 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                {adhan.globalEnabled
                  ? `${scheduledAdhanCount} future prayer Adhan(s) queued`
                  : 'All automatic Adhan playback paused'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void updateAdhanSettings({ globalEnabled: !adhan.globalEnabled })
              }
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-all ${
                adhan.globalEnabled
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                  : 'border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] text-[#496584] dark:text-[#98B4D4]'
              }`}
            >
              {adhan.globalEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Browser Notification Permission Toggle */}
          <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {copy.browserAlerts}
              </p>
              <p className="mt-0.5 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                {permissionStatusText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleBrowserAlertsToggle()}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                preferences.notifications.browserEnabled &&
                notificationPermission === 'granted'
                  ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                  : 'border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] text-[#0C1E38] dark:text-[#F0F7FF]'
              }`}
            >
              {preferences.notifications.browserEnabled &&
              notificationPermission === 'granted' ? (
                <>
                  <Bell className="h-3.5 w-3.5" />
                  <span>On</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5" />
                  <span>Enable</span>
                </>
              )}
            </button>
          </div>

          {/* Sound Mode Selector */}
          <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 space-y-2">
            <p className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
              {copy.playbackMode}
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#061022]">
              {(
                [
                  { id: 'full_adhan', label: copy.fullAdhan },
                  { id: 'chime', label: copy.softChime },
                  { id: 'silent', label: copy.silentMode },
                ] as Array<{ id: AdhanAudioMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void updateAdhanSettings({ playbackMode: m.id })}
                  className={`min-h-[38px] rounded-lg text-[11px] font-semibold cursor-pointer transition-all px-1.5 ${
                    adhan.playbackMode === m.id
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Volume Slider & Default Summary */}
        <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !adhan.muted;
                  adhanPlayer.setMuted(nextMuted);
                  void updateAdhanSettings({ muted: nextMuted });
                }}
                aria-label={adhan.muted ? 'Unmute Adhan' : 'Mute Adhan'}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] flex items-center justify-center text-sky-700 dark:text-sky-300 cursor-pointer"
              >
                {adhan.muted || adhan.volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <div>
                <label
                  htmlFor="adhan-volume-slider"
                  className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  {copy.volumeLabel}
                </label>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  Active Default:{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {defaultTrack.title}
                  </span>{' '}
                  · {defaultTrack.reciter}
                </p>
              </div>
            </div>

            <span className="font-mono-num text-sm font-semibold text-sky-700 dark:text-sky-300">
              {adhan.muted ? 'Muted (0%)' : `${adhan.volume}%`}
            </span>
          </div>

          <input
            id="adhan-volume-slider"
            type="range"
            min={0}
            max={100}
            value={adhan.volume}
            onChange={(e) => {
              const val = Number(e.target.value);
              adhanPlayer.setVolume(val);
              void updateAdhanSettings({ volume: val, muted: val === 0 });
            }}
            className="w-full accent-sky-500 cursor-pointer"
          />
        </div>

        {/* Premium Adhan Audio Library */}
        <div className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-display font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {copy.recordingsHeading}
              </h4>
              <p className="text-xs text-[#5C7896] dark:text-[#86A4C4]">
                {cachedIds.length} of {ADHAN_TRACKS.length} downloaded for offline use
                {cachedTotalBytes > 0 ? ` (${formatBytes(cachedTotalBytes)} saved)` : ''}
              </p>
            </div>

            {/* Clean Segmented Filter Tabs */}
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-sky-100/80 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/20">
              {(
                [
                  { id: 'all', label: `All (${ADHAN_TRACKS.length})` },
                  { id: 'haramain', label: 'Makkah · Madinah · Egypt' },
                  { id: 'classic', label: 'Emotional & Soft' },
                  { id: 'downloaded', label: `Downloaded (${cachedIds.length})` },
                ] as Array<{ id: LibraryFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLibraryFilter(tab.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    libraryFilter === tab.id
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-300/60 dark:border-sky-400/25 p-6 text-center space-y-2 bg-sky-50/40 dark:bg-[#09152B]/60">
              <HardDrive className="h-6 w-6 mx-auto text-sky-500 opacity-75" />
              <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                No offline recordings yet
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTracks.map((track) => {
                const isDefault = adhan.defaultTrackId === track.id;
                const isCurrent = adhanPlayerState.activeTrack?.id === track.id;
                const isPlaying =
                  isCurrent && adhanPlayerState.status === 'playing';
                const isLoading =
                  isCurrent && adhanPlayerState.status === 'loading';
                const isPaused = isCurrent && adhanPlayerState.status === 'paused';
                const isTrackError =
                  isCurrent && adhanPlayerState.status === 'error';

                const isCached = cachedIds.includes(track.id);
                const dlState = downloadStates[track.id];
                const isDownloading = dlState?.status === 'downloading';
                const isDlError = dlState?.status === 'error';

                const currentTime = isCurrent ? adhanPlayerState.currentTimeSec : 0;
                const effectiveDuration =
                  isCurrent && adhanPlayerState.durationSec > 0
                    ? adhanPlayerState.durationSec
                    : track.durationSec;
                const playPct =
                  effectiveDuration > 0
                    ? Math.min(100, (currentTime / effectiveDuration) * 100)
                    : 0;

                const localizedTitle =
                  lang === 'bn'
                    ? track.titleBengali
                    : lang === 'ar'
                      ? track.titleArabic
                      : track.title;

                return (
                  <div
                    key={track.id}
                    data-adhan-card={track.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-all ${
                      isDefault
                        ? 'border-emerald-500/75 dark:border-emerald-400/70 bg-gradient-to-br from-emerald-50/90 via-teal-50/70 to-sky-50/80 dark:from-emerald-950/40 dark:via-[#0B2239] dark:to-[#0A1830] shadow-md shadow-emerald-500/10'
                        : isCurrent
                          ? 'border-sky-500/70 dark:border-sky-400/60 bg-sky-50/80 dark:bg-[#0D1E3A]'
                          : 'border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B]'
                    }`}
                  >
                    {/* Card Header: Style tag + Titles + Status */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/12 border border-sky-500/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-200">
                              <MapPin className="h-2.5 w-2.5 shrink-0" />
                              <span>{track.styleTag}</span>
                            </span>
                            {isDefault && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                                <Check className="h-2.5 w-2.5" />
                                <span>{copy.selectedDefault}</span>
                              </span>
                            )}
                            {isCached && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 border border-teal-500/30 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-200">
                                <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                                <span>{copy.downloadedLabel}</span>
                              </span>
                            )}
                          </div>

                          <h5 className="pt-1 text-sm sm:text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug">
                            {localizedTitle}
                          </h5>
                          <p className="text-xs font-medium text-[#35506E] dark:text-[#B4CCE6]">
                            {track.reciter} · {track.locationLabel}
                          </p>
                        </div>

                        <p
                          dir="rtl"
                          className="font-arabic-preview-nurani text-sm font-semibold text-emerald-700 dark:text-amber-300/90 shrink-0 text-right hidden sm:block"
                        >
                          {track.titleArabic}
                        </p>
                      </div>

                      {/* Metadata & License Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#496584] dark:text-[#98B4D4]">
                        <span className="font-mono-num">
                          {formatTrackDuration(track.durationSec)} · {track.fileSizeLabel}
                        </span>
                        <a
                          href={track.licenseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline hover:text-sky-600 dark:hover:text-sky-300"
                        >
                          {track.licenseName}
                        </a>
                      </div>
                    </div>

                    {/* Interactive Audio Player Strip */}
                    <div className="rounded-xl border border-sky-200/75 dark:border-sky-400/15 bg-sky-50/70 dark:bg-[#061124] p-2.5 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handlePreviewToggle(track)}
                          aria-label={
                            isPlaying
                              ? `Pause ${track.title}`
                              : isPaused
                                ? `Resume ${track.title}`
                                : `Preview ${track.title}`
                          }
                          className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                            isPlaying
                              ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25'
                              : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm hover:brightness-110'
                          }`}
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isPlaying ? (
                            <Pause className="h-4 w-4 fill-current" />
                          ) : (
                            <Play className="h-4 w-4 fill-current ml-0.5" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF] flex items-center gap-1.5">
                              {isPlaying && (
                                <span
                                  aria-hidden="true"
                                  className="inline-flex items-end gap-0.5 h-3"
                                >
                                  <span className="w-0.5 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                  <span className="w-0.5 h-3 bg-teal-400 rounded-full animate-pulse" />
                                  <span className="w-0.5 h-1.5 bg-sky-400 rounded-full animate-pulse" />
                                </span>
                              )}
                              <span>
                                {isLoading
                                  ? 'Loading audio...'
                                  : isPlaying
                                    ? 'Playing preview'
                                    : isPaused
                                      ? 'Paused'
                                      : track.style}
                              </span>
                            </span>
                            <span className="font-mono-num text-[#496584] dark:text-[#98B4D4]">
                              {isCurrent
                                ? `${formatTrackDuration(currentTime)} / ${formatTrackDuration(effectiveDuration)}`
                                : formatTrackDuration(track.durationSec)}
                            </span>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-sky-200/80 dark:bg-sky-950 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-150 ${
                                isPlaying
                                  ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400'
                                  : 'bg-sky-500/70'
                              }`}
                              style={{ width: `${playPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {isTrackError && adhanPlayerState.errorMessage && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-300 flex items-center gap-1">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{adhanPlayerState.errorMessage}</span>
                        </p>
                      )}
                    </div>

                    {/* Offline Download Progress / Error Bar */}
                    {isDownloading && (
                      <div className="space-y-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 p-2.5">
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-sky-900 dark:text-sky-200">
                          <span>Downloading for offline...</span>
                          <span>
                            {dlState.percent}% ({formatBytes(dlState.receivedBytes)} /{' '}
                            {formatBytes(dlState.totalBytes)})
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-sky-200/80 dark:bg-[#0D2142] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-150"
                            style={{ width: `${dlState.percent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {isDlError && dlState.errorMessage && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{dlState.errorMessage}</span>
                      </div>
                    )}

                    {/* Card Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {offlineSupported && (
                          isDownloading ? (
                            <button
                              type="button"
                              onClick={() => cancelAdhanDownload(track.id)}
                              className="min-h-[40px] px-3 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Cancel</span>
                            </button>
                          ) : isDlError ? (
                            <button
                              type="button"
                              onClick={() => void handleDownloadTrack(track)}
                              className="min-h-[40px] px-3 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Retry Download</span>
                            </button>
                          ) : isCached ? (
                            <button
                              type="button"
                              disabled={deletingTrackId === track.id}
                              onClick={() => void handleDeleteDownloadedTrack(track)}
                              aria-label={`Delete downloaded audio for ${track.title}`}
                              className="min-h-[40px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleDownloadTrack(track)}
                              aria-label={`Download ${track.title} for offline playback`}
                              className="min-h-[40px] px-3 rounded-xl border border-sky-300/70 dark:border-sky-400/25 bg-sky-50/75 dark:bg-[#0D1E3A] text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 hover:border-sky-400 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                              <span>{copy.downloadOffline}</span>
                            </button>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isDefault}
                        onClick={() =>
                          void updateAdhanSettings({ defaultTrackId: track.id })
                        }
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                          isDefault
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm cursor-default'
                            : 'bg-sky-100/90 dark:bg-sky-950/55 text-sky-800 dark:text-sky-200 hover:bg-sky-200/80 dark:hover:bg-sky-900/60 cursor-pointer'
                        }`}
                      >
                        {isDefault && <Check className="h-3.5 w-3.5" />}
                        <span>{isDefault ? copy.selectedDefault : copy.setDefault}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Per-Prayer Independent Audio & Notification Matrix */}
        <div className="space-y-3 pt-4 border-t border-sky-200/70 dark:border-sky-400/15">
          <h4 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
            {copy.perPrayerHeading}
          </h4>

          <div className="divide-y divide-sky-200/65 dark:divide-sky-400/15 rounded-2xl border border-sky-200/80 dark:border-sky-400/20 overflow-hidden">
            {PRAYER_META.map((p) => {
              const row = adhan.perPrayer[p.key];
              const prayerLabel =
                lang === 'bn' ? p.bn : lang === 'ar' ? p.ar : p.en;

              return (
                <div
                  key={p.key}
                  className="p-3.5 sm:p-4 bg-white dark:bg-[#09152B] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-3 min-w-[120px]">
                    <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {prayerLabel}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                    {/* Adhan Audio Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        void updateAdhanSettings({
                          perPrayer: {
                            ...adhan.perPrayer,
                            [p.key]: {
                              ...row,
                              adhanEnabled: !row.adhanEnabled,
                            },
                          },
                        })
                      }
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                        row.adhanEnabled
                          ? 'bg-sky-50 dark:bg-sky-950/45 border-sky-400/50 text-sky-700 dark:text-sky-300'
                          : 'border-sky-200/75 dark:border-sky-400/20 text-[#5C7896] dark:text-[#86A4C4]'
                      }`}
                    >
                      {row.adhanEnabled ? (
                        <Volume2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>Adhan {row.adhanEnabled ? 'On' : 'Off'}</span>
                    </button>

                    {/* Notification Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        void updateAdhanSettings({
                          perPrayer: {
                            ...adhan.perPrayer,
                            [p.key]: {
                              ...row,
                              notificationEnabled: !row.notificationEnabled,
                            },
                          },
                        })
                      }
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                        row.notificationEnabled
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                          : 'border-sky-200/75 dark:border-sky-400/20 text-[#5C7896] dark:text-[#86A4C4]'
                      }`}
                    >
                      {row.notificationEnabled ? (
                        <Bell className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>Alert {row.notificationEnabled ? 'On' : 'Off'}</span>
                    </button>

                    {/* Track Override Selector */}
                    <select
                      aria-label={`${p.en} Adhan recording`}
                      value={row.adhanTrackId}
                      onChange={(e) =>
                        void updateAdhanSettings({
                          perPrayer: {
                            ...adhan.perPrayer,
                            [p.key]: {
                              ...row,
                              adhanTrackId: e.target.value,
                            },
                          },
                        })
                      }
                      className="min-w-0 w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#061022] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                    >
                      <option value="default">
                        Use Default ({defaultTrack.title})
                      </option>
                      {ADHAN_TRACKS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>

                    {/* Pre-Prayer Reminder */}
                    <select
                      aria-label={`${p.en} pre-prayer reminder`}
                      value={row.reminderMinutesBefore}
                      onChange={(e) =>
                        void updateAdhanSettings({
                          perPrayer: {
                            ...adhan.perPrayer,
                            [p.key]: {
                              ...row,
                              reminderMinutesBefore: Number(
                                e.target.value
                              ) as 0 | 5 | 10 | 15,
                            },
                          },
                        })
                      }
                      className="min-w-0 w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#061022] px-2.5 text-xs text-[#0C1E38] dark:text-[#F0F7FF]"
                    >
                      <option value={0}>At prayer time</option>
                      <option value={5}>5 min before</option>
                      <option value={10}>10 min before</option>
                      <option value={15}>15 min before</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Collapsible Platform & Offline Capabilities */}
        <details className="group rounded-xl bg-sky-50/55 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15">
          <summary className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF] cursor-pointer list-none">
            <Info className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300 shrink-0" />
            <span>{copy.limitationsHeading}</span>
          </summary>
          <div className="px-3.5 pb-3.5 pt-1 space-y-2 text-[11px] leading-relaxed text-[#5C7896] dark:text-[#86A4C4] border-t border-sky-200/50 dark:border-sky-400/10">
            {isNativeAndroidPlugin ? (
              <>
                <p>
                  QALB Android schedules 7 days of local AlarmManager prayer alerts using your saved location, calculation method, and madhhab—no internet required. Full Adhan uses the bundled MP3 recordings inside the app via a foreground audio service with a Stop Adhan control.
                </p>
                <p>
                  Silent mode, Vibrate mode, and Total-Silence Do Not Disturb are respected (audio is muted and a quiet prayer notification is shown). Opening QALB refreshes the next 7-day rolling schedule. Aggressive OEM battery savers may delay alarms unless QALB is set to Unrestricted.
                </p>
              </>
            ) : (
              <>
                <p>{copy.volumeNotice}</p>
                <p>{NOTIFICATION_PLATFORM_LIMITATION}</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pt-1">
                  <li>
                    <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Open tab:</strong> Full Adhan + notification + media controls.
                  </li>
                  <li>
                    <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Background tab:</strong> Desktop plays audio; mobile browsers may throttle.
                  </li>
                  <li>
                    <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Locked / closed:</strong> Web Push delivers text alerts; full Adhan needs QALB open.
                  </li>
                  <li>
                    <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Offline audio:</strong> Saved in browser Cache Storage for offline playback while open.
                  </li>
                </ul>
              </>
            )}
          </div>
        </details>
      </SurfaceCard>
    </div>
  );
}

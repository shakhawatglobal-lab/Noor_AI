import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Download,
  HardDrive,
  Info,
  Pause,
  Play,
  Square,
  Trash2,
  Volume2,
  VolumeX,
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
  getCachedAdhanTrackIds,
  isOfflineAudioStorageSupported,
  removeAdhanTrackOffline,
} from '../../services/adhanPlayer';
import {
  NOTIFICATION_PLATFORM_LIMITATION,
  previewGentleChime,
  triggerPrayerAudioAndNotification,
} from '../../services/prayerNotifications';
import type {
  AdhanAudioMode,
  AdhanTrack,
  ObligatoryPrayerKey,
} from '../../types/noor';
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

const COPY = {
  en: {
    heading: 'Adhan Audio, Recordings & Alert Controls',
    subheading: 'Full Adhan playback, selectable open-licensed recordings, volume, and per-prayer schedules',
    masterAdhan: 'Master Adhan at Prayer Time',
    masterAdhanDesc: 'Play full Adhan audio or chime automatically when Noor AI is open at prayer time',
    browserAlerts: 'Browser Notifications',
    playbackMode: 'Sound Mode',
    fullAdhan: 'Full Adhan',
    softChime: 'Soft Chime',
    silentMode: 'Silent',
    volumeLabel: 'In-App Adhan Volume',
    volumeNotice: 'Controls Noor AI’s in-app audio player volume (0–100%). Web browsers cannot adjust your device’s system/hardware volume.',
    testAdhan: 'Test Adhan Now',
    stopAdhan: 'Stop Adhan',
    recordingsHeading: 'Available Verified Adhan Recordings',
    preview: 'Preview',
    stopPreview: 'Stop Preview',
    setDefault: 'Set Default',
    selectedDefault: 'Default',
    perPrayerHeading: 'Individual Prayer Audio & Notification Settings',
    limitationsHeading: 'Real Web Platform, Background & Offline Capabilities',
  },
  bn: {
    heading: 'পূর্ণ আযান অডিও, রেকর্ডিং ও সতর্কতা সেটিংস',
    subheading: 'ওয়াক্ত হলে পূর্ণ আযান চালানো, রেকর্ডিং নির্বাচন, ভলিউম ও প্রতি ওয়াক্তের আলাদা নিয়ন্ত্রণ',
    masterAdhan: 'নামাজের সময় আযান চালু রাখুন',
    masterAdhanDesc: 'নূর এআই খোলা থাকা অবস্থায় ওয়াক্ত হলে স্বয়ংক্রিয়ভাবে পূর্ণ আযান বা ধ্বনি বাজবে',
    browserAlerts: 'ব্রাউজার নোটিফিকেশন',
    playbackMode: 'শব্দের ধরন',
    fullAdhan: 'পূর্ণ আযান',
    softChime: 'মৃদু ধ্বনি',
    silentMode: 'নীরব',
    volumeLabel: 'অ্যাপ আযান ভলিউম',
    volumeNotice: 'এটি শুধুমাত্র অ্যাপের ভেতরের অডিও ভলিউম (০–১০০%) নিয়ন্ত্রণ করে। ওয়েব ব্রাউজার ডিভাইসের সিস্টেম ভলিউম পরিবর্তন করতে পারে না।',
    testAdhan: 'এখনই আযান পরীক্ষা করুন',
    stopAdhan: 'আযান থামান',
    recordingsHeading: 'যাচাইকৃত ওপেন-লাইসেন্স আযান রেকর্ডিং',
    preview: 'শুনুন',
    stopPreview: 'প্রিভিউ থামান',
    setDefault: 'ডিফল্ট করুন',
    selectedDefault: 'ডিফল্ট',
    perPrayerHeading: 'প্রতিটি ওয়াক্তের আলাদা অডিও ও নোটিফিকেশন',
    limitationsHeading: 'ওয়েব প্ল্যাটফর্ম, ব্যাকগ্রাউন্ড ও অফলাইন সীমাবদ্ধতা',
  },
  ar: {
    heading: 'إعدادات الأذان الكامل والصوت والتنبيهات',
    subheading: 'تشغيل الأذان الكامل، اختيار المؤذن، التحكم في الصوت وإعدادات كل صلاة',
    masterAdhan: 'تفعيل الأذان عند دخول الوقت',
    masterAdhanDesc: 'تشغيل الأذان الكامل أو التنبيه الصوتي تلقائياً أثناء فتح التطبيق',
    browserAlerts: 'تنبيهات المتصفح',
    playbackMode: 'وضع الصوت',
    fullAdhan: 'أذان كامل',
    softChime: 'نغمة هادئة',
    silentMode: 'صامت',
    volumeLabel: 'مستوى صوت الأذان داخل التطبيق',
    volumeNotice: 'يتحكم هذا الشريط في صوت المشغّل داخل التطبيق فقط (٠–١٠٠٪). لا تستطيع المتصفحات تعديل مستوى صوت النظام.',
    testAdhan: 'تجربة الأذان الآن',
    stopAdhan: 'إيقاف الأذان',
    recordingsHeading: 'تسجيلات الأذان المرخصة المتاحة',
    preview: 'معاينة',
    stopPreview: 'إيقاف المعاينة',
    setDefault: 'تعيين كافتراضي',
    selectedDefault: 'الافتراضي',
    perPrayerHeading: 'إعدادات الصوت والتنبيه لكل صلاة',
    limitationsHeading: 'إمكانيات الخلفية والشاشة المقفلة والوضع دون اتصال',
  },
} as const;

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
  const [cachingTrackId, setCachingTrackId] = useState<string | null>(null);
  const [cacheError, setCacheError] = useState<string | null>(null);

  const offlineSupported = isOfflineAudioStorageSupported();

  useEffect(() => {
    void getCachedAdhanTrackIds().then(setCachedIds);
  }, []);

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

  const handlePreviewTrack = (track: AdhanTrack) => {
    const isThisPlaying =
      adhanPlayerState.activeTrack?.id === track.id &&
      (adhanPlayerState.status === 'playing' ||
        adhanPlayerState.status === 'loading' ||
        adhanPlayerState.status === 'paused');

    if (isThisPlaying) {
      adhanPlayer.stop();
      return;
    }

    void adhanPlayer.playTrack({
      track,
      volume: adhan.volume,
      muted: adhan.muted,
      contextLabel: `Preview · ${track.title}`,
      kind: 'preview',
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

    // If mode was silent when user clicked "Test Adhan Now", trigger track preview explicitly
    if (adhan.playbackMode === 'silent') {
      void adhanPlayer.playTrack({
        track: resolvedTrack,
        volume: adhan.volume,
        muted: adhan.muted,
        contextLabel: `Test Adhan · ${resolvedTrack.title}`,
        kind: 'test',
      });
    }
  };

  const handleToggleOfflineCache = async (track: AdhanTrack) => {
    setCacheError(null);
    setCachingTrackId(track.id);
    try {
      if (cachedIds.includes(track.id)) {
        await removeAdhanTrackOffline(track);
      } else {
        await cacheAdhanTrackOffline(track);
      }
      const next = await getCachedAdhanTrackIds();
      setCachedIds(next);
    } catch (err) {
      setCacheError(
        err instanceof Error ? err.message : 'Unable to save track for offline playback.'
      );
    } finally {
      setCachingTrackId(null);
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
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
              <Volume2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {copy.heading}
              </h3>
              <p className="mt-0.5 text-xs text-[#496584] dark:text-[#98B4D4]">
                {copy.subheading}
              </p>
            </div>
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

            {adhanPlayerState.status !== 'idle' && (
              <button
                type="button"
                onClick={() => adhanPlayer.stop()}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{copy.stopAdhan}</span>
              </button>
            )}
          </div>
        </div>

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
                  ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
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

        {/* Volume Slider & Mute Control */}
        <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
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
                  Selected default: {defaultTrack.title}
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

          <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
            {copy.volumeNotice}
          </p>
        </div>

        {/* Verified Open-Licensed Adhan Recordings Library */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              {copy.recordingsHeading}
            </h4>
            <span className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
              Only selected or cached audio is downloaded
            </span>
          </div>

          {cacheError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{cacheError}</span>
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ADHAN_TRACKS.map((track) => {
              const isDefault = adhan.defaultTrackId === track.id;
              const isCurrent = adhanPlayerState.activeTrack?.id === track.id;
              const isActivePlaying =
                isCurrent &&
                (adhanPlayerState.status === 'playing' ||
                  adhanPlayerState.status === 'loading');
              const isPaused = isCurrent && adhanPlayerState.status === 'paused';
              const isCached = cachedIds.includes(track.id);

              return (
                <div
                  key={track.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    isDefault
                      ? 'border-sky-500 dark:border-sky-400 bg-sky-50/90 dark:bg-sky-950/35 shadow-sm'
                      : 'border-sky-200/75 dark:border-sky-400/20 bg-white dark:bg-[#09152B]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                        {lang === 'bn'
                          ? track.titleBengali
                          : lang === 'ar'
                            ? track.titleArabic
                            : track.title}
                      </p>
                      {isDefault && (
                        <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                          · {copy.selectedDefault}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                      {track.reciter} · {Math.floor(track.durationSec / 60)}:
                      {String(track.durationSec % 60).padStart(2, '0')} · {track.fileSizeLabel}
                    </p>
                    <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                      License:{' '}
                      <a
                        href={track.licenseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-sky-600 dark:hover:text-sky-300"
                      >
                        {track.licenseName}
                      </a>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
                    <button
                      type="button"
                      onClick={() => handlePreviewTrack(track)}
                      className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                    >
                      {isActivePlaying ? (
                        <>
                          <Square className="h-3 w-3 fill-current text-rose-600" />
                          <span>{copy.stopPreview}</span>
                        </>
                      ) : isPaused ? (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>{copy.stopPreview}</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3 fill-current text-sky-600 dark:text-sky-300" />
                          <span>{copy.preview}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isDefault}
                      onClick={() =>
                        void updateAdhanSettings({ defaultTrackId: track.id })
                      }
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isDefault
                          ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white cursor-default'
                          : 'bg-sky-100/80 dark:bg-sky-950/45 text-sky-700 dark:text-sky-300 hover:bg-sky-200/70 dark:hover:bg-sky-900/50'
                      }`}
                    >
                      {isDefault && <Check className="h-3.5 w-3.5" />}
                      <span>{isDefault ? copy.selectedDefault : copy.setDefault}</span>
                    </button>

                    {offlineSupported && (
                      <button
                        type="button"
                        disabled={cachingTrackId === track.id}
                        onClick={() => void handleToggleOfflineCache(track)}
                        aria-label={
                          isCached
                            ? `Remove ${track.title} from offline cache`
                            : `Save ${track.title} for offline playback`
                        }
                        className="min-h-[40px] px-2.5 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-[11px] font-medium text-[#496584] dark:text-[#98B4D4] inline-flex items-center gap-1 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                      >
                        {isCached ? (
                          <>
                            <HardDrive className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                            <span>Cached</span>
                            <Trash2 className="h-3 w-3 opacity-70" />
                          </>
                        ) : (
                          <>
                            <Download className="h-3.5 w-3.5" />
                            <span>
                              {cachingTrackId === track.id ? 'Saving...' : 'Save Offline'}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
            Fajr Tathweeb notice: No verified open-licensed Fajr-specific recording (with <em>“As-salatu khayrun min an-nawm”</em>) is bundled yet. Fajr has independent audio, notification, and recording selection below and defaults to your chosen verified recording until a licensed Fajr track is added.
          </p>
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
                  <div className="flex items-center justify-between gap-3 min-w-[140px]">
                    <div>
                      <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                        {prayerLabel}
                      </p>
                      {p.key === 'fajr' && (
                        <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                          Independent dawn settings
                        </p>
                      )}
                    </div>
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

        {/* Honest Platform Capability & Background Limitation Matrix */}
        <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-[#09152B] border border-sky-200/75 dark:border-sky-400/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
            <Info className="h-4 w-4 text-sky-600 dark:text-sky-300 shrink-0" />
            <span>{copy.limitationsHeading}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[#496584] dark:text-[#98B4D4]">
            {NOTIFICATION_PLATFORM_LIMITATION}
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
            <li>
              <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Open & active tab:</strong> Full Adhan + browser notification + MediaSession stop/pause controls.
            </li>
            <li>
              <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Background / minimized tab:</strong> Desktop browsers usually play audio; mobile Safari/Chrome may throttle suspended tabs.
            </li>
            <li>
              <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Screen locked / closed app:</strong> Not reliably guaranteed in a web app; requires a future native iOS/Android alarm wrapper.
            </li>
            <li>
              <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Offline audio:</strong> Works while open for tracks saved via “Save Offline” in browser Cache Storage.
            </li>
          </ul>
        </div>
      </SurfaceCard>
    </div>
  );
}

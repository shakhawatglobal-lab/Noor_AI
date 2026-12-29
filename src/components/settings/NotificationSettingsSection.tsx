import React from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Check,
  Clock,
  Moon,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { normalizeAdhanSettings } from '../../data/adhanCatalog';
import { openDeviceNotificationSettings } from '../../services/prayerNotifications';
import { DEFAULT_CLIENT_DUA_REMINDERS } from '../../services/pushNotifications';
import type { DuaRemindersConfig, ObligatoryPrayerKey } from '../../types/noor';
import { SurfaceCard } from '../ui/CommonUI';

const PRAYER_NAMES: Array<{ key: ObligatoryPrayerKey; label: string }> = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

export function NotificationSettingsSection() {
  const {
    preferences,
    updatePreferences,
    updateAdhanSettings,
    notificationPermission,
    pushPlatform,
    pushStatus,
    pushLoading,
    pushMessage,
    refreshPushStatus,
    enableWebPush,
    disableWebPush,
    sendTestNotification,
  } = useNoor();

  const adhan = normalizeAdhanSettings(preferences.adhanSettings, preferences.notifications);
  const notifs = preferences.notifications;
  const preReminderOn =
    typeof notifs.prePrayerReminderEnabled === 'boolean'
      ? notifs.prePrayerReminderEnabled
      : true;
  const exactPrayerOn =
    typeof notifs.exactPrayerTimeEnabled === 'boolean'
      ? notifs.exactPrayerTimeEnabled
      : true;
  const duaReminders: DuaRemindersConfig = notifs.duaReminders ?? DEFAULT_CLIENT_DUA_REMINDERS;

  const isMasterEnabled = Boolean(notifs.browserEnabled) && notificationPermission === 'granted';
  const isBackgroundPushActive = Boolean(isMasterEnabled && pushStatus?.subscribed);

  const updateDuaSlot = (
    slot: keyof DuaRemindersConfig,
    patch: Partial<{ enabled: boolean; time: string }>
  ) => {
    void updatePreferences({
      notifications: {
        ...notifs,
        duaReminders: {
          ...duaReminders,
          [slot]: {
            ...duaReminders[slot],
            ...patch,
          },
        },
      },
    });
  };

  return (
    <div data-walkthrough-id="notification-settings">
      <SurfaceCard accent="amber" className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </div>
          <h3 className="font-display text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
            Push Notifications
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void refreshPushStatus()}
          disabled={pushLoading}
          className="min-h-[36px] px-3 rounded-xl border border-sky-300/60 dark:border-sky-400/25 text-xs font-semibold text-[#35506E] dark:text-[#B4CCE6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${pushLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Master Push Control + Status Bar */}
      <div className="rounded-2xl border border-sky-300/45 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                Background Push Notifications
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                  isBackgroundPushActive
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : isMasterEnabled
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                      : 'bg-slate-500/10 text-[#496584] dark:text-[#98B4D4] border border-sky-300/40'
                }`}
              >
                {isBackgroundPushActive
                  ? 'Push Subscribed'
                  : isMasterEnabled
                    ? pushPlatform.isNativeApp
                      ? 'Permission Granted'
                      : 'Browser Permission Granted'
                    : 'Paused'}
              </span>
            </div>
            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
              Permission: <strong className="capitalize">{notificationPermission}</strong>
              {' · '}
              {pushPlatform.isNativeApp
                ? pushPlatform.readinessCode === 'native_unavailable'
                  ? 'Update QALB Android build to manage device notification permission'
                  : notificationPermission === 'granted'
                    ? 'Closed-app background Adhan scheduling is not configured in the Android app yet'
                    : 'Enable device permission for prayer alerts'
                : pushStatus?.serverConfigured
                  ? isBackgroundPushActive
                    ? `Cloud schedule synced (${pushStatus.timezone || preferences.location.timezone || 'Local'})`
                    : 'Server push ready — tap Enable to register this device'
                  : 'Open-app Service Worker alerts ready (server VAPID keys pending for closed-app push)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isMasterEnabled && (
              <button
                type="button"
                onClick={() => void sendTestNotification()}
                disabled={pushLoading}
                className="min-h-[38px] px-3.5 rounded-xl border border-sky-400/35 bg-sky-500/12 text-xs font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Test Notification</span>
              </button>
            )}
            <button
              type="button"
              disabled={pushLoading}
              onClick={() => {
                if (isMasterEnabled) {
                  void disableWebPush();
                } else {
                  void enableWebPush();
                }
              }}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                isMasterEnabled
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm'
                  : 'noor-btn-3d text-white'
              }`}
            >
              {isMasterEnabled ? (
                <>
                  <BellOff className="h-3.5 w-3.5" />
                  <span>Enabled (Tap to Pause)</span>
                </>
              ) : (
                <>
                  <BellRing className="h-3.5 w-3.5" />
                  <span>Enable Notifications</span>
                </>
              )}
            </button>
          </div>
        </div>

        {pushMessage && (
          <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
            {pushMessage}
          </div>
        )}

        {pushStatus?.lastError && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            Last delivery note: {pushStatus.lastError}
          </div>
        )}
      </div>

      {/* Platform-specific honest guidance */}
      {pushPlatform.readinessCode === 'ios_needs_home_screen' && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
          <p className="font-semibold flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>iPhone &amp; iPad Setup Required for Background Push</span>
          </p>
          <p className="leading-relaxed">
            Apple iOS (16.4+) only supports Web Push when QALB is installed to your Home Screen:
            tap <strong>Share</strong> in Safari, choose <strong>Add to Home Screen</strong>, open QALB from the Home Screen icon, and then tap <strong>Enable Notifications</strong>.
          </p>
        </div>
      )}

      {pushPlatform.readinessCode === 'ios_too_old' && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Web Push notifications require iOS / iPadOS 16.4 or newer. Your device cannot receive background browser push alerts on this OS version.
          </span>
        </div>
      )}

      {pushPlatform.readinessCode === 'permission_denied' && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              {pushPlatform.canOpenSettings
                ? 'Notifications are blocked. Enable them in your device settings.'
                : 'Notifications are blocked. Enable them in your browser site settings, then tap Refresh.'}
            </span>
          </div>
          {pushPlatform.canOpenSettings && (
            <button
              type="button"
              onClick={() => void openDeviceNotificationSettings()}
              className="min-h-[34px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {pushPlatform.isAndroid && pushPlatform.readinessCode === 'ready' && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200">
          Android device detected: Web Push supports background Prayer &amp; Dua delivery in both Chrome and the installed QALB PWA even when closed.
        </div>
      )}

      {/* Prayer Timing Modes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 px-4 py-3 flex items-center justify-between gap-3 bg-white/60 dark:bg-[#09152B]">
          <div>
            <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              5 Min Before Prayer
            </p>
            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
              Early preparation reminder
            </p>
          </div>
          <button
            type="button"
            aria-pressed={preReminderOn}
            onClick={() =>
              void updatePreferences({
                notifications: {
                  ...notifs,
                  prePrayerReminderEnabled: !preReminderOn,
                },
              })
            }
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
              preReminderOn
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'border border-sky-300/60 dark:border-sky-400/25 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            {preReminderOn ? 'On' : 'Off'}
          </button>
        </div>

        <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 px-4 py-3 flex items-center justify-between gap-3 bg-white/60 dark:bg-[#09152B]">
          <div>
            <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              Exact Prayer Time
            </p>
            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
              Alert at Salah start time
            </p>
          </div>
          <button
            type="button"
            aria-pressed={exactPrayerOn}
            onClick={() =>
              void updatePreferences({
                notifications: {
                  ...notifs,
                  exactPrayerTimeEnabled: !exactPrayerOn,
                },
              })
            }
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
              exactPrayerOn
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'border border-sky-300/60 dark:border-sky-400/25 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            {exactPrayerOn ? 'On' : 'Off'}
          </button>
        </div>

        <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 px-4 py-3 flex items-center justify-between gap-3 bg-white/60 dark:bg-[#09152B]">
          <div>
            <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              Islamic Events
            </p>
            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
              Ramadan, Eid, Ashura &amp; Arafah
            </p>
          </div>
          <button
            type="button"
            aria-pressed={notifs.islamicEvents}
            onClick={() =>
              void updatePreferences({
                notifications: {
                  ...notifs,
                  islamicEvents: !notifs.islamicEvents,
                },
              })
            }
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
              notifs.islamicEvents
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'border border-sky-300/60 dark:border-sky-400/25 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            {notifs.islamicEvents ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Individual 5 Prayers */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
          Active Prayer Alerts ({preferences.calculationMethod} · {preferences.madhab})
        </p>
        <div className="flex flex-wrap gap-2">
          {PRAYER_NAMES.map((p) => {
            const enabled = Boolean(notifs[p.key]) && adhan.perPrayer[p.key].notificationEnabled;
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={enabled}
                onClick={() =>
                  void updateAdhanSettings({
                    perPrayer: {
                      ...adhan.perPrayer,
                      [p.key]: {
                        ...adhan.perPrayer[p.key],
                        notificationEnabled: !enabled,
                      },
                    },
                  })
                }
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  enabled
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                    : 'border-sky-300/45 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                }`}
              >
                {enabled && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Dua Reminders */}
      <div className="space-y-3 pt-2 border-t border-sky-200/60 dark:border-sky-400/15">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Daily Dua Reminders</span>
            </p>
            <p className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
              Tapping a Dua reminder opens its Morning, Evening, or Sleep Duas directly
            </p>
          </div>
          <span className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
            {preferences.location.timezone || 'Local Time'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                key: 'morning' as const,
                label: 'Morning Dua',
                icon: Sunrise,
                iconTone: 'text-amber-500',
                defaultTime: '07:00',
              },
              {
                key: 'evening' as const,
                label: 'Evening Dua',
                icon: Sun,
                iconTone: 'text-orange-500',
                defaultTime: '17:00',
              },
              {
                key: 'night' as const,
                label: 'Night / Sleep Dua',
                icon: Moon,
                iconTone: 'text-violet-500',
                defaultTime: '21:00',
              },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const slotCfg = duaReminders[item.key];
            return (
              <div
                key={item.key}
                className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 p-3 space-y-2.5 bg-white/60 dark:bg-[#09152B]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5">
                    <Icon className={`h-3.5 w-3.5 ${item.iconTone}`} />
                    <span>{item.label}</span>
                  </span>
                  <button
                    type="button"
                    aria-pressed={slotCfg.enabled}
                    onClick={() => updateDuaSlot(item.key, { enabled: !slotCfg.enabled })}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      slotCfg.enabled
                        ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white'
                        : 'border border-sky-300/60 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
                    }`}
                  >
                    {slotCfg.enabled ? 'On' : 'Off'}
                  </button>
                </div>

                <label className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#496584] dark:text-[#98B4D4]">
                  <span>Reminder time</span>
                  <input
                    type="time"
                    value={slotCfg.time || item.defaultTime}
                    disabled={!slotCfg.enabled}
                    onChange={(e) => {
                      if (e.target.value) {
                        updateDuaSlot(item.key, { time: e.target.value });
                      }
                    }}
                    className="rounded-lg border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] px-2 py-1 text-xs font-mono-num text-[#0C1E38] dark:text-[#F0F7FF] disabled:opacity-50"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Scheduled Events Preview */}
      {isBackgroundPushActive && pushStatus && pushStatus.upcomingEvents.length > 0 && (
        <div className="rounded-xl border border-sky-300/45 dark:border-sky-400/20 p-3.5 space-y-2 bg-sky-50/50 dark:bg-[#09152B]">
          <p className="text-[11px] font-semibold text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-sky-500" />
            <span>Next Scheduled Push Alerts ({preferences.location.city})</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pushStatus.upcomingEvents.slice(0, 4).map((ev) => (
              <div
                key={ev.dedupeKey}
                className="flex items-center justify-between gap-2 rounded-lg border border-sky-300/35 dark:border-sky-400/15 px-2.5 py-1.5 text-[11px] bg-white/70 dark:bg-[#0D1E3A]"
              >
                <span className="truncate font-medium text-[#0C1E38] dark:text-[#F0F7FF]">
                  {ev.title}
                </span>
                <span className="shrink-0 font-mono-num text-sky-700 dark:text-sky-300 font-semibold">
                  {ev.formattedTime}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      </SurfaceCard>
    </div>
  );
}

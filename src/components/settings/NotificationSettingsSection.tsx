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
    <SurfaceCard className="p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-teal-700 dark:text-cyan-300" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
              Prayer, Azan &amp; Daily Dua Push Notifications
            </h3>
            <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
              Background Web Push alerts for 5-minute prayer reminders, exact Salah times, and Daily Duas
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refreshPushStatus()}
          disabled={pushLoading}
          className="min-h-[34px] px-3 rounded-xl border border-teal-500/20 dark:border-cyan-500/25 text-xs font-semibold text-[#2E4F54] dark:text-[#9FC7CA] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${pushLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Master Push Control + Status Bar */}
      <div className="rounded-2xl border border-teal-500/20 dark:border-cyan-500/25 bg-teal-50/40 dark:bg-[#05141A] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                Background Push Notifications
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  isBackgroundPushActive
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : isMasterEnabled
                      ? 'bg-cyan-500/15 text-teal-700 dark:text-cyan-300 border border-cyan-500/30'
                      : 'bg-slate-500/10 text-[#436468] dark:text-[#8FB4B8] border border-teal-500/15'
                }`}
              >
                {isBackgroundPushActive
                  ? 'Push Subscribed'
                  : isMasterEnabled
                    ? 'Browser Permission Granted'
                    : 'Paused'}
              </span>
            </div>
            <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
              Permission: <strong className="capitalize">{notificationPermission}</strong>
              {' · '}
              {pushStatus?.serverConfigured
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
                className="min-h-[38px] px-3.5 rounded-xl border border-cyan-500/30 bg-cyan-500/12 text-xs font-semibold text-teal-800 dark:text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-teal-600 hover:bg-teal-500 text-white'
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
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3 py-2 text-xs text-teal-800 dark:text-cyan-200">
            {pushMessage}
          </div>
        )}

        {pushStatus?.lastError && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            Last delivery note: {pushStatus.lastError}
          </div>
        )}
      </div>

      {/* Platform-specific honest guidance (iOS Home Screen / Android PWA) */}
      {pushPlatform.readinessCode === 'ios_needs_home_screen' && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
          <p className="font-semibold flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>iPhone &amp; iPad Setup Required for Background Push</span>
          </p>
          <p className="leading-relaxed">
            Apple iOS (16.4+) only supports Web Push when Noor AI is installed to your Home Screen:
            tap <strong>Share</strong> in Safari, choose <strong>Add to Home Screen</strong>, open Noor AI from the Home Screen icon, and then tap <strong>Enable Notifications</strong>.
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
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Notifications are currently blocked by your browser or device settings. Open site permissions in Chrome/Safari/OS Settings, set Notifications to <strong>Allow</strong>, and tap <strong>Refresh</strong>.
          </span>
        </div>
      )}

      {pushPlatform.isAndroid && pushPlatform.readinessCode === 'ready' && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200">
          Android device detected: Web Push supports background Prayer &amp; Dua delivery in both Chrome and the installed Noor AI PWA even when closed.
        </div>
      )}

      {/* Prayer Timing Modes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
              5 Min Before Prayer
            </p>
            <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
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
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
              preReminderOn
                ? 'bg-emerald-600 text-white'
                : 'border border-teal-500/25 text-[#436468] dark:text-[#8FB4B8]'
            }`}
          >
            {preReminderOn ? 'On' : 'Off'}
          </button>
        </div>

        <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
              Exact Prayer Time
            </p>
            <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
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
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
              exactPrayerOn
                ? 'bg-emerald-600 text-white'
                : 'border border-teal-500/25 text-[#436468] dark:text-[#8FB4B8]'
            }`}
          >
            {exactPrayerOn ? 'On' : 'Off'}
          </button>
        </div>

        <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
              Islamic Events
            </p>
            <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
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
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
              notifs.islamicEvents
                ? 'bg-emerald-600 text-white'
                : 'border border-teal-500/25 text-[#436468] dark:text-[#8FB4B8]'
            }`}
          >
            {notifs.islamicEvents ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Individual 5 Prayers */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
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
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  enabled
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:text-cyan-200'
                    : 'border-teal-500/15 dark:border-cyan-500/20 text-[#436468] dark:text-[#8FB4B8]'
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
      <div className="space-y-3 pt-2 border-t border-teal-500/15 dark:border-cyan-500/15">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#071A1E] dark:text-[#E6F7F8] inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-cyan-300" />
              <span>Daily Dua Reminders</span>
            </p>
            <p className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
              Tapping a Dua reminder opens its Morning, Evening, or Sleep Duas directly
            </p>
          </div>
          <span className="text-[11px] text-[#436468] dark:text-[#8FB4B8]">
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
                defaultTime: '07:00',
              },
              {
                key: 'evening' as const,
                label: 'Evening Dua',
                icon: Sun,
                defaultTime: '17:00',
              },
              {
                key: 'night' as const,
                label: 'Night / Sleep Dua',
                icon: Moon,
                defaultTime: '21:00',
              },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const slotCfg = duaReminders[item.key];
            return (
              <div
                key={item.key}
                className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 p-3 space-y-2.5 bg-white/40 dark:bg-[#041016]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#071A1E] dark:text-[#E6F7F8] inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 text-teal-600 dark:text-cyan-300" />
                    <span>{item.label}</span>
                  </span>
                  <button
                    type="button"
                    aria-pressed={slotCfg.enabled}
                    onClick={() => updateDuaSlot(item.key, { enabled: !slotCfg.enabled })}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      slotCfg.enabled
                        ? 'bg-emerald-600 text-white'
                        : 'border border-teal-500/20 text-[#436468] dark:text-[#8FB4B8]'
                    }`}
                  >
                    {slotCfg.enabled ? 'On' : 'Off'}
                  </button>
                </div>

                <label className="flex items-center justify-between gap-2 text-[11px] text-[#436468] dark:text-[#8FB4B8]">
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
                    className="rounded-lg border border-teal-500/25 dark:border-cyan-500/25 bg-white dark:bg-[#071820] px-2 py-1 text-xs font-mono-num text-[#071A1E] dark:text-[#E6F7F8] disabled:opacity-50"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Scheduled Events Preview */}
      {isBackgroundPushActive && pushStatus && pushStatus.upcomingEvents.length > 0 && (
        <div className="rounded-xl border border-teal-500/15 dark:border-cyan-500/20 p-3.5 space-y-2 bg-teal-50/30 dark:bg-[#041117]">
          <p className="text-[11px] font-semibold text-[#071A1E] dark:text-[#E6F7F8] inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-cyan-500" />
            <span>Next Scheduled Push Alerts ({preferences.location.city})</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pushStatus.upcomingEvents.slice(0, 4).map((ev) => (
              <div
                key={ev.dedupeKey}
                className="flex items-center justify-between gap-2 rounded-lg border border-teal-500/10 dark:border-cyan-500/15 px-2.5 py-1.5 text-[11px]"
              >
                <span className="truncate font-medium text-[#071A1E] dark:text-[#E6F7F8]">
                  {ev.title}
                </span>
                <span className="shrink-0 font-mono-num text-teal-700 dark:text-cyan-300 font-semibold">
                  {ev.formattedTime}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SurfaceCard>
  );
}

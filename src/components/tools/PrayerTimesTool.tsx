import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Compass,
  Edit3,
  MapPin,
  Navigation,
  ShieldCheck,
  Smartphone,
  Sunrise,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { normalizeAdhanSettings } from '../../data/adhanCatalog';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import type { CalculationMethodId, MadhabId } from '../../types/noor';
import { normalizeWidgetPreferences } from '../../utils/prayerWidgetUtils';
import { LoadingState, SectionHeader, SurfaceCard } from '../ui/CommonUI';
import { PrayerWidgetCard } from '../widgets/PrayerWidgetCard';
import { AdhanSettingsPanel } from './AdhanSettingsPanel';

const METHODS: Array<{ id: CalculationMethodId; label: string }> = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League (MWL)' },
  { id: 'Karachi', label: 'Univ. of Islamic Sciences, Karachi' },
  { id: 'NorthAmerica', label: 'ISNA (North America)' },
  { id: 'UmmAlQura', label: 'Umm al-Qura University, Makkah' },
  { id: 'Egyptian', label: 'Egyptian General Authority' },
  { id: 'Kuwait', label: 'Kuwait' },
  { id: 'Qatar', label: 'Qatar' },
  { id: 'Dubai', label: 'Dubai / UAE' },
  { id: 'Singapore', label: 'MUIS (Singapore)' },
  { id: 'Turkey', label: 'Diyanet (Turkey)' },
  { id: 'Tehran', label: 'Institute of Geophysics, Tehran' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
];

const FALLBACK_TIMEZONES = [
  'Asia/Dhaka',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Kuala_Lumpur',
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Africa/Cairo',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Toronto',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
type ObligatoryPrayerKey = (typeof PRAYER_KEYS)[number];

function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatShortDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return utc.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatCountdownMs(diffMs: number): string {
  const clamped = Math.max(0, diffMs);
  const totalSec = Math.floor(clamped / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PrayerTimesTool() {
  const {
    preferences,
    updatePreferences,
    updateAdhanSettings,
    prayerTimes,
    prayerLoading,
    prayerError,
    refreshPrayerTimes,
    prayerLogs,
    prayerLogError,
    togglePrayerLogged,
    openTool,
    enterWidgetMode,
  } = useNoor();
  const widgetPrefs = normalizeWidgetPreferences(preferences.widgetPreferences);

  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState(preferences.location.city);
  const [manualLat, setManualLat] = useState(String(preferences.location.latitude));
  const [manualLng, setManualLng] = useState(String(preferences.location.longitude));
  const [manualTz, setManualTz] = useState(
    preferences.location.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone ??
      'UTC'
  );
  const [manualError, setManualError] = useState<string | null>(null);

  const [countdown, setCountdown] = useState('--:--:--');
  const refreshedForIsoRef = useRef<string | null>(null);

  const activeTimezone = prayerTimes?.timezone ?? preferences.location.timezone;
  const todayKey = getLocationDateKey(activeTimezone);
  const todayLog = prayerLogs[todayKey] ?? {
    dateKey: todayKey,
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
  };

  useEffect(() => {
    setManualName(preferences.location.city);
    setManualLat(String(preferences.location.latitude));
    setManualLng(String(preferences.location.longitude));
    if (preferences.location.timezone) {
      setManualTz(preferences.location.timezone);
    }
  }, [preferences.location]);

  // Self-updating countdown with automatic transition refresh at 00:00:00
  useEffect(() => {
    const targetIso = prayerTimes?.nextPrayer?.timeIso;
    if (!targetIso) {
      setCountdown('--:--:--');
      return;
    }
    const tick = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      setCountdown(formatCountdownMs(diff));
      if (diff <= 0 && refreshedForIsoRef.current !== targetIso) {
        refreshedForIsoRef.current = targetIso;
        void refreshPrayerTimes();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [prayerTimes?.nextPrayer?.timeIso, refreshPrayerTimes]);

  const timezoneOptions = useMemo(() => {
    try {
      const intl = Intl as unknown as {
        supportedValuesOf?: (key: string) => string[];
      };
      if (typeof intl.supportedValuesOf === 'function') {
        const all = intl.supportedValuesOf('timeZone');
        if (all.length > 0) return all;
      }
    } catch {
      // use fallback
    }
    return FALLBACK_TIMEZONES;
  }, []);

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser. Use manual entry or choose a city.');
      return;
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGeoStatus('GPS requires HTTPS or localhost. Choose a city or enter coordinates manually.');
      return;
    }
    setGeoStatus('Requesting device coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy);
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        setGeoStatus(
          acc > 1000
            ? `GPS updated (${lat.toFixed(3)}°, ${lng.toFixed(3)}°, coarse accuracy ±${Math.round(acc / 1000)} km).`
            : `GPS updated (${lat.toFixed(3)}°, ${lng.toFixed(3)}°, ±${acc} m).`
        );
        void updatePreferences({
          location: {
            city: 'GPS Coordinates',
            country: `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`,
            latitude: lat,
            longitude: lng,
            timezone: browserTz,
            source: 'gps',
          },
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus('Location permission denied. Select a city or enter coordinates manually.');
        } else if (err.code === err.TIMEOUT) {
          setGeoStatus('GPS request timed out. Try again or enter coordinates manually.');
        } else {
          setGeoStatus('Location unavailable on this device. Select a city or enter coordinates manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 }
    );
  };

  const handleSaveManualLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    const lat = Number(manualLat.trim());
    const lng = Number(manualLng.trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setManualError('Latitude and longitude must be valid numbers.');
      return;
    }
    if (Math.abs(lat) > 90 && Math.abs(lng) <= 90) {
      setManualError('Latitude exceeds ±90°. Did you swap latitude and longitude?');
      return;
    }
    if (lat < -90 || lat > 90) {
      setManualError('Latitude must be between -90° and 90°.');
      return;
    }
    if (lng < -180 || lng > 180) {
      setManualError('Longitude must be between -180° and 180°.');
      return;
    }
    const cleanName = manualName.trim() || 'Custom Location';
    setGeoStatus(null);
    await updatePreferences({
      location: {
        city: cleanName,
        country: `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`,
        latitude: lat,
        longitude: lng,
        timezone: manualTz,
        source: 'manual',
      },
    });
    setShowManualForm(false);
  };

  const toggleNotif = (key: ObligatoryPrayerKey) => {
    const adhan = normalizeAdhanSettings(
      preferences.adhanSettings,
      preferences.notifications
    );
    const current = adhan.perPrayer[key];
    void updateAdhanSettings({
      perPrayer: {
        ...adhan.perPrayer,
        [key]: {
          ...current,
          notificationEnabled: !current.notificationEnabled,
        },
      },
    });
  };

  // Real 7-day history & streak stats derived strictly from saved prayerLogs
  const last7Keys = useMemo(
    () => Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, -i)),
    [todayKey]
  );

  const todayCompleted = PRAYER_KEYS.filter((k) => todayLog[k]).length;
  const weeklyCompleted = useMemo(
    () =>
      last7Keys.reduce((sum, key) => {
        const day = prayerLogs[key];
        if (!day) return sum;
        return sum + PRAYER_KEYS.filter((k) => day[k]).length;
      }, 0),
    [last7Keys, prayerLogs]
  );

  const currentStreak = useMemo(() => {
    const isFullDay = (key: string) => {
      const log = prayerLogs[key];
      return Boolean(log && PRAYER_KEYS.every((k) => log[k]));
    };
    let streak = 0;
    let cursor = isFullDay(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
    while (streak < 365 && isFullDay(cursor)) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
    }
    return streak;
  }, [prayerLogs, todayKey]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Prayer Times & Salah Tracker"
        subtitle="Timezone-aware astronomical calculation via Adhan · Methods, alerts, and 7-day Salah log"
        action={
          <button
            type="button"
            onClick={() => openTool('qibla')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] px-3.5 py-2 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            <span>Qibla {prayerTimes?.qiblaDirection ?? '--'}°</span>
          </button>
        }
      />

      {(prayerError || prayerLogError) && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300/70 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{prayerError ?? prayerLogError}</span>
        </div>
      )}

      {/* Location, Calculation Method & Asr Convention */}
      <SurfaceCard className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="preset-city-select"
              className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5"
            >
              City / Location
            </label>
            <select
              id="preset-city-select"
              value={
                preferences.location.source !== 'gps' &&
                preferences.location.source !== 'manual' &&
                PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)
                  ? preferences.location.city
                  : 'custom'
              }
              onChange={(e) => {
                const chosen = PRESET_LOCATIONS.find(
                  (l) => l.city === e.target.value
                );
                if (chosen) {
                  setGeoStatus(null);
                  setManualError(null);
                  void updatePreferences({ location: chosen });
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
            >
              {(preferences.location.source === 'gps' ||
                preferences.location.source === 'manual' ||
                !PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)) && (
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

          <div>
            <label
              htmlFor="calc-method-select"
              className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5"
            >
              Calculation Method
            </label>
            <select
              id="calc-method-select"
              value={preferences.calculationMethod}
              onChange={(e) =>
                void updatePreferences({
                  calculationMethod: e.target.value as CalculationMethodId,
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
            >
              {METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
              Asr Shadow Convention (Asr only)
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] min-h-[44px]">
              {(['Shafi', 'Hanafi'] as MadhabId[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void updatePreferences({ madhab: m })}
                  className={`rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    preferences.madhab === m
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {m === 'Shafi' ? 'Standard (1×)' : 'Hanafi (2×)'}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[#5F736B] dark:text-[#869E93]">
              Controls Asr shadow length only (Shafi’i/Maliki/Hanbali 1× vs Hanafi 2×).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E8E3] dark:border-[#1D352B]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D7DDD7] dark:border-[#244135] px-3.5 py-2 text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Detect GPS Location</span>
            </button>

            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D7DDD7] dark:border-[#244135] px-3.5 py-2 text-xs font-semibold text-[#0D261E] dark:text-[#ECF3EF] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{showManualForm ? 'Hide Manual Entry' : 'Manual Coordinates'}</span>
            </button>
          </div>

          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>
              {geoStatus ??
                `${preferences.location.latitude.toFixed(3)}°, ${preferences.location.longitude.toFixed(3)}° · ${activeTimezone ?? 'Local'}`}
            </span>
          </p>
        </div>

        <p className="text-[11px] text-[#5F736B] dark:text-[#869E93] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0D4A38] dark:text-emerald-400" />
          <span>
            Privacy: Your coordinates are saved locally in the app’s SQLite database for prayer & Qibla math only and are never sent to external tracking services.
          </span>
        </p>

        {showManualForm && (
          <form
            onSubmit={(e) => void handleSaveManualLocation(e)}
            className="pt-4 border-t border-[#E4E8E3] dark:border-[#1D352B] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1">
                Location Label
              </label>
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="e.g., Sylhet Home"
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1">
                Latitude (-90 to 90)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1">
                Longitude (-180 to 180)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1">
                IANA Timezone
              </label>
              <select
                value={manualTz}
                onChange={(e) => setManualTz(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#0D4A38] hover:bg-[#09382A] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold px-4 cursor-pointer"
            >
              Apply Coordinates
            </button>
            {manualError && (
              <p className="sm:col-span-2 lg:col-span-5 text-xs text-rose-600 dark:text-rose-400">
                {manualError}
              </p>
            )}
          </form>
        )}
      </SurfaceCard>

      {prayerLoading && !prayerTimes ? (
        <LoadingState message="Calculating astronomical prayer times..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Next Prayer Highlight */}
          <SurfaceCard className="lg:col-span-4 p-6 bg-gradient-to-br from-[#0D4A38] to-[#072B20] text-white border-0 flex flex-col justify-between islamic-lattice">
            <div>
              <p className="text-xs text-emerald-200/90">
                Upcoming Obligatory Prayer · {prayerTimes?.locationDateFormatted}
              </p>
              <h3 className="mt-2 font-display text-3xl font-semibold">
                {prayerTimes?.nextPrayer?.name ?? '--'}
              </h3>
              <p className="font-arabic text-2xl text-emerald-200 mt-1">
                {prayerTimes?.nextPrayer?.nameArabic}
              </p>
              {prayerTimes?.currentPrayerStatus && (
                <p className="mt-3 text-xs leading-relaxed text-emerald-100/90">
                  {prayerTimes.currentPrayerStatus}
                </p>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-white/15 space-y-2">
              <p className="text-xs text-emerald-200/85">Time remaining</p>
              <p className="font-mono-num text-4xl font-semibold">
                {countdown}
              </p>
              <p className="text-xs text-emerald-100/85">
                Starts at{' '}
                <span className="font-mono-num font-semibold text-white">
                  {prayerTimes?.nextPrayer?.formattedTime}
                </span>{' '}
                ({prayerTimes?.timezone})
              </p>
              <p className="text-[11px] text-emerald-200/75">
                High-latitude rule: {prayerTimes?.highLatitudeRule}
              </p>
            </div>
          </SurfaceCard>

          {/* Sunrise Info Strip + 5 Obligatory Prayers */}
          <SurfaceCard className="lg:col-span-8 overflow-hidden divide-y divide-[#E4E8E3] dark:divide-[#1D352B]">
            {/* Separated Sunrise astronomical marker (not a prayer) */}
            {prayerTimes?.sunrise && (
              <div className="px-5 py-3.5 bg-[#FAF8F3] dark:bg-[#0B1913] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-100/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Sunrise className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                        Sunrise (Shuruq)
                      </p>
                      <span className="font-arabic text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                        {prayerTimes.sunrise.nameArabic}
                      </span>
                    </div>
                    <p className="text-xs text-[#5F736B] dark:text-[#869E93]">
                      Astronomical marker — marks the end of Fajr time (not an obligatory prayer)
                    </p>
                  </div>
                </div>
                <span className="font-mono-num text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF] shrink-0">
                  {prayerTimes.sunrise.formattedTime}
                </span>
              </div>
            )}

            {/* 5 Obligatory Prayers */}
            {(prayerTimes?.prayers ?? []).map((p) => {
              const key = p.key as ObligatoryPrayerKey;
              const tracked = todayLog[key];
              const notifEnabled = preferences.notifications[key];

              return (
                <div
                  key={p.key}
                  className={`px-5 py-4 flex items-center justify-between gap-3 ${
                    p.isNext ? 'bg-[#F2F7F4] dark:bg-[#132920]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      type="button"
                      aria-label={`Mark ${p.name} completed for ${todayKey}`}
                      onClick={() => void togglePrayerLogged(todayKey, key)}
                      className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        tracked
                          ? 'bg-[#0D4A38] border-[#0D4A38] dark:bg-emerald-500 dark:border-emerald-500 text-white'
                          : 'border-[#C8D2CA] dark:border-[#2B4B3D]'
                      }`}
                    >
                      {tracked && <Check className="h-4 w-4 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                          {p.name}
                        </p>
                        <span className="font-arabic text-base text-[#0D4A38] dark:text-emerald-300">
                          {p.nameArabic}
                        </span>
                        {p.isNext && (
                          <span className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                            · Next
                          </span>
                        )}
                      </div>
                      <p className="font-bengali text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                        {p.nameBengali}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono-num text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                      {p.formattedTime}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleNotif(key)}
                      aria-label={`Toggle ${p.name} browser alert`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#E7EEE9] dark:hover:bg-[#1B372B] text-[#4F635B] dark:text-[#9CB3A8] cursor-pointer"
                    >
                      {notifEnabled ? (
                        <Bell className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300" />
                      ) : (
                        <BellOff className="h-4 w-4 opacity-50" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </SurfaceCard>
        </div>
      )}

      {/* Full Adhan Audio, Recordings & Notification Settings */}
      <AdhanSettingsPanel />

      {/* Futuristic Mobile Prayer Widget Live Preview & Installer */}
      <SurfaceCard className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
            <Smartphone className="h-4 w-4" />
            <span>Mobile Home Screen Widget</span>
          </div>
          <h3 className="font-display text-xl font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
            Pin Noor AI Prayer Countdown to Your Phone
          </h3>
          <p className="text-xs sm:text-sm leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
            Powered by your live {prayerTimes?.method ?? preferences.calculationMethod} ({prayerTimes?.madhab ?? preferences.madhab}) schedule for{' '}
            {prayerTimes?.location.city ?? preferences.location.city}. Choose Compact 2×2, Wide 4×2, or Full HUD 4×4 styles and install onto Android or iPhone.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openTool('prayer-widget')}
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              <span>Customize &amp; Install Widget</span>
            </button>
            <button
              type="button"
              onClick={enterWidgetMode}
              className="min-h-[44px] px-4 rounded-xl border border-cyan-900/15 dark:border-cyan-400/25 text-xs font-semibold text-[#071A1E] dark:text-cyan-100 hover:border-cyan-400/50 cursor-pointer"
            >
              Open Standalone Widget
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <PrayerWidgetCard
            size="medium"
            theme={widgetPrefs.theme}
            showProgress={widgetPrefs.showProgress}
            showStatus={widgetPrefs.showStatus}
            interactive
            onCardClick={() => openTool('prayer-widget')}
          />
        </div>
      </SurfaceCard>

      {/* Salah Tracker Statistics & 7-Day History */}
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                7-Day Salah History & Statistics
              </h3>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                Tap any cell to mark or unmark · Saved locally in SQLite (no cloud sync)
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div>
                <span className="text-[#5F736B] dark:text-[#869E93]">Today </span>
                <span className="font-mono-num font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                  {todayCompleted}/5
                </span>
              </div>
              <div>
                <span className="text-[#5F736B] dark:text-[#869E93]">7-Day </span>
                <span className="font-mono-num font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                  {weeklyCompleted}/35 ({Math.round((weeklyCompleted / 35) * 100)}%)
                </span>
              </div>
              <div>
                <span className="text-[#5F736B] dark:text-[#869E93]">Streak </span>
                <span className="font-mono-num font-semibold text-[#0D4A38] dark:text-emerald-300">
                  {currentStreak}d
                </span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E4E8E3] dark:border-[#1D352B] text-[#5F736B] dark:text-[#869E93]">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  {PRAYER_KEYS.map((k) => (
                    <th key={k} className="py-2 px-1.5 text-center font-medium capitalize">
                      {k}
                    </th>
                  ))}
                  <th className="py-2 pl-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EE] dark:divide-[#172B23]">
                {last7Keys.map((dateKey) => {
                  const row = prayerLogs[dateKey] ?? {
                    dateKey,
                    fajr: false,
                    dhuhr: false,
                    asr: false,
                    maghrib: false,
                    isha: false,
                  };
                  const count = PRAYER_KEYS.filter((k) => row[k]).length;
                  const isToday = dateKey === todayKey;
                  return (
                    <tr key={dateKey}>
                      <td className="py-2 pr-3 whitespace-nowrap text-[#0D261E] dark:text-[#ECF3EF] font-medium">
                        {isToday ? `Today (${formatShortDateKey(dateKey)})` : formatShortDateKey(dateKey)}
                      </td>
                      {PRAYER_KEYS.map((k) => {
                        const checked = row[k];
                        return (
                          <td key={k} className="py-1.5 px-1 text-center">
                            <button
                              type="button"
                              aria-label={`${checked ? 'Unmark' : 'Mark'} ${k} on ${dateKey}`}
                              onClick={() => void togglePrayerLogged(dateKey, k)}
                              className={`mx-auto h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-[#0D4A38] border-[#0D4A38] dark:bg-emerald-500 dark:border-emerald-500 text-white'
                                  : 'border-[#D1DAD2] dark:border-[#244135] hover:bg-[#EEF3EF] dark:hover:bg-[#173026]'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-2 pl-2 text-right font-mono-num text-[#4F635B] dark:text-[#9CB3A8]">
                        {count}/5
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SurfaceCard>
    </div>
  );
}


import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  Clock,
  Compass,
  Edit3,
  MapPin,
  Navigation,
  ShieldCheck,
  Sunrise,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { normalizeAdhanSettings } from '../../data/adhanCatalog';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import { formatLocationLabel } from '../../services/locationService';
import type { CalculationMethodId, MadhabId } from '../../types/noor';
import {
  CALCULATION_METHOD_OPTIONS,
  getAsrMadhabLabel,
  getCalculationMethodLabel,
  resolvePrayerDefaultsForLocation,
} from '../../utils/prayerMethodResolver';
import { FeatureHeroBanner, LoadingState, SurfaceCard } from '../ui/CommonUI';
import { AdhanSettingsPanel } from './AdhanSettingsPanel';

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
    locationStatus,
    locationStatusMessage,
    locationIsOutdated,
    refreshAutoLocation,
  } = useNoor();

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

  const isDetectingLocation =
    locationStatus === 'detecting' || locationStatus === 'geocoding';
  const formattedLocation = formatLocationLabel(preferences.location).displayFull;
  const locationRecommendation = useMemo(
    () => resolvePrayerDefaultsForLocation(preferences.location),
    [preferences.location]
  );
  const calcAuto = preferences.calculationMethodAutoMode !== false;
  const madhabAuto = preferences.madhabAutoMode !== false;

  const handleUseCurrentLocation = () => {
    void refreshAutoLocation({ userInitiated: true });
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
    await updatePreferences({
      locationAutoMode: false,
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
      <FeatureHeroBanner
        accent="emerald"
        compact
        arabicTitle="مواقيت الصلاة"
        title="Prayer Times & Salah Tracker"
        subtitle="Timezone-aware astronomical calculation via Adhan · Methods, alerts, and 7-day Salah log"
        icon={<Clock className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={() => openTool('qibla')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-[#08151A] hover:border-emerald-600/45 px-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 cursor-pointer transition-colors"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Qibla {prayerTimes?.qiblaDirection ?? '--'}°</span>
          </button>
        }
      />

      {(prayerError || prayerLogError) && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300/70 dark:border-rose-700/50 bg-rose-50 dark:bg-rose-950/35 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{prayerError ?? prayerLogError}</span>
        </div>
      )}

      {/* Location, Calculation Method & Asr Convention */}
      <SurfaceCard accent="sky" className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="preset-city-select"
              className="block text-xs font-semibold text-[#496584] dark:text-[#98B4D4] mb-1.5"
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
                  setManualError(null);
                  void updatePreferences({ location: chosen, locationAutoMode: false });
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            >
              {(preferences.location.source === 'gps' ||
                preferences.location.source === 'manual' ||
                !PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)) && (
                <option value="custom">{formattedLocation}</option>
              )}
              {PRESET_LOCATIONS.map((loc) => (
                <option key={loc.city} value={loc.city}>
                  {loc.city}, {loc.country}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="calc-method-select"
                className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]"
              >
                Calculation Method
              </label>
              <div className="inline-flex rounded-lg bg-sky-100/75 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15 p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({ calculationMethodAutoMode: true })
                  }
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-all ${
                    calcAuto
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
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
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>
            <select
              id="calc-method-select"
              value={preferences.calculationMethod}
              onChange={(e) =>
                void updatePreferences({
                  calculationMethod: e.target.value as CalculationMethodId,
                  calculationMethodAutoMode: false,
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            >
              {CALCULATION_METHOD_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
              {calcAuto
                ? `Auto for ${locationRecommendation.regionLabel}`
                : `Manual override · Recommended: ${getCalculationMethodLabel(
                    locationRecommendation.method
                  )}`}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
                Asr Shadow Convention (Asr only)
              </span>
              <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                {madhabAuto ? 'Auto' : 'Manual'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B] border border-sky-200/70 dark:border-sky-400/15 min-h-[44px]">
              <button
                type="button"
                onClick={() => void updatePreferences({ madhabAutoMode: true })}
                className={`rounded-lg px-1.5 text-[11px] sm:text-xs font-semibold leading-tight cursor-pointer transition-all ${
                  madhabAuto
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                    : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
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
                  className={`rounded-lg px-1.5 text-[11px] sm:text-xs font-semibold leading-tight cursor-pointer transition-all ${
                    !madhabAuto && preferences.madhab === m
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
                  }`}
                >
                  {m === 'Shafi' ? 'Standard (1×)' : 'Hanafi (2×)'}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
              Active: {getAsrMadhabLabel(preferences.madhab)} ·{' '}
              {madhabAuto
                ? `Auto for ${locationRecommendation.regionLabel}`
                : `Manual (Recommended: ${getAsrMadhabLabel(
                    locationRecommendation.madhab
                  )})`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-sky-200/70 dark:border-sky-400/15">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isDetectingLocation}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-300/70 dark:border-sky-400/25 bg-sky-50/75 dark:bg-sky-950/35 px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100/80 dark:hover:bg-sky-900/45 disabled:opacity-60 cursor-pointer transition-colors"
            >
              <Navigation
                className={`h-3.5 w-3.5 ${isDetectingLocation ? 'animate-pulse' : ''}`}
              />
              <span>
                {isDetectingLocation ? 'Detecting GPS Location...' : 'Detect GPS Location'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#09152B] px-3.5 py-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-400 dark:hover:border-sky-400/50 cursor-pointer transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{showManualForm ? 'Hide Manual Entry' : 'Manual Coordinates'}</span>
            </button>
          </div>

          <p className="text-xs text-[#496584] dark:text-[#98B4D4] flex items-center gap-1.5">
            <MapPin
              className={`h-3.5 w-3.5 shrink-0 ${
                locationIsOutdated ? 'text-amber-500' : 'text-sky-600 dark:text-sky-300'
              }`}
            />
            <span>
              {locationStatusMessage ??
                `${formattedLocation} (${preferences.location.latitude.toFixed(3)}°, ${preferences.location.longitude.toFixed(3)}°) · ${activeTimezone ?? 'Local'}${
                  preferences.location.accuracyMeters
                    ? ` · ±${
                        preferences.location.accuracyMeters > 1000
                          ? `${Math.round(preferences.location.accuracyMeters / 1000)} km`
                          : `${preferences.location.accuracyMeters} m`
                      }`
                    : ''
                }`}
            </span>
          </p>
        </div>

        <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Privacy: Your coordinates are saved locally in the app’s SQLite database for prayer & Qibla math only and are never sent to external tracking services.
          </span>
        </p>

        {showManualForm && (
          <form
            onSubmit={(e) => void handleSaveManualLocation(e)}
            className="pt-4 border-t border-sky-200/70 dark:border-sky-400/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                Location Label
              </label>
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="e.g., Sylhet Home"
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                Latitude (-90 to 90)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                Longitude (-180 to 180)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm font-mono-num text-[#0C1E38] dark:text-[#F0F7FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#496584] dark:text-[#98B4D4] mb-1">
                IANA Timezone
              </label>
              <select
                value={manualTz}
                onChange={(e) => setManualTz(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-sky-50/55 dark:bg-[#09152B] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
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
              className="noor-btn-3d min-h-[44px] rounded-xl text-white text-xs font-semibold px-4 cursor-pointer"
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
          <SurfaceCard className="lg:col-span-4 p-6 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white border-0 shadow-[0_18px_40px_-18px_rgba(2,132,199,0.55)] flex flex-col justify-between islamic-lattice">
            <div>
              <p className="text-xs text-sky-100/90">
                Upcoming Obligatory Prayer · {prayerTimes?.locationDateFormatted}
              </p>
              <h3 className="mt-2 font-display text-3xl font-bold">
                {prayerTimes?.nextPrayer?.name ?? '--'}
              </h3>
              <p className="font-arabic text-2xl text-sky-100 mt-1">
                {prayerTimes?.nextPrayer?.nameArabic}
              </p>
              {prayerTimes?.currentPrayerStatus && (
                <p className="mt-3 text-xs leading-relaxed text-sky-50/90">
                  {prayerTimes.currentPrayerStatus}
                </p>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-white/20 space-y-2">
              <p className="text-xs text-sky-100/85">Time remaining</p>
              <p className="font-mono-num text-4xl font-bold tracking-tight">
                {countdown}
              </p>
              <p className="text-xs text-sky-50/90">
                Starts at{' '}
                <span className="font-mono-num font-semibold text-white">
                  {prayerTimes?.nextPrayer?.formattedTime}
                </span>{' '}
                ({prayerTimes?.timezone})
              </p>
              <p className="text-[11px] text-sky-100/75">
                High-latitude rule: {prayerTimes?.highLatitudeRule}
              </p>
            </div>
          </SurfaceCard>

          {/* Sunrise Info Strip + 5 Obligatory Prayers */}
          <SurfaceCard accent="sky" className="lg:col-span-8 overflow-hidden divide-y divide-sky-200/65 dark:divide-sky-400/15">
            {/* Separated Sunrise astronomical marker (not a prayer) */}
            {prayerTimes?.sunrise && (
              <div className="px-3.5 sm:px-5 py-3.5 bg-amber-50/55 dark:bg-amber-950/20 flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
                    <Sunrise className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                        Sunrise (Shuruq)
                      </p>
                      <span className="font-arabic text-sm text-amber-700 dark:text-amber-300">
                        {prayerTimes.sunrise.nameArabic}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C7896] dark:text-[#86A4C4]">
                      Astronomical marker — marks the end of Fajr time (not an obligatory prayer)
                    </p>
                  </div>
                </div>
                <span className="font-mono-num text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] shrink-0">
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
                  className={`px-3.5 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-3 transition-colors ${
                    p.isNext ? 'bg-sky-50/90 dark:bg-sky-950/35' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      aria-label={`Mark ${p.name} completed for ${todayKey}`}
                      onClick={() => void togglePrayerLogged(todayKey, key)}
                      className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-all cursor-pointer shrink-0 ${
                        tracked
                          ? 'bg-gradient-to-br from-sky-500 to-teal-500 border-transparent text-white shadow-md shadow-sky-500/25'
                          : 'border-sky-300/70 dark:border-sky-400/25 bg-white dark:bg-[#09152B] hover:border-sky-500'
                      }`}
                    >
                      {tracked && <Check className="h-4 w-4 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                          {p.name}
                        </p>
                        <span className="font-arabic text-base text-sky-700 dark:text-sky-300">
                          {p.nameArabic}
                        </span>
                        {p.isNext && (
                          <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                            Next
                          </span>
                        )}
                      </div>
                      <p className="font-bengali text-xs text-[#496584] dark:text-[#98B4D4] truncate">
                        {p.nameBengali}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
                    <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                      {p.formattedTime}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleNotif(key)}
                      aria-label={`Toggle ${p.name} browser alert`}
                      className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] rounded-xl flex items-center justify-center hover:bg-sky-100/70 dark:hover:bg-sky-900/35 text-[#496584] dark:text-[#98B4D4] cursor-pointer transition-colors"
                    >
                      {notifEnabled ? (
                        <Bell className="h-4 w-4 text-sky-600 dark:text-sky-300" />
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

      {/* Salah Tracker Statistics & 7-Day History */}
      <SurfaceCard accent="sky" className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              7-Day Salah History & Statistics
            </h3>
            <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
              Tap any cell to mark or unmark · Saved locally in SQLite (no cloud sync)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
            <div>
              <span className="text-[#5C7896] dark:text-[#86A4C4]">Today </span>
              <span className="font-mono-num font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {todayCompleted}/5
              </span>
            </div>
            <div>
              <span className="text-[#5C7896] dark:text-[#86A4C4]">7-Day </span>
              <span className="font-mono-num font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                {weeklyCompleted}/35 ({Math.round((weeklyCompleted / 35) * 100)}%)
              </span>
            </div>
            <div>
              <span className="text-[#5C7896] dark:text-[#86A4C4]">Streak </span>
              <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-300">
                {currentStreak}d
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-sky-200/70 dark:border-sky-400/15 text-[#5C7896] dark:text-[#86A4C4]">
                <th className="py-2 pr-2 sm:pr-3 font-medium">Date</th>
                {PRAYER_KEYS.map((k) => (
                  <th key={k} className="py-2 px-0.5 sm:px-1.5 text-center font-medium">
                    <span className="sm:hidden">{k.slice(0, 1).toUpperCase()}</span>
                    <span className="hidden sm:inline capitalize">{k}</span>
                  </th>
                ))}
                <th className="py-2 pl-1.5 sm:pl-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-100/80 dark:divide-sky-400/10">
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
                    <td className="py-2 pr-2 sm:pr-3 whitespace-nowrap text-[#0C1E38] dark:text-[#F0F7FF] font-medium text-[11px] sm:text-xs">
                      {isToday ? (
                        <>
                          <span className="sm:hidden">Today</span>
                          <span className="hidden sm:inline">Today ({formatShortDateKey(dateKey)})</span>
                        </>
                      ) : (
                        formatShortDateKey(dateKey)
                      )}
                    </td>
                    {PRAYER_KEYS.map((k) => {
                      const checked = row[k];
                      return (
                        <td key={k} className="py-1.5 px-0.5 sm:px-1 text-center">
                          <button
                            type="button"
                            aria-label={`${checked ? 'Unmark' : 'Mark'} ${k} on ${dateKey}`}
                            onClick={() => void togglePrayerLogged(dateKey, k)}
                            className={`mx-auto h-7 w-7 sm:h-8 sm:w-8 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer ${
                              checked
                                ? 'bg-gradient-to-br from-sky-500 to-emerald-500 border-transparent text-white shadow-sm'
                                : 'border-sky-300/60 dark:border-sky-400/20 bg-white dark:bg-[#09152B] hover:bg-sky-50 dark:hover:bg-sky-950/40'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-2 pl-1.5 sm:pl-2 text-right font-mono-num text-[11px] sm:text-xs text-[#496584] dark:text-[#98B4D4]">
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

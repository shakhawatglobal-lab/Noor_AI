import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import { AlertTriangle, Compass, Info, MapPin, RotateCcw } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { ResilientImage, SectionHeader, SurfaceCard } from '../ui/CommonUI';

const QIBLA_IMAGE = '/src/assets/images/kaaba_qibla_horizon_1796078825783.jpg';
const KAABA_LAT = 21.4225241;
const KAABA_LNG = 39.8261818;

function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function smoothAngle(prev: number | null, next: number): number {
  if (prev === null) return normalizeDegrees(next);
  const delta = ((next - prev + 540) % 360) - 180;
  return normalizeDegrees(prev + delta * 0.28);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((normalizeDegrees(deg) % 360) / 45) % 8;
  return dirs[idx];
}

const QIBLA_COPY = {
  en: {
    title: 'Qibla Direction',
    subtitle: 'Great-circle bearing toward the Sacred Kaaba in Makkah',
    fromNorth: 'from True North',
    aligned: 'Aligned toward the Qibla',
    enableBtn: 'Enable Live Device Compass',
    fallbackHeading: 'Manual North-Alignment & Calibration',
    manualSliderLabel: 'Direction you are facing (manual fallback)',
    resetNorth: 'Face True North (0°)',
  },
  bn: {
    title: 'কিবলার দিকনির্দেশনা',
    subtitle: 'পবিত্র কাবা শরীফ (মক্কা) অভিমুখে গ্রেট-সার্কেল কোণ',
    fromNorth: 'প্রকৃত উত্তর থেকে',
    aligned: 'কিবলার দিকে সঠিকভাবে মুখ করা হয়েছে',
    enableBtn: 'লাইভ কম্পাস চালু করুন',
    fallbackHeading: 'ম্যানুয়াল দিকনির্দেশনা ও ক্যালিব্রেশন',
    manualSliderLabel: 'আপনি যে দিকে মুখ করে আছেন (ম্যানুয়াল)',
    resetNorth: 'উত্তর দিকে সেট করুন (০°)',
  },
  ar: {
    title: 'اتجاه القبلة',
    subtitle: 'الاتجاه الدائري الأعظم نحو الكعبة المشرفة في مكة المكرمة',
    fromNorth: 'من الشمال الحقيقي',
    aligned: 'أنت متجه نحو القبلة',
    enableBtn: 'تفعيل البوصلة المباشرة',
    fallbackHeading: 'التوجيه اليدوي والمعايرة',
    manualSliderLabel: 'الاتجاه الذي تواجهه حالياً (يدوي)',
    resetNorth: 'الاتجاه نحو الشمال (٠°)',
  },
} as const;

export function QiblaTool() {
  const { preferences } = useNoor();
  const lang = preferences.language ?? 'en';
  const copy = QIBLA_COPY[lang];

  const { qiblaBearing, distanceKm, isValidLocation } = useMemo(() => {
    const lat = preferences.location.latitude;
    const lng = preferences.location.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return { qiblaBearing: 0, distanceKm: 0, isValidLocation: false };
    }
    const coords = new Coordinates(lat, lng);
    const raw = Qibla(coords);
    const bearing = Math.round(normalizeDegrees(raw) * 10) / 10;
    const dist = Math.round(haversineKm(lat, lng, KAABA_LAT, KAABA_LNG));
    return { qiblaBearing: bearing, distanceKm: dist, isValidLocation: true };
  }, [preferences.location.latitude, preferences.location.longitude]);

  const atKaaba = isValidLocation && distanceKm < 1;

  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [sensorStatus, setSensorStatus] = useState<
    'idle' | 'active' | 'unsupported' | 'denied' | 'insecure'
  >('idle');
  const [sensorIsRelative, setSensorIsRelative] = useState(false);
  const [needsCalibration, setNeedsCalibration] = useState(false);
  const [manualFacingDeg, setManualFacingDeg] = useState<number | null>(null);

  const cleanupOrientationRef = useRef<(() => void) | null>(null);
  const hasAbsoluteRef = useRef(false);

  const attachOrientationListener = useCallback(() => {
    if (cleanupOrientationRef.current) {
      cleanupOrientationRef.current();
      cleanupOrientationRef.current = null;
    }
    hasAbsoluteRef.current = false;

    const getScreenOffset = (): number => {
      if (typeof window === 'undefined') return 0;
      const angle = window.screen?.orientation?.angle;
      return typeof angle === 'number' ? angle : 0;
    };

    const handleAbsolute = (event: DeviceOrientationEvent) => {
      const ev = event as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
        webkitCompassAccuracy?: number;
      };
      if (typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading)) {
        hasAbsoluteRef.current = true;
        setSensorIsRelative(false);
        setNeedsCalibration(
          typeof ev.webkitCompassAccuracy === 'number' && ev.webkitCompassAccuracy > 25
        );
        const h = normalizeDegrees(ev.webkitCompassHeading + getScreenOffset());
        setDeviceHeading((prev) => smoothAngle(prev, h));
        setSensorStatus('active');
        return;
      }
      if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        hasAbsoluteRef.current = true;
        setSensorIsRelative(false);
        const h = normalizeDegrees(360 - event.alpha + getScreenOffset());
        setDeviceHeading((prev) => smoothAngle(prev, h));
        setSensorStatus('active');
      }
    };

    const handleStandard = (event: DeviceOrientationEvent) => {
      const ev = event as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
        webkitCompassAccuracy?: number;
      };
      if (typeof ev.webkitCompassHeading === 'number' && Number.isFinite(ev.webkitCompassHeading)) {
        hasAbsoluteRef.current = true;
        setSensorIsRelative(false);
        setNeedsCalibration(
          typeof ev.webkitCompassAccuracy === 'number' && ev.webkitCompassAccuracy > 25
        );
        const h = normalizeDegrees(ev.webkitCompassHeading + getScreenOffset());
        setDeviceHeading((prev) => smoothAngle(prev, h));
        setSensorStatus('active');
        return;
      }

      // If an absolute stream is already active, ignore relative deviceorientation events
      if (event.absolute) {
        handleAbsolute(event);
        return;
      }
      if (hasAbsoluteRef.current) return;

      if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        setSensorIsRelative(true);
        const h = normalizeDegrees(360 - event.alpha + getScreenOffset());
        setDeviceHeading((prev) => smoothAngle(prev, h));
        setSensorStatus('active');
      }
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
    window.addEventListener('deviceorientation', handleStandard, true);

    const cleanup = () => {
      window.removeEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
      window.removeEventListener('deviceorientation', handleStandard, true);
    };
    cleanupOrientationRef.current = cleanup;
    return cleanup;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }

    if (!window.isSecureContext) {
      setSensorStatus('insecure');
      return;
    }

    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DOE.requestPermission === 'function') {
      // iOS requires explicit user gesture
      setSensorStatus('idle');
      return () => {
        cleanupOrientationRef.current?.();
        cleanupOrientationRef.current = null;
      };
    }

    attachOrientationListener();
    const fallbackTimer = setTimeout(() => {
      setSensorStatus((prev) => (prev === 'idle' ? 'unsupported' : prev));
    }, 1500);

    return () => {
      clearTimeout(fallbackTimer);
      cleanupOrientationRef.current?.();
      cleanupOrientationRef.current = null;
    };
  }, [attachOrientationListener]);

  const handleEnableIOSCompass = async () => {
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res === 'granted') {
          attachOrientationListener();
        } else {
          setSensorStatus('denied');
        }
      } catch {
        setSensorStatus('denied');
      }
    }
  };

  // Use manual override if user adjusts it; otherwise live sensor heading when active; otherwise 0 (True North up)
  const effectiveHeading =
    manualFacingDeg !== null
      ? manualFacingDeg
      : sensorStatus === 'active' && deviceHeading !== null
        ? deviceHeading
        : null;

  const needleRotation =
    effectiveHeading !== null ? qiblaBearing - effectiveHeading : qiblaBearing;
  const isAligned =
    effectiveHeading !== null &&
    Math.abs(((qiblaBearing - effectiveHeading + 540) % 360) - 180) <= 5;

  return (
    <div className="space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <SectionHeader title={copy.title} subtitle={copy.subtitle} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Compass Dial */}
        <SurfaceCard className="lg:col-span-7 p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-5">
          <div className="flex items-center gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
            <MapPin className="h-3.5 w-3.5 text-[#0D4A38] dark:text-emerald-400 shrink-0" />
            <span>
              {preferences.location.city} ({preferences.location.latitude.toFixed(3)}°,{' '}
              {preferences.location.longitude.toFixed(3)}°) ·{' '}
              <span className="font-mono-num">
                {qiblaBearing}° {bearingToCardinal(qiblaBearing)}
              </span>{' '}
              · {distanceKm.toLocaleString()} km
            </span>
          </div>

          {atKaaba && (
            <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
              Your coordinates are within 1 km of the Sacred Kaaba in Masjid al-Haram.
            </p>
          )}

          {/* SVG Precision Compass */}
          <div className="relative h-64 w-64 sm:h-72 sm:w-72 flex items-center justify-center">
            <svg
              viewBox="0 0 240 240"
              className="h-full w-full"
              aria-label={`Qibla compass pointing ${qiblaBearing} degrees`}
            >
              <circle
                cx="120"
                cy="120"
                r="108"
                className="fill-[#FAF8F3] dark:fill-[#0A1812] stroke-[#D7DDD7] dark:stroke-[#244135]"
                strokeWidth="2"
              />
              <circle
                cx="120"
                cy="120"
                r="88"
                fill="none"
                className="stroke-[#E4E8E3] dark:stroke-[#1B3228]"
                strokeDasharray="3 5"
                strokeWidth="1.5"
              />

              {/* Rotate N/E/S/W ring opposite to device/manual heading so compass rose stays aligned to North */}
              <g
                style={{
                  transform: `rotate(${effectiveHeading !== null ? -effectiveHeading : 0}deg)`,
                  transformOrigin: '120px 120px',
                  transition: 'transform 140ms ease-out',
                }}
              >
                <text x="120" y="28" textAnchor="middle" className="fill-[#0D4A38] dark:fill-emerald-300 text-[12px] font-bold">N</text>
                <text x="214" y="124" textAnchor="middle" className="fill-[#60736B] dark:fill-[#869E93] text-[11px] font-medium">E</text>
                <text x="120" y="220" textAnchor="middle" className="fill-[#60736B] dark:fill-[#869E93] text-[11px] font-medium">S</text>
                <text x="26" y="124" textAnchor="middle" className="fill-[#60736B] dark:fill-[#869E93] text-[11px] font-medium">W</text>
              </g>

              {/* Rotating Qibla Pointer */}
              <g
                style={{
                  transform: `rotate(${needleRotation}deg)`,
                  transformOrigin: '120px 120px',
                  transition: 'transform 140ms ease-out',
                }}
              >
                <polygon
                  points="120,34 130,120 120,108 110,120"
                  className={
                    isAligned
                      ? 'fill-emerald-500'
                      : 'fill-[#0D4A38] dark:fill-emerald-400'
                  }
                />
                <polygon
                  points="120,200 127,120 120,130 113,120"
                  className="fill-[#CBD5CE] dark:fill-[#264236]"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="8"
                  className="fill-white dark:fill-[#0F2019] stroke-[#0D4A38] dark:stroke-emerald-400"
                  strokeWidth="3"
                />
              </g>
            </svg>
          </div>

          <div className="space-y-2 max-w-md">
            <p className="font-mono-num text-2xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              {qiblaBearing}° {copy.fromNorth} ({bearingToCardinal(qiblaBearing)})
            </p>

            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              {manualFacingDeg !== null
                ? isAligned
                  ? `${copy.aligned} (manual facing ${manualFacingDeg}°)`
                  : `Manual facing ${manualFacingDeg}° (${bearingToCardinal(manualFacingDeg)}) · Turn ${Math.round(((qiblaBearing - manualFacingDeg + 540) % 360) - 180)}°`
                : sensorStatus === 'active'
                  ? isAligned
                    ? copy.aligned
                    : `Live compass active · Heading ${Math.round(deviceHeading ?? 0)}°${sensorIsRelative ? ' (relative sensor)' : ''}`
                  : sensorStatus === 'denied'
                    ? 'Compass permission denied · Showing static True North chart (top = 0° North)'
                    : sensorStatus === 'insecure'
                      ? 'Live compass requires HTTPS · Showing static True North chart (top = 0° North)'
                      : 'Sensor unavailable / desktop mode · Showing static True North chart (top = 0° North)'}
            </p>

            {(needsCalibration || sensorIsRelative) && manualFacingDeg === null && (
              <p className="text-xs text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {sensorIsRelative
                    ? 'This browser reported relative orientation instead of absolute magnetic north. Verify with the manual slider or a physical compass.'
                    : 'Low magnetometer accuracy detected. Move your phone in a figure-8 motion away from metal cases or magnets.'}
                </span>
              </p>
            )}

            {sensorStatus === 'idle' && (
              <button
                type="button"
                onClick={() => void handleEnableIOSCompass()}
                className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                <Compass className="h-4 w-4" />
                <span>{copy.enableBtn}</span>
              </button>
            )}
          </div>
        </SurfaceCard>

        {/* Kaaba Sanctuary Visual + Manual Fallback & Calibration Guidance */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="relative h-48 rounded-2xl overflow-hidden border border-[#E4E8E3] dark:border-[#1D352B]">
            <ResilientImage
              src={QIBLA_IMAGE}
              alt="Sacred Mosque courtyard and Kaaba at Makkah"
              fallbackTitle="Masjid al-Haram · Makkah"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-5">
              <div className="text-white">
                <p className="text-xs text-emerald-200">21.4225° N, 39.8262° E</p>
                <p className="font-display text-lg font-semibold">
                  Masjid al-Haram, Makkah
                </p>
              </div>
            </div>
          </div>

          <SurfaceCard className="p-5 flex-1 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              <Info className="h-4 w-4 text-[#0D4A38] dark:text-emerald-400 shrink-0" />
              <span>{copy.fallbackHeading}</span>
            </div>

            {/* Manual North-Alignment Fallback Control */}
            <div className="space-y-2 p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0A1812] border border-[#E4E8E3] dark:border-[#1D352B]">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="manual-qibla-heading"
                  className="text-xs font-medium text-[#0D261E] dark:text-[#ECF3EF]"
                >
                  {copy.manualSliderLabel}
                </label>
                <span className="font-mono-num text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                  {manualFacingDeg !== null
                    ? `${manualFacingDeg}° (${bearingToCardinal(manualFacingDeg)})`
                    : 'Auto / North (0°)'}
                </span>
              </div>
              <input
                id="manual-qibla-heading"
                type="range"
                min={0}
                max={359}
                value={manualFacingDeg ?? 0}
                onChange={(e) => setManualFacingDeg(Number(e.target.value))}
                className="w-full accent-[#0D4A38] dark:accent-emerald-400 cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#5F736B] dark:text-[#869E93]">
                <button
                  type="button"
                  onClick={() => setManualFacingDeg(0)}
                  className="hover:underline cursor-pointer"
                >
                  {copy.resetNorth}
                </button>
                {manualFacingDeg !== null && (
                  <button
                    type="button"
                    onClick={() => setManualFacingDeg(null)}
                    className="inline-flex items-center gap-1 text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Use sensor / reset</span>
                  </button>
                )}
              </div>
            </div>

            <ul className="space-y-2 text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]">
              <li>
                1. Hold your device flat and move it in a figure-8 motion if the compass drifts. Magnetic phone cases, desks, and speakers can distort readings.
              </li>
              <li>
                2. On desktop or without a magnetometer, align True North (using a map, street grid, or sun direction) and use the manual slider above to see the Qibla needle relative to your facing angle.
              </li>
              <li>
                3. Calculated bearing: <span className="font-mono-num font-semibold">{qiblaBearing}° {bearingToCardinal(qiblaBearing)}</span> clockwise from True North.
              </li>
            </ul>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}


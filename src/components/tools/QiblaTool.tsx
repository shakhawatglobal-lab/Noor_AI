import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Info,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { formatLocationLabel } from '../../services/locationService';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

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

export function QiblaTool() {
  const { preferences, openTool } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

  const { qiblaBearing, distanceKm, isValidLocation } = useMemo(() => {
    const lat = preferences.location.latitude;
    const lng = preferences.location.longitude;
    const valid =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    if (!valid) {
      return { qiblaBearing: 0, distanceKm: 0, isValidLocation: false };
    }
    const q = normalizeDegrees(Qibla(new Coordinates(lat, lng)));
    const dist = Math.round(haversineKm(lat, lng, KAABA_LAT, KAABA_LNG));
    return {
      qiblaBearing: Number(q.toFixed(1)),
      distanceKm: dist,
      isValidLocation: true,
    };
  }, [preferences.location.latitude, preferences.location.longitude]);

  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [sensorStatus, setSensorStatus] = useState<
    'idle' | 'active' | 'denied' | 'unsupported'
  >('idle');
  const [compassAccuracy, setCompassAccuracy] = useState<number | null>(null);
  const [manualFacing, setManualFacing] = useState<number>(0);

  const smoothRef = useRef<number | null>(null);
  const cleanupSensorRef = useRef<(() => void) | null>(null);
  const hasReceivedEventRef = useRef(false);

  const attachSensorListeners = useCallback(() => {
    if (cleanupSensorRef.current) {
      cleanupSensorRef.current();
    }
    hasReceivedEventRef.current = false;

    const handler = (event: DeviceOrientationEvent) => {
      const webkitHeading = (
        event as DeviceOrientationEvent & {
          webkitCompassHeading?: number;
          webkitCompassAccuracy?: number;
        }
      ).webkitCompassHeading;
      const webkitAccuracy = (
        event as DeviceOrientationEvent & { webkitCompassAccuracy?: number }
      ).webkitCompassAccuracy;

      let heading: number | null = null;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        heading = webkitHeading;
        if (typeof webkitAccuracy === 'number' && webkitAccuracy > 0) {
          setCompassAccuracy(Math.round(webkitAccuracy));
        }
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        const isAbsolute =
          event.absolute === true || event.type === 'deviceorientationabsolute';
        if (isAbsolute || !hasReceivedEventRef.current) {
          heading = normalizeDegrees(360 - event.alpha);
        }
      }

      if (heading !== null) {
        hasReceivedEventRef.current = true;
        const smoothed = smoothAngle(smoothRef.current, heading);
        smoothRef.current = smoothed;
        setCompassHeading(Math.round(smoothed));
        setSensorStatus('active');
      }
    };

    window.addEventListener('deviceorientationabsolute', handler as EventListener, true);
    window.addEventListener('deviceorientation', handler, true);

    const noDataTimer = window.setTimeout(() => {
      if (!hasReceivedEventRef.current) {
        setSensorStatus('unsupported');
      }
    }, 1800);

    cleanupSensorRef.current = () => {
      window.removeEventListener(
        'deviceorientationabsolute',
        handler as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', handler, true);
      window.clearTimeout(noDataTimer);
    };
  }, []);

  useEffect(() => {
    const needsPermission =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof (
        DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<string>;
        }
      ).requestPermission === 'function';

    if (!needsPermission && typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      attachSensorListeners();
    }

    return () => {
      cleanupSensorRef.current?.();
    };
  }, [attachSensorListeners]);

  const requestCompassPermission = async () => {
    try {
      const DeviceOrientation = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      };
      if (typeof DeviceOrientation?.requestPermission === 'function') {
        const result = await DeviceOrientation.requestPermission();
        if (result === 'granted') {
          attachSensorListeners();
        } else {
          setSensorStatus('denied');
        }
      } else if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        attachSensorListeners();
      } else {
        setSensorStatus('unsupported');
      }
    } catch {
      setSensorStatus('unsupported');
    }
  };

  const activeHeading = compassHeading !== null ? compassHeading : manualFacing;
  const relativeAngle = normalizeDegrees(qiblaBearing - activeHeading);
  const signedDelta = relativeAngle > 180 ? relativeAngle - 360 : relativeAngle;
  const absDelta = Math.abs(Math.round(signedDelta));
  const isFacingQibla = isValidLocation && absDelta <= 5;
  const isHttpsOrLocalhost =
    typeof window === 'undefined' ||
    window.isSecureContext ||
    window.location.hostname === 'localhost';

  const guidanceLabel = isFacingQibla
    ? t.qibla.facingQibla
    : signedDelta > 0
      ? `${t.qibla.turnRight} ${absDelta}°`
      : `${t.qibla.turnLeft} ${absDelta}°`;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.qibla.title}
        subtitle={t.qibla.subtitle}
        action={
          <button
            type="button"
            onClick={() => openTool('prayer-times')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-cyan-800/15 dark:border-cyan-400/25 bg-white/90 dark:bg-[#08161C] px-3.5 py-2 text-xs font-medium text-[#071A1E] dark:text-cyan-100 hover:border-cyan-500/50 transition-colors cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-teal-700 dark:text-cyan-300" />
            <span>{formatLocationLabel(preferences.location).displayFull}</span>
          </button>
        }
      />

      {!isValidLocation && (
        <SurfaceCard className="p-4 border-rose-400/40 bg-rose-50/70 dark:bg-rose-950/30">
          <div className="flex items-center gap-2.5 text-sm text-rose-700 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Invalid coordinates stored ({preferences.location.latitude},{' '}
              {preferences.location.longitude}). Update location in Prayer Times.
            </span>
          </div>
        </SurfaceCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Futuristic Orbital Compass Dial */}
        <SurfaceCard
          className={`lg:col-span-7 p-6 sm:p-8 flex flex-col items-center relative overflow-hidden transition-all duration-300 ${
            isFacingQibla
              ? 'border-emerald-400/70 dark:border-emerald-400/75 shadow-[0_0_45px_-12px_rgba(16,185,129,0.55)]'
              : ''
          }`}
        >
          <div className="pointer-events-none absolute inset-0 islamic-lattice opacity-35" />

          {/* Status Beacon Header */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 mb-5">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                isFacingQibla
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.5)]'
                  : 'border-cyan-500/30 bg-cyan-500/10 text-teal-800 dark:text-cyan-200'
              }`}
            >
              {isFacingQibla ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <Compass className="h-4 w-4 text-cyan-500" />
              )}
              <span>{guidanceLabel}</span>
            </span>
          </div>

          {/* 3D Orbital SVG Dial */}
          <div className="relative z-10 w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center select-none">
            {/* Ambient Outer Halo */}
            <div
              className={`absolute inset-2 rounded-full transition-all duration-300 ${
                isFacingQibla
                  ? 'bg-emerald-400/15 shadow-[0_0_55px_rgba(16,185,129,0.38)]'
                  : 'bg-cyan-400/10 shadow-[0_0_40px_rgba(34,211,238,0.18)]'
              }`}
            />

            <svg
              viewBox="0 0 320 320"
              className="w-full h-full drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)]"
              aria-label="Futuristic Qibla Compass"
            >
              <defs>
                <radialGradient id="qiblaDialBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#0A2833" />
                  <stop offset="72%" stopColor="#05141A" />
                  <stop offset="100%" stopColor="#030A0E" />
                </radialGradient>
                <linearGradient id="qiblaNeedleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#22D3EE" />
                  <stop offset="55%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#064E3B" />
                </linearGradient>
              </defs>

              {/* Main Obsidian Disc */}
              <circle
                cx="160"
                cy="160"
                r="146"
                fill="url(#qiblaDialBg)"
                stroke={isFacingQibla ? '#34D399' : '#22D3EE'}
                strokeOpacity={isFacingQibla ? '0.85' : '0.38'}
                strokeWidth="2.5"
              />
              <circle
                cx="160"
                cy="160"
                r="118"
                fill="none"
                stroke="#22D3EE"
                strokeOpacity="0.18"
                strokeDasharray="4 6"
                strokeWidth="1.5"
              />
              <circle
                cx="160"
                cy="160"
                r="76"
                fill="none"
                stroke="#10B981"
                strokeOpacity="0.16"
                strokeWidth="1"
              />

              {/* Rotating Rose (N / E / S / W + Degree Ticks) */}
              <g
                style={{
                  transform: `rotate(${-activeHeading}deg)`,
                  transformOrigin: '160px 160px',
                  transition: 'transform 160ms ease-out',
                }}
              >
                {Array.from({ length: 36 }).map((_, idx) => {
                  const deg = idx * 10;
                  const major = deg % 90 === 0;
                  const medium = deg % 30 === 0;
                  const rOuter = 138;
                  const rInner = major ? 123 : medium ? 129 : 133;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = 160 + rInner * Math.cos(rad);
                  const y1 = 160 + rInner * Math.sin(rad);
                  const x2 = 160 + rOuter * Math.cos(rad);
                  const y2 = 160 + rOuter * Math.sin(rad);
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={deg === 0 ? '#F43F5E' : major ? '#22D3EE' : '#5EEAD4'}
                      strokeOpacity={major ? 0.9 : 0.4}
                      strokeWidth={major ? 2.5 : 1.2}
                    />
                  );
                })}

                <text
                  x="160"
                  y="44"
                  textAnchor="middle"
                  fill="#FDA4AF"
                  fontSize="14"
                  fontWeight="700"
                >
                  N
                </text>
                <text
                  x="276"
                  y="165"
                  textAnchor="middle"
                  fill="#A5F3FC"
                  fontSize="13"
                  fontWeight="600"
                >
                  E
                </text>
                <text
                  x="160"
                  y="286"
                  textAnchor="middle"
                  fill="#A5F3FC"
                  fontSize="13"
                  fontWeight="600"
                >
                  S
                </text>
                <text
                  x="44"
                  y="165"
                  textAnchor="middle"
                  fill="#A5F3FC"
                  fontSize="13"
                  fontWeight="600"
                >
                  W
                </text>
              </g>

              {/* Qibla Vector Arrow & Stylised Kaaba Marker */}
              <g
                style={{
                  transform: `rotate(${relativeAngle}deg)`,
                  transformOrigin: '160px 160px',
                  transition: 'transform 160ms ease-out',
                }}
              >
                {/* Glow Beam */}
                <polygon
                  points="160,30 172,155 160,145 148,155"
                  fill="url(#qiblaNeedleGrad)"
                  opacity="0.95"
                />
                {/* Tail Counterweight */}
                <polygon points="160,248 166,166 154,166" fill="#1E4E56" opacity="0.7" />

                {/* Stylised Kaaba Cube Beacon at Tip */}
                <g transform="translate(148, 36)">
                  <rect
                    x="0"
                    y="0"
                    width="24"
                    height="24"
                    rx="4"
                    fill="#090D10"
                    stroke={isFacingQibla ? '#34D399' : '#22D3EE'}
                    strokeWidth="2"
                  />
                  <rect x="0" y="6" width="24" height="3.5" fill="#FBBF24" />
                </g>
              </g>

              {/* Center Hub */}
              <circle
                cx="160"
                cy="160"
                r="14"
                fill="#040B0E"
                stroke={isFacingQibla ? '#34D399' : '#22D3EE'}
                strokeWidth="3"
              />
              <circle
                cx="160"
                cy="160"
                r="5"
                fill={isFacingQibla ? '#34D399' : '#22D3EE'}
              />
            </svg>
          </div>

          <p className="relative z-10 mt-4 text-xs text-center text-[#436468] dark:text-[#8FB4B8] max-w-sm">
            {t.qibla.alignHint}
          </p>
        </SurfaceCard>

        {/* Precision Metrics + Sensor Control + Manual Fallback */}
        <div className="lg:col-span-5 space-y-4">
          <SurfaceCard className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-cyan-300">
                  {t.qibla.bearingFromNorth}
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono-num text-4xl font-bold text-[#071A1E] dark:text-white">
                    {qiblaBearing}°
                  </span>
                  <span className="text-sm font-semibold text-teal-700 dark:text-cyan-300">
                    {bearingToCardinal(qiblaBearing)}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">Makkah Distance</p>
                <p className="font-mono-num text-lg font-semibold text-[#071A1E] dark:text-cyan-100 mt-0.5">
                  {distanceKm.toLocaleString()} km
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-cyan-900/10 dark:border-cyan-400/15 text-xs">
              <div className="rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] p-3">
                <p className="text-[#436468] dark:text-[#8FB4B8]">Current Heading</p>
                <p className="font-mono-num text-base font-bold text-[#071A1E] dark:text-cyan-100 mt-0.5">
                  {activeHeading}° ({bearingToCardinal(activeHeading)})
                </p>
              </div>
              <div className="rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] p-3">
                <p className="text-[#436468] dark:text-[#8FB4B8]">Sensor Status</p>
                <p className="text-sm font-semibold text-teal-700 dark:text-emerald-300 mt-0.5">
                  {sensorStatus === 'active'
                    ? t.qibla.liveCompassActive
                    : sensorStatus === 'denied'
                      ? 'Permission Denied'
                      : sensorStatus === 'unsupported'
                        ? 'Manual Fallback'
                        : 'Ready'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void requestCompassPermission()}
              className="noor-btn-3d w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              <span>{t.qibla.enableCompass}</span>
            </button>

            {compassAccuracy !== null && (
              <p className="text-xs text-[#436468] dark:text-[#8FB4B8]">
                Estimated sensor accuracy: ±{compassAccuracy}°
              </p>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#071A1E] dark:text-cyan-50">
                {t.qibla.manualDialLabel}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCompassHeading(null);
                  setManualFacing(0);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-cyan-300 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>0° North</span>
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={359}
              value={compassHeading ?? manualFacing}
              onChange={(e) => {
                setCompassHeading(null);
                setManualFacing(Number(e.target.value));
              }}
              className="w-full accent-cyan-500 cursor-pointer"
            />

            <div className="flex items-start gap-2 rounded-xl border border-cyan-900/10 dark:border-cyan-400/15 bg-[#F4FAF8] dark:bg-[#051218] p-3 text-xs text-[#436468] dark:text-[#8FB4B8]">
              <Info className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>{t.qibla.recalibrateHint}.</p>
                {!isHttpsOrLocalhost && (
                  <p className="text-amber-600 dark:text-amber-300">
                    Live orientation sensors require HTTPS on mobile browsers.
                  </p>
                )}
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}

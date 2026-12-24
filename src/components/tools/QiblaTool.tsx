import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import { Coordinates, Qibla } from 'adhan';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Globe,
  LocateFixed,
  MapPin,
  Navigation,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getTranslations } from '../../i18n/translations';
import { formatLocationLabel } from '../../services/locationService';
import { mapAppLanguageToMapsLocale } from '../../services/nearbyMosques';
import {
  getCachedCompassPermissionState,
  getCompassPermissionNeedsGesture,
  getInFlightCompassPermission,
  primeQiblaCompassPermissionFromGesture,
} from '../../services/qiblaCompass';
import { FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const KAABA_LAT = 21.4225241;
const KAABA_LNG = 39.8261818;
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const QIBLA_MAP_LIBRARIES: ('marker' | 'core')[] = ['marker', 'core'];

function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function shortestWrappedRotation(prev: number, target: number): number {
  const delta = normalizeDegrees(target - prev + 180) - 180;
  return prev + delta;
}

function smoothAngle(prev: number | null, next: number): number {
  if (prev === null) return normalizeDegrees(next);
  const delta = ((next - prev + 540) % 360) - 180;
  return normalizeDegrees(prev + delta * 0.28);
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const screenAngle = window.screen?.orientation?.angle;
  if (typeof screenAngle === 'number' && Number.isFinite(screenAngle)) {
    return screenAngle;
  }
  const legacyOrientation = (window as Window & { orientation?: number }).orientation;
  return typeof legacyOrientation === 'number' && Number.isFinite(legacyOrientation)
    ? legacyOrientation
    : 0;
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

function QiblaGeodesicLayer({
  userLat,
  userLng,
  isFacingQibla,
  viewMode,
  recenterNonce,
}: {
  userLat: number;
  userLng: number;
  isFacingQibla: boolean;
  viewMode: 'local' | 'path';
  recenterNonce: number;
}) {
  const map = useMap();
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return;
    const path = [
      { lat: userLat, lng: userLng },
      { lat: KAABA_LAT, lng: KAABA_LNG },
    ];
    const strokeColor = isFacingQibla ? '#10B981' : '#0D9488';

    if (!polylineRef.current) {
      polylineRef.current = new google.maps.Polyline({
        map,
        path,
        geodesic: true,
        strokeColor,
        strokeOpacity: 0.9,
        strokeWeight: 3.5,
      });
    } else {
      polylineRef.current.setMap(map);
      polylineRef.current.setPath(path);
      polylineRef.current.setOptions({ strokeColor });
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
      }
    };
  }, [map, userLat, userLng, isFacingQibla]);

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.LatLngBounds) return;
    if (viewMode === 'path') {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend({ lat: userLat, lng: userLng });
      bounds.extend({ lat: KAABA_LAT, lng: KAABA_LNG });
      map.fitBounds(bounds, 42);
    } else {
      map.setZoom(15);
      map.panTo({ lat: userLat, lng: userLng });
    }
  }, [map, userLat, userLng, viewMode, recenterNonce]);

  return null;
}

function QiblaMapSection({
  latitude,
  longitude,
  locationLabel,
  language,
  qiblaBearing,
  distanceKm,
  isFacingQibla,
}: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  language: 'en' | 'bn' | 'ar';
  qiblaBearing: number;
  distanceKm: number;
  isFacingQibla: boolean;
}) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const [mapView, setMapView] = useState<'local' | 'path'>('local');
  const [recenterNonce, setRecenterNonce] = useState(0);

  if (!apiKey) {
    return (
      <SurfaceCard accent="turquoise" className="p-4 text-center text-xs text-[#496584] dark:text-[#98B4D4]">
        Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to display the live Qibla direction map.
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard accent="turquoise" className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-teal-900/10 dark:border-teal-300/15 bg-[#FCFBF7]/90 dark:bg-[#0B1E23]/90">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-4 w-4 shrink-0 text-[#0B4F4A] dark:text-teal-300" />
          <span className="text-xs sm:text-sm font-semibold text-[#0B4F4A] dark:text-[#ECF6F4] truncate">
            Qibla Map · {qiblaBearing}° {bearingToCardinal(qiblaBearing)} ({distanceKm.toLocaleString()} km)
          </span>
        </div>
        <div className="inline-flex shrink-0 rounded-lg border border-teal-900/12 dark:border-teal-300/20 bg-white dark:bg-[#0F262C] p-0.5">
          <button
            type="button"
            onClick={() => {
              setMapView('local');
              setRecenterNonce((n) => n + 1);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              mapView === 'local'
                ? 'bg-[#0B4F4A] text-white dark:bg-teal-600'
                : 'text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            <LocateFixed className="h-3 w-3" />
            <span>Here</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMapView('path');
              setRecenterNonce((n) => n + 1);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
              mapView === 'path'
                ? 'bg-[#0B4F4A] text-white dark:bg-teal-600'
                : 'text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            <Globe className="h-3 w-3" />
            <span>Kaaba</span>
          </button>
        </div>
      </div>

      <div className="relative h-[280px] sm:h-[320px] w-full bg-[#E8EFEA] dark:bg-[#0B1D22]">
        <APIProvider
          apiKey={apiKey}
          language={mapAppLanguageToMapsLocale(language)}
          libraries={QIBLA_MAP_LIBRARIES}
        >
          <GoogleMap
            defaultCenter={{ lat: latitude, lng: longitude }}
            defaultZoom={15}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
            gestureHandling="greedy"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            className="h-full w-full"
          >
            <QiblaGeodesicLayer
              userLat={latitude}
              userLng={longitude}
              isFacingQibla={isFacingQibla}
              viewMode={mapView}
              recenterNonce={recenterNonce}
            />

            {/* User current location marker */}
            <AdvancedMarker
              position={{ lat: latitude, lng: longitude }}
              title={locationLabel}
              zIndex={100}
            >
              <div className="relative flex h-7 w-7 items-center justify-center">
                <span className="h-7 w-7 rounded-full bg-blue-500/25 ring-1 ring-blue-400/40" />
                <span className="absolute h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-600 shadow-md" />
              </div>
            </AdvancedMarker>

            {/* Holy Kaaba marker */}
            <AdvancedMarker
              position={{ lat: KAABA_LAT, lng: KAABA_LNG }}
              title="Holy Kaaba, Makkah"
              zIndex={90}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-amber-300 bg-[#0A101E] shadow-lg">
                <span className="block h-1 w-full bg-amber-400 -mt-2.5" />
              </div>
            </AdvancedMarker>
          </GoogleMap>
        </APIProvider>
      </div>
    </SurfaceCard>
  );
}

export function QiblaTool() {
  const {
    preferences,
    prayerTimes,
    locationStatus,
    refreshAutoLocation,
    openTool,
  } = useNoor();
  const lang = preferences.language ?? 'en';
  const t = getTranslations(lang);

  const activeLocation = prayerTimes?.location ?? preferences.location;

  const { qiblaBearing, distanceKm, isValidLocation } = useMemo(() => {
    const lat = activeLocation.latitude;
    const lng = activeLocation.longitude;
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
  }, [activeLocation.latitude, activeLocation.longitude]);

  const [compassHeading, setCompassHeading] = useState<number | null>(null);

  const smoothRef = useRef<number | null>(null);
  const cleanupSensorRef = useRef<(() => void) | null>(null);
  const hasAbsoluteEventRef = useRef(false);
  const hasAnySensorReadingRef = useRef(false);
  const hasTriggeredAutoLocationRef = useRef(false);

  // Automatically detect / refresh current GPS location when Qibla opens (when auto-location is enabled)
  useEffect(() => {
    if (hasTriggeredAutoLocationRef.current) return;
    hasTriggeredAutoLocationRef.current = true;
    if (
      preferences.locationAutoMode !== false &&
      locationStatus !== 'detecting' &&
      locationStatus !== 'geocoding' &&
      locationStatus !== 'permission_denied'
    ) {
      void refreshAutoLocation({ userInitiated: false });
    }
  }, [preferences.locationAutoMode, locationStatus, refreshAutoLocation]);

  const attachSensorListeners = useCallback(() => {
    if (cleanupSensorRef.current) {
      cleanupSensorRef.current();
    }
    hasAbsoluteEventRef.current = false;
    hasAnySensorReadingRef.current = false;

    const pushHeading = (rawHeading: number) => {
      hasAnySensorReadingRef.current = true;
      const smoothed = smoothAngle(smoothRef.current, rawHeading);
      smoothRef.current = smoothed;
      setCompassHeading(Math.round(smoothed));
    };

    const handler = (event: DeviceOrientationEvent) => {
      const webkitHeading = (
        event as DeviceOrientationEvent & {
          webkitCompassHeading?: number;
        }
      ).webkitCompassHeading;

      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        hasAbsoluteEventRef.current = true;
        pushHeading(webkitHeading);
        return;
      }

      if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        const isAbsolute =
          event.absolute === true || event.type === 'deviceorientationabsolute';

        if (isAbsolute) {
          hasAbsoluteEventRef.current = true;
          pushHeading(normalizeDegrees(360 - event.alpha + getScreenOrientationAngle()));
        } else if (!hasAbsoluteEventRef.current) {
          // Continuously track relative orientation on browsers/devices without absolute magnetometer
          pushHeading(normalizeDegrees(360 - event.alpha + getScreenOrientationAngle()));
        }
      }
    };

    window.addEventListener('deviceorientationabsolute', handler as EventListener, true);
    window.addEventListener('deviceorientation', handler, true);

    // Generic Sensor API fallback (AbsoluteOrientationSensor) for Android Chrome / WebViews
    let orientationSensor: {
      quaternion?: [number, number, number, number];
      addEventListener: (type: string, cb: () => void) => void;
      start: () => void;
      stop: () => void;
    } | null = null;

    const sensorFallbackTimer = window.setTimeout(() => {
      if (hasAbsoluteEventRef.current) return;
      const SensorCtor = (
        window as unknown as {
          AbsoluteOrientationSensor?: new (opts?: {
            frequency?: number;
            referenceFrame?: string;
          }) => {
            quaternion?: [number, number, number, number];
            addEventListener: (type: string, cb: () => void) => void;
            start: () => void;
            stop: () => void;
          };
        }
      ).AbsoluteOrientationSensor;

      if (!SensorCtor) return;
      try {
        orientationSensor = new SensorCtor({ frequency: 20, referenceFrame: 'device' });
        orientationSensor.addEventListener('reading', () => {
          const q = orientationSensor?.quaternion;
          if (!q || q.length < 4) return;
          const [x, y, z, w] = q;
          const yawRad = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z));
          const heading = normalizeDegrees(
            -(yawRad * 180) / Math.PI + getScreenOrientationAngle()
          );
          hasAbsoluteEventRef.current = true;
          pushHeading(heading);
        });
        orientationSensor.start();
      } catch {
        orientationSensor = null;
      }
    }, 900);

    cleanupSensorRef.current = () => {
      window.clearTimeout(sensorFallbackTimer);
      window.removeEventListener(
        'deviceorientationabsolute',
        handler as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', handler, true);
      try {
        orientationSensor?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  // Automatically start orientation sensors immediately (or await primed iOS permission from navigation click)
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return;
    }

    let cancelled = false;
    const needsGesture = getCompassPermissionNeedsGesture();

    if (!needsGesture) {
      attachSensorListeners();
      return () => {
        cancelled = true;
        cleanupSensorRef.current?.();
      };
    }

    const cached = getCachedCompassPermissionState();
    if (cached === 'granted' || cached === 'not_needed') {
      attachSensorListeners();
      return () => {
        cancelled = true;
        cleanupSensorRef.current?.();
      };
    }

    const inFlight = getInFlightCompassPermission();
    if (inFlight) {
      void inFlight.then((state) => {
        if (!cancelled && (state === 'granted' || state === 'not_needed')) {
          attachSensorListeners();
        }
      });
    }

    // Fallback for direct URL loads without prior nav tap: silently activate on first tap/click
    const onUserTap = () => {
      if (hasAnySensorReadingRef.current) return;
      void primeQiblaCompassPermissionFromGesture().then((state) => {
        if (!cancelled && (state === 'granted' || state === 'not_needed')) {
          attachSensorListeners();
        }
      });
    };

    window.addEventListener('click', onUserTap, true);
    window.addEventListener('touchend', onUserTap, { capture: true, passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener('click', onUserTap, true);
      window.removeEventListener('touchend', onUserTap, true);
      cleanupSensorRef.current?.();
    };
  }, [attachSensorListeners]);

  const activeHeading = compassHeading ?? 0;
  const relativeAngle = normalizeDegrees(qiblaBearing - activeHeading);
  const signedDelta = relativeAngle > 180 ? relativeAngle - 360 : relativeAngle;
  const absDelta = Math.abs(Math.round(signedDelta));
  const isFacingQibla = isValidLocation && absDelta <= 5;

  const [visualRoseDeg, setVisualRoseDeg] = useState<number>(() => -activeHeading);
  const [visualQiblaDeg, setVisualQiblaDeg] = useState<number>(() => relativeAngle);

  useEffect(() => {
    setVisualRoseDeg((prev) => shortestWrappedRotation(prev, -activeHeading));
  }, [activeHeading]);

  useEffect(() => {
    setVisualQiblaDeg((prev) => shortestWrappedRotation(prev, relativeAngle));
  }, [relativeAngle]);

  const guidanceLabel = isFacingQibla
    ? t.qibla.facingQibla
    : signedDelta > 0
      ? `${t.qibla.turnRight} ${absDelta}°`
      : `${t.qibla.turnLeft} ${absDelta}°`;

  const locationInfo = formatLocationLabel(activeLocation);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <FeatureHeroBanner
        accent="emerald"
        compact
        arabicTitle="اتجاه القبلة"
        title={t.qibla.title}
        icon={<Compass className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={() => openTool('prayer-times')}
            className="inline-flex min-h-[38px] max-w-full sm:max-w-[240px] min-w-0 items-center gap-1.5 rounded-lg border border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-[#08151A] hover:border-emerald-600/45 px-3 text-xs font-semibold text-emerald-900 dark:text-emerald-200 text-left transition-colors cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <span className="truncate">{locationInfo.displayFull}</span>
          </button>
        }
      />

      {!isValidLocation && (
        <SurfaceCard className="p-4 border-rose-400/50 bg-rose-50/80 dark:bg-rose-950/35">
          <div className="flex items-center gap-2.5 text-sm text-rose-700 dark:text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Invalid coordinates ({activeLocation.latitude},{' '}
              {activeLocation.longitude}). Update location in Prayer Times.
            </span>
          </div>
        </SurfaceCard>
      )}

      {/* Centered 3D Qibla Compass Showcase */}
      <SurfaceCard
        accent="turquoise"
        className={`px-4 py-5 sm:p-7 flex flex-col items-center relative overflow-hidden transition-all duration-300 ${
          isFacingQibla
            ? 'border-emerald-400/85 dark:border-emerald-400/80 shadow-[0_0_52px_-12px_rgba(16,185,129,0.55)]'
            : ''
        }`}
      >
        <div className="pointer-events-none absolute inset-0 islamic-lattice opacity-25" />

        {/* Guidance + Degree Header */}
        <div className="relative z-10 w-full flex items-center justify-between gap-2 mb-5">
          <div
            className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs sm:text-sm font-bold tracking-tight transition-all ${
              isFacingQibla
                ? 'border-emerald-400/80 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shadow-[0_0_24px_-6px_rgba(16,185,129,0.5)]'
                : 'border-sky-300/70 dark:border-sky-400/30 bg-sky-50/90 dark:bg-[#091832] text-[#0C1E38] dark:text-sky-100'
            }`}
          >
            {isFacingQibla ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : (
              <Navigation className="h-4 w-4 text-teal-600 dark:text-cyan-300 shrink-0" />
            )}
            <span>{guidanceLabel}</span>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-2xl sm:text-3xl font-extrabold text-teal-700 dark:text-cyan-300">
              {qiblaBearing}°
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#0C1E38] dark:text-amber-300">
              {bearingToCardinal(qiblaBearing)}
            </span>
          </div>
        </div>

        {/* 3D Metallic & Glass Compass Dial */}
        <div className="relative z-10 w-full max-w-[292px] sm:max-w-[368px] aspect-square flex items-center justify-center select-none my-1">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-1 rounded-full transition-all duration-300 ${
              isFacingQibla
                ? 'bg-emerald-400/20 shadow-[0_0_64px_rgba(16,185,129,0.45)]'
                : 'bg-cyan-400/12 shadow-[0_0_46px_rgba(6,182,212,0.24)]'
            }`}
          />

          <div className="relative w-full h-full rounded-full p-2.5 sm:p-3 bg-gradient-to-b from-[#FFFFFF] via-[#DCEBF9] to-[#B4CEE9] dark:from-[#23437D] dark:via-[#0F244A] dark:to-[#040C1D] border border-sky-200/95 dark:border-sky-300/30 border-b-[6px] border-b-[#97B7DC] dark:border-b-[#020711] shadow-[inset_0_2px_4px_rgba(255,255,255,0.95),0_26px_48px_-18px_rgba(15,23,42,0.42)] dark:shadow-[inset_0_2px_4px_rgba(186,230,253,0.24),0_28px_54px_-16px_rgba(0,0,0,0.9)] flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center"
            >
              <span
                className={`h-3 w-3 rotate-45 rounded-[2px] border shadow-sm ${
                  isFacingQibla
                    ? 'bg-emerald-400 border-white'
                    : 'bg-amber-400 border-white dark:border-[#0B1933]'
                }`}
              />
            </div>

            <svg
              viewBox="0 0 340 340"
              className="w-full h-full drop-shadow-[0_12px_22px_rgba(4,12,30,0.35)]"
              aria-label="3D Qibla Compass Dial"
            >
              <defs>
                <radialGradient id="qiblaDial3dBg" cx="50%" cy="46%" r="54%">
                  <stop offset="0%" stopColor="#163566" />
                  <stop offset="58%" stopColor="#0A1B3B" />
                  <stop offset="88%" stopColor="#061128" />
                  <stop offset="100%" stopColor="#030A18" />
                </radialGradient>

                <linearGradient id="qiblaGoldBezel" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.85" />
                  <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.85" />
                </linearGradient>

                <linearGradient id="qiblaNeedleLeft" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#5EEAD4" />
                  <stop offset="60%" stopColor="#14B8A6" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>

                <linearGradient id="qiblaNeedleRight" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="60%" stopColor="#0284C7" />
                  <stop offset="100%" stopColor="#064E3B" />
                </linearGradient>

                <linearGradient id="qiblaGlassSweep" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
                  <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>

              <circle
                cx="170"
                cy="170"
                r="158"
                fill="url(#qiblaDial3dBg)"
                stroke={isFacingQibla ? '#34D399' : 'url(#qiblaGoldBezel)'}
                strokeWidth="3"
              />

              <circle
                cx="170"
                cy="170"
                r="128"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.22"
                strokeDasharray="3 5"
                strokeWidth="1.2"
              />
              <circle
                cx="170"
                cy="170"
                r="86"
                fill="none"
                stroke="#14B8A6"
                strokeOpacity="0.24"
                strokeWidth="1.1"
              />
              <circle
                cx="170"
                cy="170"
                r="42"
                fill="none"
                stroke="#FBBF24"
                strokeOpacity="0.18"
                strokeWidth="1"
              />

              <path
                d="M170 84 L189 151 L256 170 L189 189 L170 256 L151 189 L84 170 L151 151 Z"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.12"
                strokeWidth="1"
              />

              <g
                style={{
                  transform: `rotate(${visualRoseDeg}deg)`,
                  transformOrigin: '170px 170px',
                  transition: 'transform 160ms ease-out',
                }}
              >
                {Array.from({ length: 72 }).map((_, idx) => {
                  const deg = idx * 5;
                  const cardinal = deg % 90 === 0;
                  const thirty = deg % 30 === 0;
                  const ten = deg % 10 === 0;
                  const rOuter = 150;
                  const rInner = cardinal ? 132 : thirty ? 137 : ten ? 142 : 146;
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = 170 + rInner * Math.cos(rad);
                  const y1 = 170 + rInner * Math.sin(rad);
                  const x2 = 170 + rOuter * Math.cos(rad);
                  const y2 = 170 + rOuter * Math.sin(rad);
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={
                        deg === 0
                          ? '#FB7185'
                          : cardinal
                            ? '#FDE68A'
                            : thirty
                              ? '#38BDF8'
                              : '#5EEAD4'
                      }
                      strokeOpacity={cardinal ? 0.95 : thirty ? 0.72 : 0.35}
                      strokeWidth={cardinal ? 2.6 : thirty ? 1.6 : 1}
                      strokeLinecap="round"
                    />
                  );
                })}

                <text x="170" y="52" textAnchor="middle" fill="#FDA4AF" fontSize="16" fontWeight="800">
                  N
                </text>
                <text x="292" y="175" textAnchor="middle" fill="#E0F2FE" fontSize="14" fontWeight="700">
                  E
                </text>
                <text x="170" y="298" textAnchor="middle" fill="#E0F2FE" fontSize="14" fontWeight="700">
                  S
                </text>
                <text x="48" y="175" textAnchor="middle" fill="#E0F2FE" fontSize="14" fontWeight="700">
                  W
                </text>

                <text x="248" y="92" textAnchor="middle" fill="#7DD3FC" fillOpacity="0.65" fontSize="9.5" fontWeight="600">
                  NE
                </text>
                <text x="248" y="254" textAnchor="middle" fill="#7DD3FC" fillOpacity="0.65" fontSize="9.5" fontWeight="600">
                  SE
                </text>
                <text x="92" y="254" textAnchor="middle" fill="#7DD3FC" fillOpacity="0.65" fontSize="9.5" fontWeight="600">
                  SW
                </text>
                <text x="92" y="92" textAnchor="middle" fill="#7DD3FC" fillOpacity="0.65" fontSize="9.5" fontWeight="600">
                  NW
                </text>
              </g>

              <g
                style={{
                  transform: `rotate(${visualQiblaDeg}deg)`,
                  transformOrigin: '170px 170px',
                  transition: 'transform 160ms ease-out',
                }}
              >
                <line
                  x1="170"
                  y1="170"
                  x2="170"
                  y2="34"
                  stroke={isFacingQibla ? '#34D399' : '#38BDF8'}
                  strokeOpacity={isFacingQibla ? '0.45' : '0.28'}
                  strokeWidth="12"
                  strokeLinecap="round"
                />

                <polygon points="170,40 156,170 170,156" fill="url(#qiblaNeedleLeft)" />
                <polygon points="170,40 184,170 170,156" fill="url(#qiblaNeedleRight)" />

                <polygon points="170,262 177,178 163,178" fill="#1E3A5F" opacity="0.82" />
                <circle cx="170" cy="242" r="3" fill="#FBBF24" fillOpacity="0.7" />

                <g transform="translate(154, 24)">
                  <circle
                    cx="16"
                    cy="16"
                    r="18"
                    fill={isFacingQibla ? '#10B981' : '#0EA5E9'}
                    fillOpacity="0.22"
                  />
                  <rect
                    x="2"
                    y="2"
                    width="28"
                    height="28"
                    rx="6"
                    fill="#0A101E"
                    stroke={isFacingQibla ? '#34D399' : '#FDE68A'}
                    strokeWidth="2.2"
                  />
                  <rect x="2" y="9" width="28" height="4" fill="#FBBF24" />
                  <rect x="19" y="16" width="5" height="9" rx="1" fill="#F59E0B" />
                </g>
              </g>

              <path
                d="M 40 155 A 132 132 0 0 1 285 95 A 155 155 0 0 0 40 155 Z"
                fill="url(#qiblaGlassSweep)"
                pointerEvents="none"
              />

              <circle
                cx="170"
                cy="170"
                r="16"
                fill="#071226"
                stroke={isFacingQibla ? '#34D399' : '#FDE68A'}
                strokeWidth="2.5"
              />
              <circle
                cx="170"
                cy="170"
                r="6"
                fill={isFacingQibla ? '#34D399' : '#38BDF8'}
              />
            </svg>
          </div>
        </div>

        {/* Minimal Essential Metrics Footer */}
        <div className="relative z-10 mt-5 w-full grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-teal-200/80 dark:border-teal-400/20 bg-gradient-to-br from-teal-50/85 to-cyan-50/50 dark:from-teal-950/30 dark:to-[#09152B] px-3.5 py-3 text-center">
            <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
              {t.qibla.bearingFromNorth}
            </p>
            <p className="font-mono-num text-lg sm:text-xl font-bold text-[#0C1E38] dark:text-[#F0F7FF] mt-0.5">
              {qiblaBearing}° {bearingToCardinal(qiblaBearing)}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-200/80 dark:border-sky-400/20 bg-gradient-to-br from-sky-50/85 to-indigo-50/50 dark:from-sky-950/30 dark:to-[#09152B] px-3.5 py-3 text-center">
            <p className="text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
              Makkah Distance
            </p>
            <p className="font-mono-num text-lg sm:text-xl font-bold text-[#0C1E38] dark:text-[#F0F7FF] mt-0.5">
              {distanceKm.toLocaleString()} km
            </p>
          </div>
        </div>
      </SurfaceCard>

      {isValidLocation && (
        <QiblaMapSection
          latitude={activeLocation.latitude}
          longitude={activeLocation.longitude}
          locationLabel={locationInfo.displayFull}
          language={lang}
          qiblaBearing={qiblaBearing}
          distanceKm={distanceKm}
          isFacingQibla={isFacingQibla}
        />
      )}
    </div>
  );
}

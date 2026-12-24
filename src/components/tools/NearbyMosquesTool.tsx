import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Crosshair,
  ExternalLink,
  Landmark,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Star,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  checkLocationPermission,
  formatLocationLabel,
  getDeviceCoordinates,
} from '../../services/locationService';
import {
  DEFAULT_SEARCH_RADIUS_METERS,
  formatDistance,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsNavigationUrl,
  getGoogleMapsPlaceUrl,
  mapAppLanguageToMapsLocale,
  mapPlacesToNearbyMosques,
  notifyGmpQuotaIfExceeded,
  RADIUS_OPTIONS_METERS,
  type MosqueOpenStatus,
  type NearbyMosqueItem,
} from '../../services/nearbyMosques';
import { FeatureHeroBanner, LoadingState, SurfaceCard } from '../ui/CommonUI';

const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAPS_LIBRARIES: ('places' | 'marker' | 'core')[] = ['places', 'marker', 'core'];
const PLACE_FIELDS = [
  'id',
  'displayName',
  'location',
  'formattedAddress',
  'rating',
  'userRatingCount',
  'regularOpeningHours',
  'currentOpeningHours',
  'googleMapsURI',
  'businessStatus',
  'utcOffsetMinutes',
];

interface OriginState {
  latitude: number;
  longitude: number;
  source: 'gps' | 'saved';
  label: string;
}

type LocationNotice = {
  tone: 'warning' | 'info';
  message: string;
} | null;

type SearchStatus = 'idle' | 'searching' | 'ready' | 'error';

function OpenStatusBadge({ status }: { status: MosqueOpenStatus }) {
  if (!status) return null;
  if (status === 'open') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Open now
      </span>
    );
  }
  if (status === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100/90 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold text-rose-800 dark:text-rose-300">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 dark:bg-amber-950/60 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
      {status === 'permanently_closed' ? 'Permanently closed' : 'Temporarily closed'}
    </span>
  );
}

function MosqueActionLinks({
  mosque,
  origin,
  compact = false,
}: {
  mosque: NearbyMosqueItem;
  origin: OriginState;
  compact?: boolean;
}) {
  const btnBase = compact
    ? 'inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap'
    : 'inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap';

  return (
    <div className={`flex flex-wrap items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
      <a
        href={getGoogleMapsNavigationUrl(mosque)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btnBase} bg-[#0B4F4A] text-white hover:bg-[#0D625C] dark:bg-teal-600 dark:hover:bg-teal-500 shadow-sm`}
      >
        <Navigation className="h-3.5 w-3.5" />
        <span>Navigate</span>
      </a>
      <a
        href={getGoogleMapsDirectionsUrl(mosque, origin)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btnBase} border border-teal-700/20 dark:border-teal-400/25 bg-teal-50/80 dark:bg-teal-950/40 text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-100/80 dark:hover:bg-teal-900/50`}
      >
        <Route className="h-3.5 w-3.5" />
        <span>Directions</span>
      </a>
      <a
        href={getGoogleMapsPlaceUrl(mosque)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btnBase} border border-amber-600/25 dark:border-amber-400/25 bg-[#FCFBF7] dark:bg-[#0E2228] text-[#6B541A] dark:text-amber-200 hover:bg-amber-50/80 dark:hover:bg-amber-950/30`}
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span>Google Maps</span>
      </a>
    </div>
  );
}

function MosqueDetailsContent({
  mosque,
  origin,
  onClose,
  onShowOnMap,
  compact = false,
}: {
  mosque: NearbyMosqueItem;
  origin: OriginState;
  onClose?: () => void;
  onShowOnMap?: () => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3
              className={`font-semibold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug ${
                compact ? 'text-sm' : 'text-sm sm:text-base'
              }`}
            >
              {mosque.name}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#476062] dark:text-[#A4C0C2]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#0B4F4A] dark:text-teal-300">
              <MapPin className="h-3.5 w-3.5" />
              {formatDistance(mosque.distanceKm)}
            </span>
            {mosque.rating !== null && (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {mosque.rating.toFixed(1)}
                {mosque.userRatingCount !== null && (
                  <span className="text-[#5C7375] dark:text-[#8FB0B3]">
                    ({mosque.userRatingCount})
                  </span>
                )}
              </span>
            )}
            <OpenStatusBadge status={mosque.openStatus} />
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mosque details"
            className="h-7 w-7 shrink-0 rounded-full border border-teal-900/15 dark:border-teal-300/20 flex items-center justify-center text-[#476062] dark:text-[#A4C0C2] hover:bg-teal-50 dark:hover:bg-teal-950/50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {mosque.address && (
        <p className="text-xs text-[#4F686B] dark:text-[#9CB7B9] leading-relaxed">
          {mosque.address}
        </p>
      )}

      {mosque.todayHoursText && (
        <p className="text-[11px] text-[#5C7375] dark:text-[#8FB0B3]">
          {mosque.todayHoursText}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <MosqueActionLinks mosque={mosque} origin={origin} compact={compact} />
        {onShowOnMap && (
          <button
            type="button"
            onClick={onShowOnMap}
            className="inline-flex items-center gap-1 rounded-xl border border-teal-900/15 dark:border-teal-300/20 bg-white dark:bg-[#0D2126] px-2.5 py-2 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>
        )}
      </div>
    </div>
  );
}

function MosqueSearchController({
  origin,
  radiusMeters,
  mapsLanguage,
  refreshNonce,
  onResults,
  onStatusChange,
  onError,
}: {
  origin: OriginState;
  radiusMeters: number;
  mapsLanguage: string;
  refreshNonce: number;
  onResults: (items: NearbyMosqueItem[]) => void;
  onStatusChange: (status: SearchStatus) => void;
  onError: (message: string | null) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const inFlightRef = useRef<string | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const callbacksRef = useRef({ onResults, onStatusChange, onError });
  callbacksRef.current = { onResults, onStatusChange, onError };

  const requestKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(
    4
  )}:${radiusMeters}:${mapsLanguage}:${refreshNonce}`;

  useEffect(() => {
    if (!placesLib) return;
    if (lastFetchedKeyRef.current === requestKey || inFlightRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    inFlightRef.current = requestKey;
    callbacksRef.current.onStatusChange('searching');
    callbacksRef.current.onError(null);

    const request: google.maps.places.SearchNearbyRequest = {
      fields: PLACE_FIELDS,
      locationRestriction: {
        center: { lat: origin.latitude, lng: origin.longitude },
        radius: radiusMeters,
      },
      includedPrimaryTypes: ['mosque'],
      maxResultCount: 20,
      rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
      language: mapsLanguage,
      internalUsageAttributionIds: GMP_ATTRIBUTION_IDS,
    };

    placesLib.Place.searchNearby(request)
      .then((response) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        const places = Array.isArray(response?.places) ? response.places : [];
        const mosques = mapPlacesToNearbyMosques(
          places,
          origin.latitude,
          origin.longitude,
          radiusMeters
        );
        callbacksRef.current.onResults(mosques);
        callbacksRef.current.onStatusChange('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Latch on failure so useEffect does not retry in a loop (including 429/quota)
        lastFetchedKeyRef.current = requestKey;
        const isQuota = notifyGmpQuotaIfExceeded(err);
        callbacksRef.current.onResults([]);
        callbacksRef.current.onStatusChange('error');
        callbacksRef.current.onError(
          isQuota
            ? 'Google Maps search quota reached. Please try again later.'
            : 'Unable to load nearby mosques right now. Check your connection and tap Retry.'
        );
      })
      .finally(() => {
        if (inFlightRef.current === requestKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    requestKey,
    origin.latitude,
    origin.longitude,
    radiusMeters,
    mapsLanguage,
  ]);

  return null;
}

function RadiusCircleAndViewport({
  origin,
  radiusMeters,
  selectedMosque,
  recenterNonce,
}: {
  origin: OriginState;
  radiusMeters: number;
  selectedMosque: NearbyMosqueItem | null;
  recenterNonce: number;
}) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);
  const lastFitKeyRef = useRef<string>('');

  // Keep google.maps.Circle managed imperatively in useRef
  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Circle) return;
    if (!circleRef.current) {
      circleRef.current = new google.maps.Circle({
        map,
        center: { lat: origin.latitude, lng: origin.longitude },
        radius: radiusMeters,
        strokeColor: '#0D9488',
        strokeOpacity: 0.6,
        strokeWeight: 1.5,
        fillColor: '#14B8A6',
        fillOpacity: 0.07,
        clickable: false,
      });
    } else {
      circleRef.current.setMap(map);
      circleRef.current.setCenter({ lat: origin.latitude, lng: origin.longitude });
      circleRef.current.setRadius(radiusMeters);
    }

    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
      }
    };
  }, [map, origin.latitude, origin.longitude, radiusMeters]);

  useEffect(() => {
    if (!map || !circleRef.current) return;
    const fitKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(
      4
    )}:${radiusMeters}:${recenterNonce}`;
    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;
    const bounds = circleRef.current.getBounds();
    if (bounds) {
      map.fitBounds(bounds, 24);
    }
  }, [map, origin.latitude, origin.longitude, radiusMeters, recenterNonce]);

  useEffect(() => {
    if (!map || !selectedMosque) return;
    map.panTo({ lat: selectedMosque.latitude, lng: selectedMosque.longitude });
  }, [map, selectedMosque]);

  return null;
}

export function NearbyMosquesTool() {
  const { preferences } = useNoor();
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const mapsLanguage = mapAppLanguageToMapsLocale(preferences.language);
  const savedLabel = useMemo(
    () => formatLocationLabel(preferences.location).displayCompact,
    [preferences.location]
  );

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [radiusMeters, setRadiusMeters] = useState<number>(DEFAULT_SEARCH_RADIUS_METERS);
  const [locating, setLocating] = useState<boolean>(true);
  const [origin, setOrigin] = useState<OriginState | null>(null);
  const [locationNotice, setLocationNotice] = useState<LocationNotice>(null);
  const [mosques, setMosques] = useState<NearbyMosqueItem[]>([]);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [recenterNonce, setRecenterNonce] = useState<number>(0);
  const initialLocateRef = useRef<boolean>(false);

  const savedFallbackOrigin = useCallback(
    (): OriginState => ({
      latitude: preferences.location.latitude,
      longitude: preferences.location.longitude,
      source: 'saved',
      label: savedLabel || 'Saved Location',
    }),
    [preferences.location.latitude, preferences.location.longitude, savedLabel]
  );

  const detectLocation = useCallback(
    async (isManualRefresh: boolean) => {
      setLocating(true);
      if (isManualRefresh) {
        setSearchError(null);
      }

      const perm = await checkLocationPermission();
      if (perm === 'denied') {
        setOrigin(savedFallbackOrigin());
        setLocationNotice({
          tone: 'warning',
          message:
            'Location permission is denied. Showing saved location — allow GPS access in settings for exact nearby results.',
        });
        setLocating(false);
        if (isManualRefresh) setRefreshNonce((n) => n + 1);
        return;
      }

      const attempt = await getDeviceCoordinates();
      if (attempt.ok) {
        setOrigin({
          latitude: attempt.latitude,
          longitude: attempt.longitude,
          source: 'gps',
          label: 'Current GPS Location',
        });
        setLocationNotice(null);
        setSelectedId(null);
        if (isManualRefresh) {
          setRefreshNonce((n) => n + 1);
          setRecenterNonce((n) => n + 1);
        }
      } else {
        setOrigin((prev) => (isManualRefresh || !prev ? savedFallbackOrigin() : prev));
        setLocationNotice({
          tone: attempt.reason === 'permission_denied' ? 'warning' : 'info',
          message:
            attempt.reason === 'permission_denied'
              ? 'Location access was denied. Showing saved location — grant permission and tap Refresh to use live GPS.'
              : 'GPS is unavailable right now. Showing saved location.',
        });
        if (isManualRefresh) {
          setRefreshNonce((n) => n + 1);
        }
      }
      setLocating(false);
    },
    [savedFallbackOrigin]
  );

  useEffect(() => {
    if (initialLocateRef.current) return;
    initialLocateRef.current = true;
    void detectLocation(false);
  }, [detectLocation]);

  const selectedMosque = useMemo(
    () => mosques.find((m) => m.id === selectedId) ?? null,
    [mosques, selectedId]
  );

  const handleRetrySearch = useCallback(() => {
    setSearchError(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  const handleExpandRadius = useCallback(() => {
    setSelectedId(null);
    setRadiusMeters((current) => {
      const next = RADIUS_OPTIONS_METERS.find((r) => r > current);
      return next ?? current;
    });
  }, []);

  const radiusKm = Math.round(radiusMeters / 1000);
  const nextRadiusOption = RADIUS_OPTIONS_METERS.find((r) => r > radiusMeters);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <FeatureHeroBanner
        accent="emerald"
        compact
        title="Nearby Mosques"
        arabicTitle="المساجد القريبة"
        subtitle={
          origin
            ? `${origin.label} · ${radiusKm} km radius`
            : `Searching within ${radiusKm} km`
        }
        icon={<Landmark className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={() => void detectLocation(true)}
            disabled={locating}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-teal-700/20 dark:border-teal-300/25 bg-white dark:bg-[#0E2329] px-3 py-1.5 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/50 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Locating…' : 'Refresh Location'}</span>
          </button>
        }
      />

      {locationNotice && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs sm:text-[13px] ${
            locationNotice.tone === 'warning'
              ? 'border-amber-300/80 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
              : 'border-teal-300/60 dark:border-teal-400/25 bg-teal-50/80 dark:bg-teal-950/35 text-[#0B4F4A] dark:text-teal-200'
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{locationNotice.message}</span>
        </div>
      )}

      {!apiKey ? (
        <SurfaceCard className="p-5 sm:p-6 text-center space-y-2">
          <Landmark className="h-8 w-8 mx-auto text-[#0B4F4A] dark:text-teal-300 opacity-80" />
          <h2 className="text-sm sm:text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
            Google Maps is not configured
          </h2>
          <p className="text-xs sm:text-sm text-[#516A6C] dark:text-[#9CB7B9] max-w-md mx-auto">
            Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in the environment to load interactive maps and nearby mosques.
          </p>
        </SurfaceCard>
      ) : !origin ? (
        <LoadingState message="Detecting your current location..." />
      ) : (
        <APIProvider
          apiKey={apiKey}
          language={mapsLanguage}
          libraries={MAPS_LIBRARIES}
        >
          <MosqueSearchController
            origin={origin}
            radiusMeters={radiusMeters}
            mapsLanguage={mapsLanguage}
            refreshNonce={refreshNonce}
            onResults={setMosques}
            onStatusChange={setSearchStatus}
            onError={setSearchError}
          />

          {/* Compact view toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7] dark:bg-[#0D2126] p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-[#0B4F4A] text-white dark:bg-teal-600 shadow-sm'
                    : 'text-[#476062] dark:text-[#A4C0C2] hover:text-[#0B4F4A] dark:hover:text-teal-200'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Map</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#0B4F4A] text-white dark:bg-teal-600 shadow-sm'
                    : 'text-[#476062] dark:text-[#A4C0C2] hover:text-[#0B4F4A] dark:hover:text-teal-200'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#476062] dark:text-[#A4C0C2]">
              {searchStatus === 'searching' ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0B4F4A] dark:text-teal-300">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Searching…
                </span>
              ) : searchStatus === 'ready' ? (
                <span className="font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {mosques.length} {mosques.length === 1 ? 'mosque' : 'mosques'} · {radiusKm} km
                </span>
              ) : null}
              {radiusMeters > DEFAULT_SEARCH_RADIUS_METERS && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setRadiusMeters(DEFAULT_SEARCH_RADIUS_METERS);
                  }}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-300 underline cursor-pointer"
                >
                  Reset to 10 km
                </button>
              )}
            </div>
          </div>

          {searchError && (
            <SurfaceCard className="p-4 border-rose-200/80 dark:border-rose-400/25 bg-rose-50/70 dark:bg-rose-950/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs sm:text-sm text-rose-900 dark:text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{searchError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRetrySearch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F4A] dark:bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            </SurfaceCard>
          )}

          {/* Keep map mounted while in map mode; explicit height avoids 0x0 collapse */}
          {viewMode === 'map' && (
            <div className="space-y-3">
              <div className="relative h-[400px] sm:h-[460px] w-full overflow-hidden rounded-2xl border border-teal-900/12 dark:border-teal-300/20 bg-[#EAEFE9] dark:bg-[#0B1D22] shadow-sm">
                <GoogleMap
                  defaultCenter={{ lat: origin.latitude, lng: origin.longitude }}
                  defaultZoom={12}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  mapTypeControl={false}
                  streetViewControl={false}
                  fullscreenControl={false}
                  className="h-full w-full"
                >
                  <RadiusCircleAndViewport
                    origin={origin}
                    radiusMeters={radiusMeters}
                    selectedMosque={selectedMosque}
                    recenterNonce={recenterNonce}
                  />

                  {/* User current location marker */}
                  <AdvancedMarker
                    position={{ lat: origin.latitude, lng: origin.longitude }}
                    title={origin.label}
                    zIndex={100}
                  >
                    <div className="relative flex h-6 w-6 items-center justify-center">
                      <span className="h-6 w-6 rounded-full bg-sky-500/25" />
                      <span className="absolute h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-600 shadow-md" />
                    </div>
                  </AdvancedMarker>

                  {/* Nearby mosque markers */}
                  {mosques.map((mosque) => {
                    const isSelected = mosque.id === selectedId;
                    return (
                      <AdvancedMarker
                        key={mosque.id}
                        position={{ lat: mosque.latitude, lng: mosque.longitude }}
                        title={`${mosque.name} (${formatDistance(mosque.distanceKm)})`}
                        zIndex={isSelected ? 90 : 50}
                        onClick={() => setSelectedId(mosque.id)}
                      >
                        <div
                          className={`flex items-center justify-center rounded-full border-2 shadow-md transition-transform ${
                            isSelected
                              ? 'h-10 w-10 border-amber-200 bg-amber-600 text-white scale-110'
                              : 'h-8 w-8 border-white bg-[#0B4F4A] text-[#FBF6E9] hover:scale-105'
                          }`}
                        >
                          <Landmark className={isSelected ? 'h-4.5 w-4.5' : 'h-4 w-4'} />
                        </div>
                      </AdvancedMarker>
                    );
                  })}

                  {selectedMosque && (
                    <InfoWindow
                      position={{
                        lat: selectedMosque.latitude,
                        lng: selectedMosque.longitude,
                      }}
                      pixelOffset={[0, -34]}
                      onCloseClick={() => setSelectedId(null)}
                    >
                      <div className="max-w-[240px] p-1 text-slate-900">
                        <div className="text-sm font-semibold leading-snug">
                          {selectedMosque.name}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold text-teal-800">
                            {formatDistance(selectedMosque.distanceKm)}
                          </span>
                          {selectedMosque.rating !== null && (
                            <span className="inline-flex items-center gap-0.5 text-amber-700">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {selectedMosque.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <a
                          href={getGoogleMapsNavigationUrl(selectedMosque)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#0B4F4A] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <Navigation className="h-3 w-3" />
                          Navigate
                        </a>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>

                {/* Recenter control */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setRecenterNonce((n) => n + 1);
                  }}
                  aria-label="Fit search radius"
                  className="absolute bottom-4 left-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-teal-900/15 bg-white/95 text-[#0B4F4A] shadow-md hover:bg-teal-50 cursor-pointer"
                >
                  <Crosshair className="h-4.5 w-4.5" />
                </button>
              </div>

              {selectedMosque && (
                <SurfaceCard
                  accent="emerald"
                  className="p-4 bg-[#FCFBF7] dark:bg-[#0B1E23]"
                >
                  <MosqueDetailsContent
                    mosque={selectedMosque}
                    origin={origin}
                    onClose={() => setSelectedId(null)}
                  />
                </SurfaceCard>
              )}
            </div>
          )}

          {/* Empty state (shown in both views after search completes) */}
          {searchStatus === 'ready' && mosques.length === 0 && !searchError && (
            <SurfaceCard className="p-5 sm:p-6 text-center space-y-3">
              <Landmark className="h-8 w-8 mx-auto text-[#0B4F4A] dark:text-teal-300 opacity-75" />
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  No mosques found within {radiusKm} km
                </h2>
                <p className="text-xs sm:text-sm text-[#516A6C] dark:text-[#9CB7B9]">
                  Try refreshing your location or searching a wider area.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleRetrySearch}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/20 dark:border-teal-300/25 bg-white dark:bg-[#0E2329] px-3.5 py-2 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </button>
                {nextRadiusOption && (
                  <button
                    type="button"
                    onClick={handleExpandRadius}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F4A] dark:bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Expand to {Math.round(nextRadiusOption / 1000)} km
                  </button>
                )}
              </div>
            </SurfaceCard>
          )}

          {/* List view */}
          {viewMode === 'list' && mosques.length > 0 && (
            <div className="space-y-2.5">
              {mosques.map((mosque) => (
                <SurfaceCard
                  key={mosque.id}
                  accent={mosque.id === selectedId ? 'amber' : 'emerald'}
                  className="p-3.5 sm:p-4 bg-[#FCFBF7] dark:bg-[#0B1E23]"
                >
                  <MosqueDetailsContent
                    mosque={mosque}
                    origin={origin}
                    onShowOnMap={() => {
                      setSelectedId(mosque.id);
                      setViewMode('map');
                    }}
                  />
                </SurfaceCard>
              ))}
            </div>
          )}

          {/* Compact preview list beneath map when no marker is selected */}
          {viewMode === 'map' && !selectedMosque && mosques.length > 0 && (
            <div className="space-y-2">
              {mosques.slice(0, 4).map((mosque) => (
                <button
                  key={mosque.id}
                  type="button"
                  onClick={() => setSelectedId(mosque.id)}
                  className="w-full text-start cursor-pointer"
                >
                  <SurfaceCard
                    interactive
                    accent="emerald"
                    className="px-3.5 py-3 flex items-center justify-between gap-3 bg-[#FCFBF7] dark:bg-[#0B1E23]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                        {mosque.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[#4F686B] dark:text-[#9CB7B9]">
                        <span className="font-semibold text-[#0B4F4A] dark:text-teal-300">
                          {formatDistance(mosque.distanceKm)}
                        </span>
                        {mosque.rating !== null && (
                          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {mosque.rating.toFixed(1)}
                          </span>
                        )}
                        <OpenStatusBadge status={mosque.openStatus} />
                      </div>
                    </div>
                    <Navigation className="h-4 w-4 shrink-0 text-[#0B4F4A] dark:text-teal-300 opacity-75" />
                  </SurfaceCard>
                </button>
              ))}
              {mosques.length > 4 && (
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="w-full rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-white/80 dark:bg-[#0D2126] py-2.5 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
                >
                  View all {mosques.length} mosques
                </button>
              )}
            </div>
          )}
        </APIProvider>
      )}
    </div>
  );
}

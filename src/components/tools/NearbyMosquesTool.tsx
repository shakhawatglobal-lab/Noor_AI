import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  List,
  LocateFixed,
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
import { LoadingState } from '../ui/CommonUI';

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

type SheetSnap = 'collapsed' | 'half' | 'expanded';
type ViewMode = 'map' | 'list';
type SearchStatus = 'idle' | 'searching' | 'ready' | 'error';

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

const SHEET_HEIGHT_CLASSES: Record<SheetSnap, string> = {
  collapsed: 'h-[82px]',
  half: 'h-[44%] min-h-[228px] max-h-[340px]',
  expanded: 'h-[82%]',
};

/** Elegant custom Mosque Pin marker SVG matching QALB teal, ivory & gold branding */
function MosquePinGlyph({ selected }: { selected: boolean }) {
  const bodyFill = selected ? '#B45309' : '#0B4F4A';
  const rimStroke = selected ? '#FDE68A' : '#E7D8B1';
  const iconFill = '#FCFBF7';
  const goldAccent = selected ? '#FEF08A' : '#F59E0B';

  return (
    <svg
      width={selected ? 42 : 34}
      height={selected ? 50 : 42}
      viewBox="0 0 40 48"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_6px_10px_rgba(6,41,37,0.42)]"
    >
      {/* Teardrop pin body */}
      <path
        d="M20 2C10.06 2 2 10.06 2 20c0 12.1 14.3 23.6 16.95 25.63a1.75 1.75 0 0 0 2.1 0C23.7 43.6 38 32.1 38 20 38 10.06 29.94 2 20 2Z"
        fill={bodyFill}
        stroke={rimStroke}
        strokeWidth="2.2"
      />
      {/* Subtle gold inner ring */}
      <circle cx="20" cy="19.5" r="11.5" stroke={goldAccent} strokeOpacity="0.45" strokeWidth="1" />
      {/* Mini crescent finial */}
      <path d="M20 9.6v2.1" stroke={goldAccent} strokeWidth="1.2" strokeLinecap="round" />
      <path
        d="M20.9 8.7a1.55 1.55 0 1 0 0 2.3 1.25 1.25 0 1 1 0-2.3Z"
        fill={goldAccent}
      />
      {/* Mosque dome */}
      <path
        d="M14.4 18.2c0-3.2 2.4-5.2 5.6-6.4 3.2 1.2 5.6 3.2 5.6 6.4H14.4Z"
        fill={iconFill}
      />
      {/* Gold cornice band */}
      <rect x="13.8" y="18" width="12.4" height="1.2" rx="0.6" fill={goldAccent} />
      {/* Twin minarets */}
      <path d="M11.6 16.8l.9-2.7.9 2.7v8.7h-1.8v-8.7Z" fill={iconFill} fillOpacity="0.92" />
      <path d="M26.6 16.8l.9-2.7.9 2.7v8.7h-1.8v-8.7Z" fill={iconFill} fillOpacity="0.92" />
      {/* Facade + central doorway */}
      <rect x="13.8" y="19.2" width="12.4" height="6.3" rx="0.8" fill={iconFill} />
      <path
        d="M18.1 25.5v-3.1c0-1.1.85-1.85 1.9-2.35 1.05.5 1.9 1.25 1.9 2.35v3.1h-3.8Z"
        fill={bodyFill}
      />
    </svg>
  );
}

/** Small inline masjid emblem for header */
function HeaderMosqueMark() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B4F4A] to-teal-700 text-[#FCFBF7] shadow-sm ring-1 ring-amber-300/40">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3.2v1.6" stroke="#FCD34D" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M7.2 11.4c0-2.9 2-4.8 4.8-6 2.8 1.2 4.8 3.1 4.8 6H7.2Z"
          fill="#FCFBF7"
        />
        <rect x="6.6" y="11.3" width="10.8" height="1.1" rx="0.55" fill="#F59E0B" />
        <path d="M4.2 10.6l.8-2.4.8 2.4v8.2H4.2v-8.2Z" fill="#E6F4F1" />
        <path d="M18.2 10.6l.8-2.4.8 2.4v8.2h-1.6v-8.2Z" fill="#E6F4F1" />
        <rect x="6.6" y="12.4" width="10.8" height="6.4" rx="0.8" fill="#FFFFFF" />
        <path d="M10.2 18.8v-2.7c0-1 .8-1.6 1.8-2.1 1 .5 1.8 1.1 1.8 2.1v2.7h-3.6Z" fill="#0B4F4A" />
      </svg>
    </div>
  );
}

function OpenStatusBadge({ status }: { status: MosqueOpenStatus }) {
  if (!status) return null;
  if (status === 'open') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Open now
      </span>
    );
  }
  if (status === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100/90 dark:bg-rose-950/70 px-2 py-0.5 text-[10.5px] font-semibold text-rose-800 dark:text-rose-300">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 dark:bg-amber-950/70 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
      {status === 'permanently_closed' ? 'Permanently closed' : 'Temporarily closed'}
    </span>
  );
}

function MosqueCard({
  mosque,
  origin,
  selected,
  onSelect,
  onShowOnMap,
  cardRef,
}: {
  mosque: NearbyMosqueItem;
  origin: OriginState;
  selected: boolean;
  onSelect: () => void;
  onShowOnMap?: () => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group rounded-2xl border p-3.5 transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
        selected
          ? 'border-amber-500/80 dark:border-amber-400/60 bg-gradient-to-br from-[#FFFDF7] to-[#F3FAF8] dark:from-[#12292E] dark:to-[#0D2125] shadow-[0_10px_24px_-14px_rgba(180,83,9,0.55)] ring-1 ring-amber-400/35'
          : 'border-teal-900/10 dark:border-teal-300/15 bg-white/95 dark:bg-[#0D2025]/95 hover:border-teal-600/35 dark:hover:border-teal-300/30 shadow-[0_4px_14px_-10px_rgba(11,79,74,0.28)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[13.5px] sm:text-sm font-semibold text-[#0B2220] dark:text-[#F1F8F6] leading-snug line-clamp-2">
              {mosque.name}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-[#0B4F4A] dark:text-teal-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {formatDistance(mosque.distanceKm)}
            </span>
            {mosque.rating !== null && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-300">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {mosque.rating.toFixed(1)}
                {mosque.userRatingCount !== null && (
                  <span className="font-normal text-[#5E7678] dark:text-[#8FB0B2]">
                    ({mosque.userRatingCount})
                  </span>
                )}
              </span>
            )}
            <OpenStatusBadge status={mosque.openStatus} />
          </div>
        </div>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
            selected
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-teal-50 dark:bg-teal-950/60 text-[#0B4F4A] dark:text-teal-300'
          }`}
        >
          <Navigation className="h-4 w-4" />
        </div>
      </div>

      {mosque.address && (
        <p className="mt-1.5 text-[11.5px] text-[#4E676A] dark:text-[#9CB7B9] leading-relaxed line-clamp-2">
          {mosque.address}
        </p>
      )}

      {/* Details & Directions expand cleanly when selected (or in List view) */}
      {(selected || onShowOnMap) && (
        <div
          className="mt-3 pt-2.5 border-t border-teal-900/8 dark:border-teal-300/12 flex flex-wrap items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <a
            href={getGoogleMapsDirectionsUrl(mosque, origin)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 min-w-[126px] min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#0B4F4A] px-3 py-2 text-xs font-semibold text-[#FCFBF7] hover:bg-[#0D625C] dark:bg-teal-600 dark:hover:bg-teal-500 shadow-sm transition-colors whitespace-nowrap"
          >
            <Route className="h-3.5 w-3.5" />
            <span>Directions</span>
          </a>
          <a
            href={getGoogleMapsNavigationUrl(mosque)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber-600/30 dark:border-amber-400/30 bg-amber-50/90 dark:bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Navigate</span>
          </a>
          <a
            href={getGoogleMapsPlaceUrl(mosque)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${mosque.name} on Google Maps`}
            className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7] dark:bg-[#0B1E23] text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {onShowOnMap && (
            <button
              type="button"
              onClick={onShowOnMap}
              className="inline-flex h-[38px] items-center justify-center gap-1 rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-white dark:bg-[#0B1E23] px-2.5 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
          )}
        </div>
      )}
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
        // Latch failed key to avoid infinite retry loops (including 429/quota)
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

function MapViewportController({
  origin,
  radiusMeters,
  selectedMosque,
  sheetSnap,
  recenterNonce,
}: {
  origin: OriginState;
  radiusMeters: number;
  selectedMosque: NearbyMosqueItem | null;
  sheetSnap: SheetSnap;
  recenterNonce: number;
}) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);
  const lastFitKeyRef = useRef<string>('');
  const lastPannedMosqueIdRef = useRef<string | null>(null);

  // Imperatively manage the 10 km radius circle via useRef
  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Circle) return;
    if (!circleRef.current) {
      circleRef.current = new google.maps.Circle({
        map,
        center: { lat: origin.latitude, lng: origin.longitude },
        radius: radiusMeters,
        strokeColor: '#0B4F4A',
        strokeOpacity: 0.55,
        strokeWeight: 1.5,
        fillColor: '#14B8A6',
        fillOpacity: 0.08,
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

  // Fit map to current location & radius on origin change or My Location button click
  useEffect(() => {
    if (!map || !circleRef.current) return;
    const fitKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(
      4
    )}:${radiusMeters}:${recenterNonce}`;
    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;
    lastPannedMosqueIdRef.current = null;
    const bounds = circleRef.current.getBounds();
    if (bounds) {
      map.fitBounds(bounds, {
        top: 56,
        right: 28,
        bottom: sheetSnap === 'collapsed' ? 96 : 230,
        left: 28,
      });
    } else {
      map.panTo({ lat: origin.latitude, lng: origin.longitude });
    }
  }, [map, origin.latitude, origin.longitude, radiusMeters, recenterNonce, sheetSnap]);

  // Focus map on selected mosque marker, shifted upward above the bottom sheet
  useEffect(() => {
    if (!map) return;
    if (!selectedMosque) {
      lastPannedMosqueIdRef.current = null;
      return;
    }
    if (lastPannedMosqueIdRef.current === selectedMosque.id) return;
    lastPannedMosqueIdRef.current = selectedMosque.id;

    const target = { lat: selectedMosque.latitude, lng: selectedMosque.longitude };
    const currentZoom = map.getZoom() ?? 13;
    if (currentZoom < 14) {
      map.setZoom(15);
    }
    map.panTo(target);

    if (sheetSnap !== 'collapsed') {
      const shiftY = sheetSnap === 'expanded' ? 140 : 100;
      const timer = window.setTimeout(() => {
        map.panBy(0, shiftY);
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [map, selectedMosque, sheetSnap]);

  return null;
}

export function NearbyMosquesTool({ onBack }: { onBack?: () => void }) {
  const { preferences, openTool } = useNoor();
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const mapsLanguage = mapAppLanguageToMapsLocale(preferences.language);
  const savedLabel = useMemo(
    () => formatLocationLabel(preferences.location).displayCompact,
    [preferences.location]
  );

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half');
  const [radiusMeters, setRadiusMeters] = useState<number>(DEFAULT_SEARCH_RADIUS_METERS);
  const [locating, setLocating] = useState<boolean>(true);
  const [origin, setOrigin] = useState<OriginState | null>(null);
  const [locationNotice, setLocationNotice] = useState<LocationNotice>(null);
  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(false);
  const [mosques, setMosques] = useState<NearbyMosqueItem[]>([]);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [recenterNonce, setRecenterNonce] = useState<number>(0);

  const initialLocateRef = useRef<boolean>(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragStartYRef = useRef<number | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack();
    } else {
      openTool('overview');
    }
  }, [onBack, openTool]);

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
      setNoticeDismissed(false);
      if (isManualRefresh) {
        setSearchError(null);
      }

      const perm = await checkLocationPermission();
      if (perm === 'denied') {
        setOrigin(savedFallbackOrigin());
        setLocationNotice({
          tone: 'warning',
          message:
            'Location permission denied. Using saved location — enable GPS in settings for live results.',
        });
        setLocating(false);
        if (isManualRefresh) {
          setRefreshNonce((n) => n + 1);
          setRecenterNonce((n) => n + 1);
        }
        return;
      }

      const attempt = await getDeviceCoordinates();
      if (attempt.ok) {
        setOrigin({
          latitude: attempt.latitude,
          longitude: attempt.longitude,
          source: 'gps',
          label: 'Current Location',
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
              ? 'Location access denied. Showing saved location.'
              : 'GPS unavailable right now. Showing saved location.',
        });
        if (isManualRefresh) {
          setRefreshNonce((n) => n + 1);
          setRecenterNonce((n) => n + 1);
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

  // Sync marker/card selection by scrolling the highlighted mosque card into view
  useEffect(() => {
    if (!selectedId) return;
    const timer = window.setTimeout(() => {
      const node = cardRefs.current[selectedId];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [selectedId, sheetSnap, viewMode]);

  const handleSelectMosque = useCallback((id: string) => {
    setSelectedId(id);
    setSheetSnap((prev) => (prev === 'collapsed' ? 'half' : prev));
  }, []);

  const handleMyLocation = useCallback(() => {
    setSelectedId(null);
    setRecenterNonce((n) => n + 1);
    if (origin?.source !== 'gps') {
      void detectLocation(true);
    }
  }, [origin, detectLocation]);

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

  const cycleSheetSnap = useCallback(() => {
    setSheetSnap((prev) => {
      if (prev === 'collapsed') return 'half';
      if (prev === 'half') return 'expanded';
      return 'collapsed';
    });
  }, []);

  const handleDragPointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    dragStartYRef.current = e.clientY;
    dragMovedRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handleDragPointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartYRef.current === null) return;
    if (Math.abs(e.clientY - dragStartYRef.current) > 12) {
      dragMovedRef.current = true;
    }
  }, []);

  const handleDragPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (dragStartYRef.current === null) return;
      const deltaY = e.clientY - dragStartYRef.current;
      dragStartYRef.current = null;

      if (!dragMovedRef.current) {
        cycleSheetSnap();
        return;
      }

      if (deltaY < -36) {
        setSheetSnap((prev) => (prev === 'collapsed' ? 'half' : 'expanded'));
      } else if (deltaY > 36) {
        setSheetSnap((prev) => (prev === 'expanded' ? 'half' : 'collapsed'));
      }
    },
    [cycleSheetSnap]
  );

  const radiusKm = Math.round(radiusMeters / 1000);
  const nextRadiusOption = RADIUS_OPTIONS_METERS.find((r) => r > radiusMeters);
  const subtitleText =
    searchStatus === 'searching'
      ? `Searching within ${radiusKm} km…`
      : origin
        ? `${origin.label} · ${radiusKm} km`
        : `${radiusKm} km radius`;

  return (
    <div className="flex flex-col gap-2.5 h-[calc(100dvh-7.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] min-h-[540px] lg:h-[calc(100dvh-7.5rem)] lg:min-h-[600px]">
      {/* Compact Header: Back + Nearby Mosques + Refresh */}
      <header className="flex shrink-0 items-center justify-between gap-2.5 rounded-2xl border border-teal-900/12 dark:border-teal-300/18 bg-[#FCFBF7]/95 dark:bg-[#0B1E23]/95 backdrop-blur-md px-2.5 py-2 shadow-[0_8px_22px_-16px_rgba(11,79,74,0.45)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back to Islamic Tools"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-white dark:bg-[#0F262C] text-[#0B4F4A] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4.5 w-4.5 rtl:rotate-180" />
          </button>
          <HeaderMosqueMark />
          <div className="min-w-0">
            <h1 className="font-display text-[15px] sm:text-base font-semibold tracking-tight text-[#0B4F4A] dark:text-[#ECF6F4] leading-tight truncate">
              Nearby Mosques
            </h1>
            <p className="text-[11px] text-[#536D70] dark:text-[#98B5B7] truncate">
              {subtitleText}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void detectLocation(true)}
          disabled={locating}
          aria-label="Refresh location and nearby mosques"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-amber-600/25 dark:border-amber-400/25 bg-white dark:bg-[#0F262C] px-2.5 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 hover:bg-amber-50/70 dark:hover:bg-teal-950/60 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{locating ? 'Locating…' : 'Refresh'}</span>
        </button>
      </header>

      {/* Main Map-First Stage */}
      {!apiKey ? (
        <div className="flex-1 flex flex-col items-center justify-center rounded-[26px] border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7] dark:bg-[#0B1E23] p-6 text-center space-y-2">
          <HeaderMosqueMark />
          <h2 className="text-sm sm:text-base font-semibold text-[#0B2220] dark:text-[#F0F7FF]">
            Google Maps is not configured
          </h2>
          <p className="text-xs sm:text-sm text-[#516A6C] dark:text-[#9CB7B9] max-w-sm">
            Set <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to load interactive maps and nearby mosques.
          </p>
        </div>
      ) : !origin ? (
        <div className="flex-1 flex items-center justify-center rounded-[26px] border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7] dark:bg-[#0B1E23]">
          <LoadingState message="Detecting your current location..." />
        </div>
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

          <div className="relative flex-1 min-h-[420px] w-full overflow-hidden rounded-[26px] border border-teal-900/15 dark:border-teal-300/22 bg-[#E8EFEA] dark:bg-[#0B1D22] shadow-[0_18px_38px_-22px_rgba(11,79,74,0.5)]">
            {/* Real Interactive Google Map */}
            <GoogleMap
              defaultCenter={{ lat: origin.latitude, lng: origin.longitude }}
              defaultZoom={13}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              gestureHandling="greedy"
              disableDefaultUI={false}
              zoomControl={false}
              mapTypeControl={false}
              streetViewControl={false}
              fullscreenControl={false}
              clickableIcons={false}
              onClick={() => setSelectedId(null)}
              className="h-full w-full"
            >
              <MapViewportController
                origin={origin}
                radiusMeters={radiusMeters}
                selectedMosque={selectedMosque}
                sheetSnap={viewMode === 'map' ? sheetSnap : 'collapsed'}
                recenterNonce={recenterNonce}
              />

              {/* User Current GPS Location — Distinctive Blue Marker */}
              <AdvancedMarker
                position={{ lat: origin.latitude, lng: origin.longitude }}
                title={origin.label}
                zIndex={110}
              >
                <div className="relative flex h-8 w-8 items-center justify-center">
                  <span className="h-8 w-8 rounded-full bg-blue-500/25 ring-1 ring-blue-400/40" />
                  <span className="absolute h-4 w-4 rounded-full border-[2.5px] border-white bg-blue-600 shadow-[0_2px_8px_rgba(37,99,235,0.65)]" />
                </div>
              </AdvancedMarker>

              {/* Nearby Mosque Markers */}
              {mosques.map((mosque) => {
                const isSelected = mosque.id === selectedId;
                return (
                  <AdvancedMarker
                    key={mosque.id}
                    position={{ lat: mosque.latitude, lng: mosque.longitude }}
                    title={`${mosque.name} (${formatDistance(mosque.distanceKm)})`}
                    zIndex={isSelected ? 100 : 50}
                    onClick={() => handleSelectMosque(mosque.id)}
                  >
                    <div className="relative flex flex-col items-center">
                      {isSelected && (
                        <div className="mb-1 max-w-[175px] truncate rounded-full border border-amber-300/80 bg-[#0B4F4A]/95 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#FCFBF7] shadow-md">
                          {mosque.name}
                        </div>
                      )}
                      <div
                        className={`transition-transform duration-150 ${
                          isSelected ? 'scale-110' : 'hover:scale-105'
                        }`}
                      >
                        <MosquePinGlyph selected={isSelected} />
                      </div>
                    </div>
                  </AdvancedMarker>
                );
              })}
            </GoogleMap>

            {/* Floating Permission / GPS Notice Chip (top-left, compact, dismissible) */}
            {locationNotice && !noticeDismissed && (
              <div
                className={`absolute top-3 left-3 right-[122px] sm:right-auto sm:max-w-xs z-20 flex items-start gap-2 rounded-2xl border px-3 py-2 text-[11px] leading-snug backdrop-blur-md shadow-md ${
                  locationNotice.tone === 'warning'
                    ? 'border-amber-400/60 bg-amber-50/95 text-amber-950 dark:bg-amber-950/90 dark:text-amber-100'
                    : 'border-teal-500/35 bg-[#FCFBF7]/95 text-[#0B4F4A] dark:bg-[#0C2026]/92 dark:text-teal-100'
                }`}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span className="flex-1">{locationNotice.message}</span>
                <button
                  type="button"
                  onClick={() => setNoticeDismissed(true)}
                  aria-label="Dismiss notice"
                  className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Floating Map / List Toggle (top-right) */}
            <div className="absolute top-3 right-3 z-20 inline-flex rounded-2xl border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7]/95 dark:bg-[#0B1E23]/92 backdrop-blur-md p-1 shadow-[0_8px_22px_-12px_rgba(6,41,37,0.45)]">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-[#0B4F4A] text-[#FCFBF7] dark:bg-teal-600 shadow-sm'
                    : 'text-[#476062] dark:text-[#A4C0C2] hover:text-[#0B4F4A]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Map</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#0B4F4A] text-[#FCFBF7] dark:bg-teal-600 shadow-sm'
                    : 'text-[#476062] dark:text-[#A4C0C2] hover:text-[#0B4F4A]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </div>

            {/* Full List View Overlay Panel */}
            {viewMode === 'list' && (
              <div className="absolute inset-0 top-[60px] z-20 flex flex-col rounded-t-[24px] border-t border-teal-900/12 dark:border-teal-300/20 bg-[#FAF8F2]/98 dark:bg-[#0A1B20]/98 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-teal-900/8 dark:border-teal-300/12">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold text-[#0B4F4A] dark:text-[#EAF5F2]">
                      {searchStatus === 'searching'
                        ? 'Searching nearby mosques…'
                        : `${mosques.length} ${mosques.length === 1 ? 'Mosque' : 'Mosques'} within ${radiusKm} km`}
                    </span>
                    {radiusMeters > DEFAULT_SEARCH_RADIUS_METERS && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null);
                          setRadiusMeters(DEFAULT_SEARCH_RADIUS_METERS);
                        }}
                        className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 underline cursor-pointer"
                      >
                        Reset 10 km
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleMyLocation}
                    className="inline-flex items-center gap-1 rounded-xl border border-teal-900/12 dark:border-teal-300/20 bg-white dark:bg-[#0F262C] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B4F4A] dark:text-teal-200 cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    <span>My Location</span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5 overscroll-contain">
                  {searchError ? (
                    <div className="rounded-2xl border border-rose-200 dark:border-rose-400/25 bg-rose-50/85 dark:bg-rose-950/40 p-4 text-center space-y-2.5">
                      <p className="text-xs text-rose-900 dark:text-rose-200">{searchError}</p>
                      <button
                        type="button"
                        onClick={handleRetrySearch}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry
                      </button>
                    </div>
                  ) : searchStatus === 'searching' && mosques.length === 0 ? (
                    <div className="space-y-2.5">
                      {[1, 2, 3].map((idx) => (
                        <div
                          key={idx}
                          className="h-24 rounded-2xl bg-teal-900/8 dark:bg-teal-200/8 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : mosques.length === 0 && searchStatus === 'ready' ? (
                    <div className="rounded-2xl border border-teal-900/10 dark:border-teal-300/15 bg-white/90 dark:bg-[#0D2025] p-6 text-center space-y-3">
                      <p className="text-sm font-semibold text-[#0B2220] dark:text-[#F0F7FF]">
                        No mosques found within {radiusKm} km
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleRetrySearch}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/25 px-3.5 py-2 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry
                        </button>
                        {nextRadiusOption && (
                          <button
                            type="button"
                            onClick={handleExpandRadius}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F4A] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            Expand to {Math.round(nextRadiusOption / 1000)} km
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    mosques.map((mosque) => (
                      <MosqueCard
                        key={mosque.id}
                        mosque={mosque}
                        origin={origin}
                        selected={mosque.id === selectedId}
                        onSelect={() => setSelectedId(mosque.id)}
                        onShowOnMap={() => {
                          setSelectedId(mosque.id);
                          setViewMode('map');
                          setSheetSnap('half');
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Expandable / Collapsible Bottom Sheet (Map Mode) */}
            {viewMode === 'map' && (
              <section
                aria-label="Nearby mosques results"
                className={`absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[26px] border-t border-amber-500/25 dark:border-amber-400/20 bg-[#FAF8F2]/96 dark:bg-[#0A1C21]/96 backdrop-blur-xl shadow-[0_-14px_34px_-16px_rgba(6,41,37,0.55)] transition-[height] duration-300 ease-out ${SHEET_HEIGHT_CLASSES[sheetSnap]}`}
              >
                {/* Floating My Location Button anchored cleanly above the sheet edge */}
                {sheetSnap !== 'expanded' && (
                  <button
                    type="button"
                    onClick={handleMyLocation}
                    aria-label="Center on my location"
                    title="My Location"
                    className="absolute -top-[56px] right-3 z-30 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-900/15 dark:border-teal-300/25 bg-[#FCFBF7]/95 dark:bg-[#0B1E23]/95 text-[#0B4F4A] dark:text-teal-200 shadow-[0_10px_24px_-12px_rgba(6,41,37,0.5)] hover:bg-teal-50 dark:hover:bg-teal-950/70 transition-colors cursor-pointer"
                  >
                    <LocateFixed className="h-5 w-5" />
                  </button>
                )}

                {/* Drag Handle + Summary Row */}
                <button
                  type="button"
                  onPointerDown={handleDragPointerDown}
                  onPointerMove={handleDragPointerMove}
                  onPointerUp={handleDragPointerUp}
                  onPointerCancel={() => {
                    dragStartYRef.current = null;
                  }}
                  aria-expanded={sheetSnap !== 'collapsed'}
                  aria-label="Expand or collapse nearby mosques list"
                  className="flex shrink-0 flex-col items-center gap-1.5 px-4 pt-2.5 pb-2.5 touch-none select-none cursor-grab active:cursor-grabbing"
                >
                  <span className="h-1 w-11 rounded-full bg-teal-900/25 dark:bg-teal-200/30" />
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {searchStatus === 'searching' ? (
                        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#0B4F4A] dark:text-teal-300" />
                      ) : (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      )}
                      <span className="text-[13px] font-semibold text-[#0B4F4A] dark:text-[#ECF6F4] truncate">
                        {searchStatus === 'searching'
                          ? `Finding mosques within ${radiusKm} km…`
                          : searchStatus === 'error'
                            ? 'Search unavailable'
                            : `${mosques.length} ${mosques.length === 1 ? 'Mosque' : 'Mosques'} · ${radiusKm} km`}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-900/6 dark:bg-teal-200/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#0B4F4A] dark:text-teal-200 shrink-0">
                      {sheetSnap === 'expanded' ? (
                        <>
                          <span>Collapse</span>
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          <span>{sheetSnap === 'collapsed' ? 'Show' : 'Expand'}</span>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      )}
                    </span>
                  </div>
                </button>

                {/* Scrollable Sheet Content */}
                {sheetSnap !== 'collapsed' && (
                  <div className="flex-1 overflow-y-auto px-3.5 pb-3.5 space-y-2.5 overscroll-contain border-t border-teal-900/6 dark:border-teal-300/10 pt-2.5">
                    {searchError ? (
                      <div className="rounded-2xl border border-rose-200 dark:border-rose-400/25 bg-rose-50/85 dark:bg-rose-950/40 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200 min-w-0 flex-1">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>{searchError}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRetrySearch}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F4A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry
                        </button>
                      </div>
                    ) : searchStatus === 'searching' && mosques.length === 0 ? (
                      <div className="space-y-2">
                        {[1, 2].map((idx) => (
                          <div
                            key={idx}
                            className="h-[74px] rounded-2xl bg-teal-900/8 dark:bg-teal-200/8 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : mosques.length === 0 && searchStatus === 'ready' ? (
                      <div className="rounded-2xl border border-teal-900/10 dark:border-teal-300/15 bg-white/90 dark:bg-[#0D2025] p-4 text-center space-y-2.5">
                        <p className="text-xs sm:text-sm font-semibold text-[#0B2220] dark:text-[#F0F7FF]">
                          No mosques found within {radiusKm} km
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={handleRetrySearch}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/25 px-3 py-1.5 text-xs font-semibold text-[#0B4F4A] dark:text-teal-200 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Retry
                          </button>
                          {nextRadiusOption && (
                            <button
                              type="button"
                              onClick={handleExpandRadius}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F4A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Expand to {Math.round(nextRadiusOption / 1000)} km
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        {radiusMeters > DEFAULT_SEARCH_RADIUS_METERS && (
                          <div className="flex items-center justify-between px-1 text-[11px] text-[#4E676A] dark:text-[#9CB7B9]">
                            <span>Expanded search ({radiusKm} km)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(null);
                                setRadiusMeters(DEFAULT_SEARCH_RADIUS_METERS);
                              }}
                              className="font-semibold text-teal-700 dark:text-teal-300 underline cursor-pointer"
                            >
                              Reset to 10 km
                            </button>
                          </div>
                        )}
                        {mosques.map((mosque) => (
                          <MosqueCard
                            key={mosque.id}
                            mosque={mosque}
                            origin={origin}
                            selected={mosque.id === selectedId}
                            onSelect={() => handleSelectMosque(mosque.id)}
                            cardRef={(el) => {
                              cardRefs.current[mosque.id] = el;
                            }}
                          />
                        ))}
                      </>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </APIProvider>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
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
  getOpenStreetMapUrl,
  MosqueSearchError,
  RADIUS_OPTIONS_METERS,
  searchNearbyMosquesOverpass,
  type NearbyMosqueItem,
} from '../../services/nearbyMosques';
import {
  addOsmTileLayer,
  attachMapResizeSync,
  createMosquePinIcon,
  createUserLocationIcon,
} from '../../utils/leafletMap';
import { LoadingState } from '../ui/CommonUI';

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
            {mosque.openingHours && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4E676A] dark:text-[#9CB7B9] truncate max-w-[200px]">
                <Clock className="h-3 w-3 shrink-0" />
                {mosque.openingHours}
              </span>
            )}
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
            href={getOpenStreetMapUrl(mosque)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${mosque.name} on OpenStreetMap`}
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

function NearbyMosquesLeafletMap({
  origin,
  radiusMeters,
  mosques,
  selectedId,
  sheetSnap,
  viewMode,
  recenterNonce,
  onSelectMosque,
  onClearSelection,
}: {
  origin: OriginState;
  radiusMeters: number;
  mosques: NearbyMosqueItem[];
  selectedId: string | null;
  sheetSnap: SheetSnap;
  viewMode: ViewMode;
  recenterNonce: number;
  onSelectMosque: (id: string) => void;
  onClearSelection: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const mosqueLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string>('');
  const lastPannedMosqueIdRef = useRef<string | null>(null);

  const callbacksRef = useRef({ onSelectMosque, onClearSelection });
  callbacksRef.current = { onSelectMosque, onClearSelection };

  const selectedMosque = useMemo(
    () => mosques.find((m) => m.id === selectedId) ?? null,
    [mosques, selectedId]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [origin.latitude, origin.longitude],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });
    addOsmTileLayer(map);
    // Keep attribution clear of the bottom sheet handle
    map.attributionControl.setPosition('bottomleft');

    const circle = L.circle([origin.latitude, origin.longitude], {
      radius: radiusMeters,
      color: '#0B4F4A',
      opacity: 0.55,
      weight: 1.5,
      fillColor: '#14B8A6',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(map);

    const userMarker = L.marker([origin.latitude, origin.longitude], {
      icon: createUserLocationIcon(origin.label),
      zIndexOffset: 300,
    }).addTo(map);
    userMarker.bindTooltip(origin.label, {
      direction: 'top',
      offset: [0, -14],
    });

    const mosqueLayer = L.layerGroup().addTo(map);

    map.on('click', () => {
      callbacksRef.current.onClearSelection();
    });

    mapRef.current = map;
    radiusCircleRef.current = circle;
    userMarkerRef.current = userMarker;
    mosqueLayerRef.current = mosqueLayer;

    const detachResize = attachMapResizeSync(map, el);

    return () => {
      detachResize();
      map.remove();
      mapRef.current = null;
      radiusCircleRef.current = null;
      userMarkerRef.current = null;
      mosqueLayerRef.current = null;
    };
    // Initial mount only — reactive updates run in dedicated effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recalculate layout when returning from List mode to Map mode
  useEffect(() => {
    if (viewMode !== 'map' || !mapRef.current) return;
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [viewMode]);

  // Update user marker & radius circle when origin or radius changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    userMarkerRef.current?.setLatLng([origin.latitude, origin.longitude]);
    userMarkerRef.current?.setIcon(createUserLocationIcon(origin.label));
    userMarkerRef.current?.setTooltipContent(origin.label);

    radiusCircleRef.current?.setLatLng([origin.latitude, origin.longitude]);
    radiusCircleRef.current?.setRadius(radiusMeters);
  }, [origin.latitude, origin.longitude, origin.label, radiusMeters]);

  // Sync mosque pins with search results & selection state
  useEffect(() => {
    const layer = mosqueLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const mosque of mosques) {
      const isSelected = mosque.id === selectedId;
      const marker = L.marker([mosque.latitude, mosque.longitude], {
        icon: createMosquePinIcon(mosque.name, isSelected),
        zIndexOffset: isSelected ? 250 : 100,
        title: `${mosque.name} (${formatDistance(mosque.distanceKm)})`,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onSelectMosque(mosque.id);
      });
      marker.addTo(layer);
    }
  }, [mosques, selectedId]);

  // Fit map to radius circle on origin change, radius change, or My Location tap
  useEffect(() => {
    const map = mapRef.current;
    const circle = radiusCircleRef.current;
    if (!map || !circle) return;

    const fitKey = `${origin.latitude.toFixed(4)},${origin.longitude.toFixed(
      4
    )}:${radiusMeters}:${recenterNonce}`;
    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;
    lastPannedMosqueIdRef.current = null;

    const bottomPad =
      viewMode === 'map' && sheetSnap !== 'collapsed' ? 230 : 96;
    const bounds = circle.getBounds();
    map.fitBounds(bounds, {
      paddingTopLeft: [28, 56],
      paddingBottomRight: [28, bottomPad],
      animate: true,
    });
  }, [origin.latitude, origin.longitude, radiusMeters, recenterNonce, sheetSnap, viewMode]);

  // Focus map on selected mosque marker, shifted upward above the bottom sheet
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!selectedMosque) {
      lastPannedMosqueIdRef.current = null;
      return;
    }
    if (lastPannedMosqueIdRef.current === selectedMosque.id) return;
    lastPannedMosqueIdRef.current = selectedMosque.id;

    const targetZoom = Math.max(map.getZoom(), 15);
    map.setView([selectedMosque.latitude, selectedMosque.longitude], targetZoom, {
      animate: true,
    });

    if (viewMode === 'map' && sheetSnap !== 'collapsed') {
      const shiftY = sheetSnap === 'expanded' ? 140 : 100;
      const timer = window.setTimeout(() => {
        map.panBy([0, shiftY], { animate: true });
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [selectedMosque, sheetSnap, viewMode]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      aria-label="Interactive OpenStreetMap nearby mosques map"
    />
  );
}

export function NearbyMosquesTool({ onBack }: { onBack?: () => void }) {
  const { preferences, openTool } = useNoor();
  const appLanguage = preferences.language ?? 'en';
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
  const forceRefreshNextRef = useRef<boolean>(false);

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
        forceRefreshNextRef.current = true;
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

  // Fetch nearby mosques from OpenStreetMap Overpass API with polite caching & fallback mirrors
  useEffect(() => {
    if (!origin) return;

    const controller = new AbortController();
    const forceRefresh = forceRefreshNextRef.current;
    forceRefreshNextRef.current = false;

    setSearchStatus('searching');
    setSearchError(null);

    searchNearbyMosquesOverpass({
      latitude: origin.latitude,
      longitude: origin.longitude,
      radiusMeters,
      language: appLanguage,
      forceRefresh,
      signal: controller.signal,
    })
      .then(({ items }) => {
        if (controller.signal.aborted) return;
        setMosques(items);
        setSearchStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if ((err as { name?: string })?.name === 'AbortError') return;
        setMosques([]);
        setSearchStatus('error');
        setSearchError(
          err instanceof MosqueSearchError
            ? err.message
            : 'Unable to load nearby mosques right now. Check your connection and tap Retry.'
        );
      });

    return () => {
      controller.abort();
    };
  }, [origin, radiusMeters, appLanguage, refreshNonce]);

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
    forceRefreshNextRef.current = true;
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
      {!origin ? (
        <div className="flex-1 flex items-center justify-center rounded-[26px] border border-teal-900/12 dark:border-teal-300/20 bg-[#FCFBF7] dark:bg-[#0B1E23]">
          <LoadingState message="Detecting your current location..." />
        </div>
      ) : (
        <div className="relative flex-1 min-h-[420px] w-full overflow-hidden rounded-[26px] border border-teal-900/15 dark:border-teal-300/22 bg-[#E8EFEA] dark:bg-[#0B1D22] shadow-[0_18px_38px_-22px_rgba(11,79,74,0.5)]">
          {/* Interactive OpenStreetMap + Leaflet Canvas (isolated stacking context) */}
          <div className="absolute inset-0 isolate z-0">
            <NearbyMosquesLeafletMap
              origin={origin}
              radiusMeters={radiusMeters}
              mosques={mosques}
              selectedId={selectedId}
              sheetSnap={viewMode === 'map' ? sheetSnap : 'collapsed'}
              viewMode={viewMode}
              recenterNonce={recenterNonce}
              onSelectMosque={handleSelectMosque}
              onClearSelection={() => setSelectedId(null)}
            />
          </div>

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
      )}
    </div>
  );
}

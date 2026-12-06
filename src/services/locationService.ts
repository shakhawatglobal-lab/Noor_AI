import { PRESET_LOCATIONS } from '../data/islamicEvents';
import type {
  AppLanguage,
  LocationPermissionState,
  UserLocation,
} from '../types/noor';
import { isValidIanaTimezoneOffline } from '../utils/offlinePrayers';
import { offlineDb, type StoredGeocodeEntry } from './offlineDb';

const GEOCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const GEOCODE_MAX_CACHE_ENTRIES = 40;
const GEOCODE_MIN_REQUEST_INTERVAL_MS = 2500; // rate-limit protection
const MEANINGFUL_DISTANCE_KM = 0.3; // ~300 meters

let lastExternalGeocodeAttemptMs = 0;
const inFlightGeocodeRequests = new Map<string, Promise<ReverseGeocodeResult>>();

export interface DeviceCoordinatesResult {
  ok: true;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

export interface DeviceCoordinatesError {
  ok: false;
  reason: 'permission_denied' | 'gps_disabled' | 'timeout' | 'unavailable' | 'unsupported';
  message: string;
}

export type GeolocationAttemptResult = DeviceCoordinatesResult | DeviceCoordinatesError;

export interface ReverseGeocodeResult {
  area?: string;
  city: string;
  country: string;
  countryCode?: string;
  timezone?: string;
  resolved: boolean;
  fromCache: boolean;
  outdated: boolean;
  provider?: 'bigdatacloud' | 'nominatim' | 'cache' | 'nearby_preset' | 'fallback';
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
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

function isRawCoordinateString(value?: string): boolean {
  if (!value) return false;
  return /-?\d+\.\d+°/.test(value);
}

export function isUnresolvedLocationName(city?: string, country?: string): boolean {
  const c = (city ?? '').trim().toLowerCase();
  if (
    !c ||
    c === 'gps coordinates' ||
    c === 'current location' ||
    c === 'unknown location'
  ) {
    return true;
  }
  if (isRawCoordinateString(city) || isRawCoordinateString(country)) {
    return true;
  }
  return false;
}

function normalizeCountryName(rawCountry?: string): string {
  const trimmed = (rawCountry ?? '').trim();
  if (!trimmed || isRawCoordinateString(trimmed)) return '';
  // Clean formal BigDataCloud country suffixes like "Egypt (the)" or "United Arab Emirates (the)"
  return trimmed.replace(/\s*\(the\)$/i, '').trim();
}

export function formatLocationLabel(location: UserLocation): {
  displayFull: string;
  displayCompact: string;
  isRawFallback: boolean;
} {
  const area = (location.area ?? '').trim();
  const city = (location.city ?? '').trim();
  const country = normalizeCountryName(location.country);

  const rawParts: string[] = [];
  const pushUnique = (candidate: string) => {
    if (!candidate || isRawCoordinateString(candidate)) return;
    if (candidate.toLowerCase() === 'gps coordinates') return;
    const norm = candidate.toLowerCase();
    const alreadyExists = rawParts.some(
      (existing) => existing.toLowerCase() === norm
    );
    if (!alreadyExists) {
      rawParts.push(candidate);
    }
  };

  pushUnique(area);
  pushUnique(city);
  pushUnique(country);

  if (rawParts.length === 0) {
    const coordLabel = `${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°`;
    return {
      displayFull: `Current Location (${coordLabel})`,
      displayCompact: 'Current Location',
      isRawFallback: true,
    };
  }

  return {
    displayFull: rawParts.join(', '),
    displayCompact: rawParts.slice(0, 2).join(', '),
    isRawFallback: city.toLowerCase() === 'current location',
  };
}

export function hasMeaningfulLocationChange(
  previous: UserLocation | undefined | null,
  nextLat: number,
  nextLng: number,
  thresholdKm: number = MEANINGFUL_DISTANCE_KM
): boolean {
  if (!previous) return true;
  if (previous.source !== 'gps') return true;
  if (isUnresolvedLocationName(previous.city, previous.country)) return true;
  if (!Number.isFinite(previous.latitude) || !Number.isFinite(previous.longitude)) {
    return true;
  }
  return haversineDistanceKm(previous.latitude, previous.longitude, nextLat, nextLng) >= thresholdKm;
}

export function resolveLocalTimezoneForCoords(
  latitude: number,
  longitude: number,
  candidateTimezone?: string
): string {
  if (candidateTimezone && isValidIanaTimezoneOffline(candidateTimezone)) {
    return candidateTimezone;
  }

  // Check if nearby preset location has an authoritative timezone within 60km
  let closestPreset: { tz: string; dist: number } | null = null;
  for (const preset of PRESET_LOCATIONS) {
    if (!preset.timezone || !isValidIanaTimezoneOffline(preset.timezone)) continue;
    const dist = haversineDistanceKm(latitude, longitude, preset.latitude, preset.longitude);
    if (dist <= 60 && (!closestPreset || dist < closestPreset.dist)) {
      closestPreset = { tz: preset.timezone, dist };
    }
  }
  if (closestPreset) {
    return closestPreset.tz;
  }

  try {
    const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (deviceTz && isValidIanaTimezoneOffline(deviceTz)) {
      return deviceTz;
    }
  } catch {
    // ignore Intl error
  }

  return 'UTC';
}

export async function checkLocationPermission(): Promise<LocationPermissionState> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return 'unsupported';
  }
  if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
      return status.state;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export function watchLocationPermissionChange(
  onChange: (nextState: LocationPermissionState) => void
): () => void {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return () => {};
  }

  let cleanedUp = false;
  let permStatus: PermissionStatus | null = null;
  const handler = () => {
    if (cleanedUp || !permStatus) return;
    if (
      permStatus.state === 'granted' ||
      permStatus.state === 'prompt' ||
      permStatus.state === 'denied'
    ) {
      onChange(permStatus.state);
    }
  };

  void navigator.permissions
    .query({ name: 'geolocation' as PermissionName })
    .then((status) => {
      if (cleanedUp) return;
      permStatus = status;
      status.addEventListener('change', handler);
    })
    .catch(() => {
      // ignore on unsupported browsers
    });

  return () => {
    cleanedUp = true;
    if (permStatus) {
      permStatus.removeEventListener('change', handler);
    }
  };
}

function getPositionPromise(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function getDeviceCoordinates(): Promise<GeolocationAttemptResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Geolocation is not supported by this browser. Select a city manually.',
    };
  }

  if (
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'Automatic GPS requires HTTPS or localhost. Choose a city manually.',
    };
  }

  try {
    // Stage 1: High-accuracy GPS/Wi-Fi lock
    const pos = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 120_000,
    });
    return {
      ok: true,
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      accuracyMeters: Math.round(pos.coords.accuracy || 0),
    };
  } catch (err) {
    const geoErr = err as GeolocationPositionError | undefined;
    if (geoErr?.code === 1) {
      return {
        ok: false,
        reason: 'permission_denied',
        message:
          'Location access is blocked. Enable Location in your browser or device settings, or pick a city manually.',
      };
    }

    // Stage 2: Fallback to coarse network/IP-assisted geolocation if high-accuracy timed out or failed indoors
    try {
      const fallbackPos = await getPositionPromise({
        enableHighAccuracy: false,
        timeout: 8_000,
        maximumAge: 300_000,
      });
      return {
        ok: true,
        latitude: fallbackPos.coords.latitude,
        longitude: fallbackPos.coords.longitude,
        accuracyMeters: Math.round(fallbackPos.coords.accuracy || 0),
      };
    } catch (fallbackErr) {
      const fb = fallbackErr as GeolocationPositionError | undefined;
      if (fb?.code === 1) {
        return {
          ok: false,
          reason: 'permission_denied',
          message:
            'Location permission was denied. Allow location access in browser/device settings or select your city manually.',
        };
      }
      if (fb?.code === 3) {
        return {
          ok: false,
          reason: 'timeout',
          message:
            'GPS signal timed out. Showing last saved location — tap refresh outdoors or select a city manually.',
        };
      }
      return {
        ok: false,
        reason: 'gps_disabled',
        message:
          'Device location is currently unavailable or GPS is disabled. Showing saved location.',
      };
    }
  }
}

interface BigDataCloudResponse {
  locality?: string;
  city?: string;
  principalSubdivision?: string;
  countryName?: string;
  countryCode?: string;
  localityInfo?: {
    administrative?: Array<{ name?: string; order?: number; adminLevel?: number }>;
    informative?: Array<{ name?: string; description?: string }>;
  };
}

interface NominatimResponse {
  address?: {
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    district?: string;
    hamlet?: string;
    residential?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
    country_code?: string;
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Reverse geocoder HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function cleanAreaAndCity(
  rawArea: string | undefined,
  rawCity: string | undefined,
  rawSubdivision: string | undefined,
  rawCountry: string | undefined
): { area?: string; city: string; country: string } {
  const country = normalizeCountryName(rawCountry);
  let city = (rawCity ?? '').trim();
  let area = (rawArea ?? '').trim();
  const subdivision = (rawSubdivision ?? '').trim();

  // Prefer city if available; otherwise promote district/subdivision without duplicating country
  if (!city && subdivision && subdivision.toLowerCase() !== country.toLowerCase()) {
    city = subdivision;
  }
  if (!city && area) {
    city = area;
    area = '';
  }

  // Strip unhelpful "Governorate" / "Province" redundancy if area === city
  if (area && city && area.toLowerCase() === city.toLowerCase()) {
    area = '';
  }

  // Avoid city like "Alexandria Governorate" when subdivision duplicates or stays noisy
  city = city.replace(/\s+Governorate$/i, '').trim();
  area = area.replace(/\s+Governorate$/i, '').trim();

  if (area && city && area.toLowerCase() === city.toLowerCase()) {
    area = '';
  }

  return {
    area: area || undefined,
    city: city || subdivision || 'Current Location',
    country,
  };
}

async function queryBigDataCloud(
  lat: number,
  lng: number,
  lang: AppLanguage
): Promise<Omit<StoredGeocodeEntry, 'resolvedAt'> | null> {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
    lat.toFixed(5)
  )}&longitude=${encodeURIComponent(lng.toFixed(5))}&localityLanguage=${encodeURIComponent(lang)}`;

  const data = await fetchJsonWithTimeout<BigDataCloudResponse>(url, 6000);
  const cleaned = cleanAreaAndCity(
    data.locality,
    data.city,
    data.principalSubdivision,
    data.countryName
  );
  if (cleaned.city === 'Current Location' && !cleaned.country) {
    return null;
  }

  const tzInfo = data.localityInfo?.informative?.find(
    (item) =>
      item.description?.toLowerCase().includes('time zone') &&
      item.name &&
      isValidIanaTimezoneOffline(item.name)
  );

  return {
    area: cleaned.area,
    city: cleaned.city,
    country: cleaned.country,
    countryCode: data.countryCode?.trim().toUpperCase() || undefined,
    timezone: tzInfo?.name,
    provider: 'bigdatacloud',
  };
}

async function queryNominatim(
  lat: number,
  lng: number,
  lang: AppLanguage
): Promise<Omit<StoredGeocodeEntry, 'resolvedAt'> | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat.toFixed(5)
  )}&lon=${encodeURIComponent(lng.toFixed(5))}&zoom=16&addressdetails=1&accept-language=${encodeURIComponent(
    lang
  )}`;

  const data = await fetchJsonWithTimeout<NominatimResponse>(url, 6000);
  const addr = data.address;
  if (!addr) return null;

  const rawArea =
    addr.neighbourhood ||
    addr.quarter ||
    addr.suburb ||
    addr.residential ||
    addr.city_district ||
    addr.district ||
    addr.hamlet;

  const rawCity =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.county ||
    addr.state_district;

  const cleaned = cleanAreaAndCity(rawArea, rawCity, addr.state, addr.country);
  if (cleaned.city === 'Current Location' && !cleaned.country) {
    return null;
  }

  return {
    area: cleaned.area,
    city: cleaned.city,
    country: cleaned.country,
    countryCode: addr.country_code?.trim().toUpperCase() || undefined,
    provider: 'nominatim',
  };
}

function findNearbyPresetCity(
  lat: number,
  lng: number,
  maxKm = 35
): { city: string; country: string; timezone?: string } | null {
  let best: { city: string; country: string; timezone?: string; dist: number } | null = null;
  for (const preset of PRESET_LOCATIONS) {
    const dist = haversineDistanceKm(lat, lng, preset.latitude, preset.longitude);
    if (dist <= maxKm && (!best || dist < best.dist)) {
      best = {
        city: preset.city,
        country: preset.country,
        timezone: preset.timezone,
        dist,
      };
    }
  }
  return best ? { city: best.city, country: best.country, timezone: best.timezone } : null;
}

async function persistGeocodeCacheEntry(
  cacheKey: string,
  entry: StoredGeocodeEntry
): Promise<void> {
  const existing = (await offlineDb.getGeocodeCache()) ?? {};
  const next: Record<string, StoredGeocodeEntry> = {
    ...existing,
    [cacheKey]: entry,
  };
  const keys = Object.keys(next);
  if (keys.length > GEOCODE_MAX_CACHE_ENTRIES) {
    keys.sort((a, b) => (next[b]?.resolvedAt ?? 0) - (next[a]?.resolvedAt ?? 0));
    const trimmed: Record<string, StoredGeocodeEntry> = {};
    for (const k of keys.slice(0, GEOCODE_MAX_CACHE_ENTRIES)) {
      trimmed[k] = next[k];
    }
    await offlineDb.saveGeocodeCache(trimmed);
    return;
  }
  await offlineDb.saveGeocodeCache(next);
}

export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number,
  language: AppLanguage = 'en',
  fallbackLocation?: UserLocation | null,
  isOnline = true
): Promise<ReverseGeocodeResult> {
  const gridKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}:${language}`;

  // 1. Check fresh local cache first (zero external API traffic)
  const cache = (await offlineDb.getGeocodeCache()) ?? {};
  const cachedExact = cache[gridKey];
  if (cachedExact && Date.now() - cachedExact.resolvedAt < GEOCODE_CACHE_TTL_MS) {
    return {
      area: cachedExact.area,
      city: cachedExact.city,
      country: cachedExact.country,
      countryCode: cachedExact.countryCode,
      timezone: cachedExact.timezone,
      resolved: true,
      fromCache: true,
      outdated: false,
      provider: 'cache',
    };
  }

  // Deduplicate concurrent identical requests
  const existingFlight = inFlightGeocodeRequests.get(gridKey);
  if (existingFlight) {
    return existingFlight;
  }

  const task = (async (): Promise<ReverseGeocodeResult> => {
    // 2. Try free online reverse-geocoding APIs with rate-limit protection
    const now = Date.now();
    const rateLimited = now - lastExternalGeocodeAttemptMs < GEOCODE_MIN_REQUEST_INTERVAL_MS;

    if (isOnline && !rateLimited) {
      lastExternalGeocodeAttemptMs = now;
      try {
        const bdc = await queryBigDataCloud(latitude, longitude, language);
        if (bdc) {
          // If BigDataCloud only returned a broad city with no neighborhood, check Nominatim once for neighborhood precision
          let enriched = bdc;
          if (!bdc.area) {
            try {
              const nom = await queryNominatim(latitude, longitude, language);
              if (nom) {
                enriched = {
                  ...bdc,
                  area: nom.area ?? bdc.area,
                  city: nom.city !== 'Current Location' ? nom.city : bdc.city,
                  country: nom.country || bdc.country,
                  countryCode: bdc.countryCode || nom.countryCode,
                };
              }
            } catch {
              // BigDataCloud already succeeded; ignore Nominatim enrichment error
            }
          }

          await persistGeocodeCacheEntry(gridKey, {
            ...enriched,
            resolvedAt: Date.now(),
          });

          return {
            area: enriched.area,
            city: enriched.city,
            country: enriched.country,
            countryCode: enriched.countryCode,
            timezone: enriched.timezone,
            resolved: true,
            fromCache: false,
            outdated: false,
            provider: enriched.provider,
          };
        }
      } catch {
        // Fallback to Nominatim directly
      }

      try {
        const nom = await queryNominatim(latitude, longitude, language);
        if (nom) {
          await persistGeocodeCacheEntry(gridKey, {
            ...nom,
            resolvedAt: Date.now(),
          });
          return {
            area: nom.area,
            city: nom.city,
            country: nom.country,
            countryCode: nom.countryCode,
            resolved: true,
            fromCache: false,
            outdated: false,
            provider: 'nominatim',
          };
        }
      } catch {
        // Both online providers unavailable -> fall through to offline/cached fallbacks
      }
    }

    // 3. Fallback A: Stale exact cache or nearby cached grid (< 5km)
    if (cachedExact) {
      return {
        area: cachedExact.area,
        city: cachedExact.city,
        country: cachedExact.country,
        countryCode: cachedExact.countryCode,
        timezone: cachedExact.timezone,
        resolved: true,
        fromCache: true,
        outdated: true,
        provider: 'cache',
      };
    }

    let nearestCache: { entry: StoredGeocodeEntry; dist: number } | null = null;
    for (const [k, entry] of Object.entries(cache)) {
      const [coordsPart] = k.split(':');
      const [cLatStr, cLngStr] = (coordsPart ?? '').split(',');
      const cLat = Number(cLatStr);
      const cLng = Number(cLngStr);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
      const dist = haversineDistanceKm(latitude, longitude, cLat, cLng);
      if (dist <= 5 && (!nearestCache || dist < nearestCache.dist)) {
        nearestCache = { entry, dist };
      }
    }
    if (nearestCache) {
      return {
        area: nearestCache.entry.area,
        city: nearestCache.entry.city,
        country: nearestCache.entry.country,
        countryCode: nearestCache.entry.countryCode,
        timezone: nearestCache.entry.timezone,
        resolved: true,
        fromCache: true,
        outdated: true,
        provider: 'cache',
      };
    }

    // 4. Fallback B: Existing resolved location within 15km
    if (
      fallbackLocation &&
      !isUnresolvedLocationName(fallbackLocation.city, fallbackLocation.country) &&
      haversineDistanceKm(
        latitude,
        longitude,
        fallbackLocation.latitude,
        fallbackLocation.longitude
      ) <= 15
    ) {
      return {
        area: fallbackLocation.area,
        city: fallbackLocation.city,
        country: normalizeCountryName(fallbackLocation.country),
        countryCode: fallbackLocation.countryCode,
        timezone: fallbackLocation.timezone,
        resolved: true,
        fromCache: true,
        outdated: false,
        provider: 'fallback',
      };
    }

    // 5. Fallback C: Known major city preset within 35km
    const nearbyPreset = findNearbyPresetCity(latitude, longitude, 35);
    if (nearbyPreset) {
      return {
        city: nearbyPreset.city,
        country: nearbyPreset.country,
        timezone: nearbyPreset.timezone,
        resolved: true,
        fromCache: false,
        outdated: false,
        provider: 'nearby_preset',
      };
    }

    // 6. Honest unresolved state (never invent a fake neighborhood)
    return {
      city: 'Current Location',
      country: '',
      resolved: false,
      fromCache: false,
      outdated: true,
      provider: 'fallback',
    };
  })();

  inFlightGeocodeRequests.set(gridKey, task);
  try {
    return await task;
  } finally {
    inFlightGeocodeRequests.delete(gridKey);
  }
}

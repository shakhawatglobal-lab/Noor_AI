import type { AppLanguage } from '../types/noor';
import { haversineDistanceKm } from './locationService';

export const DEFAULT_SEARCH_RADIUS_METERS = 10_000;
export const RADIUS_OPTIONS_METERS = [10_000, 20_000, 30_000] as const;

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
] as const;

const OVERPASS_TIMEOUT_MS = 12_000;
const CACHE_STORAGE_KEY = 'qalb_osm_mosques_cache_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_ENTRIES = 12;
const MAX_OVERPASS_RESULTS = 100;

export interface NearbyMosqueItem {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  openingHours: string | null;
  osmUrl: string;
  sourceType: 'node' | 'way' | 'relation';
}

export type OverpassErrorKind = 'rate_limit' | 'timeout' | 'network' | 'invalid_response';

export class MosqueSearchError extends Error {
  kind: OverpassErrorKind;
  constructor(kind: OverpassErrorKind, message: string) {
    super(message);
    this.name = 'MosqueSearchError';
    this.kind = kind;
  }
}

interface OverpassElement {
  type?: 'node' | 'way' | 'relation';
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string | undefined>;
}

interface CacheEntry {
  timestamp: number;
  items: NearbyMosqueItem[];
}

const memoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<NearbyMosqueItem[]>>();

export function formatDistance(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '';
  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10);
    return `${meters} m`;
  }
  return `${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km`;
}

/** Build an external Google Maps directions URL (requires zero Google Maps API keys). */
export function getGoogleMapsDirectionsUrl(
  mosque: NearbyMosqueItem,
  origin?: { latitude: number; longitude: number } | null
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${mosque.latitude},${mosque.longitude}`,
    travelmode: 'driving',
  });
  if (
    origin &&
    Number.isFinite(origin.latitude) &&
    Number.isFinite(origin.longitude)
  ) {
    params.set('origin', `${origin.latitude},${origin.longitude}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Build an external Google Maps turn-by-turn navigation URL (requires zero Google Maps API keys). */
export function getGoogleMapsNavigationUrl(mosque: NearbyMosqueItem): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${mosque.latitude},${mosque.longitude}`,
    travelmode: 'driving',
    dir_action: 'navigate',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Build a direct OpenStreetMap pin URL for viewing the mosque externally. */
export function getOpenStreetMapUrl(mosque: NearbyMosqueItem): string {
  return mosque.osmUrl;
}

function buildCacheKey(
  lat: number,
  lng: number,
  radiusMeters: number,
  language: AppLanguage
): string {
  // ~1 km grid avoids spamming public Overpass endpoints on tiny GPS jitter
  return `${lat.toFixed(2)},${lng.toFixed(2)}:${radiusMeters}:${language}`;
}

function readPersistedCache(): Record<string, CacheEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePersistedCache(cache: Record<string, CacheEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Object.entries(cache)
      .sort((a, b) => b[1].timestamp - a[1].timestamp)
      .slice(0, MAX_CACHE_ENTRIES);
    window.localStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function getCachedMosques(key: string): NearbyMosqueItem[] | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && now - mem.timestamp < CACHE_TTL_MS) {
    return mem.items;
  }

  const persisted = readPersistedCache();
  const entry = persisted[key];
  if (entry && now - entry.timestamp < CACHE_TTL_MS && Array.isArray(entry.items)) {
    memoryCache.set(key, entry);
    return entry.items;
  }
  return null;
}

function setCachedMosques(key: string, items: NearbyMosqueItem[]): void {
  const entry: CacheEntry = { timestamp: Date.now(), items };
  memoryCache.set(key, entry);
  const persisted = readPersistedCache();
  persisted[key] = entry;
  writePersistedCache(persisted);
}

function pickMosqueName(
  tags: Record<string, string | undefined>,
  language: AppLanguage
): string {
  const candidates = [
    tags[`name:${language}`],
    tags.name,
    tags['name:en'],
    tags.official_name,
    tags.short_name,
    tags.alt_name,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return 'Mosque';
}

function buildOsmAddress(tags: Record<string, string | undefined>): string {
  if (tags['addr:full'] && tags['addr:full'].trim().length > 0) {
    return tags['addr:full'].trim();
  }

  const streetParts = [tags['addr:housenumber'], tags['addr:street']]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);
  const streetLine = streetParts.join(' ');

  const areaParts = [
    streetLine,
    tags['addr:neighbourhood'],
    tags['addr:suburb'],
    tags['addr:quarter'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:state'],
    tags['addr:postcode'],
  ]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean);

  // Deduplicate adjacent/repeated segments
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of areaParts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
  }
  return unique.join(', ');
}

function normalizeNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\u0980-\u09FF]+/g, ' ').trim();
}

export function dedupeAndSortMosques(items: NearbyMosqueItem[]): NearbyMosqueItem[] {
  const byId = new Map<string, NearbyMosqueItem>();
  for (const item of items) {
    if (!item.id) continue;
    const prev = byId.get(item.id);
    if (!prev || item.distanceKm < prev.distanceKm) {
      byId.set(item.id, item);
    }
  }

  const sorted = Array.from(byId.values()).sort((a, b) => a.distanceKm - b.distanceKm);

  // Collapse duplicate OSM node+way entries for the same mosque within 50 m
  const deduped: NearbyMosqueItem[] = [];
  for (const candidate of sorted) {
    const candidateName = normalizeNameKey(candidate.name);
    const duplicateIdx = deduped.findIndex((existing) => {
      const distKm = haversineDistanceKm(
        existing.latitude,
        existing.longitude,
        candidate.latitude,
        candidate.longitude
      );
      if (distKm > 0.05) return false;
      const existingName = normalizeNameKey(existing.name);
      return (
        existingName === candidateName ||
        existingName === 'mosque' ||
        candidateName === 'mosque'
      );
    });

    if (duplicateIdx === -1) {
      deduped.push(candidate);
      continue;
    }

    // Prefer the richer entry (specific name + address + hours)
    const existing = deduped[duplicateIdx];
    const score = (m: NearbyMosqueItem) =>
      (normalizeNameKey(m.name) !== 'mosque' ? 4 : 0) +
      (m.address ? 2 : 0) +
      (m.openingHours ? 1 : 0);
    if (score(candidate) > score(existing)) {
      deduped[duplicateIdx] = candidate;
    }
  }

  return deduped.sort((a, b) => a.distanceKm - b.distanceKm);
}

function parseOverpassElements(
  elements: OverpassElement[],
  originLat: number,
  originLng: number,
  radiusMeters: number,
  language: AppLanguage
): NearbyMosqueItem[] {
  const maxKm = radiusMeters / 1000 + 0.1;
  const items: NearbyMosqueItem[] = [];

  for (const el of elements) {
    if (!el || !el.type || typeof el.id !== 'number') continue;
    const tags = el.tags ?? {};
    const lat = el.type === 'node' ? el.lat : el.center?.lat ?? el.lat;
    const lon = el.type === 'node' ? el.lon : el.center?.lon ?? el.lon;
    if (
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    ) {
      continue;
    }

    const distanceKm = haversineDistanceKm(originLat, originLng, lat, lon);
    if (distanceKm > maxKm) continue;

    const id = `${el.type}/${el.id}`;
    const name = pickMosqueName(tags, language);
    const address = buildOsmAddress(tags);
    const openingHours =
      typeof tags.opening_hours === 'string' && tags.opening_hours.trim().length > 0
        ? tags.opening_hours.trim()
        : null;

    items.push({
      id,
      name,
      address,
      latitude: lat,
      longitude: lon,
      distanceKm,
      openingHours,
      osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      sourceType: el.type,
    });
  }

  return dedupeAndSortMosques(items);
}

function buildOverpassQuery(
  lat: number,
  lng: number,
  radiusMeters: number
): string {
  const safeRadius = Math.max(500, Math.min(35_000, Math.round(radiusMeters)));
  const rLat = lat.toFixed(6);
  const rLng = lng.toFixed(6);
  return `[out:json][timeout:12];
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${safeRadius},${rLat},${rLng});
  nwr["building"="mosque"](around:${safeRadius},${rLat},${rLng});
);
out center tags ${MAX_OVERPASS_RESULTS};`;
}

async function fetchFromOverpassEndpoint(
  endpoint: string,
  query: string,
  outerSignal?: AbortSignal
): Promise<OverpassElement[]> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, OVERPASS_TIMEOUT_MS);

  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      window.clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new MosqueSearchError(
        'rate_limit',
        'OpenStreetMap search server is temporarily busy. Please wait a moment and retry.'
      );
    }
    if (response.status === 504 || response.status === 408) {
      throw new MosqueSearchError(
        'timeout',
        'The mosque search timed out. Please try again.'
      );
    }
    if (!response.ok) {
      throw new MosqueSearchError(
        'network',
        `Unable to reach OpenStreetMap service (HTTP ${response.status}).`
      );
    }

    const payload = (await response.json()) as { elements?: unknown };
    if (!payload || !Array.isArray(payload.elements)) {
      throw new MosqueSearchError(
        'invalid_response',
        'Received an unexpected response from OpenStreetMap.'
      );
    }
    return payload.elements as OverpassElement[];
  } catch (err) {
    if (err instanceof MosqueSearchError) {
      throw err;
    }
    if (timedOut) {
      throw new MosqueSearchError(
        'timeout',
        'The mosque search timed out. Please retry.'
      );
    }
    if ((err as { name?: string })?.name === 'AbortError') {
      throw err;
    }
    throw new MosqueSearchError(
      'network',
      'Network error while loading nearby mosques. Check your connection and retry.'
    );
  } finally {
    window.clearTimeout(timer);
    if (outerSignal) {
      outerSignal.removeEventListener('abort', onOuterAbort);
    }
  }
}

export async function searchNearbyMosquesOverpass(params: {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  language: AppLanguage;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<{ items: NearbyMosqueItem[]; fromCache: boolean }> {
  const {
    latitude,
    longitude,
    radiusMeters,
    language,
    forceRefresh = false,
    signal,
  } = params;

  const cacheKey = buildCacheKey(latitude, longitude, radiusMeters, language);

  if (!forceRefresh) {
    const cached = getCachedMosques(cacheKey);
    if (cached) {
      // Recompute exact distances from live origin so meter labels stay precise
      const recomputed = cached
        .map((m) => ({
          ...m,
          distanceKm: haversineDistanceKm(latitude, longitude, m.latitude, m.longitude),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm);
      return { items: recomputed, fromCache: true };
    }
  }

  const existingPromise = inFlightRequests.get(cacheKey);
  if (existingPromise) {
    const items = await existingPromise;
    return { items, fromCache: false };
  }

  const query = buildOverpassQuery(latitude, longitude, radiusMeters);

  const runSearch = async (): Promise<NearbyMosqueItem[]> => {
    let lastError: MosqueSearchError | null = null;

    for (const endpoint of OVERPASS_ENDPOINTS) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      try {
        const elements = await fetchFromOverpassEndpoint(endpoint, query, signal);
        const parsed = parseOverpassElements(
          elements,
          latitude,
          longitude,
          radiusMeters,
          language
        );
        setCachedMosques(cacheKey, parsed);
        return parsed;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          throw err;
        }
        lastError =
          err instanceof MosqueSearchError
            ? err
            : new MosqueSearchError(
                'network',
                'Unable to load nearby mosques right now. Please try again.'
              );
      }
    }

    throw (
      lastError ??
      new MosqueSearchError(
        'network',
        'All OpenStreetMap search endpoints are temporarily unavailable. Please retry.'
      )
    );
  };

  const promise = runSearch().finally(() => {
    inFlightRequests.delete(cacheKey);
  });
  inFlightRequests.set(cacheKey, promise);

  const items = await promise;
  return { items, fromCache: false };
}

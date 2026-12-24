import type { AppLanguage } from '../types/noor';
import { haversineDistanceKm } from './locationService';

export const DEFAULT_SEARCH_RADIUS_METERS = 10_000;
export const RADIUS_OPTIONS_METERS = [10_000, 20_000, 30_000] as const;

export type MosqueOpenStatus =
  | 'open'
  | 'closed'
  | 'temporarily_closed'
  | 'permanently_closed'
  | null;

export interface NearbyMosqueItem {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  rating: number | null;
  userRatingCount: number | null;
  openStatus: MosqueOpenStatus;
  todayHoursText: string | null;
  googleMapsUri: string | null;
}

export function formatDistance(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '';
  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10);
    return `${meters} m`;
  }
  return `${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km`;
}

export function mapAppLanguageToMapsLocale(lang: AppLanguage): string {
  if (lang === 'bn') return 'bn';
  if (lang === 'ar') return 'ar';
  return 'en';
}

export function isGmpQuotaError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as {
    status?: string | number;
    code?: string | number;
    message?: string;
    name?: string;
  };
  const statusStr = String(errObj.status ?? errObj.code ?? '').toUpperCase();
  const message = String(errObj.message ?? error ?? '');
  return (
    statusStr === 'RESOURCE_EXHAUSTED' ||
    statusStr === 'OVER_QUERY_LIMIT' ||
    statusStr === '429' ||
    errObj.code === 429 ||
    /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError|\b429\b/i.test(
      message
    )
  );
}

export function notifyGmpQuotaIfExceeded(error: unknown): boolean {
  if (isGmpQuotaError(error)) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    return true;
  }
  return false;
}

function isSafeHttpUrl(raw?: string | null): raw is string {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getGoogleMapsPlaceUrl(mosque: NearbyMosqueItem): string {
  if (isSafeHttpUrl(mosque.googleMapsUri)) {
    return mosque.googleMapsUri;
  }
  const params = new URLSearchParams({
    api: '1',
    query: `${mosque.latitude},${mosque.longitude}`,
  });
  if (mosque.id) {
    params.set('query_place_id', mosque.id);
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function getGoogleMapsDirectionsUrl(
  mosque: NearbyMosqueItem,
  origin?: { latitude: number; longitude: number } | null
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${mosque.latitude},${mosque.longitude}`,
    travelmode: 'driving',
  });
  if (mosque.id) {
    params.set('destination_place_id', mosque.id);
  }
  if (
    origin &&
    Number.isFinite(origin.latitude) &&
    Number.isFinite(origin.longitude)
  ) {
    params.set('origin', `${origin.latitude},${origin.longitude}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function getGoogleMapsNavigationUrl(mosque: NearbyMosqueItem): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${mosque.latitude},${mosque.longitude}`,
    travelmode: 'driving',
    dir_action: 'navigate',
  });
  if (mosque.id) {
    params.set('destination_place_id', mosque.id);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

const WEEK_MINUTES = 7 * 24 * 60;

export function resolvePlaceOpenStatus(
  businessStatus: string | null | undefined,
  openingHours: google.maps.places.OpeningHours | null | undefined,
  utcOffsetMinutes: number | null | undefined,
  nowMs: number = Date.now()
): MosqueOpenStatus {
  if (businessStatus === 'CLOSED_PERMANENTLY') return 'permanently_closed';
  if (businessStatus === 'CLOSED_TEMPORARILY') return 'temporarily_closed';

  const periods = openingHours?.periods;
  if (!periods || periods.length === 0) {
    return null;
  }

  // Open 24/7 representation in Google Places OpeningHours
  if (
    periods.length === 1 &&
    periods[0].open &&
    !periods[0].close &&
    periods[0].open.day === 0 &&
    periods[0].open.hour === 0 &&
    periods[0].open.minute === 0
  ) {
    return 'open';
  }

  // Require explicit place UTC offset to evaluate live status accurately across timezones
  if (typeof utcOffsetMinutes !== 'number' || !Number.isFinite(utcOffsetMinutes)) {
    return null;
  }

  const placeLocal = new Date(nowMs + utcOffsetMinutes * 60_000);
  const currentWeekMin =
    placeLocal.getUTCDay() * 1440 +
    placeLocal.getUTCHours() * 60 +
    placeLocal.getUTCMinutes();

  for (const period of periods) {
    const open = period.open;
    const close = period.close;
    if (!open || !close) continue;

    const startMin = open.day * 1440 + open.hour * 60 + open.minute;
    let endMin = close.day * 1440 + close.hour * 60 + close.minute;
    if (endMin <= startMin) {
      endMin += WEEK_MINUTES;
    }

    const candidateNow =
      currentWeekMin < startMin ? currentWeekMin + WEEK_MINUTES : currentWeekMin;
    if (candidateNow >= startMin && candidateNow < endMin) {
      return 'open';
    }
  }

  return 'closed';
}

function extractTodayHoursLine(
  openingHours: google.maps.places.OpeningHours | null | undefined,
  utcOffsetMinutes: number | null | undefined
): string | null {
  const descriptions = openingHours?.weekdayDescriptions;
  if (!descriptions || descriptions.length === 0) return null;
  if (typeof utcOffsetMinutes !== 'number' || !Number.isFinite(utcOffsetMinutes)) {
    return null;
  }
  const placeLocal = new Date(Date.now() + utcOffsetMinutes * 60_000);
  const jsDay = placeLocal.getUTCDay(); // 0 = Sunday
  // Google Places weekdayDescriptions are typically ordered Monday..Sunday
  const mondayFirstIdx = (jsDay + 6) % 7;
  const line = descriptions[mondayFirstIdx];
  return typeof line === 'string' && line.trim().length > 0 ? line.trim() : null;
}

export function dedupeAndSortMosques(items: NearbyMosqueItem[]): NearbyMosqueItem[] {
  const byId: Record<string, NearbyMosqueItem> = {};
  for (const item of items) {
    if (!item.id) continue;
    const existing = byId[item.id];
    if (!existing || item.distanceKm < existing.distanceKm) {
      byId[item.id] = item;
    }
  }
  return Object.values(byId).sort((a, b) => a.distanceKm - b.distanceKm);
}

export function mapPlacesToNearbyMosques(
  places: google.maps.places.Place[],
  originLat: number,
  originLng: number,
  radiusMeters: number
): NearbyMosqueItem[] {
  const maxKm = radiusMeters / 1000 + 0.1;
  const mapped: NearbyMosqueItem[] = [];

  for (const place of places) {
    const id = place.id?.trim();
    const loc = place.location;
    if (!id || !loc) continue;

    const latitude = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
    const longitude = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const distanceKm = haversineDistanceKm(originLat, originLng, latitude, longitude);
    if (distanceKm > maxKm) continue;

    const name = place.displayName?.trim();
    if (!name) continue;

    const openingHours = place.currentOpeningHours ?? place.regularOpeningHours ?? null;
    const utcOffsetMinutes =
      typeof place.utcOffsetMinutes === 'number' ? place.utcOffsetMinutes : null;

    mapped.push({
      id,
      name,
      address: place.formattedAddress?.trim() || '',
      latitude,
      longitude,
      distanceKm,
      rating:
        typeof place.rating === 'number' && Number.isFinite(place.rating)
          ? place.rating
          : null,
      userRatingCount:
        typeof place.userRatingCount === 'number' &&
        Number.isFinite(place.userRatingCount)
          ? place.userRatingCount
          : null,
      openStatus: resolvePlaceOpenStatus(
        place.businessStatus,
        openingHours,
        utcOffsetMinutes
      ),
      todayHoursText: extractTodayHoursLine(openingHours, utcOffsetMinutes),
      googleMapsUri: isSafeHttpUrl(place.googleMapsURI) ? place.googleMapsURI : null,
    });
  }

  return dedupeAndSortMosques(mapped);
}

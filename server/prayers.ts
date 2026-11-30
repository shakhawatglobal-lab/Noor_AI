import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  Qibla,
} from 'adhan';
import { PRESET_LOCATIONS } from '../src/data/islamicEvents.ts';
import type {
  CalculationMethodId,
  MadhabId,
  PrayerTimeEntry,
  PrayerTimesResponse,
  UserLocation,
} from '../src/types/noor.ts';

export function validateCoordinates(location: UserLocation): {
  latitude: number;
  longitude: number;
} {
  const lat = Number(location?.latitude);
  const lng = Number(location?.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Latitude and longitude must be valid finite numbers.');
  }
  if (lat < -90 || lat > 90) {
    if (Math.abs(lat) <= 180 && Math.abs(lng) <= 90) {
      throw new Error(
        `Invalid latitude (${lat}). Latitude must be between -90° and 90° (coordinates appear swapped).`
      );
    }
    throw new Error('Latitude must be between -90° and 90°.');
  }
  if (lng < -180 || lng > 180) {
    throw new Error('Longitude must be between -180° and 180°.');
  }
  return { latitude: lat, longitude: lng };
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function resolveLocationTimezone(location: UserLocation): string {
  if (location.timezone && isValidIanaTimezone(location.timezone)) {
    return location.timezone;
  }
  const byCoord = PRESET_LOCATIONS.find(
    (p) =>
      Math.abs(p.latitude - location.latitude) < 0.05 &&
      Math.abs(p.longitude - location.longitude) < 0.05
  );
  if (byCoord?.timezone && isValidIanaTimezone(byCoord.timezone)) {
    return byCoord.timezone;
  }
  const byCity = PRESET_LOCATIONS.find(
    (p) => p.city.toLowerCase() === String(location.city ?? '').trim().toLowerCase()
  );
  if (byCity?.timezone && isValidIanaTimezone(byCity.timezone)) {
    return byCity.timezone;
  }
  return 'UTC';
}

function getCalendarDateInTimezone(
  instant: Date,
  timeZone: string
): { year: number; month: number; day: number; isoDate: string; formattedDate: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? instant.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? instant.getUTCMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? instant.getUTCDate());
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(instant);

  return { year, month, day, isoDate, formattedDate };
}

function resolveMethod(id: CalculationMethodId) {
  switch (id) {
    case 'MuslimWorldLeague':
      return CalculationMethod.MuslimWorldLeague();
    case 'NorthAmerica':
      return CalculationMethod.NorthAmerica();
    case 'Egyptian':
      return CalculationMethod.Egyptian();
    case 'UmmAlQura':
      return CalculationMethod.UmmAlQura();
    case 'Karachi':
      return CalculationMethod.Karachi();
    case 'Dubai':
      return CalculationMethod.Dubai();
    case 'Singapore':
      return CalculationMethod.Singapore();
    case 'Tehran':
      return CalculationMethod.Tehran();
    case 'Turkey':
      return CalculationMethod.Turkey();
    case 'MoonsightingCommittee':
      return CalculationMethod.MoonsightingCommittee();
    case 'Kuwait':
      return CalculationMethod.Kuwait();
    case 'Qatar':
      return CalculationMethod.Qatar();
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
}

function formatClockInTimezone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function calculateQiblaBearing(latitude: number, longitude: number): number {
  const { latitude: lat, longitude: lng } = validateCoordinates({
    city: '',
    country: '',
    latitude,
    longitude,
  });
  const bearing = Qibla(new Coordinates(lat, lng));
  const normalized = ((bearing % 360) + 360) % 360;
  return Number(normalized.toFixed(1));
}

export function calculatePrayerTimes(params: {
  location: UserLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  date?: Date;
}): PrayerTimesResponse {
  const now = params.date ?? new Date();
  if (Number.isNaN(now.getTime())) {
    throw new Error('Invalid date provided for prayer calculation.');
  }

  const { latitude, longitude } = validateCoordinates(params.location);
  const timezone = resolveLocationTimezone(params.location);
  const locCal = getCalendarDateInTimezone(now, timezone);

  // Construct noon local-calendar Date so Adhan reads exact year/month/day in the location's timezone
  const adhanDate = new Date(locCal.year, locCal.month - 1, locCal.day, 12, 0, 0);
  const coordinates = new Coordinates(latitude, longitude);
  const calcParams = resolveMethod(params.method);
  calcParams.madhab = params.madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const highLatRule = HighLatitudeRule.recommended(coordinates);
  calcParams.highLatitudeRule = highLatRule;

  const times = new PrayerTimes(coordinates, adhanDate, calcParams);
  const qiblaDirection = calculateQiblaBearing(latitude, longitude);

  const sunriseEntry: PrayerTimeEntry = {
    key: 'sunrise',
    name: 'Sunrise (Shuruq)',
    nameArabic: 'الشروق',
    nameBengali: 'সূর্যোদয়',
    timeIso: times.sunrise.toISOString(),
    formattedTime: formatClockInTimezone(times.sunrise, timezone),
    isNext: false,
  };

  // Only the 5 obligatory prayers belong to the prayer schedule & next-prayer selection
  const obligatoryBase: Array<Omit<PrayerTimeEntry, 'isNext'>> = [
    {
      key: 'fajr',
      name: 'Fajr',
      nameArabic: 'الفجر',
      nameBengali: 'ফজর',
      timeIso: times.fajr.toISOString(),
      formattedTime: formatClockInTimezone(times.fajr, timezone),
    },
    {
      key: 'dhuhr',
      name: 'Dhuhr',
      nameArabic: 'الظهر',
      nameBengali: 'যোহর',
      timeIso: times.dhuhr.toISOString(),
      formattedTime: formatClockInTimezone(times.dhuhr, timezone),
    },
    {
      key: 'asr',
      name: 'Asr',
      nameArabic: 'العصر',
      nameBengali: 'আসর',
      timeIso: times.asr.toISOString(),
      formattedTime: formatClockInTimezone(times.asr, timezone),
    },
    {
      key: 'maghrib',
      name: 'Maghrib',
      nameArabic: 'المغرب',
      nameBengali: 'মাগরিব',
      timeIso: times.maghrib.toISOString(),
      formattedTime: formatClockInTimezone(times.maghrib, timezone),
    },
    {
      key: 'isha',
      name: 'Isha',
      nameArabic: 'العشاء',
      nameBengali: 'ইশা',
      timeIso: times.isha.toISOString(),
      formattedTime: formatClockInTimezone(times.isha, timezone),
    },
  ];

  // Determine current window status (explicitly distinguishing Sunrise end of Fajr)
  let currentPrayerStatus: string;
  const nowMs = now.getTime();
  if (nowMs < times.fajr.getTime()) {
    currentPrayerStatus = 'Pre-Fajr (Night / Tahajjud)';
  } else if (nowMs < times.sunrise.getTime()) {
    currentPrayerStatus = `Fajr window active (ends at Sunrise · ${sunriseEntry.formattedTime})`;
  } else if (nowMs < times.dhuhr.getTime()) {
    currentPrayerStatus = 'Post-Sunrise (Duha window · before Dhuhr)';
  } else if (nowMs < times.asr.getTime()) {
    currentPrayerStatus = 'Dhuhr window active';
  } else if (nowMs < times.maghrib.getTime()) {
    currentPrayerStatus = 'Asr window active';
  } else if (nowMs < times.isha.getTime()) {
    currentPrayerStatus = 'Maghrib window active';
  } else {
    currentPrayerStatus = 'Isha window active';
  }

  // Next obligatory prayer (never Sunrise; rolls over to tomorrow's Fajr after Isha)
  let nextPrayer: PrayerTimeEntry | null = null;
  let nextKey: PrayerTimeEntry['key'] = 'fajr';

  if (nowMs < times.fajr.getTime()) {
    nextKey = 'fajr';
  } else if (nowMs < times.dhuhr.getTime()) {
    nextKey = 'dhuhr';
  } else if (nowMs < times.asr.getTime()) {
    nextKey = 'asr';
  } else if (nowMs < times.maghrib.getTime()) {
    nextKey = 'maghrib';
  } else if (nowMs < times.isha.getTime()) {
    nextKey = 'isha';
  } else {
    const tomorrowAdhanDate = new Date(locCal.year, locCal.month - 1, locCal.day + 1, 12, 0, 0);
    const tomorrowTimes = new PrayerTimes(coordinates, tomorrowAdhanDate, calcParams);
    nextKey = 'fajr';
    nextPrayer = {
      key: 'fajr',
      name: 'Fajr',
      nameArabic: 'الفجر',
      nameBengali: 'ফজর',
      timeIso: tomorrowTimes.fajr.toISOString(),
      formattedTime: formatClockInTimezone(tomorrowTimes.fajr, timezone),
      isNext: true,
    };
  }

  const prayers: PrayerTimeEntry[] = obligatoryBase.map((entry) => ({
    ...entry,
    isNext: entry.key === nextKey && nowMs < times.isha.getTime(),
  }));

  if (!nextPrayer) {
    const matched = prayers.find((p) => p.key === nextKey) ?? prayers[0];
    nextPrayer = { ...matched, isNext: true };
  }

  return {
    dateIso: now.toISOString(),
    locationDate: locCal.isoDate,
    locationDateFormatted: locCal.formattedDate,
    timezone,
    location: {
      ...params.location,
      latitude,
      longitude,
      timezone,
    },
    method: params.method,
    madhab: params.madhab,
    highLatitudeRule: highLatRule,
    qiblaDirection,
    currentPrayerStatus,
    nextPrayer,
    sunrise: sunriseEntry,
    prayers,
  };
}

import type { UserLocation } from '../types/noor';
import { dateKeyToUtcNoon, shiftDateKey } from '../utils/lunarPhase';

export interface HijriDateInfo {
  day: number;
  month: number;
  monthName: string;
  monthNameArabic: string;
  monthNameBengali: string;
  year: number;
  formatted: string;
  formattedArabic: string;
  formattedBengali: string;
  adjustmentApplied: -1 | 0 | 1;
}

export interface HijriMonthMeta {
  number: number;
  nameEn: string;
  nameAr: string;
  nameBn: string;
}

export const HIJRI_MONTHS_META: HijriMonthMeta[] = [
  { number: 1, nameEn: 'Muharram', nameAr: 'محرم', nameBn: 'মুহাররম' },
  { number: 2, nameEn: 'Safar', nameAr: 'صفر', nameBn: 'সফর' },
  { number: 3, nameEn: "Rabi' al-Awwal", nameAr: 'ربيع الأول', nameBn: 'রবিউল আউয়াল' },
  { number: 4, nameEn: "Rabi' al-Thani", nameAr: 'ربيع الآخر', nameBn: 'রবিউস সানি' },
  { number: 5, nameEn: 'Jumada al-Ula', nameAr: 'جمادى الأولى', nameBn: 'জুমাদাল উলা' },
  { number: 6, nameEn: 'Jumada al-Akhirah', nameAr: 'جمادى الآخرة', nameBn: 'জুমাদাস সানিয়া' },
  { number: 7, nameEn: 'Rajab', nameAr: 'رجب', nameBn: 'রজব' },
  { number: 8, nameEn: "Sha'ban", nameAr: 'شعبان', nameBn: 'শাবান' },
  { number: 9, nameEn: 'Ramadan', nameAr: 'رمضان', nameBn: 'রমজান' },
  { number: 10, nameEn: 'Shawwal', nameAr: 'شوال', nameBn: 'শাওয়াল' },
  { number: 11, nameEn: "Dhu al-Qi'dah", nameAr: 'ذو القعدة', nameBn: 'জিলকদ' },
  { number: 12, nameEn: 'Dhu al-Hijjah', nameAr: 'ذو الحجة', nameBn: 'জিলহজ' },
];

export function normalizeHijriAdjustment(val: unknown): -1 | 0 | 1 {
  if (val === -1 || val === 1) return val;
  return 0;
}

/**
 * Formats a Date as YYYY-MM-DD in the given IANA timeZone (defaults to local browser timezone).
 */
export function getDateKeyInTimeZone(date: Date = new Date(), timeZone?: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readRawUmmAlQuraParts(date: Date, timeZone?: string): {
  day: number;
  month: number;
  year: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatToParts(date);

    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
    const yearStr = parts.find((p) => p.type === 'year')?.value ?? '1448';
    const year = Number(yearStr.replace(/[^\d]/g, '')) || 1448;
    return { day, month, year };
  } catch {
    return { day: 1, month: 1, year: 1448 };
  }
}

/**
 * Computes Hijri date (Umm al-Qura tabular/civil baseline) with optional user adjustment (-1, 0, +1 day).
 * Never mutates the caller's Gregorian Date object.
 */
export function getHijriDate(
  date: Date = new Date(),
  adjustmentDays: -1 | 0 | 1 = 0,
  timeZone?: string
): HijriDateInfo {
  const safeAdj = normalizeHijriAdjustment(adjustmentDays);
  const shiftedDate =
    safeAdj === 0 ? date : new Date(date.getTime() + safeAdj * 86_400_000);
  const { day, month, year } = readRawUmmAlQuraParts(shiftedDate, timeZone);
  const meta = HIJRI_MONTHS_META[(month - 1 + 12) % 12] ?? HIJRI_MONTHS_META[0];

  return {
    day,
    month,
    monthName: meta.nameEn,
    monthNameArabic: meta.nameAr,
    monthNameBengali: meta.nameBn,
    year,
    formatted: `${day} ${meta.nameEn} ${year} AH`,
    formattedArabic: `${day} ${meta.nameAr} ${year} هـ`,
    formattedBengali: `${day} ${meta.nameBn} ${year} হিজরি`,
    adjustmentApplied: safeAdj,
  };
}

export function getHijriDateForDateKey(
  dateKey: string,
  adjustmentDays: -1 | 0 | 1 = 0
): HijriDateInfo {
  const utcNoon = dateKeyToUtcNoon(dateKey);
  return getHijriDate(utcNoon, adjustmentDays, 'UTC');
}

export interface HijriCalendarCell {
  gregorianDateKey: string;
  gregorianDay: number;
  gregorianMonthShort: string;
  gregorianYear: number;
  weekdayIndex: number; // 0 (Sun) .. 6 (Sat)
  hijri: HijriDateInfo;
  isToday: boolean;
  events: IslamicEventItem[];
}

export interface HijriMonthGridData {
  hijriYear: number;
  hijriMonth: number;
  monthMeta: HijriMonthMeta;
  leadingEmptyCells: number;
  days: HijriCalendarCell[];
  gregorianSpanLabel: string;
}

/**
 * Builds an entire Hijri month grid (29 or 30 days) for any Hijri year & month,
 * mapping each Hijri day back to its exact Gregorian calendar date (and preserving
 * unaltered Gregorian dates when a Hijri adjustment of -1/0/+1 is active).
 */
export function getHijriMonthCalendar(
  targetHijriYear: number,
  targetHijriMonth: number,
  adjustmentDays: -1 | 0 | 1 = 0,
  timeZone?: string
): HijriMonthGridData {
  const safeAdj = normalizeHijriAdjustment(adjustmentDays);
  const todayKey = getDateKeyInTimeZone(new Date(), timeZone);

  // Approximate Gregorian date from Hijri epoch (622-07-16 CE)
  const hijriLinearMonths = (targetHijriYear - 1) * 12 + (targetHijriMonth - 1);
  const approxDaysFromEpoch = Math.round(hijriLinearMonths * 29.530588853);
  const epochMs = Date.UTC(622, 6, 16, 12, 0, 0);
  let cursorMs = epochMs + approxDaysFromEpoch * 86_400_000;

  const cmpHijri = (h: HijriDateInfo) => h.year * 12 + (h.month - 1);
  const targetVal = targetHijriYear * 12 + (targetHijriMonth - 1);

  // Coarse step to enter the target Hijri month
  for (let i = 0; i < 40; i++) {
    const h = getHijriDate(new Date(cursorMs), safeAdj, 'UTC');
    const v = cmpHijri(h);
    if (v === targetVal) break;
    cursorMs += (v < targetVal ? 15 : -15) * 86_400_000;
  }

  // Step backward to day 1 of target Hijri month (or exact transition boundary)
  for (let i = 0; i < 40; i++) {
    const prevMs = cursorMs - 86_400_000;
    const prevH = getHijriDate(new Date(prevMs), safeAdj, 'UTC');
    if (cmpHijri(prevH) < targetVal) break;
    cursorMs = prevMs;
  }

  // Step forward if we overshot backwards
  for (let i = 0; i < 40; i++) {
    const curH = getHijriDate(new Date(cursorMs), safeAdj, 'UTC');
    if (cmpHijri(curH) >= targetVal) break;
    cursorMs += 86_400_000;
  }

  const days: HijriCalendarCell[] = [];
  for (let i = 0; i < 32; i++) {
    const d = new Date(cursorMs + i * 86_400_000);
    const hijri = getHijriDate(d, safeAdj, 'UTC');
    if (hijri.year !== targetHijriYear || hijri.month !== targetHijriMonth) {
      if (days.length > 0) break;
      continue;
    }

    const gregorianDateKey = getDateKeyInTimeZone(d, 'UTC');
    const events = ISLAMIC_EVENTS.filter(
      (ev) => ev.hijriMonth === hijri.month && ev.hijriDay === hijri.day
    );

    days.push({
      gregorianDateKey,
      gregorianDay: d.getUTCDate(),
      gregorianMonthShort: d.toLocaleDateString('en-US', {
        month: 'short',
        timeZone: 'UTC',
      }),
      gregorianYear: d.getUTCFullYear(),
      weekdayIndex: d.getUTCDay(),
      hijri,
      isToday: gregorianDateKey === todayKey,
      events,
    });
  }

  const first = days[0];
  const last = days[days.length - 1];
  const gregorianSpanLabel =
    first && last
      ? first.gregorianMonthShort === last.gregorianMonthShort &&
        first.gregorianYear === last.gregorianYear
        ? `${first.gregorianMonthShort} ${first.gregorianYear}`
        : first.gregorianYear === last.gregorianYear
          ? `${first.gregorianMonthShort} – ${last.gregorianMonthShort} ${last.gregorianYear}`
          : `${first.gregorianMonthShort} ${first.gregorianYear} – ${last.gregorianMonthShort} ${last.gregorianYear}`
      : '';

  const monthMeta =
    HIJRI_MONTHS_META[(targetHijriMonth - 1 + 12) % 12] ?? HIJRI_MONTHS_META[0];

  return {
    hijriYear: targetHijriYear,
    hijriMonth: targetHijriMonth,
    monthMeta,
    leadingEmptyCells: first ? first.weekdayIndex : 0,
    days,
    gregorianSpanLabel,
  };
}

export function stepHijriMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const zeroBased = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = ((zeroBased % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export { shiftDateKey };

export interface IslamicEventItem {
  id: string;
  title: string;
  titleBengali: string;
  titleArabic: string;
  hijriMonth: number;
  hijriDay: number;
  hijriLabel: string;
  category: 'Sacred Month' | 'Eid' | 'Fast & Night' | 'Historical';
  observanceScope: 'universal' | 'tradition_dependent';
  description: string;
}

export const ISLAMIC_EVENTS: IslamicEventItem[] = [
  {
    id: 'new-year',
    title: 'Islamic New Year (1 Muharram)',
    titleBengali: 'ইসলামী নববর্ষ (১ মহররম)',
    titleArabic: 'رأس السنة الهجرية',
    hijriMonth: 1,
    hijriDay: 1,
    hijriLabel: '1 Muharram',
    category: 'Historical',
    observanceScope: 'universal',
    description:
      'Marks the start of the lunar Hijri year commemorating the Prophet’s migration (Hijrah) to Madinah. Exact day depends on moon sighting.',
  },
  {
    id: 'ashura',
    title: 'Day of Ashura',
    titleBengali: 'পবিত্র আশুরা',
    titleArabic: 'يوم عاشوراء',
    hijriMonth: 1,
    hijriDay: 10,
    hijriLabel: '10 Muharram',
    category: 'Fast & Night',
    observanceScope: 'universal',
    description:
      'Recommended voluntary fast (often paired with 9th Muharram) commemorating Allah saving Prophet Musa (AS) (Sahih al-Bukhari 2004; Sahih Muslim 1130).',
  },
  {
    id: 'rabi-awwal',
    title: '12th Rabi al-Awwal (Seerah Reflection)',
    titleBengali: '১২ই রবিউল আউয়াল (সীরাত স্মরণ)',
    titleArabic: '١٢ ربيع الأول',
    hijriMonth: 3,
    hijriDay: 12,
    hijriLabel: "12 Rabi' al-Awwal",
    category: 'Historical',
    observanceScope: 'tradition_dependent',
    description:
      'Historically associated in Seerah accounts with the birth and passing of Prophet Muhammad (peace be upon him); public observance practices vary across Muslim traditions.',
  },
  {
    id: 'isra-miraj',
    title: 'Isra and Mi’raj Reflection',
    titleBengali: 'শবে মিরাজ',
    titleArabic: 'ذكرى الإسراء والمعراج',
    hijriMonth: 7,
    hijriDay: 27,
    hijriLabel: '27 Rajab',
    category: 'Historical',
    observanceScope: 'tradition_dependent',
    description:
      'Commemorates the Night Journey and Ascension; classical scholars note the exact calendar date is not definitively established, and regional observance customs differ.',
  },
  {
    id: 'mid-shaban',
    title: '15th of Sha’ban',
    titleBengali: 'শবে বরাত (১৫ই শাবান)',
    titleArabic: 'ليلة النصف من شعبان',
    hijriMonth: 8,
    hijriDay: 15,
    hijriLabel: "15 Sha'ban",
    category: 'Fast & Night',
    observanceScope: 'tradition_dependent',
    description:
      'A blessed night referenced in some narrations and observed in various communities with prayer and reflection, while scholars differ on specific prescribed rituals.',
  },
  {
    id: 'ramadan-start',
    title: 'Start of Ramadan',
    titleBengali: 'পবিত্র রমজান শুরু',
    titleArabic: 'غرة شهر رمضان',
    hijriMonth: 9,
    hijriDay: 1,
    hijriLabel: '1 Ramadan',
    category: 'Sacred Month',
    observanceScope: 'universal',
    description:
      'Month of obligatory fasting, Quran revelation, Tarawih prayers, and heightened charity. Official start requires verified moon sighting.',
  },
  {
    id: 'laylatul-qadr',
    title: 'Laylat al-Qadr (Last 10 Nights)',
    titleBengali: 'লাইলাতুল কদর (শেষ দশক)',
    titleArabic: 'ليلة القدر',
    hijriMonth: 9,
    hijriDay: 27,
    hijriLabel: '21–29 Ramadan (Odd Nights)',
    category: 'Fast & Night',
    observanceScope: 'universal',
    description:
      'The Night of Decree, better than a thousand months; sought throughout the odd nights of the last ten nights of Ramadan (Sahih al-Bukhari 2017).',
  },
  {
    id: 'eid-fitr',
    title: 'Eid al-Fitr',
    titleBengali: 'ঈদুল ফিতর',
    titleArabic: 'عيد الفطر',
    hijriMonth: 10,
    hijriDay: 1,
    hijriLabel: '1 Shawwal',
    category: 'Eid',
    observanceScope: 'universal',
    description:
      'Festival of breaking the fast after Ramadan, beginning with Zakat al-Fitr and congregational Eid prayer upon confirmed Shawwal crescent sighting.',
  },
  {
    id: 'arafah',
    title: 'Day of Arafah',
    titleBengali: 'আরাফার দিন',
    titleArabic: 'يوم عرفة',
    hijriMonth: 12,
    hijriDay: 9,
    hijriLabel: '9 Dhu al-Hijjah',
    category: 'Fast & Night',
    observanceScope: 'universal',
    description:
      'Pinnacle day of Hajj; fasting on this day for non-pilgrims expiates sins of the past and coming year (Sahih Muslim 1162).',
  },
  {
    id: 'eid-adha',
    title: 'Eid al-Adha',
    titleBengali: 'ঈদুল আজহা',
    titleArabic: 'عيد الأضحى',
    hijriMonth: 12,
    hijriDay: 10,
    hijriLabel: '10 Dhu al-Hijjah',
    category: 'Eid',
    observanceScope: 'universal',
    description:
      'Festival of Sacrifice commemorating the devotion of Prophet Ibrahim (AS) and Prophet Ismail (AS), aligned with Dhu al-Hijjah moon-sighting announcements.',
  },
];

export const PRESET_LOCATIONS: UserLocation[] = [
  { city: 'Dhaka', country: 'Bangladesh', latitude: 23.8103, longitude: 90.4125, timezone: 'Asia/Dhaka', source: 'preset' },
  { city: 'Chattogram', country: 'Bangladesh', latitude: 22.3569, longitude: 91.7832, timezone: 'Asia/Dhaka', source: 'preset' },
  { city: 'Sylhet', country: 'Bangladesh', latitude: 24.8949, longitude: 91.8687, timezone: 'Asia/Dhaka', source: 'preset' },
  { city: 'Makkah', country: 'Saudi Arabia', latitude: 21.4225, longitude: 39.8262, timezone: 'Asia/Riyadh', source: 'preset' },
  { city: 'Madinah', country: 'Saudi Arabia', latitude: 24.4672, longitude: 39.6112, timezone: 'Asia/Riyadh', source: 'preset' },
  { city: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, timezone: 'Africa/Cairo', source: 'preset' },
  { city: 'Karachi', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, timezone: 'Asia/Karachi', source: 'preset' },
  { city: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708, timezone: 'Asia/Dubai', source: 'preset' },
  { city: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784, timezone: 'Europe/Istanbul', source: 'preset' },
  { city: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London', source: 'preset' },
  { city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris', source: 'preset' },
  { city: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York', source: 'preset' },
  { city: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, timezone: 'America/Toronto', source: 'preset' },
  { city: 'Kuala Lumpur', country: 'Malaysia', latitude: 3.139, longitude: 101.6869, timezone: 'Asia/Kuala_Lumpur', source: 'preset' },
  { city: 'Jakarta', country: 'Indonesia', latitude: -6.2088, longitude: 106.8456, timezone: 'Asia/Jakarta', source: 'preset' },
  { city: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezone: 'Asia/Singapore', source: 'preset' },
  { city: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney', source: 'preset' },
];

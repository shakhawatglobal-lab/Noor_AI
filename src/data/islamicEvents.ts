import type { UserLocation } from '../types/noor';

export interface HijriDateInfo {
  day: number;
  month: number;
  monthName: string;
  year: number;
  formatted: string;
}

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
];

export function getHijriDate(date: Date = new Date()): HijriDateInfo {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatToParts(date);

    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
    const yearStr = parts.find((p) => p.type === 'year')?.value ?? '1448';
    const year = Number(yearStr.replace(/[^\d]/g, '')) || 1448;
    const monthName = HIJRI_MONTHS[(month - 1 + 12) % 12] ?? 'Muharram';

    return {
      day,
      month,
      monthName,
      year,
      formatted: `${day} ${monthName} ${year} AH`,
    };
  } catch {
    return {
      day: 1,
      month: 1,
      monthName: 'Muharram',
      year: 1448,
      formatted: '1 Muharram 1448 AH',
    };
  }
}

export interface IslamicEventItem {
  id: string;
  title: string;
  titleBengali: string;
  hijriMonth: number;
  hijriDay: number;
  hijriLabel: string;
  category: 'Sacred Month' | 'Eid' | 'Fast & Night' | 'Historical';
  description: string;
}

export const ISLAMIC_EVENTS: IslamicEventItem[] = [
  {
    id: 'new-year',
    title: 'Islamic New Year (1 Muharram)',
    titleBengali: 'ইসলামী নববর্ষ (১ মহররম)',
    hijriMonth: 1,
    hijriDay: 1,
    hijriLabel: '1 Muharram',
    category: 'Historical',
    description: 'Marks the start of the lunar Hijri year commemorating the Prophet’s migration to Madinah.',
  },
  {
    id: 'ashura',
    title: 'Day of Ashura',
    titleBengali: 'পবিত্র আশুরা',
    hijriMonth: 1,
    hijriDay: 10,
    hijriLabel: '10 Muharram',
    category: 'Fast & Night',
    description: 'Recommended voluntary fast (often paired with 9th Muharram) commemorating Allah saving Prophet Musa (AS).',
  },
  {
    id: 'rabi-awwal',
    title: '12th Rabi al-Awwal',
    titleBengali: '১২ই রবিউল আউয়াল',
    hijriMonth: 3,
    hijriDay: 12,
    hijriLabel: "12 Rabi' al-Awwal",
    category: 'Historical',
    description: 'Widely remembered in Seerah reflection for the birth and passing of Prophet Muhammad (peace be upon him).',
  },
  {
    id: 'isra-miraj',
    title: 'Isra and Mi’raj Reflection',
    titleBengali: 'শবে মিরাজ',
    hijriMonth: 7,
    hijriDay: 27,
    hijriLabel: '27 Rajab',
    category: 'Historical',
    description: 'Commemorates the Night Journey and Ascension during which the five daily prayers were prescribed.',
  },
  {
    id: 'ramadan-start',
    title: 'Start of Ramadan',
    titleBengali: 'পবিত্র রমজান শুরু',
    hijriMonth: 9,
    hijriDay: 1,
    hijriLabel: '1 Ramadan',
    category: 'Sacred Month',
    description: 'Month of obligatory fasting, Quran revelation, Tarawih prayers, and heightened charity.',
  },
  {
    id: 'laylatul-qadr',
    title: 'Laylat al-Qadr (Last 10 Nights)',
    titleBengali: 'লাইলাতুল কদর (২৭ রমজান স্মরণ)',
    hijriMonth: 9,
    hijriDay: 27,
    hijriLabel: '21–29 Ramadan (Odd Nights)',
    category: 'Fast & Night',
    description: 'The Night of Decree, better than a thousand months; sought especially in the odd nights of the last ten days.',
  },
  {
    id: 'eid-fitr',
    title: 'Eid al-Fitr',
    titleBengali: 'ঈদুল ফিতর',
    hijriMonth: 10,
    hijriDay: 1,
    hijriLabel: '1 Shawwal',
    category: 'Eid',
    description: 'Festival of breaking the fast after Ramadan, beginning with Zakat al-Fitr and congregational Eid prayer.',
  },
  {
    id: 'arafah',
    title: 'Day of Arafah',
    titleBengali: 'আরাফার দিন',
    hijriMonth: 12,
    hijriDay: 9,
    hijriLabel: '9 Dhu al-Hijjah',
    category: 'Fast & Night',
    description: 'Pinnacle day of Hajj; fasting on this day for non-pilgrims expiates sins of the past and coming year (Sahih Muslim 1162).',
  },
  {
    id: 'eid-adha',
    title: 'Eid al-Adha',
    titleBengali: 'ঈদুল আজহা',
    hijriMonth: 12,
    hijriDay: 10,
    hijriLabel: '10 Dhu al-Hijjah',
    category: 'Eid',
    description: 'Festival of Sacrifice commemorating the devotion of Prophet Ibrahim (AS) and Prophet Ismail (AS).',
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

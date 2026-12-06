import type {
  CalculationMethodId,
  MadhabId,
  UserLocation,
  UserPreferences,
} from '../types/noor';

export interface PrayerLocationRecommendation {
  method: CalculationMethodId;
  madhab: MadhabId;
  regionLabel: string;
  matchedBy: 'country_code' | 'country_name' | 'timezone' | 'fallback';
}

export const CALCULATION_METHOD_OPTIONS: Array<{
  id: CalculationMethodId;
  label: string;
  shortLabel: string;
}> = [
  {
    id: 'MuslimWorldLeague',
    label: 'Muslim World League (MWL)',
    shortLabel: 'MWL',
  },
  {
    id: 'Egyptian',
    label: 'Egyptian General Authority',
    shortLabel: 'Egyptian',
  },
  {
    id: 'Karachi',
    label: 'Univ. of Islamic Sciences, Karachi',
    shortLabel: 'Karachi',
  },
  {
    id: 'UmmAlQura',
    label: 'Umm al-Qura University, Makkah',
    shortLabel: 'Umm al-Qura',
  },
  {
    id: 'NorthAmerica',
    label: 'ISNA (North America)',
    shortLabel: 'ISNA',
  },
  {
    id: 'Dubai',
    label: 'Dubai / UAE',
    shortLabel: 'Dubai',
  },
  {
    id: 'Kuwait',
    label: 'Kuwait',
    shortLabel: 'Kuwait',
  },
  {
    id: 'Qatar',
    label: 'Qatar',
    shortLabel: 'Qatar',
  },
  {
    id: 'Singapore',
    label: 'MUIS (Singapore / Southeast Asia)',
    shortLabel: 'MUIS',
  },
  {
    id: 'Turkey',
    label: 'Diyanet (Turkey)',
    shortLabel: 'Diyanet',
  },
  {
    id: 'Tehran',
    label: 'Institute of Geophysics, Tehran',
    shortLabel: 'Tehran',
  },
  {
    id: 'MoonsightingCommittee',
    label: 'Moonsighting Committee',
    shortLabel: 'Moonsighting',
  },
];

export function getCalculationMethodLabel(method: CalculationMethodId): string {
  return (
    CALCULATION_METHOD_OPTIONS.find((opt) => opt.id === method)?.label ?? method
  );
}

export function getCalculationMethodShortLabel(method: CalculationMethodId): string {
  return (
    CALCULATION_METHOD_OPTIONS.find((opt) => opt.id === method)?.shortLabel ?? method
  );
}

export function getAsrMadhabLabel(madhab: MadhabId): string {
  return madhab === 'Hanafi' ? 'Hanafi (2×)' : 'Standard / Shafi’i (1×)';
}

interface CountryPrayerRule {
  method: CalculationMethodId;
  madhab: MadhabId;
  regionLabel: string;
}

const COUNTRY_CODE_RULES: Record<string, CountryPrayerRule> = {
  // Egypt & Levant / North-East Africa
  EG: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Egypt' },
  SD: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Sudan' },
  LY: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Libya' },
  LB: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Lebanon' },
  SY: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Syria' },
  PS: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Palestine' },
  JO: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Jordan' },
  IQ: { method: 'Egyptian', madhab: 'Shafi', regionLabel: 'Iraq' },

  // South Asia (Karachi + Hanafi predominant)
  BD: { method: 'Karachi', madhab: 'Hanafi', regionLabel: 'Bangladesh' },
  PK: { method: 'Karachi', madhab: 'Hanafi', regionLabel: 'Pakistan' },
  IN: { method: 'Karachi', madhab: 'Hanafi', regionLabel: 'India' },
  AF: { method: 'Karachi', madhab: 'Hanafi', regionLabel: 'Afghanistan' },
  LK: { method: 'Karachi', madhab: 'Shafi', regionLabel: 'Sri Lanka' },
  NP: { method: 'Karachi', madhab: 'Hanafi', regionLabel: 'Nepal' },

  // Central Asia
  UZ: { method: 'MuslimWorldLeague', madhab: 'Hanafi', regionLabel: 'Uzbekistan' },
  KZ: { method: 'MuslimWorldLeague', madhab: 'Hanafi', regionLabel: 'Kazakhstan' },
  KG: { method: 'MuslimWorldLeague', madhab: 'Hanafi', regionLabel: 'Kyrgyzstan' },
  TJ: { method: 'MuslimWorldLeague', madhab: 'Hanafi', regionLabel: 'Tajikistan' },
  TM: { method: 'MuslimWorldLeague', madhab: 'Hanafi', regionLabel: 'Turkmenistan' },

  // Arabian Peninsula
  SA: { method: 'UmmAlQura', madhab: 'Shafi', regionLabel: 'Saudi Arabia' },
  YE: { method: 'UmmAlQura', madhab: 'Shafi', regionLabel: 'Yemen' },
  BH: { method: 'UmmAlQura', madhab: 'Shafi', regionLabel: 'Bahrain' },
  OM: { method: 'UmmAlQura', madhab: 'Shafi', regionLabel: 'Oman' },
  AE: { method: 'Dubai', madhab: 'Shafi', regionLabel: 'United Arab Emirates' },
  KW: { method: 'Kuwait', madhab: 'Shafi', regionLabel: 'Kuwait' },
  QA: { method: 'Qatar', madhab: 'Shafi', regionLabel: 'Qatar' },

  // Turkey & Caucasus
  TR: { method: 'Turkey', madhab: 'Shafi', regionLabel: 'Turkey' },
  AZ: { method: 'Turkey', madhab: 'Shafi', regionLabel: 'Azerbaijan' },

  // Iran
  IR: { method: 'Tehran', madhab: 'Shafi', regionLabel: 'Iran' },

  // Southeast Asia
  SG: { method: 'Singapore', madhab: 'Shafi', regionLabel: 'Singapore' },
  MY: { method: 'Singapore', madhab: 'Shafi', regionLabel: 'Malaysia' },
  ID: { method: 'Singapore', madhab: 'Shafi', regionLabel: 'Indonesia' },
  BN: { method: 'Singapore', madhab: 'Shafi', regionLabel: 'Brunei' },

  // North America
  US: { method: 'NorthAmerica', madhab: 'Shafi', regionLabel: 'United States' },
  CA: { method: 'NorthAmerica', madhab: 'Shafi', regionLabel: 'Canada' },
  MX: { method: 'NorthAmerica', madhab: 'Shafi', regionLabel: 'Mexico' },

  // Maghreb & Europe & Oceania
  MA: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Morocco' },
  DZ: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Algeria' },
  TN: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Tunisia' },
  GB: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'United Kingdom' },
  FR: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'France' },
  DE: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Germany' },
  NL: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Netherlands' },
  BE: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Belgium' },
  ES: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Spain' },
  IT: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Italy' },
  SE: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Sweden' },
  NO: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Norway' },
  AU: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'Australia' },
  NZ: { method: 'MuslimWorldLeague', madhab: 'Shafi', regionLabel: 'New Zealand' },
};

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  // Egypt
  egypt: 'EG',
  'arab republic of egypt': 'EG',
  misr: 'EG',
  مصر: 'EG',
  'جمهورية مصر العربية': 'EG',
  মিশর: 'EG',
  ইজিপ্ট: 'EG',

  // Bangladesh
  bangladesh: 'BD',
  "people's republic of bangladesh": 'BD',
  بنغلاديش: 'BD',
  بنجلاديش: 'BD',
  বাংলাদেশ: 'BD',

  // Pakistan & India & Afghanistan
  pakistan: 'PK',
  باكستان: 'PK',
  পাকিস্তান: 'PK',
  india: 'IN',
  bharat: 'IN',
  الهند: 'IN',
  ভারত: 'IN',
  afghanistan: 'AF',
  أفغانستان: 'AF',
  আফগানিস্তান: 'AF',
  'sri lanka': 'LK',
  nepal: 'NP',

  // Saudi Arabia & Gulf
  'saudi arabia': 'SA',
  ksa: 'SA',
  'kingdom of saudi arabia': 'SA',
  السعودية: 'SA',
  'المملكة العربية السعودية': 'SA',
  'সৌদি আরব': 'SA',
  'united arab emirates': 'AE',
  uae: 'AE',
  الإمارات: 'AE',
  'الإمارات العربية المتحدة': 'AE',
  'সংযুক্ত আরব আমিরাত': 'AE',
  kuwait: 'KW',
  الكويت: 'KW',
  কুয়েত: 'KW',
  qatar: 'QA',
  قطر: 'QA',
  কাতার: 'QA',
  yemen: 'YE',
  bahrain: 'BH',
  oman: 'OM',

  // Levant & North Africa
  sudan: 'SD',
  السودان: 'SD',
  libya: 'LY',
  ليبيا: 'LY',
  lebanon: 'LB',
  لبنان: 'LB',
  syria: 'SY',
  سوريا: 'SY',
  palestine: 'PS',
  فلسطين: 'PS',
  jordan: 'JO',
  الأردن: 'JO',
  iraq: 'IQ',
  العراق: 'IQ',
  morocco: 'MA',
  المغرب: 'MA',
  algeria: 'DZ',
  الجزائر: 'DZ',
  tunisia: 'TN',
  تونس: 'TN',

  // Turkey & Iran
  turkey: 'TR',
  turkiye: 'TR',
  türkiye: 'TR',
  تركيا: 'TR',
  তুরস্ক: 'TR',
  iran: 'IR',
  'islamic republic of iran': 'IR',
  إيران: 'IR',
  ইরান: 'IR',

  // Southeast Asia
  singapore: 'SG',
  سنغافورة: 'SG',
  সিঙ্গাপুর: 'SG',
  malaysia: 'MY',
  ماليزيا: 'MY',
  মালয়েশিয়া: 'MY',
  মালয়েশিয়া: 'MY',
  indonesia: 'ID',
  إندونيسيا: 'ID',
  ইন্দোনেশিয়া: 'ID',
  brunei: 'BN',

  // North America & Europe & Oceania
  'united states': 'US',
  'united states of america': 'US',
  usa: 'US',
  'الولايات المتحدة': 'US',
  যুক্তরাষ্ট্র: 'US',
  canada: 'CA',
  كندا: 'CA',
  কানাডা: 'CA',
  mexico: 'MX',
  'united kingdom': 'GB',
  uk: 'GB',
  britain: 'GB',
  'great britain': 'GB',
  england: 'GB',
  'المملكة المتحدة': 'GB',
  যুক্তরাজ্য: 'GB',
  france: 'FR',
  germany: 'DE',
  netherlands: 'NL',
  belgium: 'BE',
  spain: 'ES',
  italy: 'IT',
  sweden: 'SE',
  norway: 'NO',
  australia: 'AU',
  'new zealand': 'NZ',
};

const TIMEZONE_TO_ISO: Record<string, string> = {
  'Africa/Cairo': 'EG',
  'Africa/Khartoum': 'SD',
  'Africa/Tripoli': 'LY',
  'Asia/Beirut': 'LB',
  'Asia/Damascus': 'SY',
  'Asia/Gaza': 'PS',
  'Asia/Hebron': 'PS',
  'Asia/Amman': 'JO',
  'Asia/Baghdad': 'IQ',
  'Asia/Dhaka': 'BD',
  'Asia/Karachi': 'PK',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Kabul': 'AF',
  'Asia/Colombo': 'LK',
  'Asia/Kathmandu': 'NP',
  'Asia/Riyadh': 'SA',
  'Asia/Aden': 'YE',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Dubai': 'AE',
  'Asia/Kuwait': 'KW',
  'Asia/Qatar': 'QA',
  'Europe/Istanbul': 'TR',
  'Asia/Istanbul': 'TR',
  'Asia/Baku': 'AZ',
  'Asia/Tehran': 'IR',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Kuching': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Jayapura': 'ID',
  'Asia/Brunei': 'BN',
  'Africa/Casablanca': 'MA',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
  'Asia/Tashkent': 'UZ',
  'Asia/Samarkand': 'UZ',
  'Asia/Almaty': 'KZ',
  'Asia/Bishkek': 'KG',
  'Asia/Dushanbe': 'TJ',
  'Asia/Ashgabat': 'TM',
};

function normalizeCountryKey(raw?: string): string {
  return (raw ?? '')
    .trim()
    .replace(/\s*\(the\)$/i, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function resolvePrayerDefaultsForLocation(
  location?: Partial<UserLocation> | null
): PrayerLocationRecommendation {
  if (!location) {
    return {
      method: 'MuslimWorldLeague',
      madhab: 'Shafi',
      regionLabel: 'Global Default',
      matchedBy: 'fallback',
    };
  }

  const code = (location.countryCode ?? '').trim().toUpperCase();
  if (code && COUNTRY_CODE_RULES[code]) {
    return {
      ...COUNTRY_CODE_RULES[code],
      matchedBy: 'country_code',
    };
  }

  const normalizedCountry = normalizeCountryKey(location.country);
  if (normalizedCountry) {
    const matchedIso = COUNTRY_NAME_TO_ISO[normalizedCountry];
    if (matchedIso && COUNTRY_CODE_RULES[matchedIso]) {
      return {
        ...COUNTRY_CODE_RULES[matchedIso],
        matchedBy: 'country_name',
      };
    }
  }

  const tz = (location.timezone ?? '').trim();
  if (tz) {
    const tzIso = TIMEZONE_TO_ISO[tz];
    if (tzIso && COUNTRY_CODE_RULES[tzIso]) {
      return {
        ...COUNTRY_CODE_RULES[tzIso],
        matchedBy: 'timezone',
      };
    }
    if (tz.startsWith('America/') || tz.startsWith('US/') || tz.startsWith('Canada/')) {
      return {
        method: 'NorthAmerica',
        madhab: 'Shafi',
        regionLabel: 'North America',
        matchedBy: 'timezone',
      };
    }
    if (tz.startsWith('Europe/') || tz.startsWith('Australia/')) {
      return {
        method: 'MuslimWorldLeague',
        madhab: 'Shafi',
        regionLabel: tz.startsWith('Australia/') ? 'Australia' : 'Europe',
        matchedBy: 'timezone',
      };
    }
  }

  return {
    method: 'MuslimWorldLeague',
    madhab: 'Shafi',
    regionLabel: normalizedCountry ? location.country!.trim() : 'Global Default',
    matchedBy: 'fallback',
  };
}

export function resolveCalculationMethodForLocation(
  location?: Partial<UserLocation> | null
): CalculationMethodId {
  return resolvePrayerDefaultsForLocation(location).method;
}

export function resolveAsrMadhabForLocation(
  location?: Partial<UserLocation> | null
): MadhabId {
  return resolvePrayerDefaultsForLocation(location).madhab;
}

export interface EffectivePrayerSettingsResult {
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  calculationMethodAutoMode: boolean;
  madhabAutoMode: boolean;
  recommendation: PrayerLocationRecommendation;
}

export function resolveEffectivePrayerSettings(
  prefs: Pick<
    UserPreferences,
    | 'location'
    | 'calculationMethod'
    | 'calculationMethodAutoMode'
    | 'madhab'
    | 'madhabAutoMode'
  >,
  nextLocation?: UserLocation
): EffectivePrayerSettingsResult {
  const targetLocation = nextLocation ?? prefs.location;
  const recommendation = resolvePrayerDefaultsForLocation(targetLocation);
  const calculationMethodAutoMode = prefs.calculationMethodAutoMode !== false;
  const madhabAutoMode = prefs.madhabAutoMode !== false;

  return {
    calculationMethod: calculationMethodAutoMode
      ? recommendation.method
      : prefs.calculationMethod,
    madhab: madhabAutoMode ? recommendation.madhab : prefs.madhab,
    calculationMethodAutoMode,
    madhabAutoMode,
    recommendation,
  };
}

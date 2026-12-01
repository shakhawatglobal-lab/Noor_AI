export type MoonPhaseKey =
  | 'new_moon'
  | 'waxing_crescent'
  | 'first_quarter'
  | 'waxing_gibbous'
  | 'full_moon'
  | 'waning_gibbous'
  | 'last_quarter'
  | 'waning_crescent';

export interface LunarPhaseInfo {
  phaseKey: MoonPhaseKey;
  phaseNameEn: string;
  phaseNameBn: string;
  phaseNameAr: string;
  phaseFraction: number; // 0..1 (0 = New, 0.5 = Full)
  phaseAngleDeg: number; // 0..360
  illuminationPct: number; // 0..100
  lunarAgeDays: number; // 0..29.53
  isWaxing: boolean;
  /** Unit vector pointing from Moon toward Sun in Three.js viewer space (+Z = toward viewer) */
  sunDirection: { x: number; y: number; z: number };
}

const SYNODIC_MONTH = 29.530588853;
// Reference New Moon epoch: 2000-01-06 18:14:00 UTC (JDE 2451550.259722)
const EPOCH_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const MS_PER_DAY = 86_400_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes astronomical lunar phase details for a given Date.
 * Uses mean synodic epoch with first-order lunar & solar anomaly correction
 * (Meeus-derived) so phase ages stay within ~2-4 hours of ephemeris values.
 */
export function calculateLunarPhase(date: Date): LunarPhaseInfo {
  const daysSinceEpoch = (date.getTime() - EPOCH_NEW_MOON_MS) / MS_PER_DAY;
  const k = Math.floor(daysSinceEpoch / SYNODIC_MONTH);
  const T = k / 1236.85;

  // Mean New Moon JDE offset relative to 2000-01-06 epoch + solar/lunar anomaly terms
  const M = toRad((2.5534 + 29.1053567 * k - 0.0000014 * T * T) % 360);
  const Mprime = toRad(
    (201.5643 + 385.81693528 * k + 0.0107582 * T * T) % 360
  );
  const F = toRad((160.7108 + 390.67050284 * k - 0.0016118 * T * T) % 360);

  const correctionDays =
    -0.4072 * Math.sin(Mprime) +
    0.17241 * Math.sin(M) +
    0.01608 * Math.sin(2 * Mprime) +
    0.01039 * Math.sin(2 * F) +
    0.00739 * Math.sin(Mprime - M) -
    0.00514 * Math.sin(Mprime + M) +
    0.00208 * Math.sin(2 * M);

  let nearestNewMoonMs =
    EPOCH_NEW_MOON_MS + (k * SYNODIC_MONTH + correctionDays) * MS_PER_DAY;

  if (date.getTime() < nearestNewMoonMs) {
    const kPrev = k - 1;
    const Mprev = toRad((2.5534 + 29.1053567 * kPrev) % 360);
    const MpPrev = toRad((201.5643 + 385.81693528 * kPrev) % 360);
    const Fprev = toRad((160.7108 + 390.67050284 * kPrev) % 360);
    const corrPrev =
      -0.4072 * Math.sin(MpPrev) +
      0.17241 * Math.sin(Mprev) +
      0.01608 * Math.sin(2 * MpPrev) +
      0.01039 * Math.sin(2 * Fprev);
    nearestNewMoonMs =
      EPOCH_NEW_MOON_MS + (kPrev * SYNODIC_MONTH + corrPrev) * MS_PER_DAY;
  }

  let lunarAgeDays = (date.getTime() - nearestNewMoonMs) / MS_PER_DAY;
  if (lunarAgeDays < 0) lunarAgeDays += SYNODIC_MONTH;
  if (lunarAgeDays >= SYNODIC_MONTH) lunarAgeDays -= SYNODIC_MONTH;

  const phaseFraction = Math.min(1, Math.max(0, lunarAgeDays / SYNODIC_MONTH));
  const phaseAngleRad = phaseFraction * Math.PI * 2;
  const phaseAngleDeg = Math.round(phaseFraction * 3600) / 10;

  const illuminationRaw = ((1 - Math.cos(phaseAngleRad)) / 2) * 100;
  const illuminationPct = Math.round(illuminationRaw * 10) / 10;
  const isWaxing = phaseFraction < 0.5;

  // Viewer sits at +Z looking toward Moon at origin (0,0,0):
  // phase = 0 (New): Sun at -Z (behind Moon)
  // phase = 0.25 (First Quarter): Sun at +X (illuminates right half)
  // phase = 0.5 (Full): Sun at +Z (in front of Moon)
  // phase = 0.75 (Last Quarter): Sun at -X (illuminates left half)
  const sunX = Math.sin(phaseAngleRad);
  const sunY = 0.08 * Math.sin(phaseAngleRad + 0.7); // subtle ecliptic inclination
  const sunZ = -Math.cos(phaseAngleRad);
  const len = Math.hypot(sunX, sunY, sunZ) || 1;

  const phaseMeta = classifyMoonPhase(phaseFraction);

  return {
    ...phaseMeta,
    phaseFraction,
    phaseAngleDeg,
    illuminationPct,
    lunarAgeDays: Math.round(lunarAgeDays * 10) / 10,
    isWaxing,
    sunDirection: {
      x: sunX / len,
      y: sunY / len,
      z: sunZ / len,
    },
  };
}

function classifyMoonPhase(fraction: number): {
  phaseKey: MoonPhaseKey;
  phaseNameEn: string;
  phaseNameBn: string;
  phaseNameAr: string;
} {
  // 8-sector astronomical division centered on principal syzygies/quarters
  const f = ((fraction % 1) + 1) % 1;
  if (f < 0.035 || f >= 0.965) {
    return {
      phaseKey: 'new_moon',
      phaseNameEn: 'New Moon',
      phaseNameBn: 'অমাবস্যা (নতুন চাঁদ)',
      phaseNameAr: 'المحاق',
    };
  }
  if (f < 0.215) {
    return {
      phaseKey: 'waxing_crescent',
      phaseNameEn: 'Waxing Crescent',
      phaseNameBn: 'শুক্লপক্ষের ক্রমবর্ধমান চাঁদ (হিলাল)',
      phaseNameAr: 'الهلال المتزايد',
    };
  }
  if (f < 0.285) {
    return {
      phaseKey: 'first_quarter',
      phaseNameEn: 'First Quarter',
      phaseNameBn: 'প্রথম চতুর্থাংশ',
      phaseNameAr: 'التربيع الأول',
    };
  }
  if (f < 0.465) {
    return {
      phaseKey: 'waxing_gibbous',
      phaseNameEn: 'Waxing Gibbous',
      phaseNameBn: 'শুক্লপক্ষের বর্ধিত চাঁদ',
      phaseNameAr: 'الأحدب المتزايد',
    };
  }
  if (f < 0.535) {
    return {
      phaseKey: 'full_moon',
      phaseNameEn: 'Full Moon',
      phaseNameBn: 'পূর্ণিমা',
      phaseNameAr: 'البدر',
    };
  }
  if (f < 0.715) {
    return {
      phaseKey: 'waning_gibbous',
      phaseNameEn: 'Waning Gibbous',
      phaseNameBn: 'কৃষ্ণপক্ষের ক্ষয়িষ্ণু চাঁদ',
      phaseNameAr: 'الأحدب المتناقص',
    };
  }
  if (f < 0.785) {
    return {
      phaseKey: 'last_quarter',
      phaseNameEn: 'Last Quarter',
      phaseNameBn: 'শেষ চতুর্থাংশ',
      phaseNameAr: 'التربيع الأخير',
    };
  }
  return {
    phaseKey: 'waning_crescent',
    phaseNameEn: 'Waning Crescent',
    phaseNameBn: 'কৃষ্ণপক্ষের ক্ষীণ চাঁদ',
    phaseNameAr: 'الهلال المتناقص',
  };
}

export function dateKeyToUtcNoon(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = dateKeyToUtcNoon(dateKey);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  const yy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

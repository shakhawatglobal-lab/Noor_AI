import type { SurahMeta } from '../types/noor';
import { resolvePublicAsset } from '../utils/assetUrl';

export type SurahHeritageArtId =
  | 'masjid-al-haram'
  | 'masjid-an-nabawi'
  | 'masjid-quba'
  | 'al-aqsa'
  | 'dome-of-the-rock'
  | 'sultan-ahmed'
  | 'badshahi-mosque';

export interface SurahHeritageArtwork {
  id: SurahHeritageArtId;
  landmark: string;
  landmarkBn: string;
  city: string;
  /** Decorative ink illustration path relative to public/ */
  inkPublicPath: string;
  /** Resolved base-aware URL for the ink illustration */
  src: string;
  /** Verified Wikimedia Commons reference photo path relative to public/ */
  referencePublicPath: string;
  /** Reference credit tooltip for attribution transparency */
  referenceCredit: string;
  /** CSS object-position tuned so architectural focus stays balanced */
  objectPosition: string;
  /** Short caption clarifying artwork is illustrative */
  caption: string;
}

type RawArtworkDef = Omit<SurahHeritageArtwork, 'src'>;

const ARTWORK_CATALOG: Record<SurahHeritageArtId, RawArtworkDef> = {
  'masjid-al-haram': {
    id: 'masjid-al-haram',
    landmark: 'Masjid al-Haram & Kaaba',
    landmarkBn: 'মসজিদুল হারাম ও কাবা',
    city: 'Makkah',
    inkPublicPath: 'assets/heritage-ink/masjid-al-haram-ink.webp',
    referencePublicPath: 'assets/heritage/masjid-al-haram.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Masjid al-Haram (photo: مريم محمد الغلبان, CC0, Wikimedia Commons)',
    objectPosition: '78% 58%',
    caption: 'Illustration · Makkah',
  },
  'masjid-an-nabawi': {
    id: 'masjid-an-nabawi',
    landmark: 'Al-Masjid an-Nabawi',
    landmarkBn: 'মসজিদে নববী',
    city: 'Al-Madinah',
    inkPublicPath: 'assets/heritage-ink/masjid-an-nabawi-ink.webp',
    referencePublicPath: 'assets/heritage/masjid-an-nabawi.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Al-Masjid an-Nabawi (photo: TheHadiRahim, CC0, Wikimedia Commons)',
    objectPosition: '72% 58%',
    caption: 'Illustration · Al-Madinah',
  },
  'masjid-quba': {
    id: 'masjid-quba',
    landmark: 'Masjid Quba',
    landmarkBn: 'মসজিদে কুবা',
    city: 'Al-Madinah',
    inkPublicPath: 'assets/heritage-ink/masjid-quba-ink.webp',
    referencePublicPath: 'assets/heritage/masjid-quba.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Masjid Quba (photo: Kaliper1, CC BY-SA 4.0, Wikimedia Commons)',
    objectPosition: '78% 56%',
    caption: 'Illustration · Al-Madinah',
  },
  'al-aqsa': {
    id: 'al-aqsa',
    landmark: 'Al-Aqsa Mosque',
    landmarkBn: 'মসজিদুল আকসা',
    city: 'Jerusalem',
    inkPublicPath: 'assets/heritage-ink/al-aqsa-ink.webp',
    referencePublicPath: 'assets/heritage/al-aqsa.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Al-Aqsa Mosque (photo: Godot13, CC BY-SA 4.0, Wikimedia Commons)',
    objectPosition: '66% 52%',
    caption: 'Illustration · Jerusalem',
  },
  'dome-of-the-rock': {
    id: 'dome-of-the-rock',
    landmark: 'Dome of the Rock',
    landmarkBn: 'কুব্বাতুস সাখরা',
    city: 'Jerusalem',
    inkPublicPath: 'assets/heritage-ink/dome-of-the-rock-ink.webp',
    referencePublicPath: 'assets/heritage/dome-of-the-rock.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Dome of the Rock (photo: Godot13, CC BY-SA 4.0, Wikimedia Commons)',
    objectPosition: '74% 52%',
    caption: 'Illustration · Jerusalem',
  },
  'sultan-ahmed': {
    id: 'sultan-ahmed',
    landmark: 'Sultan Ahmed Mosque',
    landmarkBn: 'সুলতান আহমেদ মসজিদ',
    city: 'Istanbul',
    inkPublicPath: 'assets/heritage-ink/sultan-ahmed-ink.webp',
    referencePublicPath: 'assets/heritage/sultan-ahmed.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Sultan Ahmed Mosque (photo: Benh LIEU SONG, CC BY-SA 3.0, Wikimedia Commons)',
    objectPosition: '74% 52%',
    caption: 'Illustration · Istanbul',
  },
  'badshahi-mosque': {
    id: 'badshahi-mosque',
    landmark: 'Badshahi Mosque',
    landmarkBn: 'বাদশাহী মসজিদ',
    city: 'Lahore',
    inkPublicPath: 'assets/heritage-ink/badshahi-mosque-ink.webp',
    referencePublicPath: 'assets/heritage/badshahi-mosque.webp',
    referenceCredit:
      'Ink illustration inspired by architectural reference of Badshahi Mosque (photo: Fassifarooq, CC BY-SA 4.0, Wikimedia Commons)',
    objectPosition: '74% 64%',
    caption: 'Illustration · Lahore',
  },
};

/**
 * Deterministic thematic anchors for landmark Surahs.
 * All other Surahs fall through to a stable revelation-aware rotation.
 */
const EXPLICIT_SURAH_ART_MAP: Partial<Record<number, SurahHeritageArtId>> = {
  // Makkah / Kaaba themed
  1: 'masjid-al-haram', // Al-Fatihah
  22: 'masjid-al-haram', // Al-Hajj
  95: 'masjid-al-haram', // At-Tin
  96: 'masjid-al-haram', // Al-Alaq
  105: 'masjid-al-haram', // Al-Fil
  106: 'masjid-al-haram', // Quraysh
  108: 'masjid-al-haram', // Al-Kawthar
  112: 'masjid-al-haram', // Al-Ikhlas
  // Madinah / Prophet's Mosque themed
  2: 'masjid-an-nabawi', // Al-Baqarah
  3: 'masjid-an-nabawi', // Ali 'Imran
  9: 'masjid-an-nabawi', // At-Tawbah
  33: 'masjid-an-nabawi', // Al-Ahzab
  48: 'masjid-an-nabawi', // Al-Fath
  49: 'masjid-an-nabawi', // Al-Hujurat
  62: 'masjid-an-nabawi', // Al-Jumu'ah
  110: 'masjid-an-nabawi', // An-Nasr
  // Masjid Quba (Madinah) themed
  24: 'masjid-quba', // An-Nur
  59: 'masjid-quba', // Al-Hashr
  61: 'masjid-quba', // As-Saf
  // Jerusalem / Al-Aqsa & Dome of the Rock themed
  17: 'al-aqsa', // Al-Isra
  18: 'dome-of-the-rock', // Al-Kahf
  19: 'dome-of-the-rock', // Maryam
  21: 'al-aqsa', // Al-Anbya
  36: 'dome-of-the-rock', // Ya-Sin
  55: 'sultan-ahmed', // Ar-Rahman
  67: 'badshahi-mosque', // Al-Mulk
};

const MECCAN_ROTATION: readonly SurahHeritageArtId[] = [
  'masjid-al-haram',
  'dome-of-the-rock',
  'sultan-ahmed',
  'al-aqsa',
  'badshahi-mosque',
];

const MEDINAN_ROTATION: readonly SurahHeritageArtId[] = [
  'masjid-an-nabawi',
  'masjid-quba',
  'sultan-ahmed',
  'badshahi-mosque',
];

export function getSurahHeritageArt(
  meta: Pick<SurahMeta, 'number' | 'revelationType'>
): SurahHeritageArtwork {
  const explicit = EXPLICIT_SURAH_ART_MAP[meta.number];
  const artId: SurahHeritageArtId =
    explicit ??
    (meta.revelationType === 'Medinan'
      ? MEDINAN_ROTATION[(meta.number - 1) % MEDINAN_ROTATION.length]
      : MECCAN_ROTATION[(meta.number - 1) % MECCAN_ROTATION.length]);

  const entry = ARTWORK_CATALOG[artId];
  return {
    ...entry,
    src: resolvePublicAsset(entry.inkPublicPath),
  };
}

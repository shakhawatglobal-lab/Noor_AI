import { resolvePublicAsset } from '../utils/assetUrl';

export type HeritageHeaderKey =
  | 'quran'
  | 'printed-quran'
  | 'assistant'
  | 'tools'
  | 'prayer-times'
  | 'qibla'
  | 'dua'
  | 'hadith'
  | 'tasbih'
  | 'quiz'
  | 'zakat'
  | 'calendar'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'install';

export interface HeritageHeaderAsset {
  key: HeritageHeaderKey;
  /** Real landmark name shown softly as attribution metadata */
  landmark: string;
  city: string;
  /** Path relative to public/ */
  publicPath: string;
  /** Photographer credit from Wikimedia Commons */
  author: string;
  /** License identifier from Wikimedia Commons */
  license: string;
  /** Source page for attribution compliance */
  sourceUrl: string;
  /** CSS object-position value tuned per photograph */
  objectPosition: string;
  /** Subtle tinted scrim gradient blended over the dark readability layer */
  scrimClass: string;
  /** Optional monochrome ink illustration path relative to public/ */
  inkPublicPath?: string;
  /** Resolved base-aware URL for the monochrome ink illustration */
  inkSrc?: string;
  /** Resolved base-aware URL for the current deployment origin */
  src: string;
}

type RawHeritageEntry = Omit<HeritageHeaderAsset, 'src'>;

const RAW_ASSETS = {
  masjidAlHaram: {
    landmark: 'Masjid al-Haram',
    city: 'Makkah',
    publicPath: 'assets/heritage/masjid-al-haram.webp',
    inkPublicPath: 'assets/heritage-ink/masjid-al-haram-ink.webp',
    author: 'مريم محمد الغلبان',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Masjid_al-Haram_2022.jpg',
    objectPosition: '50% 62%',
  },
  masjidAnNabawi: {
    landmark: 'Al-Masjid an-Nabawi',
    city: 'Al-Madinah',
    publicPath: 'assets/heritage/masjid-an-nabawi.webp',
    inkPublicPath: 'assets/heritage-ink/masjid-an-nabawi-ink.webp',
    author: 'TheHadiRahim',
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Medium_shot_of_the_Green_Dome_at_The_Prophet%27s_Mosque_(Al_Masjid-e-Nabawi).jpg',
    objectPosition: '50% 58%',
  },
  masjidQuba: {
    landmark: 'Masjid Quba',
    city: 'Al-Madinah',
    publicPath: 'assets/heritage/masjid-quba.webp',
    inkPublicPath: 'assets/heritage-ink/masjid-quba-ink.webp',
    author: 'Kaliper1',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Quba_Mosque_Full_Picture_(2024).jpg',
    objectPosition: '50% 34%',
  },
  alAqsa: {
    landmark: 'Al-Aqsa Mosque',
    city: 'Jerusalem',
    publicPath: 'assets/heritage/al-aqsa.webp',
    inkPublicPath: 'assets/heritage-ink/al-aqsa-ink.webp',
    author: 'Godot13',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Jerusalem-2013-Temple_Mount-Al-Aqsa_Mosque_01.jpg',
    objectPosition: '50% 42%',
  },
  domeOfTheRock: {
    landmark: 'Dome of the Rock',
    city: 'Jerusalem',
    publicPath: 'assets/heritage/dome-of-the-rock.webp',
    inkPublicPath: 'assets/heritage-ink/dome-of-the-rock-ink.webp',
    author: 'Godot13',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Jerusalem-2013(2)-Temple_Mount-Dome_of_the_Rock_(SE_exposure).jpg',
    objectPosition: '50% 36%',
  },
  sultanAhmed: {
    landmark: 'Sultan Ahmed Mosque',
    city: 'Istanbul',
    publicPath: 'assets/heritage/sultan-ahmed.webp',
    inkPublicPath: 'assets/heritage-ink/sultan-ahmed-ink.webp',
    author: 'Benh LIEU SONG',
    license: 'CC BY-SA 3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Blue_Mosque_Courtyard_Dusk_Wikimedia_Commons.jpg',
    objectPosition: '50% 54%',
  },
  badshahi: {
    landmark: 'Badshahi Mosque',
    city: 'Lahore',
    publicPath: 'assets/heritage/badshahi-mosque.webp',
    inkPublicPath: 'assets/heritage-ink/badshahi-mosque-ink.webp',
    author: 'Fassifarooq',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Badshahi_Mosque,_Lahore_I.jpg',
    objectPosition: '50% 55%',
  },
} as const;

const HERITAGE_HEADER_MAP: Record<HeritageHeaderKey, RawHeritageEntry> = {
  quran: {
    key: 'quran',
    ...RAW_ASSETS.masjidAnNabawi,
    scrimClass: 'from-[#062925]/92 via-[#09453B]/78 to-[#062B38]/48',
  },
  'printed-quran': {
    key: 'printed-quran',
    ...RAW_ASSETS.badshahi,
    scrimClass: 'from-[#062925]/90 via-[#0E3F39]/76 to-[#2B1F19]/46',
  },
  assistant: {
    key: 'assistant',
    ...RAW_ASSETS.domeOfTheRock,
    scrimClass: 'from-[#0C213D]/92 via-[#0F3C4C]/78 to-[#0A2540]/46',
  },
  tools: {
    key: 'tools',
    ...RAW_ASSETS.alAqsa,
    scrimClass: 'from-[#062925]/90 via-[#0C4452]/76 to-[#092C40]/46',
  },
  'prayer-times': {
    key: 'prayer-times',
    ...RAW_ASSETS.sultanAhmed,
    scrimClass: 'from-[#082442]/92 via-[#0B3C5C]/78 to-[#07213B]/48',
  },
  qibla: {
    key: 'qibla',
    ...RAW_ASSETS.masjidAlHaram,
    scrimClass: 'from-[#062925]/92 via-[#0A414A]/76 to-[#071F34]/46',
  },
  dua: {
    key: 'dua',
    ...RAW_ASSETS.masjidQuba,
    scrimClass: 'from-[#0A2A46]/92 via-[#0F4959]/76 to-[#0A3044]/44',
  },
  hadith: {
    key: 'hadith',
    ...RAW_ASSETS.badshahi,
    scrimClass: 'from-[#1D2520]/90 via-[#2E3828]/78 to-[#4D3219]/44',
  },
  tasbih: {
    key: 'tasbih',
    ...RAW_ASSETS.sultanAhmed,
    scrimClass: 'from-[#0E223D]/90 via-[#193356]/76 to-[#0B2C3B]/46',
  },
  quiz: {
    key: 'quiz',
    ...RAW_ASSETS.domeOfTheRock,
    scrimClass: 'from-[#0B2846]/92 via-[#0E4054]/76 to-[#13324E]/44',
  },
  zakat: {
    key: 'zakat',
    ...RAW_ASSETS.masjidAlHaram,
    scrimClass: 'from-[#052923]/92 via-[#09473A]/78 to-[#08302D]/46',
  },
  calendar: {
    key: 'calendar',
    ...RAW_ASSETS.alAqsa,
    scrimClass: 'from-[#1A2632]/92 via-[#0E3F4B]/76 to-[#3B2E1E]/44',
  },
  profile: {
    key: 'profile',
    ...RAW_ASSETS.masjidQuba,
    scrimClass: 'from-[#062925]/92 via-[#0A4546]/76 to-[#09323B]/44',
  },
  settings: {
    key: 'settings',
    ...RAW_ASSETS.sultanAhmed,
    scrimClass: 'from-[#072038]/92 via-[#0B394F]/76 to-[#08263C]/44',
  },
  admin: {
    key: 'admin',
    ...RAW_ASSETS.domeOfTheRock,
    scrimClass: 'from-[#072038]/94 via-[#0B394F]/80 to-[#08263C]/50',
  },
  install: {
    key: 'install',
    ...RAW_ASSETS.masjidAnNabawi,
    scrimClass: 'from-[#062925]/92 via-[#0A4642]/78 to-[#08303F]/44',
  },
};

export function getHeritageHeader(key: HeritageHeaderKey): HeritageHeaderAsset {
  const entry = HERITAGE_HEADER_MAP[key];
  return {
    ...entry,
    src: resolvePublicAsset(entry.publicPath),
    inkSrc: entry.inkPublicPath ? resolvePublicAsset(entry.inkPublicPath) : undefined,
  };
}

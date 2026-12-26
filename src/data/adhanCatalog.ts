import type { AdhanSettings, AdhanTrack, ObligatoryPrayerKey } from '../types/noor';
import { resolvePublicAsset } from '../utils/assetUrl';

export const ADHAN_TRACKS: AdhanTrack[] = [
  {
    id: 'adhan-makkah-haram',
    title: 'Traditional Makkah Adhan',
    titleBengali: 'ঐতিহ্যবাহী মক্কা আযান',
    titleArabic: 'أذان الحرم المكي التقليدي',
    reciter: 'Masjid al-Haram Style',
    style: 'Traditional Makkah-Style Adhan',
    styleTag: 'Makkah',
    locationLabel: 'Makkah al-Mukarramah Style',
    description: 'Resonant Hijazi call to prayer inspired by the Grand Mosque in Makkah.',
    durationSec: 283,
    fileSizeBytes: 1696723,
    fileSizeLabel: '1.6 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-makkah-haram.mp3'),
    licenseName: 'CC0 1.0 Public Domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourceUrl: 'https://archive.org/details/MakkahAzan-ramadan',
    attributionNote: 'Public domain dedication (CC0 1.0) via Internet Archive (MakkahAzan-ramadan); transcoded to 44.1 kHz MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-madinah-nabawi',
    title: 'Madinah Masjid an-Nabawi Adhan',
    titleBengali: 'মদিনা মসজিদে নববী আযান',
    titleArabic: 'أذان المسجد النبوي بالمدينة',
    reciter: 'Shaykh Essam Bukhari',
    style: 'Serene Madinah-Style Adhan',
    styleTag: 'Madinah',
    locationLabel: 'Al-Madinah al-Munawwarah',
    description: 'Calm, devotional Madinah cadence associated with Al-Masjid an-Nabawi.',
    durationSec: 325,
    fileSizeBytes: 1949010,
    fileSizeLabel: '1.9 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-madinah-nabawi.mp3'),
    licenseName: 'Public Domain Mark 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    sourceUrl: 'https://archive.org/details/azaan-of-world-mosques-english',
    attributionNote: 'Public Domain Mark 1.0 collection via Internet Archive (World Mosques Adhan Collection); transcoded to MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-egyptian-harak',
    title: 'Egyptian Maqam Adhan',
    titleBengali: 'মিশরীয় মাআকাম আযান',
    titleArabic: 'الأذان المصري',
    reciter: 'Qari Abdulnasser Harak',
    style: 'Classical Egyptian-Style Adhan',
    styleTag: 'Egyptian',
    locationLabel: 'Cairo, Egypt Style',
    description: 'Rich, classical Cairo recitation blending expressive Maqam transitions and poise.',
    durationSec: 216,
    fileSizeBytes: 1297363,
    fileSizeLabel: '1.2 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-egyptian-harak.mp3'),
    licenseName: 'Public Domain Mark 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    sourceUrl: 'https://archive.org/details/adhan-from-egypt-abdulnasser-harak',
    attributionNote: 'Public Domain Mark 1.0 via Internet Archive (Adhan From Egypt); loudness-normalized to MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-masjid-jummah',
    title: 'Deep Congregational Masjid Adhan',
    titleBengali: 'আবেগঘন গভীর মসজিদ আযান',
    titleArabic: 'أذان المسجد العميق الخاشع',
    reciter: 'Asim Javed',
    style: 'Deep & Emotional Adhan',
    styleTag: 'Deep',
    locationLabel: 'Islamic Center Masjid',
    description: 'Warm, deep, and unhurried masjid call to prayer ideal for quiet reflection.',
    durationSec: 220,
    fileSizeBytes: 1319256,
    fileSizeLabel: '1.3 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-masjid-jummah.mp3'),
    licenseName: 'CC0 1.0 Public Domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourceUrl: 'https://archive.org/details/icr-friday-prayer-1st-adhan-17th-may-2024-9th-dhul-qadah-1445-by-asim-javed',
    attributionNote: 'CC0 1.0 self-published Islamic Center recording by Asim Javed via Internet Archive.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-cc0-classic',
    title: 'Soft & Peaceful Reverent Adhan',
    titleBengali: 'শান্ত ও স্নিগ্ধ ক্লাসিক্যাল আযান',
    titleArabic: 'الأذان الهادئ الرصين',
    reciter: 'Adam-synagda',
    style: 'Soft & Peaceful Adhan',
    styleTag: 'Peaceful',
    locationLabel: 'Traditional Sanctuary',
    description: 'Gentle, balanced tempo with soft reverberation for peaceful home reminders.',
    durationSec: 154,
    fileSizeBytes: 1232814,
    fileSizeLabel: '1.2 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-cc0-classic.mp3'),
    licenseName: 'CC0 1.0 Public Domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg',
    attributionNote: 'Public domain dedication (CC0 1.0) via Wikimedia Commons; transcoded to MP3 for universal browser playback.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-levant-maqam',
    title: 'Damascene Bayyati Maqam Adhan',
    titleBengali: 'ঐতিহ্যবাহী বাইয়্যাতি মাকাম আযান',
    titleArabic: 'أذان المقام الشامي الأصيل',
    reciter: 'Sabah Fakhri',
    style: 'Classical Levantine Maqam',
    styleTag: 'Maqam',
    locationLabel: 'Damascus / Levant Style',
    description: 'Historic vocal maqam rendition preserved in the Public Domain.',
    durationSec: 158,
    fileSizeBytes: 1265833,
    fileSizeLabel: '1.2 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-levant-maqam.mp3'),
    licenseName: 'Public Domain',
    licenseUrl: 'https://commons.wikimedia.org/wiki/File:Call_to_prayer_by_Sabah_Fakhry.mp3',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Call_to_prayer_by_Sabah_Fakhry.mp3',
    attributionNote: 'Public Domain archival recording via Wikimedia Commons; normalized to 44.1 kHz MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-ccbysa-andrewler',
    title: 'Melodic Extended Adhan',
    titleBengali: 'সুললিত পূর্ণ আযান',
    titleArabic: 'الأذان الكامل المرتّل',
    reciter: 'Andrewler',
    style: 'Deep & Emotional Extended Adhan',
    styleTag: 'Emotional',
    locationLabel: 'Community Mosque',
    description: 'Slow, heartfelt phrases with sustained breath control and contemplative pauses.',
    durationSec: 184,
    fileSizeBytes: 1468543,
    fileSizeLabel: '1.4 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-ccbysa-andrewler.mp3'),
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Azan.ogg',
    attributionNote: 'Self-published recording by Andrewler (CC BY-SA 4.0) via Wikimedia Commons; transcoded to MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-ccbysa-aaqib',
    title: 'Clear & Concise Studio Adhan',
    titleBengali: 'স্পষ্ট ও সংক্ষিপ্ত আযান',
    titleArabic: 'الأذان الواضح المختصر',
    reciter: 'Aaqib Azeez (Atcovi)',
    style: 'Crisp Concise Adhan',
    styleTag: 'Concise',
    locationLabel: 'Clean Studio Recording',
    description: 'Crisp pronunciation in a compact 677 KB download for minimal storage usage.',
    durationSec: 87,
    fileSizeBytes: 692602,
    fileSizeLabel: '677 KB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-ccbysa-aaqib.mp3'),
    licenseName: 'CC0 1.0 / CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3',
    attributionNote: 'Self-published recording by Aaqib Azeez / Atcovi via Wikimedia Commons.',
    supportsFajrTathweeb: false,
  },
];

export const DEFAULT_ADHAN_TRACK_ID = 'adhan-cc0-classic';

export function getAdhanTrackById(id?: string): AdhanTrack {
  if (id && id !== 'default') {
    const matched = ADHAN_TRACKS.find((t) => t.id === id);
    if (matched) return matched;
  }
  const fallback = ADHAN_TRACKS.find((t) => t.id === DEFAULT_ADHAN_TRACK_ID);
  return fallback ?? ADHAN_TRACKS[0];
}

export function createDefaultAdhanSettings(): AdhanSettings {
  const defaultPrayerRow = (trackId = 'default') => ({
    notificationEnabled: true,
    adhanEnabled: true,
    adhanTrackId: trackId,
    reminderMinutesBefore: 5 as const,
  });

  return {
    globalEnabled: true,
    playbackMode: 'full_adhan',
    defaultTrackId: DEFAULT_ADHAN_TRACK_ID,
    volume: 85,
    muted: false,
    perPrayer: {
      fajr: defaultPrayerRow('default'),
      dhuhr: defaultPrayerRow('default'),
      asr: defaultPrayerRow('default'),
      maghrib: defaultPrayerRow('default'),
      isha: defaultPrayerRow('default'),
    },
  };
}

export function normalizeAdhanSettings(
  raw?: Partial<AdhanSettings> | null,
  legacyNotifications?: {
    fajr?: boolean;
    dhuhr?: boolean;
    asr?: boolean;
    maghrib?: boolean;
    isha?: boolean;
    adhanAudio?: 'silent' | 'chime';
  }
): AdhanSettings {
  const defaults = createDefaultAdhanSettings();
  const keys: ObligatoryPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  const perPrayer = { ...defaults.perPrayer };
  for (const key of keys) {
    const incoming = raw?.perPrayer?.[key];
    const legacyBool = legacyNotifications?.[key];
    const rem = incoming?.reminderMinutesBefore;
    perPrayer[key] = {
      notificationEnabled:
        typeof incoming?.notificationEnabled === 'boolean'
          ? incoming.notificationEnabled
          : typeof legacyBool === 'boolean'
            ? legacyBool
            : true,
      adhanEnabled:
        typeof incoming?.adhanEnabled === 'boolean' ? incoming.adhanEnabled : true,
      adhanTrackId:
        typeof incoming?.adhanTrackId === 'string' &&
        (incoming.adhanTrackId === 'default' ||
          ADHAN_TRACKS.some((t) => t.id === incoming.adhanTrackId))
          ? incoming.adhanTrackId
          : 'default',
      reminderMinutesBefore:
        rem === 0 || rem === 5 || rem === 10 || rem === 15 ? rem : 5,
    };
  }

  const rawVol = Number(raw?.volume);
  const volume = Number.isFinite(rawVol)
    ? Math.max(0, Math.min(100, Math.round(rawVol)))
    : defaults.volume;

  const validTrack =
    typeof raw?.defaultTrackId === 'string' &&
    ADHAN_TRACKS.some((t) => t.id === raw.defaultTrackId)
      ? raw.defaultTrackId
      : defaults.defaultTrackId;

  let playbackMode = raw?.playbackMode;
  if (
    playbackMode !== 'full_adhan' &&
    playbackMode !== 'chime' &&
    playbackMode !== 'silent'
  ) {
    playbackMode =
      legacyNotifications?.adhanAudio === 'silent' ? 'silent' : 'full_adhan';
  }

  return {
    globalEnabled:
      typeof raw?.globalEnabled === 'boolean'
        ? raw.globalEnabled
        : defaults.globalEnabled,
    playbackMode,
    defaultTrackId: validTrack,
    ...(typeof raw?.defaultTrackIdIsCustom === 'boolean'
      ? { defaultTrackIdIsCustom: raw.defaultTrackIdIsCustom }
      : {}),
    volume,
    muted: typeof raw?.muted === 'boolean' ? raw.muted : defaults.muted,
    perPrayer,
  };
}

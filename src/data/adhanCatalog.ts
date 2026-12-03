import type { AdhanSettings, AdhanTrack, ObligatoryPrayerKey } from '../types/noor';
import { resolvePublicAsset } from '../utils/assetUrl';

export const ADHAN_TRACKS: AdhanTrack[] = [
  {
    id: 'adhan-cc0-classic',
    title: 'Classic Reverent Adhan',
    titleBengali: 'ক্লাসিক্যাল আযান',
    titleArabic: 'الأذان الكلاسيكي',
    reciter: 'Adam-synagda',
    style: 'Full Traditional Adhan',
    durationSec: 154,
    fileSizeLabel: '1.2 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-cc0-classic.mp3'),
    licenseName: 'CC0 1.0 Public Domain',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg',
    attributionNote: 'Public domain dedication (CC0 1.0) via Wikimedia Commons; transcoded to MP3 for universal browser playback.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-ccbysa-andrewler',
    title: 'Melodic Full Adhan',
    titleBengali: 'সুললিত পূর্ণ আযান',
    titleArabic: 'الأذان الكامل المرتّل',
    reciter: 'Andrewler',
    style: 'Extended Melodic Adhan',
    durationSec: 183,
    fileSizeLabel: '1.5 MB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-ccbysa-andrewler.mp3'),
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Azan.ogg',
    attributionNote: 'Self-published recording by Andrewler (CC BY-SA 4.0) via Wikimedia Commons; transcoded to MP3.',
    supportsFajrTathweeb: false,
  },
  {
    id: 'adhan-ccbysa-aaqib',
    title: 'Clear Concise Adhan',
    titleBengali: 'স্পষ্ট ও সংক্ষিপ্ত আযান',
    titleArabic: 'الأذان الواضح',
    reciter: 'Aaqib Azeez (Atcovi)',
    style: 'Crisp Full Adhan',
    durationSec: 86,
    fileSizeLabel: '677 KB MP3',
    url: resolvePublicAsset('audio/adhan/adhan-ccbysa-aaqib.mp3'),
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3',
    attributionNote: 'Self-published recording by Aaqib Azeez / Atcovi (CC BY-SA 4.0) via Wikimedia Commons.',
    supportsFajrTathweeb: false,
  },
];

export const DEFAULT_ADHAN_TRACK_ID = 'adhan-cc0-classic';

export function getAdhanTrackById(id?: string): AdhanTrack {
  if (id && id !== 'default') {
    const matched = ADHAN_TRACKS.find((t) => t.id === id);
    if (matched) return matched;
  }
  return ADHAN_TRACKS[0];
}

export function createDefaultAdhanSettings(): AdhanSettings {
  const defaultPrayerRow = (trackId = 'default') => ({
    notificationEnabled: true,
    adhanEnabled: true,
    adhanTrackId: trackId,
    reminderMinutesBefore: 0 as const,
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
        rem === 0 || rem === 5 || rem === 10 || rem === 15 ? rem : 0,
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
    volume,
    muted: typeof raw?.muted === 'boolean' ? raw.muted : defaults.muted,
    perPrayer,
  };
}

import type { AyahItem } from '../types/noor';

function pad3(n: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return String(safe).padStart(3, '0');
}

export function getPrimaryQuranAudioUrl(
  surahNumber: number,
  numberInSurah: number
): string {
  return `https://verses.quran.foundation/Alafasy/mp3/${pad3(surahNumber)}${pad3(numberInSurah)}.mp3`;
}

/**
 * Returns ordered candidate audio URLs for Mishary Rashid Alafasy recitation.
 * Prioritizes CORS-enabled mirrors (verses.quran.foundation & everyayah.com) so
 * both HTML5 streaming and CacheStorage offline caching succeed reliably, while
 * keeping legacy cdn.islamic.network URLs as a final fallback.
 */
export function getQuranAudioCandidates(
  surahNumber: number,
  ayah: Pick<AyahItem, 'number' | 'numberInSurah' | 'audioUrl'>,
  fallbackProxyUrl?: string
): string[] {
  const seen = new Set<string>();
  const candidates: string[] = [];

  const pushUnique = (url?: string) => {
    const trimmed = typeof url === 'string' ? url.trim() : '';
    if (!trimmed || (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) || seen.has(trimmed)) {
      return;
    }
    seen.add(trimmed);
    candidates.push(trimmed);
  };

  if (surahNumber >= 1 && surahNumber <= 114 && ayah.numberInSurah >= 1) {
    const code = `${pad3(surahNumber)}${pad3(ayah.numberInSurah)}`;
    pushUnique(`https://verses.quran.foundation/Alafasy/mp3/${code}.mp3`);
    pushUnique(`https://everyayah.com/data/Alafasy_128kbps/${code}.mp3`);
  }

  pushUnique(fallbackProxyUrl);
  pushUnique(ayah.audioUrl);

  if (ayah.number >= 1) {
    pushUnique(`https://cdn.islamic.network/quran/audio/128/ar.alafasy/${ayah.number}.mp3`);
  }

  return candidates;
}

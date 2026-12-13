import type { DuaItem, HadithItem } from '../types/noor';

export function formatDuaShareText(dua: DuaItem): string {
  const lines = [
    dua.title,
    dua.titleBengali,
    '',
    dua.arabic,
    '',
    `Transliteration: ${dua.transliteration}`,
  ];
  if (dua.transliterationBengali) {
    lines.push(`উচ্চারণ: ${dua.transliterationBengali}`);
  }
  lines.push(
    '',
    `English: ${dua.english}`,
    `বাংলা: ${dua.bengali}`,
    '',
    `Source: ${dua.reference} (${dua.source})`,
    '— Shared from QALB (قلب)',
  );
  return lines.join('\n');
}

export function formatHadithShareText(hadith: HadithItem): string {
  const refLine = hadith.crossReferences
    ? `${hadith.collection} #${hadith.hadithNumber} (${hadith.crossReferences})`
    : `${hadith.collection} #${hadith.hadithNumber}`;

  return [
    refLine,
    `Authenticity: ${hadith.authenticity} (${hadith.gradingScholarOrSource})`,
    `Narrated by: ${hadith.narrator}`,
    '',
    hadith.arabic,
    '',
    `English: "${hadith.english}"`,
    `বাংলা: ${hadith.bengali}`,
    '',
    '— Shared from QALB (قلب)',
  ].join('\n');
}

export function formatSavedItemShareText(item: {
  title: string;
  subtitle?: string;
  arabic?: string;
  translation?: string;
  reference?: string;
}): string {
  const parts = [item.title];
  if (item.subtitle) parts.push(item.subtitle);
  if (item.arabic) {
    parts.push('', item.arabic);
  }
  if (item.translation) {
    parts.push('', item.translation);
  }
  if (item.reference) {
    parts.push('', `Reference: ${item.reference}`);
  }
  parts.push('', '— Shared from QALB (قلب)');
  return parts.join('\n');
}

export async function copyToClipboard(
  text: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
  } catch {
    // fall through to textarea copy fallback
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) return { ok: true };
    }
  } catch {
    // ignore and report error below
  }

  return {
    ok: false,
    error: 'Clipboard access was blocked by this browser. Please select and copy manually.',
  };
}

export async function shareIslamicText(payload: {
  title: string;
  text: string;
}): Promise<{
  ok: boolean;
  method: 'share' | 'clipboard' | 'cancelled' | 'failed';
  error?: string;
}> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: payload.title, text: payload.text });
      return { ok: true, method: 'share' };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, method: 'cancelled' };
    }
    // Fall back to clipboard if navigator.share fails due to iframe permissions
  }

  const clip = await copyToClipboard(payload.text);
  if (clip.ok) {
    return { ok: true, method: 'clipboard' };
  }
  return { ok: false, method: 'failed', error: clip.error };
}

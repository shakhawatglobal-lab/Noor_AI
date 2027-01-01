import type { ParsedReelUrl, ReelProvider } from '../types/reels.ts';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);

const FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
]);

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const NUMERIC_ID_RE = /^[0-9]{6,25}$/;
const FB_WATCH_CODE_RE = /^[A-Za-z0-9_-]{4,40}$/;

export function isValidReelSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,48}$/.test(slug);
}

/**
 * Validates that an optional creator URL is a safe https:// link with no credentials.
 */
export function sanitizeExternalHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    if (!u.hostname || u.hostname === 'localhost') return null;
    u.protocol = 'https:';
    return u.toString().slice(0, 500);
  } catch {
    return null;
  }
}

/**
 * Strictly validates a YouTube or Facebook public video/reel URL, extracts the
 * provider identifier, and generates canonical & official embed URLs.
 * Never downloads, scrapes, or fetches third-party content.
 */
export function parseAndValidateReelUrl(
  rawUrl: string
): { ok: true; data: ParsedReelUrl } | { ok: false; error: string } {
  if (typeof rawUrl !== 'string') {
    return { ok: false, error: 'Please provide a valid video URL.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 600) {
    return { ok: false, error: 'Video URL must be between 1 and 600 characters.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Include https:// at the beginning.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only HTTPS/HTTP YouTube or Facebook URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.has(host)) {
    return parseYouTubeUrl(parsed, host);
  }
  if (FACEBOOK_HOSTS.has(host)) {
    return parseFacebookUrl(parsed, host);
  }

  return {
    ok: false,
    error: 'Only public YouTube and supported Facebook video/reel URLs are allowed.',
  };
}

function buildYouTubeResult(videoId: string): ParsedReelUrl {
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  // Preserve official YouTube player, branding, ads, and controls.
  const embedUrl = `https://www.youtube.com/embed/${videoId}?playsinline=1&rel=0&enablejsapi=1`;
  return {
    provider: 'youtube',
    providerVideoId: videoId,
    canonicalUrl,
    embedUrl,
    embedSupported: true,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

function parseYouTubeUrl(
  parsed: URL,
  host: string
): { ok: true; data: ParsedReelUrl } | { ok: false; error: string } {
  const parts = parsed.pathname.split('/').filter(Boolean);
  let candidate = '';

  if (host === 'youtu.be') {
    candidate = parts[0] ?? '';
  } else if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
    candidate = parts[1] ?? '';
  } else if (parts[0] === 'watch' || parts.length === 0) {
    candidate = parsed.searchParams.get('v') ?? '';
  }

  if (!YOUTUBE_ID_RE.test(candidate)) {
    return {
      ok: false,
      error:
        'Could not extract a valid 11-character YouTube video ID. Supported formats: watch?v=..., /shorts/..., or youtu.be/...',
    };
  }

  return { ok: true, data: buildYouTubeResult(candidate) };
}

function parseFacebookUrl(
  parsed: URL,
  host: string
): { ok: true; data: ParsedReelUrl } | { ok: false; error: string } {
  const parts = parsed.pathname.split('/').filter(Boolean);

  // fb.watch/<code/> short links are valid public Facebook video links,
  // but require opening externally if Meta's plugin cannot resolve the redirect.
  if (host === 'fb.watch') {
    const code = parts[0] ?? '';
    if (!FB_WATCH_CODE_RE.test(code)) {
      return { ok: false, error: 'Invalid fb.watch video link.' };
    }
    const canonicalUrl = `https://fb.watch/${code}/`;
    const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&playsinline=1`;
    return {
      ok: true,
      data: {
        provider: 'facebook',
        providerVideoId: `fbwatch_${code}`,
        canonicalUrl,
        embedUrl,
        // Mark false by default so UI honestly offers Open on Facebook if embed is blocked
        embedSupported: false,
        thumbnailUrl: null,
      },
    };
  }

  // facebook.com/reel/<id>
  if (parts[0] === 'reel' && parts[1] && NUMERIC_ID_RE.test(parts[1])) {
    const id = parts[1];
    const canonicalUrl = `https://www.facebook.com/reel/${id}/`;
    const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&playsinline=1`;
    return {
      ok: true,
      data: {
        provider: 'facebook',
        providerVideoId: id,
        canonicalUrl,
        embedUrl,
        embedSupported: true,
        thumbnailUrl: null,
      },
    };
  }

  // facebook.com/watch/?v=<id>
  if (parts[0] === 'watch') {
    const id = parsed.searchParams.get('v') ?? '';
    if (NUMERIC_ID_RE.test(id)) {
      const canonicalUrl = `https://www.facebook.com/watch/?v=${id}`;
      const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&playsinline=1`;
      return {
        ok: true,
        data: {
          provider: 'facebook',
          providerVideoId: id,
          canonicalUrl,
          embedUrl,
          embedSupported: true,
          thumbnailUrl: null,
        },
      };
    }
  }

  // facebook.com/<page>/videos/<id> or /<page>/videos/<slug>/<id>
  const videosIdx = parts.indexOf('videos');
  if (videosIdx >= 1) {
    const tail = parts.slice(videosIdx + 1);
    const idCandidate = [...tail].reverse().find((seg) => NUMERIC_ID_RE.test(seg));
    if (idCandidate) {
      const pageSegment = parts[0].replace(/[^A-Za-z0-9._-]/g, '');
      const canonicalUrl = `https://www.facebook.com/${pageSegment}/videos/${idCandidate}/`;
      const embedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&playsinline=1`;
      return {
        ok: true,
        data: {
          provider: 'facebook',
          providerVideoId: idCandidate,
          canonicalUrl,
          embedUrl,
          embedSupported: true,
          thumbnailUrl: null,
        },
      };
    }
  }

  return {
    ok: false,
    error:
      'Unsupported Facebook URL. Use a public /reel/<id>, /watch/?v=<id>, /<page>/videos/<id>, or fb.watch link.',
  };
}

export function buildSafeEmbedSrc(provider: ReelProvider, embedUrl: string): string | null {
  try {
    const u = new URL(embedUrl);
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (provider === 'youtube') {
      if (host !== 'www.youtube.com' && host !== 'www.youtube-nocookie.com') return null;
      if (!u.pathname.startsWith('/embed/')) return null;
      return u.toString();
    }
    if (provider === 'facebook') {
      if (host !== 'www.facebook.com') return null;
      if (u.pathname !== '/plugins/video.php') return null;
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export interface ReelFeedCursor {
  isFeatured: 0 | 1;
  publishedAt: string;
  id: string;
}

export function encodeReelCursor(cursor: ReelFeedCursor): string {
  const payload = JSON.stringify([cursor.isFeatured, cursor.publishedAt, cursor.id]);
  if (typeof btoa === 'function') {
    return btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(payload, 'utf-8').toString('base64url');
}

export function decodeReelCursor(raw: string | null | undefined): ReelFeedCursor | null {
  if (!raw || typeof raw !== 'string' || raw.length > 260) return null;
  try {
    let text = '';
    if (typeof atob === 'function') {
      const norm = raw.replace(/-/g, '+').replace(/_/g, '/');
      const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
      text = atob(norm + pad);
    } else {
      text = Buffer.from(raw, 'base64url').toString('utf-8');
    }
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.length !== 3) return null;
    const [feat, pub, id] = parsed;
    if ((feat !== 0 && feat !== 1) || typeof pub !== 'string' || typeof id !== 'string') {
      return null;
    }
    if (!pub || pub.length > 40 || !id || id.length > 80) return null;
    return { isFeatured: feat, publishedAt: pub, id };
  } catch {
    return null;
  }
}

const YOUTUBE_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{12,64}$/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;

export function isValidYouTubeVideoId(id: unknown): id is string {
  return typeof id === 'string' && YOUTUBE_ID_RE.test(id);
}

export function isValidYouTubePlaylistId(id: unknown): id is string {
  return typeof id === 'string' && YOUTUBE_PLAYLIST_ID_RE.test(id);
}

export function isValidYouTubeChannelId(id: unknown): id is string {
  return typeof id === 'string' && YOUTUBE_CHANNEL_ID_RE.test(id);
}

/**
 * Accepts a YouTube playlist URL (e.g. youtube.com/playlist?list=PL...) or a raw playlist ID.
 * Never fetches third-party pages; strictly validates host, scheme, and ID format.
 */
export function parseAndValidateYouTubePlaylistInput(
  rawInput: string
): { ok: true; playlistId: string; canonicalUrl: string } | { ok: false; error: string } {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Please provide a valid YouTube playlist URL or ID.' };
  }
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 600) {
    return { ok: false, error: 'Playlist input must be between 1 and 600 characters.' };
  }

  if (YOUTUBE_PLAYLIST_ID_RE.test(trimmed) && !trimmed.includes('/') && !trimmed.includes(':')) {
    return {
      ok: true,
      playlistId: trimmed,
      canonicalUrl: `https://www.youtube.com/playlist?list=${trimmed}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Enter a valid YouTube playlist ID (e.g. PL...) or full youtube.com/playlist?list=... URL.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only HTTPS/HTTP YouTube playlist URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }
  if (!YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, error: 'Only public YouTube playlist URLs are allowed.' };
  }

  const listId = parsed.searchParams.get('list') ?? '';
  if (!YOUTUBE_PLAYLIST_ID_RE.test(listId)) {
    return { ok: false, error: 'Could not extract a valid YouTube playlist ID from the list parameter.' };
  }

  return {
    ok: true,
    playlistId: listId,
    canonicalUrl: `https://www.youtube.com/playlist?list=${listId}`,
  };
}

/**
 * Accepts a YouTube channel ID (UC...) or https://www.youtube.com/channel/UC... URL.
 */
export function parseAndValidateYouTubeChannelInput(
  rawInput: string
): { ok: true; channelId: string } | { ok: false; error: string } {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Please provide a valid YouTube channel ID (UC...) or channel URL.' };
  }
  const trimmed = rawInput.trim();
  if (YOUTUBE_CHANNEL_ID_RE.test(trimmed)) {
    return { ok: true, channelId: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Enter a valid YouTube channel ID starting with "UC" (24 chars) or youtube.com/channel/UC... URL.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only HTTPS/HTTP YouTube channel URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }
  if (!YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, error: 'Only public YouTube channel URLs are allowed.' };
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts[0] === 'channel' && parts[1] && YOUTUBE_CHANNEL_ID_RE.test(parts[1])) {
    return { ok: true, channelId: parts[1] };
  }

  return {
    ok: false,
    error: 'Use a canonical channel ID (UC...) or youtube.com/channel/UC... URL to avoid extra API lookup quota.',
  };
}

/**
 * Parses YouTube Data API ISO-8601 duration strings (e.g. PT1M30S, PT45S, PT1H2M) into seconds.
 */
export function parseIso8601DurationSeconds(raw: string | null | undefined): number | null {
  if (typeof raw !== 'string') return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(raw.trim());
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  if (!Number.isFinite(total) || total <= 0 || total > 86400) return null;
  return total;
}

/**
 * Best-effort indicator for vertical YouTube Shorts using permitted API metadata.
 */
export function isLikelyYouTubeShort(input: {
  durationSeconds?: number | null;
  title?: string | null;
  description?: string | null;
}): boolean {
  const text = `${input.title ?? ''} ${input.description ?? ''}`.toLowerCase();
  if (text.includes('#shorts') || text.includes('#short')) return true;
  if (typeof input.durationSeconds === 'number' && input.durationSeconds > 0 && input.durationSeconds <= 180) {
    return true;
  }
  return false;
}

/**
 * Extracts a validated 11-char YouTube video ID from a canonical/embed URL or raw ID.
 */
export function extractYouTubeVideoId(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed;
  const parsed = parseAndValidateReelUrl(trimmed);
  if (parsed.ok && parsed.data.provider === 'youtube') {
    return parsed.data.providerVideoId;
  }
  return null;
}


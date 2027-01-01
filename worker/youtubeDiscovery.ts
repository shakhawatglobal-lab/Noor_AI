/**
 * QALB Islamic Reels — Phase 2: YouTube Data API v3 Backend Discovery Client
 *
 * Security & Compliance Guarantees:
 * - Reads YOUTUBE_API_KEY exclusively from Cloudflare Worker secrets (never client-side).
 * - Never includes or logs API keys in responses or error messages.
 * - Outbound requests are strictly pinned to https://www.googleapis.com/youtube/v3/*.
 * - Stores metadata ONLY in D1 (never downloads, proxies, caches, or rehosts video files).
 * - Discovered videos always enter `status = 'pending'` for explicit admin moderation.
 * - Uses INSERT OR IGNORE on UNIQUE(provider, provider_video_id) to prevent duplicates.
 */
import type {
  ReelDiscoveryJob,
  ReelDiscoverySource,
  ReelDiscoveryStatusResponse,
  YouTubeDiscoveryRunResponse,
  YouTubeVideoMetadataPreview,
} from '../src/types/reels.ts';
import {
  isLikelyYouTubeShort,
  isValidYouTubeChannelId,
  isValidYouTubePlaylistId,
  isValidYouTubeVideoId,
  parseIso8601DurationSeconds,
  sanitizeExternalHttpsUrl,
} from '../src/utils/reelUrl.ts';
import type { Env } from './types.ts';
import {
  getReelAdminSettings,
  listReelDiscoverySources,
} from './reelsDb.ts';

const YT_API_BASE = 'https://www.googleapis.com/youtube/v3';
const YT_FETCH_TIMEOUT_MS = 10_000;
const MAX_BATCH_IDS = 50;
const MAX_KEYWORD_PAGES = 3;
const MAX_PLAYLIST_PAGES = 5;
const MAX_SOURCES_PER_BATCH = 5;

interface YouTubeThumbnailEntry {
  url?: string;
  width?: number;
  height?: number;
}

interface YouTubeVideoApiItem {
  id?: string;
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    liveBroadcastContent?: string;
    thumbnails?: {
      maxres?: YouTubeThumbnailEntry;
      standard?: YouTubeThumbnailEntry;
      high?: YouTubeThumbnailEntry;
      medium?: YouTubeThumbnailEntry;
      default?: YouTubeThumbnailEntry;
    };
  };
  contentDetails?: {
    duration?: string;
  };
  status?: {
    uploadStatus?: string;
    privacyStatus?: string;
    embeddable?: boolean;
  };
}

interface YouTubeSearchListResponse {
  items?: Array<{ id?: { videoId?: string } }>;
  nextPageToken?: string;
}

interface YouTubePlaylistItemsResponse {
  items?: Array<{ contentDetails?: { videoId?: string }; snippet?: { resourceId?: { videoId?: string } } }>;
  nextPageToken?: string;
}

interface YouTubeVideosListResponse {
  items?: YouTubeVideoApiItem[];
}

interface YouTubeVideoCandidate extends YouTubeVideoMetadataPreview {
  /** Full untrimmed snippet description used strictly for Islamic relevance matching. */
  rawDescription: string;
}

interface DiscoveryPageResult {
  videoIds: string[];
  nextPageToken: string | null;
}

interface DiscoveryJobRow {
  id: string;
  source_id: string | null;
  provider: 'youtube' | 'facebook';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'skipped';
  candidates_found: number;
  candidates_inserted: number;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
}

const ISLAMIC_RELEVANCE_TERMS = [
  'islam',
  'islamic',
  'islami',
  'quran',
  'qur\'an',
  'surah',
  'ayah',
  'verse',
  'hadith',
  'sunnah',
  'dua',
  'dhikr',
  'zikr',
  'allah',
  'prophet',
  'muhammad',
  'ramadan',
  'salah',
  'prayer',
  'namaz',
  'jummah',
  'masjid',
  'mosque',
  'zakat',
  'hajj',
  'umrah',
  'seerah',
  'reminder',
  'tafsir',
  'tilawat',
  'recitation',
  'nasheed',
  'halal',
  'taqwa',
  'sabr',
  'tawakkul',
  'istighfar',
  'salawat',
  'qari',
  'sheikh',
  'shaykh',
  'mufti',
  'ustadh',
  'imam',
  'makkah',
  'madinah',
  'mecca',
  'medina',
  'deen',
  'iman',
  'jannah',
  'ummah',
  'bismillah',
  'alhamdulillah',
  'subhanallah',
  'mashallah',
  'inshallah',
  'tadabbur',
  'khutbah',
  'dawah',
  'fiqh',
  'akhirah',
  'bayan',
  'waz',
  'কুরআন',
  'হাদিস',
  'দোয়া',
  'ইসলাম',
  'নামাজ',
  'আল্লাহ',
  'রমজান',
  'ওয়াজ',
  'তাফসির',
  'তিলাওয়াত',
  'সূরা',
  'আয়াত',
  'নবী',
  'রাসূল',
  'القرآن',
  'قرآن',
  'حديث',
  'دعاء',
  'إسلام',
  'اسلام',
  'الله',
  'صلاة',
  'رمضان',
  'تلاوة',
  'سورة',
  'نبي',
  'رسول',
  'ذكر',
  'خطبة',
  'تفسير',
];

function cleanText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function scrubSecretFromError(message: string, apiKey?: string): string {
  let safe = message;
  if (apiKey && apiKey.length >= 6) {
    safe = safe.split(apiKey).join('[REDACTED]');
  }
  return safe.replace(/key=[A-Za-z0-9_-]+/gi, 'key=[REDACTED]').slice(0, 260);
}

function pickBestThumbnail(
  thumbs: YouTubeVideoApiItem['snippet'] extends infer S
    ? S extends { thumbnails?: infer T }
      ? T
      : undefined
    : undefined,
  videoId: string
): string {
  const candidates = [
    thumbs?.high?.url,
    thumbs?.medium?.url,
    thumbs?.standard?.url,
    thumbs?.default?.url,
    `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  ];
  for (const url of candidates) {
    const safe = sanitizeExternalHttpsUrl(url);
    if (safe) return safe;
  }
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

function rowToJob(row: DiscoveryJobRow): ReelDiscoveryJob {
  return {
    id: row.id,
    sourceId: row.source_id,
    provider: row.provider,
    status: row.status,
    candidatesFound: Number(row.candidates_found ?? 0),
    candidatesInserted: Number(row.candidates_inserted ?? 0),
    errorMessage: row.error_message,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('no such table');
}

function matchesIslamicRelevance(title: string, description: string): boolean {
  const haystack = `${title} ${description}`.toLowerCase();
  return ISLAMIC_RELEVANCE_TERMS.some((term) => haystack.includes(term));
}

async function youtubeApiGetJson<T>(
  endpoint: 'search' | 'videos' | 'playlistItems',
  params: Record<string, string>,
  apiKey: string
): Promise<T> {
  const url = new URL(`${YT_API_BASE}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  url.searchParams.set('key', apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), YT_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      let reason = '';
      try {
        const errBody = (await res.json()) as {
          error?: { message?: string; errors?: Array<{ reason?: string }> };
        };
        const apiReason = errBody?.error?.errors?.[0]?.reason;
        const apiMsg = errBody?.error?.message;
        if (apiReason === 'quotaExceeded' || apiReason === 'dailyLimitExceeded') {
          reason = 'YouTube Data API daily quota exceeded. Try again after quota reset.';
        } else if (apiReason === 'keyInvalid') {
          reason = 'YOUTUBE_API_KEY is invalid. Verify the Cloudflare Worker secret.';
        } else if (apiReason === 'accessNotConfigured') {
          reason = 'YouTube Data API v3 is not enabled on the Google Cloud project.';
        } else if (apiMsg) {
          reason = apiMsg;
        }
      } catch {
        // Fallback to HTTP status message below
      }
      throw new Error(
        scrubSecretFromError(
          reason || `YouTube API request failed (HTTP ${res.status}).`,
          apiKey
        )
      );
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('YouTube Data API request timed out.');
    }
    throw new Error(
      scrubSecretFromError(err instanceof Error ? err.message : 'YouTube API error.', apiKey)
    );
  } finally {
    clearTimeout(timer);
  }
}

export function isYouTubeApiConfigured(env: Env): boolean {
  return Boolean(typeof env.YOUTUBE_API_KEY === 'string' && env.YOUTUBE_API_KEY.trim().length >= 16);
}

/**
 * Lightweight 1-quota-unit connectivity check using Google's official IFrame API sample video ID.
 * Never returns or logs env.YOUTUBE_API_KEY.
 */
export async function testYouTubeApiConnectivity(env: Env): Promise<{
  ok: boolean;
  configured: boolean;
  status: 'connected' | 'not_configured' | 'error';
  message: string;
  quotaUnitsUsed: number;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  if (!isYouTubeApiConfigured(env)) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      message: 'YOUTUBE_API_KEY is not configured in Cloudflare Worker secrets.',
      quotaUnitsUsed: 0,
      checkedAt,
    };
  }
  const apiKey = env.YOUTUBE_API_KEY!.trim();
  try {
    const res = await youtubeApiGetJson<YouTubeVideosListResponse>(
      'videos',
      {
        part: 'id',
        id: 'M7lc1UVf-VE',
        maxResults: '1',
      },
      apiKey
    );
    const count = Array.isArray(res.items) ? res.items.length : 0;
    return {
      ok: true,
      configured: true,
      status: 'connected',
      message:
        count > 0
          ? 'YouTube Data API v3 connected successfully (1 quota unit used).'
          : 'YouTube Data API v3 responded successfully (1 quota unit used).',
      quotaUnitsUsed: 1,
      checkedAt,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      status: 'error',
      message: scrubSecretFromError(
        err instanceof Error ? err.message : 'Unable to reach YouTube Data API v3.',
        apiKey
      ),
      quotaUnitsUsed: 1,
      checkedAt,
    };
  }
}

async function fetchYouTubeVideoCandidates(
  videoIds: string[],
  apiKey: string
): Promise<YouTubeVideoCandidate[]> {
  const uniqueIds = Array.from(new Set(videoIds.filter(isValidYouTubeVideoId)));
  if (uniqueIds.length === 0) return [];

  const results: YouTubeVideoCandidate[] = [];
  for (let i = 0; i < uniqueIds.length; i += MAX_BATCH_IDS) {
    const chunk = uniqueIds.slice(i, i + MAX_BATCH_IDS);
    const data = await youtubeApiGetJson<YouTubeVideosListResponse>(
      'videos',
      {
        part: 'snippet,contentDetails,status',
        id: chunk.join(','),
        maxResults: String(chunk.length),
      },
      apiKey
    );

    const items = data.items ?? [];
    for (const item of items) {
      const id = item.id;
      if (!isValidYouTubeVideoId(id)) continue;
      const privacyStatus = item.status?.privacyStatus ?? 'unknown';
      const uploadStatus = item.status?.uploadStatus ?? 'processed';
      if (uploadStatus === 'deleted' || uploadStatus === 'rejected' || uploadStatus === 'failed') {
        continue;
      }

      const title = cleanText(item.snippet?.title, 160) ?? '';
      if (!title) continue;
      const rawDescription = typeof item.snippet?.description === 'string'
        ? item.snippet.description
        : '';
      const description = cleanText(rawDescription, 500) ?? '';
      const creatorName = cleanText(item.snippet?.channelTitle, 100) ?? 'YouTube Creator';
      const channelId = item.snippet?.channelId;
      const creatorUrl = isValidYouTubeChannelId(channelId)
        ? `https://www.youtube.com/channel/${channelId}`
        : null;
      const durationSeconds = parseIso8601DurationSeconds(item.contentDetails?.duration);
      const thumbnailUrl = pickBestThumbnail(item.snippet?.thumbnails, id);
      const embeddable = item.status?.embeddable !== false;

      results.push({
        videoId: id,
        canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
        embedUrl: `https://www.youtube.com/embed/${id}?playsinline=1&rel=0&enablejsapi=1`,
        title,
        description,
        rawDescription,
        creatorName,
        creatorUrl,
        thumbnailUrl,
        durationSeconds,
        embeddable,
        privacyStatus,
        isLikelyShort: isLikelyYouTubeShort({ durationSeconds, title, description }),
      });
    }
  }

  return results;
}

/**
 * Fetches metadata for a batch of YouTube video IDs (1 quota unit per 50 IDs).
 */
export async function fetchYouTubeVideosBatch(
  videoIds: string[],
  apiKey: string
): Promise<YouTubeVideoMetadataPreview[]> {
  const candidates = await fetchYouTubeVideoCandidates(videoIds.slice(0, MAX_BATCH_IDS), apiKey);
  return candidates.map(({ rawDescription: _rawDescription, ...preview }) => preview);
}

/**
 * Fetches metadata for a single YouTube video ID and verifies it is public & available.
 */
export async function lookupSingleYouTubeVideo(
  videoId: string,
  apiKey: string
): Promise<YouTubeVideoMetadataPreview> {
  if (!isValidYouTubeVideoId(videoId)) {
    throw new Error('Invalid YouTube video ID.');
  }
  const items = await fetchYouTubeVideosBatch([videoId], apiKey);
  const found = items[0];
  if (!found) {
    throw new Error('YouTube video was not found, deleted, or is unavailable.');
  }
  if (found.privacyStatus !== 'public') {
    throw new Error(`This YouTube video is "${found.privacyStatus}" and cannot be added publicly.`);
  }
  return found;
}

async function fetchKeywordPage(
  query: string,
  pageSize: number,
  language: string,
  apiKey: string,
  pageToken?: string | null
): Promise<DiscoveryPageResult> {
  const safeMax = Math.min(25, Math.max(1, Math.floor(pageSize)));
  const params: Record<string, string> = {
    part: 'snippet',
    type: 'video',
    q: query.slice(0, 120),
    maxResults: String(safeMax),
    order: 'relevance',
    safeSearch: 'strict',
    videoEmbeddable: 'true',
    videoDuration: 'short',
    relevanceLanguage: language === 'bn' ? 'bn' : language === 'ar' ? 'ar' : 'en',
  };
  if (pageToken) {
    params.pageToken = pageToken;
  }
  const data = await youtubeApiGetJson<YouTubeSearchListResponse>('search', params, apiKey);
  return {
    videoIds: (data.items ?? [])
      .map((item) => item.id?.videoId ?? '')
      .filter(isValidYouTubeVideoId),
    nextPageToken: typeof data.nextPageToken === 'string' && data.nextPageToken.length > 0
      ? data.nextPageToken
      : null,
  };
}

async function fetchPlaylistPage(
  playlistId: string,
  pageSize: number,
  apiKey: string,
  pageToken?: string | null
): Promise<DiscoveryPageResult> {
  if (!isValidYouTubePlaylistId(playlistId)) {
    throw new Error('Invalid YouTube playlist ID.');
  }
  const safeMax = Math.min(50, Math.max(1, Math.floor(pageSize)));
  const params: Record<string, string> = {
    part: 'contentDetails,snippet',
    playlistId,
    maxResults: String(safeMax),
  };
  if (pageToken) {
    params.pageToken = pageToken;
  }
  const data = await youtubeApiGetJson<YouTubePlaylistItemsResponse>('playlistItems', params, apiKey);
  return {
    videoIds: (data.items ?? [])
      .map((item) => item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId ?? '')
      .filter(isValidYouTubeVideoId),
    nextPageToken: typeof data.nextPageToken === 'string' && data.nextPageToken.length > 0
      ? data.nextPageToken
      : null,
  };
}

async function fetchSourcePage(
  source: ReelDiscoverySource,
  limit: number,
  apiKey: string,
  pageToken?: string | null
): Promise<DiscoveryPageResult> {
  if (source.sourceKind === 'youtube_keyword') {
    // Request a healthy page size (>= 15, max 25) so duplicates on page 1 don't starve new results.
    const pageSize = Math.min(25, Math.max(limit * 2, 15));
    return fetchKeywordPage(source.queryOrId, pageSize, source.language, apiKey, pageToken);
  }
  if (source.sourceKind === 'youtube_channel') {
    if (!isValidYouTubeChannelId(source.queryOrId)) {
      throw new Error('Channel source must use a valid UC... channel ID.');
    }
    // Convert UC... channel ID to its uploads playlist (UU...) to avoid a 100-unit search.list call.
    const uploadsPlaylistId = `UU${source.queryOrId.slice(2)}`;
    const pageSize = Math.min(50, Math.max(limit * 2, 25));
    return fetchPlaylistPage(uploadsPlaylistId, pageSize, apiKey, pageToken);
  }
  if (source.sourceKind === 'youtube_playlist') {
    const pageSize = Math.min(50, Math.max(limit * 2, 25));
    return fetchPlaylistPage(source.queryOrId, pageSize, apiKey, pageToken);
  }
  throw new Error(`Unsupported YouTube source kind: ${source.sourceKind}`);
}

/**
 * Checks which YouTube video IDs already exist in `reels` (any status: pending, approved, rejected, disabled)
 * so duplicates are skipped accurately BEFORE slicing to the insertion limit or calling videos.list.
 */
async function getExistingYouTubeVideoIds(
  db: D1Database,
  videoIds: string[]
): Promise<Set<string>> {
  const existing = new Set<string>();
  const unique = Array.from(new Set(videoIds.filter(isValidYouTubeVideoId)));
  if (unique.length === 0) return existing;

  for (let i = 0; i < unique.length; i += MAX_BATCH_IDS) {
    const chunk = unique.slice(i, i + MAX_BATCH_IDS);
    const placeholders = chunk.map(() => '?').join(', ');
    const res = await db
      .prepare(
        `SELECT provider_video_id FROM reels
         WHERE provider = 'youtube' AND provider_video_id IN (${placeholders})`
      )
      .bind(...chunk)
      .all<{ provider_video_id: string }>();
    for (const row of res.results ?? []) {
      if (row.provider_video_id) existing.add(row.provider_video_id);
    }
  }
  return existing;
}

export async function countPendingReels(db: D1Database): Promise<number> {
  try {
    const row = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM reels WHERE status = 'pending'`)
      .first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  } catch (err) {
    if (isMissingTableError(err)) return 0;
    throw err;
  }
}

export async function listReelDiscoveryJobs(
  db: D1Database,
  limit = 30
): Promise<ReelDiscoveryJob[]> {
  try {
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
    const res = await db
      .prepare(
        `SELECT id, source_id, provider, status, candidates_found, candidates_inserted,
                error_message, started_at, finished_at
         FROM reel_discovery_jobs
         ORDER BY started_at DESC
         LIMIT ?`
      )
      .bind(safeLimit)
      .all<DiscoveryJobRow>();
    return (res.results ?? []).map(rowToJob);
  } catch (err) {
    if (isMissingTableError(err)) return [];
    throw err;
  }
}

export async function getReelDiscoveryStatus(env: Env): Promise<ReelDiscoveryStatusResponse> {
  const [settings, pendingCount, recentJobs] = await Promise.all([
    getReelAdminSettings(env.DB),
    countPendingReels(env.DB),
    listReelDiscoveryJobs(env.DB, 20),
  ]);
  return {
    youtubeConfigured: isYouTubeApiConfigured(env),
    pendingCount,
    lastJob: recentJobs[0] ?? null,
    recentJobs,
    settings,
  };
}

async function runSingleYouTubeSource(
  env: Env,
  source: ReelDiscoverySource,
  remainingQueueSlots: number,
  maxPendingPerRun: number,
  apiKey: string
): Promise<ReelDiscoveryJob> {
  const jobId = `job-${crypto.randomUUID()}`;
  const startedAt = new Date().toISOString();
  const limit = Math.max(
    1,
    Math.min(source.maxItemsPerRun, maxPendingPerRun, remainingQueueSlots, 25)
  );
  const maxPages = source.sourceKind === 'youtube_keyword' ? MAX_KEYWORD_PAGES : MAX_PLAYLIST_PAGES;

  await env.DB
    .prepare(
      `INSERT INTO reel_discovery_jobs (
        id, source_id, provider, status, candidates_found, candidates_inserted, started_at
      ) VALUES (?, ?, 'youtube', 'running', 0, 0, ?)`
    )
    .bind(jobId, source.id, startedAt)
    .run();

  let foundCount = 0;
  let insertedCount = 0;
  let duplicatesSkipped = 0;
  let pagesFetched = 0;
  let queriesExecuted = 0;
  let insertErrorCount = 0;
  let firstInsertError: string | null = null;
  const seenInRun = new Set<string>();

  try {
    let pageToken: string | null = null;

    while (pagesFetched < maxPages && insertedCount < limit) {
      const page = await fetchSourcePage(source, limit - insertedCount, apiKey, pageToken);
      pagesFetched += 1;
      queriesExecuted += 1;

      const uniquePageIds: string[] = [];
      for (const vid of page.videoIds) {
        if (seenInRun.has(vid)) {
          duplicatesSkipped += 1;
          continue;
        }
        seenInRun.add(vid);
        uniquePageIds.push(vid);
      }

      if (uniquePageIds.length > 0) {
        // Pre-filter already-known DB IDs BEFORE calling videos.list or slicing to `limit`.
        const existingIds = await getExistingYouTubeVideoIds(env.DB, uniquePageIds);
        const newIds: string[] = [];
        for (const vid of uniquePageIds) {
          if (existingIds.has(vid)) {
            duplicatesSkipped += 1;
          } else {
            newIds.push(vid);
          }
        }

        if (newIds.length > 0) {
          const candidates = await fetchYouTubeVideoCandidates(newIds, apiKey);
          // Keep only public & embeddable videos; for keyword searches check relevance on full description.
          const eligible = candidates
            .filter((item) => item.privacyStatus === 'public' && item.embeddable)
            .filter((item) =>
              source.sourceKind === 'youtube_keyword'
                ? matchesIslamicRelevance(item.title, item.rawDescription)
                : true
            )
            // Prioritize vertical Shorts first
            .sort((a, b) => Number(b.isLikelyShort) - Number(a.isLikelyShort));

          foundCount += eligible.length;

          const remaining = limit - insertedCount;
          const toInsert = eligible.slice(0, remaining);
          const now = new Date().toISOString();

          for (const item of toInsert) {
            const reelId = `reel-${crypto.randomUUID()}`;
            const note = item.isLikelyShort
              ? `[Auto-discovered: YouTube Short · ${source.label}]`
              : `[Auto-discovered: YouTube Video · ${source.label}]`;

            try {
              const res = await env.DB
                .prepare(
                  `INSERT OR IGNORE INTO reels (
                    id, provider, provider_video_id, source_type, source_url, canonical_url,
                    embed_url, embed_supported, title, description, creator_name, creator_url,
                    thumbnail_url, duration_seconds, language, category_slug, status,
                    is_featured, report_count, moderation_note, approved_at, approved_by,
                    published_at, created_at, updated_at, created_by
                  ) VALUES (?, 'youtube', ?, 'youtube_api', ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0, ?, NULL, NULL, NULL, ?, ?, 'youtube-discovery')`
                )
                .bind(
                  reelId,
                  item.videoId,
                  item.canonicalUrl,
                  item.canonicalUrl,
                  item.embedUrl,
                  item.title,
                  item.description || null,
                  item.creatorName || null,
                  item.creatorUrl,
                  item.thumbnailUrl,
                  item.durationSeconds,
                  source.language,
                  source.categorySlug,
                  note.slice(0, 300),
                  now,
                  now
                )
                .run();

              if (Number(res.meta?.changes ?? 0) > 0) {
                insertedCount += 1;
              } else {
                duplicatesSkipped += 1;
              }
            } catch (insertErr) {
              insertErrorCount += 1;
              if (!firstInsertError) {
                firstInsertError = scrubSecretFromError(
                  insertErr instanceof Error ? insertErr.message : 'Database insert failed.',
                  apiKey
                );
              }
            }
          }
        }
      }

      if (!page.nextPageToken || page.nextPageToken === pageToken) {
        break;
      }
      pageToken = page.nextPageToken;
    }

    const totalObservedFound = foundCount + duplicatesSkipped;
    const finishedAt = new Date().toISOString();
    const allInsertsFailed = insertErrorCount > 0 && insertedCount === 0 && foundCount > 0;
    const finalStatus: 'completed' | 'failed' = allInsertsFailed ? 'failed' : 'completed';
    const errorMessage =
      insertErrorCount > 0
        ? `${insertErrorCount} insert error(s): ${firstInsertError ?? 'unknown error'}`.slice(0, 260)
        : null;
    const summary =
      finalStatus === 'failed'
        ? `failed: ${errorMessage ?? 'Database inserts failed'}`.slice(0, 160)
        : insertErrorCount > 0
          ? `completed with errors (+${insertedCount} pending / ${foundCount} new / ${duplicatesSkipped} dup / ${insertErrorCount} err)`
          : `completed (+${insertedCount} pending / ${foundCount} new / ${duplicatesSkipped} dup / ${pagesFetched}p)`;

    await Promise.all([
      env.DB
        .prepare(
          `UPDATE reel_discovery_jobs
           SET status = ?, candidates_found = ?, candidates_inserted = ?,
               error_message = ?, finished_at = ?
           WHERE id = ?`
        )
        .bind(finalStatus, totalObservedFound, insertedCount, errorMessage, finishedAt, jobId)
        .run(),
      env.DB
        .prepare(
          `UPDATE reel_discovery_sources
           SET last_run_at = ?, last_status = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(finishedAt, summary, finishedAt, source.id)
        .run(),
    ]);

    return {
      id: jobId,
      sourceId: source.id,
      provider: 'youtube',
      status: finalStatus,
      candidatesFound: totalObservedFound,
      candidatesInserted: insertedCount,
      duplicatesSkipped,
      queriesExecuted,
      pagesFetched,
      errorMessage,
      startedAt,
      finishedAt,
    };
  } catch (err) {
    const safeErr = scrubSecretFromError(
      err instanceof Error ? err.message : 'Discovery failed.',
      apiKey
    );
    const totalObservedFound = foundCount + duplicatesSkipped;
    const finishedAt = new Date().toISOString();
    await Promise.all([
      env.DB
        .prepare(
          `UPDATE reel_discovery_jobs
           SET status = 'failed', candidates_found = ?, candidates_inserted = ?,
               error_message = ?, finished_at = ?
           WHERE id = ?`
        )
        .bind(totalObservedFound, insertedCount, safeErr, finishedAt, jobId)
        .run(),
      env.DB
        .prepare(
          `UPDATE reel_discovery_sources
           SET last_run_at = ?, last_status = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(finishedAt, `failed: ${safeErr.slice(0, 120)}`, finishedAt, source.id)
        .run(),
    ]);

    return {
      id: jobId,
      sourceId: source.id,
      provider: 'youtube',
      status: 'failed',
      candidatesFound: totalObservedFound,
      candidatesInserted: insertedCount,
      duplicatesSkipped,
      queriesExecuted,
      pagesFetched,
      errorMessage: safeErr,
      startedAt,
      finishedAt,
    };
  }
}

export async function runYouTubeDiscoveryBatch(
  env: Env,
  options?: {
    sourceId?: string;
    respectEnabledFlag?: boolean;
    respectInterval?: boolean;
    nowMs?: number;
  }
): Promise<YouTubeDiscoveryRunResponse> {
  if (!isYouTubeApiConfigured(env)) {
    return {
      ok: false,
      jobs: [],
      totalFound: 0,
      totalInserted: 0,
      duplicatesSkipped: 0,
      queriesExecuted: 0,
      pagesFetched: 0,
      errors: ['YOUTUBE_API_KEY is not configured in Cloudflare Worker secrets.'],
      skippedReason: 'YOUTUBE_API_KEY is not configured in Cloudflare Worker secrets.',
    };
  }
  const apiKey = env.YOUTUBE_API_KEY!.trim();
  const settings = await getReelAdminSettings(env.DB);
  if (options?.respectEnabledFlag && !settings.discoveryEnabled) {
    return {
      ok: true,
      jobs: [],
      totalFound: 0,
      totalInserted: 0,
      duplicatesSkipped: 0,
      queriesExecuted: 0,
      pagesFetched: 0,
      errors: [],
      skippedReason: 'Automatic discovery is disabled in settings.',
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const pendingCount = await countPendingReels(env.DB);
  let remainingQueue = Math.max(0, settings.maxTotalPendingQueue - pendingCount);
  if (remainingQueue === 0) {
    return {
      ok: true,
      jobs: [],
      totalFound: 0,
      totalInserted: 0,
      duplicatesSkipped: 0,
      queriesExecuted: 0,
      pagesFetched: 0,
      errors: [],
      skippedReason: `Pending moderation queue is full (${pendingCount}/${settings.maxTotalPendingQueue}).`,
    };
  }

  const allSources = await listReelDiscoverySources(env.DB);
  const intervalMs = Math.max(1, settings.discoveryIntervalHours) * 3_600_000;

  // Phase 2 strictly runs YouTube sources only (Facebook remains untouched for Phase 3).
  // Sort oldest-run / never-run sources first so no active query is starved by batch caps.
  const candidateSources = allSources
    .filter((src) => {
      if (src.provider !== 'youtube' || !src.isActive) return false;
      if (options?.sourceId && src.id !== options.sourceId) return false;
      if (options?.respectInterval && src.lastRunAt) {
        const lastMs = Date.parse(src.lastRunAt);
        if (Number.isFinite(lastMs) && nowMs - lastMs < intervalMs) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const aTime = a.lastRunAt ? Date.parse(a.lastRunAt) : 0;
      const bTime = b.lastRunAt ? Date.parse(b.lastRunAt) : 0;
      return aTime - bTime;
    });

  if (candidateSources.length === 0) {
    return {
      ok: true,
      jobs: [],
      totalFound: 0,
      totalInserted: 0,
      duplicatesSkipped: 0,
      queriesExecuted: 0,
      pagesFetched: 0,
      errors: [],
      skippedReason: options?.sourceId
        ? 'Selected YouTube source is not active or does not exist.'
        : 'No active YouTube discovery sources are due to run.',
    };
  }

  let remainingRunBudget = Math.max(1, settings.maxPendingPerRun);
  const jobs: ReelDiscoveryJob[] = [];
  let totalFound = 0;
  let totalInserted = 0;
  let totalDuplicatesSkipped = 0;
  let totalQueriesExecuted = 0;
  let totalPagesFetched = 0;
  const errors: string[] = [];

  // Process up to MAX_SOURCES_PER_BATCH sources per invocation; older/never-run sources rotate first.
  for (const source of candidateSources.slice(0, MAX_SOURCES_PER_BATCH)) {
    if (remainingQueue <= 0 || remainingRunBudget <= 0) break;
    const job = await runSingleYouTubeSource(
      env,
      source,
      remainingQueue,
      remainingRunBudget,
      apiKey
    );
    jobs.push(job);
    totalFound += job.candidatesFound;
    totalInserted += job.candidatesInserted;
    totalDuplicatesSkipped += job.duplicatesSkipped ?? 0;
    totalQueriesExecuted += job.queriesExecuted ?? 0;
    totalPagesFetched += job.pagesFetched ?? 0;
    if (job.errorMessage) {
      errors.push(`${source.label}: ${job.errorMessage}`);
    }
    remainingQueue -= job.candidatesInserted;
    remainingRunBudget -= job.candidatesInserted;
  }

  return {
    ok: jobs.every((j) => j.status !== 'failed'),
    jobs,
    totalFound,
    totalInserted,
    duplicatesSkipped: totalDuplicatesSkipped,
    queriesExecuted: totalQueriesExecuted,
    pagesFetched: totalPagesFetched,
    errors,
    skippedReason: null,
  };
}

/**
 * Scheduled Cloudflare Worker hook.
 * Checks at :00 and :30 UTC (exits immediately with zero D1 reads on 58/60 minutes)
 * so a single missed cron tick does not skip an entire hour.
 */
export async function runScheduledYouTubeDiscovery(env: Env, nowMs: number): Promise<void> {
  if (!isYouTubeApiConfigured(env)) return;
  const minute = new Date(nowMs).getUTCMinutes();
  if (minute !== 0 && minute !== 30) return;
  await runYouTubeDiscoveryBatch(env, {
    respectEnabledFlag: true,
    respectInterval: true,
    nowMs,
  });
}

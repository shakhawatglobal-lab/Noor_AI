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
}

interface YouTubePlaylistItemsResponse {
  items?: Array<{ contentDetails?: { videoId?: string }; snippet?: { resourceId?: { videoId?: string } } }>;
}

interface YouTubeVideosListResponse {
  items?: YouTubeVideoApiItem[];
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
  'কুরআন',
  'হাদিস',
  'দোয়া',
  'ইসলাম',
  'নামাজ',
  'আল্লাহ',
  'রমজান',
  'القرآن',
  'حديث',
  'دعاء',
  'إسلام',
  'الله',
  'صلاة',
  'رمضان',
  'تلاوة',
  'سورة',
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

/**
 * Fetches metadata for a batch of YouTube video IDs (1 quota unit per 50 IDs).
 */
export async function fetchYouTubeVideosBatch(
  videoIds: string[],
  apiKey: string
): Promise<YouTubeVideoMetadataPreview[]> {
  const uniqueIds = Array.from(new Set(videoIds.filter(isValidYouTubeVideoId))).slice(
    0,
    MAX_BATCH_IDS
  );
  if (uniqueIds.length === 0) return [];

  const data = await youtubeApiGetJson<YouTubeVideosListResponse>(
    'videos',
    {
      part: 'snippet,contentDetails,status',
      id: uniqueIds.join(','),
      maxResults: String(uniqueIds.length),
    },
    apiKey
  );

  const items = data.items ?? [];
  const results: YouTubeVideoMetadataPreview[] = [];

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
    const description = cleanText(item.snippet?.description, 500) ?? '';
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
      creatorName,
      creatorUrl,
      thumbnailUrl,
      durationSeconds,
      embeddable,
      privacyStatus,
      isLikelyShort: isLikelyYouTubeShort({ durationSeconds, title, description }),
    });
  }

  return results;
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

async function discoverKeywordVideoIds(
  query: string,
  maxItems: number,
  language: string,
  apiKey: string
): Promise<string[]> {
  const safeMax = Math.min(25, Math.max(1, Math.floor(maxItems)));
  const data = await youtubeApiGetJson<YouTubeSearchListResponse>(
    'search',
    {
      part: 'snippet',
      type: 'video',
      q: query.slice(0, 120),
      maxResults: String(safeMax),
      order: 'relevance',
      safeSearch: 'strict',
      videoEmbeddable: 'true',
      videoDuration: 'short',
      relevanceLanguage: language === 'bn' ? 'bn' : language === 'ar' ? 'ar' : 'en',
    },
    apiKey
  );
  return (data.items ?? [])
    .map((item) => item.id?.videoId ?? '')
    .filter(isValidYouTubeVideoId);
}

async function discoverPlaylistVideoIds(
  playlistId: string,
  maxItems: number,
  apiKey: string
): Promise<string[]> {
  if (!isValidYouTubePlaylistId(playlistId)) {
    throw new Error('Invalid YouTube playlist ID.');
  }
  const safeMax = Math.min(50, Math.max(1, Math.floor(maxItems)));
  const data = await youtubeApiGetJson<YouTubePlaylistItemsResponse>(
    'playlistItems',
    {
      part: 'contentDetails,snippet',
      playlistId,
      maxResults: String(safeMax),
    },
    apiKey
  );
  return (data.items ?? [])
    .map((item) => item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId ?? '')
    .filter(isValidYouTubeVideoId);
}

async function discoverChannelVideoIds(
  channelId: string,
  maxItems: number,
  apiKey: string
): Promise<string[]> {
  if (!isValidYouTubeChannelId(channelId)) {
    throw new Error('Channel source must use a valid UC... channel ID.');
  }
  // Convert UC... channel ID to its uploads playlist (UU...) to avoid a 100-unit search.list call.
  const uploadsPlaylistId = `UU${channelId.slice(2)}`;
  return discoverPlaylistVideoIds(uploadsPlaylistId, maxItems, apiKey);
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

  try {
    let videoIds: string[] = [];
    if (source.sourceKind === 'youtube_keyword') {
      videoIds = await discoverKeywordVideoIds(source.queryOrId, limit, source.language, apiKey);
    } else if (source.sourceKind === 'youtube_channel') {
      videoIds = await discoverChannelVideoIds(source.queryOrId, limit, apiKey);
    } else if (source.sourceKind === 'youtube_playlist') {
      videoIds = await discoverPlaylistVideoIds(source.queryOrId, limit, apiKey);
    } else {
      throw new Error(`Unsupported YouTube source kind: ${source.sourceKind}`);
    }

    const candidates = await fetchYouTubeVideosBatch(videoIds, apiKey);
    // Keep only public & embeddable videos; for keyword searches also apply Islamic relevance check.
    const eligible = candidates
      .filter((item) => item.privacyStatus === 'public' && item.embeddable)
      .filter((item) =>
        source.sourceKind === 'youtube_keyword'
          ? matchesIslamicRelevance(item.title, item.description)
          : true
      )
      // Prioritize vertical Shorts first
      .sort((a, b) => Number(b.isLikelyShort) - Number(a.isLikelyShort));

    foundCount = eligible.length;

    const toInsert = eligible.slice(0, limit);
    const now = new Date().toISOString();

    for (const item of toInsert) {
      const reelId = `reel-${crypto.randomUUID()}`;
      const note = item.isLikelyShort
        ? `[Auto-discovered: YouTube Short · ${source.label}]`
        : `[Auto-discovered: YouTube Video · ${source.label}]`;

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
      }
    }

    const finishedAt = new Date().toISOString();
    await Promise.all([
      env.DB
        .prepare(
          `UPDATE reel_discovery_jobs
           SET status = 'completed', candidates_found = ?, candidates_inserted = ?, finished_at = ?
           WHERE id = ?`
        )
        .bind(foundCount, insertedCount, finishedAt, jobId)
        .run(),
      env.DB
        .prepare(
          `UPDATE reel_discovery_sources
           SET last_run_at = ?, last_status = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(
          finishedAt,
          `completed (+${insertedCount} pending / ${foundCount} found)`,
          finishedAt,
          source.id
        )
        .run(),
    ]);

    return {
      id: jobId,
      sourceId: source.id,
      provider: 'youtube',
      status: 'completed',
      candidatesFound: foundCount,
      candidatesInserted: insertedCount,
      errorMessage: null,
      startedAt,
      finishedAt,
    };
  } catch (err) {
    const safeErr = scrubSecretFromError(
      err instanceof Error ? err.message : 'Discovery failed.',
      apiKey
    );
    const finishedAt = new Date().toISOString();
    await Promise.all([
      env.DB
        .prepare(
          `UPDATE reel_discovery_jobs
           SET status = 'failed', candidates_found = ?, candidates_inserted = ?,
               error_message = ?, finished_at = ?
           WHERE id = ?`
        )
        .bind(foundCount, insertedCount, safeErr, finishedAt, jobId)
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
      candidatesFound: foundCount,
      candidatesInserted: insertedCount,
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
      skippedReason: `Pending moderation queue is full (${pendingCount}/${settings.maxTotalPendingQueue}).`,
    };
  }

  const allSources = await listReelDiscoverySources(env.DB);
  const intervalMs = Math.max(1, settings.discoveryIntervalHours) * 3_600_000;

  // Phase 2 strictly runs YouTube sources only (Facebook remains untouched for Phase 3).
  const candidateSources = allSources.filter((src) => {
    if (src.provider !== 'youtube' || !src.isActive) return false;
    if (options?.sourceId && src.id !== options.sourceId) return false;
    if (options?.respectInterval && src.lastRunAt) {
      const lastMs = Date.parse(src.lastRunAt);
      if (Number.isFinite(lastMs) && nowMs - lastMs < intervalMs) {
        return false;
      }
    }
    return true;
  });

  if (candidateSources.length === 0) {
    return {
      ok: true,
      jobs: [],
      totalFound: 0,
      totalInserted: 0,
      skippedReason: options?.sourceId
        ? 'Selected YouTube source is not active or does not exist.'
        : 'No active YouTube discovery sources are due to run.',
    };
  }

  let remainingRunBudget = Math.max(1, settings.maxPendingPerRun);
  const jobs: ReelDiscoveryJob[] = [];
  let totalFound = 0;
  let totalInserted = 0;

  // Cap batch size to 5 sources per invocation to protect Worker subrequest & quota budgets.
  for (const source of candidateSources.slice(0, 5)) {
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
    remainingQueue -= job.candidatesInserted;
    remainingRunBudget -= job.candidatesInserted;
  }

  return {
    ok: jobs.every((j) => j.status !== 'failed'),
    jobs,
    totalFound,
    totalInserted,
    skippedReason: null,
  };
}

/**
 * Scheduled Cloudflare Worker hook.
 * Exits immediately with zero D1 reads on 59 of 60 minutes per hour or when key is unset.
 */
export async function runScheduledYouTubeDiscovery(env: Env, nowMs: number): Promise<void> {
  if (!isYouTubeApiConfigured(env)) return;
  if (new Date(nowMs).getUTCMinutes() !== 0) return;
  await runYouTubeDiscoveryBatch(env, {
    respectEnabledFlag: true,
    respectInterval: true,
    nowMs,
  });
}

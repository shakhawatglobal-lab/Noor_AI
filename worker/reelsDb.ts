import type {
  PublicReelItem,
  ReelAdminListResponse,
  ReelAdminSettings,
  ReelCategory,
  ReelDiscoverySource,
  ReelDiscoverySourceKind,
  ReelFeedResponse,
  ReelItem,
  ReelProvider,
  ReelReportItem,
  ReelReportReason,
  ReelReportStatus,
  ReelSourceType,
  ReelStatus,
} from '../src/types/reels.ts';
import {
  decodeReelCursor,
  encodeReelCursor,
  isValidReelSlug,
  parseAndValidateReelUrl,
  parseAndValidateYouTubeChannelInput,
  parseAndValidateYouTubePlaylistInput,
  sanitizeExternalHttpsUrl,
} from '../src/utils/reelUrl.ts';

interface ReelCategoryRow {
  id: string;
  slug: string;
  label_en: string;
  label_bn: string;
  label_ar: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface ReelRow {
  id: string;
  provider: ReelProvider;
  provider_video_id: string;
  source_type: ReelSourceType;
  source_url: string;
  canonical_url: string;
  embed_url: string;
  embed_supported: number;
  title: string;
  description: string | null;
  creator_name: string | null;
  creator_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  language: string;
  category_slug: string;
  status: ReelStatus;
  is_featured: number;
  report_count: number;
  moderation_note: string | null;
  approved_at: string | null;
  approved_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

interface ReelReportRow {
  id: string;
  reel_id: string;
  reel_title: string | null;
  reel_provider: ReelProvider | null;
  reel_status: ReelStatus | null;
  reason: ReelReportReason;
  details: string | null;
  status: ReelReportStatus;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}

interface ReelDiscoverySourceRow {
  id: string;
  provider: ReelProvider;
  source_kind: ReelDiscoverySourceKind;
  label: string;
  query_or_id: string;
  category_slug: string;
  language: string;
  max_items_per_run: number;
  is_active: number;
  last_run_at: string | null;
  last_status: string | null;
  created_at: string;
  updated_at: string;
}

interface ReelAdminSettingsRow {
  reels_enabled: number;
  discovery_enabled: number;
  discovery_interval_hours: number;
  max_pending_per_run: number;
  max_total_pending_queue: number;
  require_manual_approval: number;
  auto_hide_report_threshold: number;
  updated_at: string;
  updated_by: string | null;
}

const DEFAULT_CATEGORIES: ReelCategory[] = [
  { id: 'cat-for-you', slug: 'for-you', labelEn: 'For You', labelBn: 'আপনার জন্য', labelAr: 'لك', sortOrder: 0, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
  { id: 'cat-quran', slug: 'quran', labelEn: 'Quran', labelBn: 'কুরআন', labelAr: 'القرآن', sortOrder: 10, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
  { id: 'cat-hadith', slug: 'hadith', labelEn: 'Hadith', labelBn: 'হাদিস', labelAr: 'الحديث', sortOrder: 20, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
  { id: 'cat-dua', slug: 'dua', labelEn: 'Dua', labelBn: 'দোয়া', labelAr: 'الدعاء', sortOrder: 30, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
  { id: 'cat-reminders', slug: 'reminders', labelEn: 'Reminders', labelBn: 'স্মরণ', labelAr: 'تذكير', sortOrder: 40, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
  { id: 'cat-islamic-stories', slug: 'islamic-stories', labelEn: 'Islamic Stories', labelBn: 'ইসলামিক গল্প', labelAr: 'قصص إسلامية', sortOrder: 50, isActive: true, createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' },
];

const DEFAULT_ADMIN_SETTINGS: ReelAdminSettings = {
  reelsEnabled: true,
  discoveryEnabled: false,
  discoveryIntervalHours: 12,
  maxPendingPerRun: 25,
  maxTotalPendingQueue: 200,
  requireManualApproval: true,
  autoHideReportThreshold: 5,
  updatedAt: '2027-01-01T00:00:00.000Z',
  updatedBy: 'system',
};

const ALLOWED_LANGUAGES = new Set(['en', 'bn', 'ar']);
const ALLOWED_STATUSES = new Set<ReelStatus>(['pending', 'approved', 'rejected', 'disabled']);
const ALLOWED_REPORT_REASONS = new Set<ReelReportReason>([
  'inappropriate',
  'misleading',
  'copyright',
  'broken_embed',
  'spam',
  'other',
]);
const ALLOWED_REPORT_STATUSES = new Set<ReelReportStatus>([
  'open',
  'reviewed',
  'dismissed',
  'actioned',
]);
const ALLOWED_SOURCE_KINDS = new Set<ReelDiscoverySourceKind>([
  'youtube_keyword',
  'youtube_channel',
  'youtube_playlist',
  'facebook_page',
]);

function cleanText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeLanguage(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return ALLOWED_LANGUAGES.has(s) ? s : 'en';
}

function rowToCategory(row: ReelCategoryRow): ReelCategory {
  return {
    id: row.id,
    slug: row.slug,
    labelEn: row.label_en,
    labelBn: row.label_bn,
    labelAr: row.label_ar,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToReel(row: ReelRow): ReelItem {
  return {
    id: row.id,
    provider: row.provider,
    providerVideoId: row.provider_video_id,
    sourceType: row.source_type,
    sourceUrl: row.source_url,
    canonicalUrl: row.canonical_url,
    embedUrl: row.embed_url,
    embedSupported: Boolean(row.embed_supported),
    title: row.title,
    description: row.description,
    creatorName: row.creator_name,
    creatorUrl: row.creator_url,
    thumbnailUrl: row.thumbnail_url,
    durationSeconds: row.duration_seconds !== null ? Number(row.duration_seconds) : null,
    language: row.language,
    categorySlug: row.category_slug,
    status: row.status,
    isFeatured: Boolean(row.is_featured),
    reportCount: Number(row.report_count ?? 0),
    moderationNote: row.moderation_note,
    approvedAt: row.approved_at,
    approvedBy: row.approved_by,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
  };
}

function rowToPublicReel(row: ReelRow): PublicReelItem {
  return {
    id: row.id,
    provider: row.provider,
    providerVideoId: row.provider_video_id,
    canonicalUrl: row.canonical_url,
    embedUrl: row.embed_url,
    embedSupported: Boolean(row.embed_supported),
    title: row.title,
    description: row.description,
    creatorName: row.creator_name,
    creatorUrl: row.creator_url,
    thumbnailUrl: row.thumbnail_url,
    durationSeconds: row.duration_seconds !== null ? Number(row.duration_seconds) : null,
    language: row.language,
    categorySlug: row.category_slug,
    isFeatured: Boolean(row.is_featured),
    publishedAt: row.published_at ?? row.created_at,
  };
}

function rowToReport(row: ReelReportRow): ReelReportItem {
  return {
    id: row.id,
    reelId: row.reel_id,
    reelTitle: row.reel_title,
    reelProvider: row.reel_provider,
    reelStatus: row.reel_status,
    reason: row.reason,
    details: row.details,
    status: row.status,
    resolutionNote: row.resolution_note,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    resolvedBy: row.resolved_by,
  };
}

function rowToSource(row: ReelDiscoverySourceRow): ReelDiscoverySource {
  return {
    id: row.id,
    provider: row.provider,
    sourceKind: row.source_kind,
    label: row.label,
    queryOrId: row.query_or_id,
    categorySlug: row.category_slug,
    language: row.language,
    maxItemsPerRun: Number(row.max_items_per_run),
    isActive: Boolean(row.is_active),
    lastRunAt: row.last_run_at,
    lastStatus: row.last_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToSettings(row: ReelAdminSettingsRow): ReelAdminSettings {
  return {
    reelsEnabled: Boolean(row.reels_enabled),
    discoveryEnabled: Boolean(row.discovery_enabled),
    discoveryIntervalHours: Number(row.discovery_interval_hours),
    maxPendingPerRun: Number(row.max_pending_per_run),
    maxTotalPendingQueue: Number(row.max_total_pending_queue),
    requireManualApproval: Boolean(row.require_manual_approval),
    autoHideReportThreshold: Number(row.auto_hide_report_threshold),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('no such table');
}

export async function getReelAdminSettings(db: D1Database): Promise<ReelAdminSettings> {
  try {
    const row = await db
      .prepare(
        `SELECT reels_enabled, discovery_enabled, discovery_interval_hours,
                max_pending_per_run, max_total_pending_queue, require_manual_approval,
                auto_hide_report_threshold, updated_at, updated_by
         FROM reel_admin_settings WHERE id = ?`
      )
      .bind('default')
      .first<ReelAdminSettingsRow>();
    return row ? rowToSettings(row) : DEFAULT_ADMIN_SETTINGS;
  } catch (err) {
    if (isMissingTableError(err)) return DEFAULT_ADMIN_SETTINGS;
    throw err;
  }
}

export async function saveReelAdminSettings(
  db: D1Database,
  input: Record<string, unknown>,
  updatedBy: string
): Promise<ReelAdminSettings> {
  const current = await getReelAdminSettings(db);
  const clampInt = (raw: unknown, fallback: number, min: number, max: number) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(n)));
  };

  const reelsEnabled =
    typeof input.reelsEnabled === 'boolean' ? input.reelsEnabled : current.reelsEnabled;
  const discoveryEnabled =
    typeof input.discoveryEnabled === 'boolean'
      ? input.discoveryEnabled
      : current.discoveryEnabled;
  const discoveryIntervalHours = clampInt(
    input.discoveryIntervalHours,
    current.discoveryIntervalHours,
    1,
    168
  );
  const maxPendingPerRun = clampInt(
    input.maxPendingPerRun,
    current.maxPendingPerRun,
    1,
    100
  );
  const maxTotalPendingQueue = clampInt(
    input.maxTotalPendingQueue,
    current.maxTotalPendingQueue,
    10,
    2000
  );
  // Always keep manual approval configurable; default strictly true.
  const requireManualApproval =
    typeof input.requireManualApproval === 'boolean'
      ? input.requireManualApproval
      : true;
  const autoHideReportThreshold = clampInt(
    input.autoHideReportThreshold,
    current.autoHideReportThreshold,
    0,
    100
  );
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO reel_admin_settings (
        id, reels_enabled, discovery_enabled, discovery_interval_hours,
        max_pending_per_run, max_total_pending_queue, require_manual_approval,
        auto_hide_report_threshold, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        reels_enabled = excluded.reels_enabled,
        discovery_enabled = excluded.discovery_enabled,
        discovery_interval_hours = excluded.discovery_interval_hours,
        max_pending_per_run = excluded.max_pending_per_run,
        max_total_pending_queue = excluded.max_total_pending_queue,
        require_manual_approval = excluded.require_manual_approval,
        auto_hide_report_threshold = excluded.auto_hide_report_threshold,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by`
    )
    .bind(
      'default',
      reelsEnabled ? 1 : 0,
      discoveryEnabled ? 1 : 0,
      discoveryIntervalHours,
      maxPendingPerRun,
      maxTotalPendingQueue,
      requireManualApproval ? 1 : 0,
      autoHideReportThreshold,
      now,
      updatedBy
    )
    .run();

  return getReelAdminSettings(db);
}

export async function listReelCategories(
  db: D1Database,
  options?: { includeInactive?: boolean }
): Promise<ReelCategory[]> {
  try {
    const query = options?.includeInactive
      ? `SELECT * FROM reel_categories ORDER BY sort_order ASC, label_en ASC`
      : `SELECT * FROM reel_categories WHERE is_active = 1 ORDER BY sort_order ASC, label_en ASC`;
    const res = await db.prepare(query).all<ReelCategoryRow>();
    const rows = res.results ?? [];
    if (rows.length === 0 && !options?.includeInactive) return DEFAULT_CATEGORIES;
    return rows.map(rowToCategory);
  } catch (err) {
    if (isMissingTableError(err)) return DEFAULT_CATEGORIES;
    throw err;
  }
}

export async function upsertReelCategory(
  db: D1Database,
  input: {
    id?: string;
    slug?: unknown;
    labelEn?: unknown;
    labelBn?: unknown;
    labelAr?: unknown;
    sortOrder?: unknown;
    isActive?: unknown;
  }
): Promise<ReelCategory> {
  const rawSlug = typeof input.slug === 'string' ? input.slug.trim().toLowerCase() : '';
  if (!isValidReelSlug(rawSlug)) {
    throw new Error('Category slug must be lowercase letters, numbers, or hyphens (2–49 chars).');
  }
  const labelEn = cleanText(input.labelEn, 60);
  if (!labelEn) {
    throw new Error('English category label is required.');
  }
  const labelBn = cleanText(input.labelBn, 60) ?? labelEn;
  const labelAr = cleanText(input.labelAr, 60) ?? labelEn;
  const sortOrder = Number.isFinite(Number(input.sortOrder))
    ? Math.max(0, Math.min(999, Math.floor(Number(input.sortOrder))))
    : 50;
  const isActive = typeof input.isActive === 'boolean' ? input.isActive : true;
  const now = new Date().toISOString();

  if (input.id) {
    const existing = await db
      .prepare(`SELECT id FROM reel_categories WHERE id = ?`)
      .bind(input.id)
      .first<{ id: string }>();
    if (!existing) {
      throw new Error('Category not found.');
    }
    await db
      .prepare(
        `UPDATE reel_categories
         SET slug = ?, label_en = ?, label_bn = ?, label_ar = ?,
             sort_order = ?, is_active = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(rawSlug, labelEn, labelBn, labelAr, sortOrder, isActive ? 1 : 0, now, input.id)
      .run();
    const updated = await db
      .prepare(`SELECT * FROM reel_categories WHERE id = ?`)
      .bind(input.id)
      .first<ReelCategoryRow>();
    if (!updated) throw new Error('Category update failed.');
    return rowToCategory(updated);
  }

  const newId = `cat-${crypto.randomUUID()}`;
  await db
    .prepare(
      `INSERT INTO reel_categories (
        id, slug, label_en, label_bn, label_ar, sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(newId, rawSlug, labelEn, labelBn, labelAr, sortOrder, isActive ? 1 : 0, now, now)
    .run();

  const created = await db
    .prepare(`SELECT * FROM reel_categories WHERE id = ?`)
    .bind(newId)
    .first<ReelCategoryRow>();
  if (!created) throw new Error('Category creation failed.');
  return rowToCategory(created);
}

export async function listPublicReels(
  db: D1Database,
  options: {
    category?: string;
    cursor?: string | null;
    limit?: number;
  }
): Promise<ReelFeedResponse> {
  const category = (options.category ?? 'for-you').trim().toLowerCase() || 'for-you';
  if (!isValidReelSlug(category)) {
    throw new Error('Invalid category parameter.');
  }
  const safeLimit = Math.min(20, Math.max(1, Math.floor(options.limit ?? 8)));
  const cursor = decodeReelCursor(options.cursor ?? null);

  try {
    const settings = await getReelAdminSettings(db);
    if (!settings.reelsEnabled) {
      return { items: [], nextCursor: null, hasMore: false, category };
    }

    const clauses: string[] = [`status = 'approved'`, `published_at IS NOT NULL`];
    const bindings: Array<string | number> = [];

    if (category !== 'for-you') {
      clauses.push(`category_slug = ?`);
      bindings.push(category);
    }

    if (cursor) {
      clauses.push(
        `(is_featured < ? OR (is_featured = ? AND published_at < ?) OR (is_featured = ? AND published_at = ? AND id < ?))`
      );
      bindings.push(
        cursor.isFeatured,
        cursor.isFeatured,
        cursor.publishedAt,
        cursor.isFeatured,
        cursor.publishedAt,
        cursor.id
      );
    }

    const sql = `
      SELECT id, provider, provider_video_id, source_type, source_url, canonical_url,
             embed_url, embed_supported, title, description, creator_name, creator_url,
             thumbnail_url, duration_seconds, language, category_slug, status,
             is_featured, report_count, moderation_note, approved_at, approved_by,
             published_at, created_at, updated_at, created_by
      FROM reels
      WHERE ${clauses.join(' AND ')}
      ORDER BY is_featured DESC, published_at DESC, id DESC
      LIMIT ?
    `;
    bindings.push(safeLimit + 1);

    const res = await db.prepare(sql).bind(...bindings).all<ReelRow>();
    const rows = res.results ?? [];
    const hasMore = rows.length > safeLimit;
    const pageRows = hasMore ? rows.slice(0, safeLimit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeReelCursor({
            isFeatured: last.is_featured ? 1 : 0,
            publishedAt: last.published_at ?? last.created_at,
            id: last.id,
          })
        : null;

    return {
      items: pageRows.map(rowToPublicReel),
      nextCursor,
      hasMore,
      category,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return { items: [], nextCursor: null, hasMore: false, category };
    }
    throw err;
  }
}

export async function listAdminReels(
  db: D1Database,
  options?: { status?: string; category?: string }
): Promise<ReelAdminListResponse> {
  const statusFilter = options?.status?.trim().toLowerCase();
  const categoryFilter = options?.category?.trim().toLowerCase();

  const clauses: string[] = [];
  const bindings: string[] = [];
  if (statusFilter && statusFilter !== 'all' && ALLOWED_STATUSES.has(statusFilter as ReelStatus)) {
    clauses.push(`status = ?`);
    bindings.push(statusFilter);
  }
  if (categoryFilter && categoryFilter !== 'all' && isValidReelSlug(categoryFilter)) {
    clauses.push(`category_slug = ?`);
    bindings.push(categoryFilter);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const listSql = `
    SELECT * FROM reels
    ${where}
    ORDER BY
      CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 WHEN 'disabled' THEN 2 ELSE 3 END ASC,
      is_featured DESC,
      updated_at DESC
    LIMIT 250
  `;

  const [listRes, countRows, reportCountRow] = await Promise.all([
    db.prepare(listSql).bind(...bindings).all<ReelRow>(),
    db
      .prepare(`SELECT status, COUNT(*) as cnt FROM reels GROUP BY status`)
      .all<{ status: ReelStatus; cnt: number }>(),
    db
      .prepare(`SELECT COUNT(*) as cnt FROM reel_reports WHERE status = 'open'`)
      .first<{ cnt: number }>(),
  ]);

  const counts = {
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    disabled: 0,
    openReports: Number(reportCountRow?.cnt ?? 0),
  };

  for (const r of countRows.results ?? []) {
    const c = Number(r.cnt ?? 0);
    counts.all += c;
    if (r.status === 'pending') counts.pending = c;
    else if (r.status === 'approved') counts.approved = c;
    else if (r.status === 'rejected') counts.rejected = c;
    else if (r.status === 'disabled') counts.disabled = c;
  }

  return {
    items: (listRes.results ?? []).map(rowToReel),
    counts,
  };
}

export async function createAdminReel(
  db: D1Database,
  input: {
    url?: unknown;
    title?: unknown;
    description?: unknown;
    creatorName?: unknown;
    creatorUrl?: unknown;
    thumbnailUrl?: unknown;
    durationSeconds?: unknown;
    language?: unknown;
    categorySlug?: unknown;
    isFeatured?: unknown;
    embedSupported?: unknown;
    moderationNote?: unknown;
  },
  adminEmail: string
): Promise<ReelItem> {
  const urlCheck = parseAndValidateReelUrl(typeof input.url === 'string' ? input.url : '');
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error);
  }
  const parsed = urlCheck.data;

  const title = cleanText(input.title, 160);
  if (!title) {
    throw new Error('Video title is required.');
  }
  const categorySlug =
    typeof input.categorySlug === 'string' ? input.categorySlug.trim().toLowerCase() : 'reminders';
  if (!isValidReelSlug(categorySlug) || categorySlug === 'for-you') {
    throw new Error('Please choose a valid content category (not "for-you").');
  }

  const description = cleanText(input.description, 500);
  const creatorName = cleanText(input.creatorName, 100);
  const creatorUrl = sanitizeExternalHttpsUrl(input.creatorUrl);
  const customThumb = sanitizeExternalHttpsUrl(input.thumbnailUrl);
  const thumbnailUrl = customThumb ?? parsed.thumbnailUrl;
  const durationSeconds =
    input.durationSeconds !== undefined &&
    input.durationSeconds !== null &&
    String(input.durationSeconds).trim() !== ''
      ? Math.max(1, Math.min(36000, Math.floor(Number(input.durationSeconds))))
      : null;
  const language = normalizeLanguage(input.language);
  const isFeatured = Boolean(input.isFeatured);
  const embedSupported =
    typeof input.embedSupported === 'boolean'
      ? input.embedSupported
      : parsed.embedSupported;
  const moderationNote = cleanText(input.moderationNote, 300);

  const duplicate = await db
    .prepare(`SELECT id FROM reels WHERE provider = ? AND provider_video_id = ?`)
    .bind(parsed.provider, parsed.providerVideoId)
    .first<{ id: string }>();
  if (duplicate) {
    throw new Error('This video is already in the QALB Reels database.');
  }

  const id = `reel-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  // Always start in 'pending' status — requires explicit admin approval before publishing.
  await db
    .prepare(
      `INSERT INTO reels (
        id, provider, provider_video_id, source_type, source_url, canonical_url,
        embed_url, embed_supported, title, description, creator_name, creator_url,
        thumbnail_url, duration_seconds, language, category_slug, status,
        is_featured, report_count, moderation_note, approved_at, approved_by,
        published_at, created_at, updated_at, created_by
      ) VALUES (?, ?, ?, 'admin_curated', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0, ?, NULL, NULL, NULL, ?, ?, ?)`
    )
    .bind(
      id,
      parsed.provider,
      parsed.providerVideoId,
      String(input.url).trim().slice(0, 600),
      parsed.canonicalUrl,
      parsed.embedUrl,
      embedSupported ? 1 : 0,
      title,
      description,
      creatorName,
      creatorUrl,
      thumbnailUrl,
      Number.isFinite(durationSeconds as number) ? durationSeconds : null,
      language,
      categorySlug,
      isFeatured ? 1 : 0,
      moderationNote,
      now,
      now,
      adminEmail
    )
    .run();

  const row = await db.prepare(`SELECT * FROM reels WHERE id = ?`).bind(id).first<ReelRow>();
  if (!row) throw new Error('Failed to load created reel.');
  return rowToReel(row);
}

export async function updateAdminReel(
  db: D1Database,
  reelId: string,
  input: Record<string, unknown>
): Promise<ReelItem> {
  const existing = await db
    .prepare(`SELECT * FROM reels WHERE id = ?`)
    .bind(reelId)
    .first<ReelRow>();
  if (!existing) {
    throw new Error('Video not found.');
  }

  let provider = existing.provider;
  let providerVideoId = existing.provider_video_id;
  let sourceUrl = existing.source_url;
  let canonicalUrl = existing.canonical_url;
  let embedUrl = existing.embed_url;
  let embedSupported = Boolean(existing.embed_supported);
  let thumbnailUrl = existing.thumbnail_url;

  if (typeof input.url === 'string' && input.url.trim() && input.url.trim() !== existing.source_url) {
    const check = parseAndValidateReelUrl(input.url);
    if (!check.ok) throw new Error(check.error);
    const dup = await db
      .prepare(`SELECT id FROM reels WHERE provider = ? AND provider_video_id = ? AND id != ?`)
      .bind(check.data.provider, check.data.providerVideoId, reelId)
      .first<{ id: string }>();
    if (dup) throw new Error('Another reel with this video URL already exists.');
    provider = check.data.provider;
    providerVideoId = check.data.providerVideoId;
    sourceUrl = input.url.trim().slice(0, 600);
    canonicalUrl = check.data.canonicalUrl;
    embedUrl = check.data.embedUrl;
    embedSupported = check.data.embedSupported;
    thumbnailUrl = check.data.thumbnailUrl;
  }

  const title =
    input.title !== undefined ? cleanText(input.title, 160) : existing.title;
  if (!title) throw new Error('Video title is required.');

  const categorySlug =
    typeof input.categorySlug === 'string'
      ? input.categorySlug.trim().toLowerCase()
      : existing.category_slug;
  if (!isValidReelSlug(categorySlug) || categorySlug === 'for-you') {
    throw new Error('Please choose a valid content category.');
  }

  const description =
    input.description !== undefined ? cleanText(input.description, 500) : existing.description;
  const creatorName =
    input.creatorName !== undefined ? cleanText(input.creatorName, 100) : existing.creator_name;
  const creatorUrl =
    input.creatorUrl !== undefined
      ? sanitizeExternalHttpsUrl(input.creatorUrl)
      : existing.creator_url;
  if (input.thumbnailUrl !== undefined) {
    thumbnailUrl = sanitizeExternalHttpsUrl(input.thumbnailUrl) ?? thumbnailUrl;
  }
  const durationSeconds =
    input.durationSeconds !== undefined
      ? input.durationSeconds === null || String(input.durationSeconds).trim() === ''
        ? null
        : Math.max(1, Math.min(36000, Math.floor(Number(input.durationSeconds))))
      : existing.duration_seconds;
  const language =
    input.language !== undefined ? normalizeLanguage(input.language) : existing.language;
  const isFeatured =
    typeof input.isFeatured === 'boolean' ? input.isFeatured : Boolean(existing.is_featured);
  if (typeof input.embedSupported === 'boolean') {
    embedSupported = input.embedSupported;
  }
  const moderationNote =
    input.moderationNote !== undefined
      ? cleanText(input.moderationNote, 300)
      : existing.moderation_note;

  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE reels
       SET provider = ?, provider_video_id = ?, source_url = ?, canonical_url = ?,
           embed_url = ?, embed_supported = ?, title = ?, description = ?,
           creator_name = ?, creator_url = ?, thumbnail_url = ?, duration_seconds = ?,
           language = ?, category_slug = ?, is_featured = ?, moderation_note = ?,
           updated_at = ?
       WHERE id = ?`
    )
    .bind(
      provider,
      providerVideoId,
      sourceUrl,
      canonicalUrl,
      embedUrl,
      embedSupported ? 1 : 0,
      title,
      description,
      creatorName,
      creatorUrl,
      thumbnailUrl,
      Number.isFinite(durationSeconds as number) ? durationSeconds : null,
      language,
      categorySlug,
      isFeatured ? 1 : 0,
      moderationNote,
      now,
      reelId
    )
    .run();

  const updated = await db
    .prepare(`SELECT * FROM reels WHERE id = ?`)
    .bind(reelId)
    .first<ReelRow>();
  if (!updated) throw new Error('Video update failed.');
  return rowToReel(updated);
}

export async function updateAdminReelStatus(
  db: D1Database,
  reelId: string,
  input: {
    status?: unknown;
    isFeatured?: unknown;
    moderationNote?: unknown;
  },
  adminEmail: string
): Promise<ReelItem> {
  const existing = await db
    .prepare(`SELECT * FROM reels WHERE id = ?`)
    .bind(reelId)
    .first<ReelRow>();
  if (!existing) throw new Error('Video not found.');

  const nextStatus =
    typeof input.status === 'string' && ALLOWED_STATUSES.has(input.status as ReelStatus)
      ? (input.status as ReelStatus)
      : existing.status;
  const nextFeatured =
    typeof input.isFeatured === 'boolean' ? input.isFeatured : Boolean(existing.is_featured);
  const nextNote =
    input.moderationNote !== undefined
      ? cleanText(input.moderationNote, 300)
      : existing.moderation_note;

  const now = new Date().toISOString();
  const approvedAt = nextStatus === 'approved' ? existing.approved_at ?? now : existing.approved_at;
  const approvedBy = nextStatus === 'approved' ? adminEmail : existing.approved_by;
  const publishedAt =
    nextStatus === 'approved'
      ? existing.published_at ?? now
      : nextStatus === 'pending'
        ? null
        : existing.published_at;

  await db
    .prepare(
      `UPDATE reels
       SET status = ?, is_featured = ?, moderation_note = ?,
           approved_at = ?, approved_by = ?, published_at = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      nextStatus,
      nextFeatured ? 1 : 0,
      nextNote,
      approvedAt,
      approvedBy,
      publishedAt,
      now,
      reelId
    )
    .run();

  const updated = await db
    .prepare(`SELECT * FROM reels WHERE id = ?`)
    .bind(reelId)
    .first<ReelRow>();
  if (!updated) throw new Error('Status update failed.');
  return rowToReel(updated);
}

export async function deleteAdminReel(db: D1Database, reelId: string): Promise<boolean> {
  const res = await db.prepare(`DELETE FROM reels WHERE id = ?`).bind(reelId).run();
  return Number(res.meta?.changes ?? 0) > 0;
}

export async function submitReelReport(
  db: D1Database,
  reelId: string,
  input: { reason?: unknown; details?: unknown },
  reporterKey: string
): Promise<{ ok: true; reportId: string; autoDisabled: boolean }> {
  const reason =
    typeof input.reason === 'string' && ALLOWED_REPORT_REASONS.has(input.reason as ReelReportReason)
      ? (input.reason as ReelReportReason)
      : null;
  if (!reason) {
    throw new Error('Please choose a valid report reason.');
  }
  const details = cleanText(input.details, 400);

  const reel = await db
    .prepare(`SELECT id, status, report_count FROM reels WHERE id = ?`)
    .bind(reelId)
    .first<{ id: string; status: ReelStatus; report_count: number }>();
  if (!reel || reel.status !== 'approved') {
    throw new Error('Reported video could not be found.');
  }

  const reportId = `rep-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO reel_reports (id, reel_id, reason, details, reporter_key, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    )
    .bind(reportId, reelId, reason, details, reporterKey.slice(0, 80), now)
    .run();

  const nextCount = Number(reel.report_count ?? 0) + 1;
  const settings = await getReelAdminSettings(db);
  const autoDisabled =
    settings.autoHideReportThreshold > 0 && nextCount >= settings.autoHideReportThreshold;

  if (autoDisabled) {
    await db
      .prepare(
        `UPDATE reels
         SET report_count = ?, status = 'disabled',
             moderation_note = 'Auto-hidden pending admin review after reaching report threshold.',
             updated_at = ?
         WHERE id = ?`
      )
      .bind(nextCount, now, reelId)
      .run();
  } else {
    await db
      .prepare(`UPDATE reels SET report_count = ?, updated_at = ? WHERE id = ?`)
      .bind(nextCount, now, reelId)
      .run();
  }

  return { ok: true, reportId, autoDisabled };
}

export async function listAdminReelReports(
  db: D1Database,
  statusFilter?: string
): Promise<ReelReportItem[]> {
  const cleanStatus = statusFilter?.trim().toLowerCase();
  const hasFilter =
    cleanStatus && cleanStatus !== 'all' && ALLOWED_REPORT_STATUSES.has(cleanStatus as ReelReportStatus);
  const sql = `
    SELECT rp.id, rp.reel_id, rp.reason, rp.details, rp.status,
           rp.resolution_note, rp.created_at, rp.resolved_at, rp.resolved_by,
           rl.title AS reel_title, rl.provider AS reel_provider, rl.status AS reel_status
    FROM reel_reports rp
    LEFT JOIN reels rl ON rl.id = rp.reel_id
    ${hasFilter ? 'WHERE rp.status = ?' : ''}
    ORDER BY
      CASE rp.status WHEN 'open' THEN 0 ELSE 1 END ASC,
      rp.created_at DESC
    LIMIT 200
  `;
  const stmt = hasFilter ? db.prepare(sql).bind(cleanStatus) : db.prepare(sql);
  const res = await stmt.all<ReelReportRow>();
  return (res.results ?? []).map(rowToReport);
}

export async function resolveAdminReelReport(
  db: D1Database,
  reportId: string,
  input: {
    status?: unknown;
    resolutionNote?: unknown;
    disableReel?: unknown;
  },
  adminEmail: string
): Promise<ReelReportItem> {
  const existing = await db
    .prepare(`SELECT id, reel_id FROM reel_reports WHERE id = ?`)
    .bind(reportId)
    .first<{ id: string; reel_id: string }>();
  if (!existing) throw new Error('Report not found.');

  const status =
    typeof input.status === 'string' && ALLOWED_REPORT_STATUSES.has(input.status as ReelReportStatus)
      ? (input.status as ReelReportStatus)
      : 'reviewed';
  const resolutionNote = cleanText(input.resolutionNote, 300);
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE reel_reports
       SET status = ?, resolution_note = ?, resolved_at = ?, resolved_by = ?
       WHERE id = ?`
    )
    .bind(status, resolutionNote, now, adminEmail, reportId)
    .run();

  if (Boolean(input.disableReel)) {
    await db
      .prepare(
        `UPDATE reels SET status = 'disabled', moderation_note = ?, updated_at = ? WHERE id = ?`
      )
      .bind(resolutionNote ?? 'Disabled after report review.', now, existing.reel_id)
      .run();
  }

  const row = await db
    .prepare(
      `SELECT rp.id, rp.reel_id, rp.reason, rp.details, rp.status,
              rp.resolution_note, rp.created_at, rp.resolved_at, rp.resolved_by,
              rl.title AS reel_title, rl.provider AS reel_provider, rl.status AS reel_status
       FROM reel_reports rp
       LEFT JOIN reels rl ON rl.id = rp.reel_id
       WHERE rp.id = ?`
    )
    .bind(reportId)
    .first<ReelReportRow>();
  if (!row) throw new Error('Failed to load resolved report.');
  return rowToReport(row);
}

export async function listReelDiscoverySources(db: D1Database): Promise<ReelDiscoverySource[]> {
  const res = await db
    .prepare(
      `SELECT * FROM reel_discovery_sources
       ORDER BY provider ASC, (last_run_at IS NOT NULL) ASC, last_run_at ASC, created_at DESC`
    )
    .all<ReelDiscoverySourceRow>();
  return (res.results ?? []).map(rowToSource);
}

export async function createReelDiscoverySource(
  db: D1Database,
  input: {
    provider?: unknown;
    sourceKind?: unknown;
    label?: unknown;
    queryOrId?: unknown;
    categorySlug?: unknown;
    language?: unknown;
    maxItemsPerRun?: unknown;
    isActive?: unknown;
  }
): Promise<ReelDiscoverySource> {
  const sourceKind =
    typeof input.sourceKind === 'string' &&
    ALLOWED_SOURCE_KINDS.has(input.sourceKind as ReelDiscoverySourceKind)
      ? (input.sourceKind as ReelDiscoverySourceKind)
      : null;
  if (!sourceKind) {
    throw new Error('Please choose a valid discovery source type.');
  }
  const provider: ReelProvider = sourceKind === 'facebook_page' ? 'facebook' : 'youtube';
  const label = cleanText(input.label, 80);
  const rawQueryOrId = cleanText(input.queryOrId, 300);
  if (!label || !rawQueryOrId) {
    throw new Error('Label and keyword/channel/playlist/page ID are required.');
  }

  let queryOrId = rawQueryOrId;
  if (sourceKind === 'youtube_playlist') {
    const check = parseAndValidateYouTubePlaylistInput(rawQueryOrId);
    if (!check.ok) throw new Error(check.error);
    queryOrId = check.playlistId;
  } else if (sourceKind === 'youtube_channel') {
    const check = parseAndValidateYouTubeChannelInput(rawQueryOrId);
    if (!check.ok) throw new Error(check.error);
    queryOrId = check.channelId;
  } else {
    queryOrId = rawQueryOrId.slice(0, 160);
  }
  const categorySlug =
    typeof input.categorySlug === 'string' ? input.categorySlug.trim().toLowerCase() : 'reminders';
  if (!isValidReelSlug(categorySlug) || categorySlug === 'for-you') {
    throw new Error('Please choose a valid target category.');
  }
  const language = normalizeLanguage(input.language);
  const maxItemsPerRun = Math.min(
    50,
    Math.max(1, Math.floor(Number(input.maxItemsPerRun ?? 10) || 10))
  );
  const isActive = typeof input.isActive === 'boolean' ? input.isActive : true;
  const id = `src-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO reel_discovery_sources (
        id, provider, source_kind, label, query_or_id, category_slug,
        language, max_items_per_run, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      provider,
      sourceKind,
      label,
      queryOrId,
      categorySlug,
      language,
      maxItemsPerRun,
      isActive ? 1 : 0,
      now,
      now
    )
    .run();

  const row = await db
    .prepare(`SELECT * FROM reel_discovery_sources WHERE id = ?`)
    .bind(id)
    .first<ReelDiscoverySourceRow>();
  if (!row) throw new Error('Failed to create discovery source.');
  return rowToSource(row);
}

export async function toggleReelDiscoverySource(
  db: D1Database,
  sourceId: string,
  isActive: boolean
): Promise<ReelDiscoverySource> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(`UPDATE reel_discovery_sources SET is_active = ?, updated_at = ? WHERE id = ?`)
    .bind(isActive ? 1 : 0, now, sourceId)
    .run();
  if (Number(res.meta?.changes ?? 0) === 0) throw new Error('Discovery source not found.');
  const row = await db
    .prepare(`SELECT * FROM reel_discovery_sources WHERE id = ?`)
    .bind(sourceId)
    .first<ReelDiscoverySourceRow>();
  if (!row) throw new Error('Failed to reload discovery source.');
  return rowToSource(row);
}

export async function deleteReelDiscoverySource(db: D1Database, sourceId: string): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM reel_discovery_sources WHERE id = ?`)
    .bind(sourceId)
    .run();
  return Number(res.meta?.changes ?? 0) > 0;
}

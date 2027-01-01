export type ReelProvider = 'youtube' | 'facebook';

export type ReelSourceType =
  | 'admin_curated'
  | 'youtube_api'
  | 'facebook_page_api';

export type ReelStatus = 'pending' | 'approved' | 'rejected' | 'disabled';

export type ReelReportReason =
  | 'inappropriate'
  | 'misleading'
  | 'copyright'
  | 'broken_embed'
  | 'spam'
  | 'other';

export type ReelReportStatus = 'open' | 'reviewed' | 'dismissed' | 'actioned';

export type ReelDiscoverySourceKind =
  | 'youtube_keyword'
  | 'youtube_channel'
  | 'youtube_playlist'
  | 'facebook_page';

export interface ReelCategory {
  id: string;
  slug: string;
  labelEn: string;
  labelBn: string;
  labelAr: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReelItem {
  id: string;
  provider: ReelProvider;
  providerVideoId: string;
  sourceType: ReelSourceType;
  sourceUrl: string;
  canonicalUrl: string;
  embedUrl: string;
  embedSupported: boolean;
  title: string;
  description?: string | null;
  creatorName?: string | null;
  creatorUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  language: string;
  categorySlug: string;
  status: ReelStatus;
  isFeatured: boolean;
  reportCount: number;
  moderationNote?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: string | null;
}

/** Public projection returned by `/api/reels` (excludes internal moderation metadata). */
export interface PublicReelItem {
  id: string;
  provider: ReelProvider;
  providerVideoId: string;
  canonicalUrl: string;
  embedUrl: string;
  embedSupported: boolean;
  title: string;
  description?: string | null;
  creatorName?: string | null;
  creatorUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  language: string;
  categorySlug: string;
  isFeatured: boolean;
  publishedAt: string;
}

export interface ReelFeedResponse {
  items: PublicReelItem[];
  nextCursor: string | null;
  hasMore: boolean;
  category: string;
}

export interface ReelReportItem {
  id: string;
  reelId: string;
  reelTitle?: string | null;
  reelProvider?: ReelProvider | null;
  reelStatus?: ReelStatus | null;
  reason: ReelReportReason;
  details?: string | null;
  status: ReelReportStatus;
  resolutionNote?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
}

export interface ReelDiscoverySource {
  id: string;
  provider: ReelProvider;
  sourceKind: ReelDiscoverySourceKind;
  label: string;
  queryOrId: string;
  categorySlug: string;
  language: string;
  maxItemsPerRun: number;
  isActive: boolean;
  lastRunAt?: string | null;
  lastStatus?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReelAdminSettings {
  reelsEnabled: boolean;
  discoveryEnabled: boolean;
  discoveryIntervalHours: number;
  maxPendingPerRun: number;
  maxTotalPendingQueue: number;
  requireManualApproval: boolean;
  autoHideReportThreshold: number;
  updatedAt: string;
  updatedBy?: string | null;
}

export interface ParsedReelUrl {
  provider: ReelProvider;
  providerVideoId: string;
  canonicalUrl: string;
  embedUrl: string;
  embedSupported: boolean;
  thumbnailUrl: string | null;
}

export interface ReelAdminListResponse {
  items: ReelItem[];
  counts: {
    all: number;
    pending: number;
    approved: number;
    rejected: number;
    disabled: number;
    openReports: number;
  };
}

export interface ReelWatchHistoryEntry {
  reelId: string;
  watchedAt: string;
  provider: ReelProvider;
  categorySlug: string;
}

export interface ReelDiscoveryJob {
  id: string;
  sourceId?: string | null;
  provider: ReelProvider;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'skipped';
  candidatesFound: number;
  candidatesInserted: number;
  duplicatesSkipped?: number;
  queriesExecuted?: number;
  pagesFetched?: number;
  errorMessage?: string | null;
  startedAt: string;
  finishedAt?: string | null;
}

export interface ReelDiscoveryStatusResponse {
  youtubeConfigured: boolean;
  pendingCount: number;
  lastJob: ReelDiscoveryJob | null;
  recentJobs: ReelDiscoveryJob[];
  settings: ReelAdminSettings;
}

export interface YouTubeDiscoveryRunResponse {
  ok: boolean;
  jobs: ReelDiscoveryJob[];
  totalFound: number;
  totalInserted: number;
  duplicatesSkipped?: number;
  queriesExecuted?: number;
  pagesFetched?: number;
  errors?: string[];
  skippedReason?: string | null;
}

export interface YouTubeVideoMetadataPreview {
  videoId: string;
  canonicalUrl: string;
  embedUrl: string;
  title: string;
  description: string;
  creatorName: string;
  creatorUrl: string | null;
  thumbnailUrl: string;
  durationSeconds: number | null;
  embeddable: boolean;
  privacyStatus: string;
  isLikelyShort: boolean;
}


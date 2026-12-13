import type {
  AnnouncementDeferralRecord,
  AnnouncementStatus,
  AnnouncementUserRecord,
  AppAnnouncement,
  AuthMergeStrategy,
} from '../types/noor';

export const DEFAULT_MAYBE_LATER_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours
export const QALB_REBRANDING_ANNOUNCEMENT_ID = 'qalb-rebranding-v1';
export const QALB_REBRANDING_SEEN_KEY = 'qalb_rebranding_announcement_v1_seen';
const MAX_STORED_ANNOUNCEMENT_RECORDS = 120;
const VALID_STATUSES = new Set<AnnouncementStatus>(['unseen', 'seen', 'skipped', 'explored']);

function getBrowserLocalStorage(): {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
} | null {
  try {
    const scope = globalThis as {
      localStorage?: {
        getItem?: (key: string) => string | null;
        setItem?: (key: string, value: string) => void;
      };
    };
    const storage = scope?.localStorage;
    if (
      storage &&
      typeof storage.getItem === 'function' &&
      typeof storage.setItem === 'function'
    ) {
      return {
        getItem: (key: string) => storage.getItem!(key),
        setItem: (key: string, value: string) => storage.setItem!(key, value),
      };
    }
  } catch {
    // ignore environments where localStorage access throws
  }
  return null;
}

export function hasSeenQalbRebrandingAnnouncement(): boolean {
  try {
    const storage = getBrowserLocalStorage();
    return storage ? storage.getItem(QALB_REBRANDING_SEEN_KEY) === 'true' : false;
  } catch {
    return false;
  }
}

export function markQalbRebrandingAnnouncementSeen(): void {
  try {
    const storage = getBrowserLocalStorage();
    storage?.setItem(QALB_REBRANDING_SEEN_KEY, 'true');
  } catch {
    // ignore storage quota or privacy-mode failures
  }
}

function statusRank(status: AnnouncementStatus): number {
  switch (status) {
    case 'explored':
      return 3;
    case 'skipped':
      return 3;
    case 'seen':
      return 2;
    case 'unseen':
    default:
      return 1;
  }
}

export function normalizeAnnouncementStates(
  raw: unknown
): Record<string, AnnouncementUserRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, AnnouncementUserRecord> = {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(
    0,
    MAX_STORED_ANNOUNCEMENT_RECORDS
  );

  for (const [id, rec] of entries) {
    const cleanId = String(id).trim();
    if (!cleanId || cleanId.length > 100 || !rec || typeof rec !== 'object') {
      continue;
    }
    const candidate = rec as Record<string, unknown>;
    const rawStatus = candidate.status;
    const status: AnnouncementStatus =
      typeof rawStatus === 'string' && VALID_STATUSES.has(rawStatus as AnnouncementStatus)
        ? (rawStatus as AnnouncementStatus)
        : 'unseen';
    const updatedAt =
      typeof candidate.updatedAt === 'string' && candidate.updatedAt.trim()
        ? candidate.updatedAt
        : new Date().toISOString();

    out[cleanId] = {
      status,
      updatedAt,
      ...(typeof candidate.firstSeenAt === 'string' && candidate.firstSeenAt
        ? { firstSeenAt: candidate.firstSeenAt }
        : {}),
      ...(typeof candidate.exploredAt === 'string' && candidate.exploredAt
        ? { exploredAt: candidate.exploredAt }
        : {}),
      ...(typeof candidate.skippedAt === 'string' && candidate.skippedAt
        ? { skippedAt: candidate.skippedAt }
        : {}),
    };
  }

  return out;
}

export function normalizeAnnouncementDeferrals(
  raw: unknown
): Record<string, AnnouncementDeferralRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, AnnouncementDeferralRecord> = {};
  for (const [id, rec] of Object.entries(raw as Record<string, unknown>).slice(
    0,
    MAX_STORED_ANNOUNCEMENT_RECORDS
  )) {
    const cleanId = String(id).trim();
    if (!cleanId || !rec || typeof rec !== 'object') continue;
    const candidate = rec as Record<string, unknown>;
    if (typeof candidate.deferredAt !== 'string' || !candidate.deferredAt) continue;
    out[cleanId] = {
      deferredAt: candidate.deferredAt,
      deferCount: Math.max(1, Number(candidate.deferCount) || 1),
    };
  }
  return out;
}

export function mergeAnnouncementStates(
  guestRaw: Record<string, AnnouncementUserRecord> | undefined,
  accountRaw: Record<string, AnnouncementUserRecord> | undefined,
  strategy: AuthMergeStrategy = 'latest'
): Record<string, AnnouncementUserRecord> {
  const guest = normalizeAnnouncementStates(guestRaw);
  const account = normalizeAnnouncementStates(accountRaw);

  if (strategy === 'keep_guest') {
    return Object.keys(guest).length > 0 ? guest : account;
  }
  if (strategy === 'keep_account') {
    return Object.keys(account).length > 0 ? account : guest;
  }

  const allIds = new Set([...Object.keys(account), ...Object.keys(guest)]);
  const merged: Record<string, AnnouncementUserRecord> = {};

  for (const id of allIds) {
    const g = guest[id];
    const a = account[id];
    if (!g) {
      merged[id] = a;
      continue;
    }
    if (!a) {
      merged[id] = g;
      continue;
    }

    const rankDiff = statusRank(g.status) - statusRank(a.status);
    if (rankDiff !== 0) {
      merged[id] = rankDiff > 0 ? g : a;
      continue;
    }
    merged[id] =
      String(g.updatedAt || '') > String(a.updatedAt || '') ? g : a;
  }

  return normalizeAnnouncementStates(merged);
}

function compareSemverStrings(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da - db;
  }
  return 0;
}

export function compareAnnouncementsPriority(
  a: AppAnnouncement,
  b: AppAnnouncement
): number {
  if (b.priority !== a.priority) {
    return b.priority - a.priority;
  }
  const dateDiff = b.releaseDate.localeCompare(a.releaseDate);
  if (dateDiff !== 0) return dateDiff;
  return compareSemverStrings(b.version, a.version);
}

export function getSortedAnnouncements(
  announcements: AppAnnouncement[],
  options?: { includeInactive?: boolean }
): AppAnnouncement[] {
  const includeInactive = Boolean(options?.includeInactive);
  return announcements
    .filter((item) => includeInactive || item.active)
    .slice()
    .sort(compareAnnouncementsPriority);
}

export function getAnnouncementStatus(
  id: string,
  states?: Record<string, AnnouncementUserRecord>
): AnnouncementStatus {
  return states?.[id]?.status ?? 'unseen';
}

export function isAnnouncementCompleted(record?: AnnouncementUserRecord): boolean {
  return record?.status === 'explored' || record?.status === 'skipped';
}

export function isAnnouncementDeferred(
  id: string,
  options: {
    deferrals?: Record<string, AnnouncementDeferralRecord>;
    sessionDeferredIds?: ReadonlySet<string>;
    nowMs?: number;
    cooldownMs?: number;
  }
): boolean {
  if (options.sessionDeferredIds?.has(id)) {
    return true;
  }
  const rec = options.deferrals?.[id];
  if (!rec) return false;
  const deferredMs = Date.parse(rec.deferredAt);
  if (!Number.isFinite(deferredMs)) return false;
  const nowMs = options.nowMs ?? Date.now();
  const cooldownMs = options.cooldownMs ?? DEFAULT_MAYBE_LATER_COOLDOWN_MS;
  return nowMs - deferredMs < cooldownMs;
}

export function selectNextPopupAnnouncement(params: {
  announcements: AppAnnouncement[];
  states?: Record<string, AnnouncementUserRecord>;
  deferrals?: Record<string, AnnouncementDeferralRecord>;
  sessionDeferredIds?: ReadonlySet<string>;
  sessionPopupSettled?: boolean;
  rebrandingSeen?: boolean;
  nowMs?: number;
  cooldownMs?: number;
}): AppAnnouncement | null {
  if (params.sessionPopupSettled) {
    return null;
  }

  const ordered = getSortedAnnouncements(params.announcements, {
    includeInactive: false,
  });

  const rebrandingSeenFlag = params.rebrandingSeen ?? hasSeenQalbRebrandingAnnouncement();

  for (const item of ordered) {
    if (!item.autoPopup) continue;
    if (item.id === QALB_REBRANDING_ANNOUNCEMENT_ID) {
      if (rebrandingSeenFlag) continue;
      return item;
    }
    const record = params.states?.[item.id];
    if (isAnnouncementCompleted(record)) continue;
    if (
      isAnnouncementDeferred(item.id, {
        deferrals: params.deferrals,
        sessionDeferredIds: params.sessionDeferredIds,
        nowMs: params.nowMs,
        cooldownMs: params.cooldownMs,
      })
    ) {
      continue;
    }
    return item;
  }

  return null;
}

export function getUnreadAnnouncementsCount(
  announcements: AppAnnouncement[],
  states?: Record<string, AnnouncementUserRecord>
): number {
  return announcements.reduce((count, item) => {
    if (!item.active) return count;
    const status = getAnnouncementStatus(item.id, states);
    return status === 'unseen' ? count + 1 : count;
  }, 0);
}

export function applyAnnouncementAction(
  states: Record<string, AnnouncementUserRecord> | undefined,
  announcementId: string,
  action: 'seen' | 'skipped' | 'explored',
  nowIso = new Date().toISOString()
): Record<string, AnnouncementUserRecord> {
  const current = normalizeAnnouncementStates(states);
  const existing = current[announcementId];

  // Never downgrade an already explored/skipped announcement down to 'seen'
  if (action === 'seen' && isAnnouncementCompleted(existing)) {
    return current;
  }

  const nextRecord: AnnouncementUserRecord = {
    status: action,
    firstSeenAt: existing?.firstSeenAt ?? nowIso,
    updatedAt: nowIso,
    ...(action === 'explored'
      ? { exploredAt: nowIso }
      : existing?.exploredAt
        ? { exploredAt: existing.exploredAt }
        : {}),
    ...(action === 'skipped'
      ? { skippedAt: nowIso }
      : existing?.skippedAt
        ? { skippedAt: existing.skippedAt }
        : {}),
  };

  return normalizeAnnouncementStates({
    ...current,
    [announcementId]: nextRecord,
  });
}

export function markAllAnnouncementsSeenInMap(
  announcements: AppAnnouncement[],
  states: Record<string, AnnouncementUserRecord> | undefined,
  nowIso = new Date().toISOString()
): { nextStates: Record<string, AnnouncementUserRecord>; changed: boolean } {
  let next = normalizeAnnouncementStates(states);
  let changed = false;

  for (const item of announcements) {
    if (!item.active) continue;
    if (getAnnouncementStatus(item.id, next) === 'unseen') {
      next = applyAnnouncementAction(next, item.id, 'seen', nowIso);
      changed = true;
    }
  }

  return { nextStates: next, changed };
}

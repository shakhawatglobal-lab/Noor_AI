import { resolveLocationTimezone } from '../server/prayers.ts';
import {
  evaluateDueAndNextEvent,
  normalizeScheduleSettings,
  PUSH_DUE_LOOKAHEAD_MS,
  type NotificationScheduleSettings,
  type ScheduledPushCandidate,
} from '../server/pushSchedule.ts';
import {
  sendWebPushNotification,
  type VapidCredentials,
  type WebPushMessagePayload,
} from '../server/webPush.ts';
import type {
  CalculationMethodId,
  MadhabId,
  UserLocation,
} from '../src/types/noor.ts';
import type { Env } from './types.ts';

export interface StoredPushSubscription {
  id: string;
  ownerScope: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  location: UserLocation;
  calculationMethod: CalculationMethodId;
  madhab: MadhabId;
  settings: NotificationScheduleSettings;
  userAgent: string;
  enabled: boolean;
  nextDueAtMs: number;
  failureCount: number;
  lastError: string | null;
  lastSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RawPushSubscriptionRow {
  id: string;
  owner_scope: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  location_json: string;
  calculation_method: string;
  madhab: string;
  settings_json: string;
  user_agent: string | null;
  enabled: number;
  next_due_at_ms: number;
  failure_count: number;
  last_error: string | null;
  last_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

function hydrateRow(row: RawPushSubscriptionRow): StoredPushSubscription {
  let location: UserLocation = {
    city: 'Dhaka',
    country: 'Bangladesh',
    latitude: 23.8103,
    longitude: 90.4125,
    timezone: row.timezone || 'Asia/Dhaka',
    source: 'preset',
  };
  try {
    const parsed = JSON.parse(row.location_json) as UserLocation;
    if (parsed && Number.isFinite(Number(parsed.latitude)) && Number.isFinite(Number(parsed.longitude))) {
      location = {
        ...parsed,
        timezone: resolveLocationTimezone({ ...parsed, timezone: parsed.timezone || row.timezone }),
      };
    }
  } catch {
    // fallback default
  }

  let settings: NotificationScheduleSettings = normalizeScheduleSettings(null);
  try {
    settings = normalizeScheduleSettings(JSON.parse(row.settings_json) as NotificationScheduleSettings);
  } catch {
    // fallback default
  }

  const madhab: MadhabId = row.madhab === 'Shafi' ? 'Shafi' : 'Hanafi';
  const method = (row.calculation_method || 'Karachi') as CalculationMethodId;

  return {
    id: row.id,
    ownerScope: row.owner_scope,
    endpoint: row.endpoint,
    p256dh: row.p256dh,
    auth: row.auth,
    timezone: resolveLocationTimezone(location),
    location,
    calculationMethod: method,
    madhab,
    settings,
    userAgent: row.user_agent || '',
    enabled: Number(row.enabled) === 1,
    nextDueAtMs: Number(row.next_due_at_ms) || 0,
    failureCount: Number(row.failure_count) || 0,
    lastError: row.last_error ?? null,
    lastSentAt: row.last_sent_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getVapidCredentialsFromEnv(env: Env): VapidCredentials | null {
  const publicKey = (env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (env.VAPID_SUBJECT || 'mailto:support@noorai.app').trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

export async function getRecentDedupeKeysForSubscription(
  db: D1Database,
  subscriptionId: string,
  nowMs: number
): Promise<Set<string>> {
  const cutoffMs = nowMs - 48 * 60 * 60 * 1000;
  const result = await db
    .prepare(
      'SELECT dedupe_key FROM push_delivery_log WHERE subscription_id = ? AND sent_at_ms >= ?'
    )
    .bind(subscriptionId, cutoffMs)
    .all<{ dedupe_key: string }>();

  const prefix = `${subscriptionId}:`;
  const set = new Set<string>();
  for (const row of result.results ?? []) {
    const rawKey = String(row.dedupe_key || '');
    set.add(rawKey.startsWith(prefix) ? rawKey.slice(prefix.length) : rawKey);
  }
  return set;
}

export async function upsertPushSubscription(
  db: D1Database,
  params: {
    ownerScope: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    location: UserLocation;
    calculationMethod: CalculationMethodId;
    madhab: MadhabId;
    settings: NotificationScheduleSettings;
    userAgent?: string;
    nowMs?: number;
  }
): Promise<StoredPushSubscription> {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const timezone = resolveLocationTimezone(params.location);
  const normalizedLocation: UserLocation = { ...params.location, timezone };
  const normalizedSettings = normalizeScheduleSettings(params.settings);

  const existing = await db
    .prepare('SELECT * FROM push_subscriptions WHERE endpoint = ?')
    .bind(params.endpoint)
    .first<RawPushSubscriptionRow>();

  const subId = existing?.id || `push-${nowMs}-${crypto.randomUUID().slice(0, 10)}`;
  const sentKeys = existing
    ? await getRecentDedupeKeysForSubscription(db, subId, nowMs)
    : new Set<string>();

  const evalRes = evaluateDueAndNextEvent({
    nowMs,
    location: normalizedLocation,
    method: params.calculationMethod,
    madhab: params.madhab,
    settings: normalizedSettings,
    sentDedupeKeys: sentKeys,
  });

  // Do not fire events that are already strictly in the past relative to subscription registration;
  // pick the next upcoming event strictly > nowMs if enabled.
  const nextDueAtMs = normalizedSettings.enabled
    ? evalRes.dueEvents.find((e) => e.targetMs >= nowMs)?.targetMs ?? evalRes.nextDueAtMs
    : 0;

  await db
    .prepare(
      `INSERT INTO push_subscriptions (
        id, owner_scope, endpoint, p256dh, auth, timezone, location_json,
        calculation_method, madhab, settings_json, user_agent, enabled,
        next_due_at_ms, failure_count, last_error, last_sent_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET
        owner_scope = excluded.owner_scope,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        timezone = excluded.timezone,
        location_json = excluded.location_json,
        calculation_method = excluded.calculation_method,
        madhab = excluded.madhab,
        settings_json = excluded.settings_json,
        user_agent = excluded.user_agent,
        enabled = excluded.enabled,
        next_due_at_ms = excluded.next_due_at_ms,
        failure_count = 0,
        last_error = NULL,
        updated_at = excluded.updated_at`
    )
    .bind(
      subId,
      params.ownerScope,
      params.endpoint,
      params.p256dh,
      params.auth,
      timezone,
      JSON.stringify(normalizedLocation),
      params.calculationMethod,
      params.madhab,
      JSON.stringify(normalizedSettings),
      (params.userAgent || '').slice(0, 260),
      normalizedSettings.enabled ? 1 : 0,
      nextDueAtMs,
      existing?.last_sent_at ?? null,
      existing?.created_at ?? nowIso,
      nowIso
    )
    .run();

  const saved = await db
    .prepare('SELECT * FROM push_subscriptions WHERE id = ?')
    .bind(subId)
    .first<RawPushSubscriptionRow>();

  return hydrateRow(saved!);
}

export async function listPushSubscriptionsForOwner(
  db: D1Database,
  ownerScope: string
): Promise<StoredPushSubscription[]> {
  const rows = await db
    .prepare('SELECT * FROM push_subscriptions WHERE owner_scope = ? ORDER BY updated_at DESC')
    .bind(ownerScope)
    .all<RawPushSubscriptionRow>();

  return (rows.results ?? []).map(hydrateRow);
}

export async function syncPushSubscriptionsScheduleForOwner(
  db: D1Database,
  ownerScope: string,
  params: {
    location: UserLocation;
    calculationMethod: CalculationMethodId;
    madhab: MadhabId;
    settings: NotificationScheduleSettings;
    nowMs?: number;
  }
): Promise<number> {
  const subs = await listPushSubscriptionsForOwner(db, ownerScope);
  if (subs.length === 0) return 0;

  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const timezone = resolveLocationTimezone(params.location);
  const normalizedLocation: UserLocation = { ...params.location, timezone };
  const normalizedSettings = normalizeScheduleSettings(params.settings);

  for (const sub of subs) {
    const sentKeys = await getRecentDedupeKeysForSubscription(db, sub.id, nowMs);
    const evalRes = evaluateDueAndNextEvent({
      nowMs,
      location: normalizedLocation,
      method: params.calculationMethod,
      madhab: params.madhab,
      settings: normalizedSettings,
      sentDedupeKeys: sentKeys,
    });
    const nextDueAtMs = normalizedSettings.enabled
      ? evalRes.dueEvents.find((e) => e.targetMs >= nowMs)?.targetMs ?? evalRes.nextDueAtMs
      : 0;

    await db
      .prepare(
        `UPDATE push_subscriptions
         SET timezone = ?, location_json = ?, calculation_method = ?, madhab = ?,
             settings_json = ?, enabled = ?, next_due_at_ms = ?, updated_at = ?
         WHERE id = ? AND owner_scope = ?`
      )
      .bind(
        timezone,
        JSON.stringify(normalizedLocation),
        params.calculationMethod,
        params.madhab,
        JSON.stringify(normalizedSettings),
        normalizedSettings.enabled ? 1 : 0,
        nextDueAtMs,
        nowIso,
        sub.id,
        ownerScope
      )
      .run();
  }

  return subs.length;
}

export async function removePushSubscription(
  db: D1Database,
  ownerScope: string,
  endpoint?: string | null
): Promise<number> {
  if (endpoint && endpoint.trim()) {
    const res = await db
      .prepare('DELETE FROM push_subscriptions WHERE owner_scope = ? AND endpoint = ?')
      .bind(ownerScope, endpoint.trim())
      .run();
    return Number(res.meta?.changes ?? 0);
  }
  const res = await db
    .prepare('DELETE FROM push_subscriptions WHERE owner_scope = ?')
    .bind(ownerScope)
    .run();
  return Number(res.meta?.changes ?? 0);
}

export async function migrateGuestPushSubscriptionsToUser(
  db: D1Database,
  guestId: string,
  userId: string
): Promise<void> {
  if (!guestId || !userId) return;
  await db
    .prepare('UPDATE push_subscriptions SET owner_scope = ? WHERE owner_scope = ?')
    .bind(`user:${userId}`, `guest:${guestId}`)
    .run();
}

function buildPayloadFromCandidate(candidate: ScheduledPushCandidate): WebPushMessagePayload {
  const duaCategoryMap: Record<'morning' | 'evening' | 'night', 'Morning' | 'Evening' | 'Sleep'> = {
    morning: 'Morning',
    evening: 'Evening',
    night: 'Sleep',
  };

  return {
    title: candidate.title,
    body: candidate.body,
    tag: candidate.tag,
    url: candidate.urlPath,
    category: candidate.category,
    prayerKey: candidate.prayerKey,
    duaCategory: candidate.duaSlot ? duaCategoryMap[candidate.duaSlot] : undefined,
    surahNumber: candidate.surahNumber,
    ayahNumber: candidate.ayahNumber,
    verseId: candidate.verseId,
    timestamp: candidate.targetMs,
  };
}

export async function sendTestPushForOwner(
  env: Env,
  ownerScope: string,
  endpoint?: string | null
): Promise<{
  sent: number;
  failed: number;
  removedExpired: number;
  errors: string[];
}> {
  const vapid = getVapidCredentialsFromEnv(env);
  if (!vapid) {
    throw new Error('Web Push VAPID keys are not configured on the backend.');
  }

  const subs = await listPushSubscriptionsForOwner(env.DB, ownerScope);
  const targets = endpoint?.trim()
    ? subs.filter((s) => s.endpoint === endpoint.trim())
    : subs;

  if (targets.length === 0) {
    throw new Error('No registered push subscription found for this device.');
  }

  let sent = 0;
  let failed = 0;
  let removedExpired = 0;
  const errors: string[] = [];
  const nowIso = new Date().toISOString();

  for (const sub of targets) {
    const res = await sendWebPushNotification({
      subscription: {
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
      payload: {
        title: 'QALB — Notification Active',
        body: 'Background Prayer, Azan & Daily Dua alerts are connected to this device.',
        tag: `noor-test-${Date.now()}`,
        url: '?tab=settings&section=notifications',
        category: 'test',
        timestamp: Date.now(),
      },
      vapid,
      ttlSeconds: 300,
      urgency: 'high',
      topic: 'noor-test',
    });

    if (res.ok) {
      sent++;
      await env.DB.prepare(
        'UPDATE push_subscriptions SET failure_count = 0, last_error = NULL, last_sent_at = ?, updated_at = ? WHERE id = ?'
      )
        .bind(nowIso, nowIso, sub.id)
        .run();
    } else if (res.expired) {
      removedExpired++;
      await env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(sub.id).run();
    } else {
      failed++;
      if (res.error) errors.push(res.error);
      await env.DB.prepare(
        'UPDATE push_subscriptions SET failure_count = failure_count + 1, last_error = ?, updated_at = ? WHERE id = ?'
      )
        .bind(res.error ?? 'Delivery failed', nowIso, sub.id)
        .run();
    }
  }

  return { sent, failed, removedExpired, errors };
}

/**
 * Scheduled Cloudflare Cron runner (1-minute interval).
 * Uses indexed next_due_at_ms query so idle minutes perform a single lightweight D1 read.
 */
export async function runScheduledPushNotifications(
  env: Env,
  nowMs = Date.now()
): Promise<{
  checkedSubscriptions: number;
  delivered: number;
  skippedDuplicates: number;
  removedExpired: number;
  errors: number;
}> {
  const vapid = getVapidCredentialsFromEnv(env);
  if (!vapid) {
    return {
      checkedSubscriptions: 0,
      delivered: 0,
      skippedDuplicates: 0,
      removedExpired: 0,
      errors: 0,
    };
  }

  const dueThreshold = nowMs + PUSH_DUE_LOOKAHEAD_MS;
  const dueRows = await env.DB.prepare(
    `SELECT * FROM push_subscriptions
     WHERE enabled = 1 AND next_due_at_ms > 0 AND next_due_at_ms <= ?
     ORDER BY next_due_at_ms ASC
     LIMIT 25`
  )
    .bind(dueThreshold)
    .all<RawPushSubscriptionRow>();

  const rows = (dueRows.results ?? []).map(hydrateRow);
  let delivered = 0;
  let skippedDuplicates = 0;
  let removedExpired = 0;
  let errors = 0;
  const nowIso = new Date(nowMs).toISOString();

  for (const sub of rows) {
    if (!sub.settings.enabled) {
      await env.DB.prepare(
        'UPDATE push_subscriptions SET enabled = 0, next_due_at_ms = 0, updated_at = ? WHERE id = ?'
      )
        .bind(nowIso, sub.id)
        .run();
      continue;
    }

    const sentKeys = await getRecentDedupeKeysForSubscription(env.DB, sub.id, nowMs);
    const evalRes = evaluateDueAndNextEvent({
      nowMs,
      location: sub.location,
      method: sub.calculationMethod,
      madhab: sub.madhab,
      settings: sub.settings,
      sentDedupeKeys: sentKeys,
    });

    let subscriptionDeleted = false;

    for (const candidate of evalRes.dueEvents) {
      const dbDedupeKey = `${sub.id}:${candidate.dedupeKey}`;
      const claim = await env.DB.prepare(
        `INSERT OR IGNORE INTO push_delivery_log (
          dedupe_key, owner_scope, subscription_id, event_type, item_key, local_date, sent_at_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          dbDedupeKey,
          sub.ownerScope,
          sub.id,
          candidate.eventType,
          candidate.itemKey,
          candidate.localDate,
          nowMs,
          nowIso
        )
        .run();

      if (Number(claim.meta?.changes ?? 0) === 0) {
        skippedDuplicates++;
        sentKeys.add(candidate.dedupeKey);
        continue;
      }

      const sendRes = await sendWebPushNotification({
        subscription: {
          endpoint: sub.endpoint,
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
        payload: buildPayloadFromCandidate(candidate),
        vapid,
        ttlSeconds: candidate.eventType === 'prayer_pre5' ? 300 : 1200,
        urgency: 'high',
        topic: `${candidate.itemKey}-${candidate.eventType}`,
      });

      if (sendRes.ok) {
        delivered++;
        sentKeys.add(candidate.dedupeKey);
      } else if (sendRes.expired) {
        removedExpired++;
        subscriptionDeleted = true;
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(sub.id).run();
        break;
      } else {
        errors++;
        // Allow retry within the 3-minute window on transient network/5xx failure
        if (sendRes.status === 0 || sendRes.status >= 500) {
          await env.DB.prepare('DELETE FROM push_delivery_log WHERE dedupe_key = ?')
            .bind(dbDedupeKey)
            .run();
        } else {
          sentKeys.add(candidate.dedupeKey);
        }
        await env.DB.prepare(
          'UPDATE push_subscriptions SET failure_count = failure_count + 1, last_error = ?, updated_at = ? WHERE id = ?'
        )
          .bind(sendRes.error ?? 'Push failure', nowIso, sub.id)
          .run();
      }
    }

    if (!subscriptionDeleted) {
      const refreshed = evaluateDueAndNextEvent({
        nowMs,
        location: sub.location,
        method: sub.calculationMethod,
        madhab: sub.madhab,
        settings: sub.settings,
        sentDedupeKeys: sentKeys,
      });

      await env.DB.prepare(
        `UPDATE push_subscriptions
         SET next_due_at_ms = ?,
             last_sent_at = CASE WHEN ? > 0 THEN ? ELSE last_sent_at END,
             failure_count = CASE WHEN ? > 0 THEN 0 ELSE failure_count END,
             last_error = CASE WHEN ? > 0 THEN NULL ELSE last_error END,
             updated_at = ?
         WHERE id = ?`
      )
        .bind(
          refreshed.nextDueAtMs,
          delivered,
          nowIso,
          delivered,
          delivered,
          nowIso,
          sub.id
        )
        .run();
    }
  }

  // Once per hour, purge delivery log entries older than 7 days to keep D1 compact
  const minuteOfHour = new Date(nowMs).getUTCMinutes();
  if (minuteOfHour === 0) {
    const pruneCutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
    await env.DB.prepare('DELETE FROM push_delivery_log WHERE sent_at_ms < ?')
      .bind(pruneCutoff)
      .run();
  }

  return {
    checkedSubscriptions: rows.length,
    delivered,
    skippedDuplicates,
    removedExpired,
    errors,
  };
}

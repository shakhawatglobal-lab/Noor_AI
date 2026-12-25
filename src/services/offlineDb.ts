import type {
  AnnouncementDeferralRecord,
  AppRuntimeConfig,
  AuthUser,
  LiveContentManifest,
  SurahDetail,
  TasbihSessionRecord,
  UserAccountSnapshot,
  UserLocation,
} from '../types/noor';
import type { QalbPrayerWidgetPayload } from '../types/prayerWidget';

const DB_NAME = 'noor-ai-offline-v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_SURAHS = 'surahs';
const STORE_TASBIH_SESSIONS = 'tasbih_sessions';

const LS_PREFIX = 'noor_offline_fallback:';
const SENSITIVE_NO_LOCALSTORAGE_KEYS = new Set(['auth_session_v1', 'guest_token_v1']);
const NO_LOCALSTORAGE_PREFIXES = ['profile_avatar_v1:', 'profile_pending_sync_v1:'];
const memoryFallback = new Map<string, unknown>();

function isNoLocalStorageKey(key: string): boolean {
  if (SENSITIVE_NO_LOCALSTORAGE_KEYS.has(key)) return true;
  return NO_LOCALSTORAGE_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export interface PendingProfileSyncRecord {
  name: string;
  avatarDataUrl?: string | null;
  updatedAt: string;
}

export interface StoredAuthSession {
  token: string;
  user: AuthUser;
  savedAt: string;
}

export interface StoredGeocodeEntry {
  area?: string;
  city: string;
  country: string;
  countryCode?: string;
  timezone?: string;
  provider: 'bigdatacloud' | 'nominatim';
  resolvedAt: number;
}

export interface StoredLocalStateEnvelope {
  snapshot: UserAccountSnapshot;
  updatedAt: string;
  dirtySync?: boolean;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_SURAHS)) {
          db.createObjectStore(STORE_SURAHS, { keyPath: 'meta.number' });
        }
        if (!db.objectStoreNames.contains(STORE_TASBIH_SESSIONS)) {
          db.createObjectStore(STORE_TASBIH_SESSIONS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function purgeSensitiveLocalStorageKey(key: string): void {
  if (!isNoLocalStorageKey(key)) return;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${LS_PREFIX}${key}`);
    }
  } catch {
    // ignore storage restriction
  }
}

function lsGet<T>(key: string): T | null {
  if (isNoLocalStorageKey(key)) {
    purgeSensitiveLocalStorageKey(key);
    return (memoryFallback.get(key) as T | undefined) ?? null;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`${LS_PREFIX}${key}`);
      if (raw) return JSON.parse(raw) as T;
    }
  } catch {
    // ignore storage restriction
  }
  return (memoryFallback.get(key) as T | undefined) ?? null;
}

function lsSet<T>(key: string, value: T): void {
  memoryFallback.set(key, value);
  if (isNoLocalStorageKey(key)) {
    purgeSensitiveLocalStorageKey(key);
    return;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${LS_PREFIX}${key}`, JSON.stringify(value));
    }
  } catch {
    // quota exceeded or disabled
  }
}

function lsDelete(key: string): void {
  memoryFallback.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${LS_PREFIX}${key}`);
    }
  } catch {
    // ignore
  }
}

async function kvGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return lsGet<T>(key);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        if (req.result !== undefined) {
          resolve(req.result as T);
        } else {
          resolve(lsGet<T>(key));
        }
      };
      req.onerror = () => {
        db.close();
        resolve(lsGet<T>(key));
      };
    } catch {
      db.close();
      resolve(lsGet<T>(key));
    }
  });
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  lsSet(key, value);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function kvDelete(key: string): Promise<void> {
  lsDelete(key);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export interface StoredRemotePronunciationDataset {
  revision: number;
  version: string;
  sha256: string;
  surahCount: number;
  ayahCount: number;
  byteSize: number;
  sourceLabel?: string;
  notes?: string;
  publishedAt: string;
  activatedAt: string;
  data: Record<string, string[]>;
}

export interface StoredContentManifestCache {
  manifest: LiveContentManifest;
  checkedAt: number;
}

// IndexedDB-only helpers for large verified datasets (~1.6 MB) so localStorage quota is never impacted
async function idbOnlyGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return (memoryFallback.get(key) as T | undefined) ?? null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T | undefined) ?? (memoryFallback.get(key) as T | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve((memoryFallback.get(key) as T | undefined) ?? null);
      };
    } catch {
      db.close();
      resolve((memoryFallback.get(key) as T | undefined) ?? null);
    }
  });
}

async function idbOnlySet<T>(key: string, value: T): Promise<boolean> {
  memoryFallback.set(key, value);
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbOnlyDelete(key: string): Promise<void> {
  memoryFallback.delete(key);
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export const offlineDb = {
  // Guest local state (persists independently across reloads & logouts)
  getGuestSnapshot(): Promise<StoredLocalStateEnvelope | null> {
    return kvGet<StoredLocalStateEnvelope>('guest_state_v1');
  },
  saveGuestSnapshot(envelope: StoredLocalStateEnvelope): Promise<void> {
    return kvSet('guest_state_v1', envelope);
  },

  // Account-specific offline cache
  getAccountSnapshot(userId: string): Promise<StoredLocalStateEnvelope | null> {
    return kvGet<StoredLocalStateEnvelope>(`account_state_v1:${userId}`);
  },
  saveAccountSnapshot(userId: string, envelope: StoredLocalStateEnvelope): Promise<void> {
    return kvSet(`account_state_v1:${userId}`, envelope);
  },

  // Auth session cache (IndexedDB + memory only; never localStorage)
  getAuthSession(): Promise<StoredAuthSession | null> {
    purgeSensitiveLocalStorageKey('auth_session_v1');
    return kvGet<StoredAuthSession>('auth_session_v1');
  },
  saveAuthSession(session: StoredAuthSession): Promise<void> {
    purgeSensitiveLocalStorageKey('auth_session_v1');
    return kvSet('auth_session_v1', session);
  },
  clearAuthSession(): Promise<void> {
    return kvDelete('auth_session_v1');
  },

  // Anonymous signed guest token cache (IndexedDB + memory only) for 3P-cookie-blocked origins
  getGuestToken(): Promise<string | null> {
    return kvGet<string>('guest_token_v1');
  },
  saveGuestToken(token: string): Promise<void> {
    return kvSet('guest_token_v1', token);
  },
  clearGuestToken(): Promise<void> {
    return kvDelete('guest_token_v1');
  },

  // Automatic GPS location & reverse-geocoding cache
  getLastGpsLocation(): Promise<UserLocation | null> {
    return kvGet<UserLocation>('last_gps_location_v1');
  },
  saveLastGpsLocation(location: UserLocation): Promise<void> {
    return kvSet('last_gps_location_v1', location);
  },
  getGeocodeCache(): Promise<Record<string, StoredGeocodeEntry> | null> {
    return kvGet<Record<string, StoredGeocodeEntry>>('geocode_cache_v1');
  },
  saveGeocodeCache(cache: Record<string, StoredGeocodeEntry>): Promise<void> {
    return kvSet('geocode_cache_v1', cache);
  },
  getGpsPromptAttempted(): Promise<boolean> {
    return kvGet<boolean>('gps_prompt_attempted_v1').then(Boolean);
  },
  markGpsPromptAttempted(): Promise<void> {
    return kvSet('gps_prompt_attempted_v1', true);
  },

  // Per-scope What's New deferral state ("Maybe Later" reminder timing without login)
  getAnnouncementDeferrals(
    scope: string
  ): Promise<Record<string, AnnouncementDeferralRecord> | null> {
    return kvGet<Record<string, AnnouncementDeferralRecord>>(
      `announcement_deferrals_v1:${scope || 'guest'}`
    );
  },
  saveAnnouncementDeferrals(
    scope: string,
    deferrals: Record<string, AnnouncementDeferralRecord>
  ): Promise<void> {
    return kvSet(`announcement_deferrals_v1:${scope || 'guest'}`, deferrals);
  },

  // Profile picture storage (IndexedDB + memory only; never stored in localStorage)
  getProfileAvatar(scope: string): Promise<string | null> {
    const key = `profile_avatar_v1:${scope || 'guest'}`;
    purgeSensitiveLocalStorageKey(key);
    return kvGet<string>(key);
  },
  saveProfileAvatar(scope: string, dataUrl: string | null): Promise<void> {
    const key = `profile_avatar_v1:${scope || 'guest'}`;
    purgeSensitiveLocalStorageKey(key);
    if (!dataUrl) {
      return kvDelete(key);
    }
    return kvSet(key, dataUrl);
  },

  getPendingProfileSync(userId: string): Promise<PendingProfileSyncRecord | null> {
    const key = `profile_pending_sync_v1:${userId}`;
    purgeSensitiveLocalStorageKey(key);
    return kvGet<PendingProfileSyncRecord>(key);
  },
  savePendingProfileSync(
    userId: string,
    payload: PendingProfileSyncRecord | null
  ): Promise<void> {
    const key = `profile_pending_sync_v1:${userId}`;
    purgeSensitiveLocalStorageKey(key);
    if (!payload) {
      return kvDelete(key);
    }
    return kvSet(key, payload);
  },

  // Surah store
  async getCachedSurah(surahNumber: number): Promise<SurahDetail | null> {
    const db = await openDb();
    if (!db) {
      return lsGet<SurahDetail>(`surah:${surahNumber}`);
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAHS, 'readonly');
        const req = tx.objectStore(STORE_SURAHS).get(surahNumber);
        req.onsuccess = () => {
          db.close();
          resolve((req.result as SurahDetail | undefined) ?? lsGet<SurahDetail>(`surah:${surahNumber}`));
        };
        req.onerror = () => {
          db.close();
          resolve(lsGet<SurahDetail>(`surah:${surahNumber}`));
        };
      } catch {
        db.close();
        resolve(lsGet<SurahDetail>(`surah:${surahNumber}`));
      }
    });
  },

  async saveCachedSurah(detail: SurahDetail): Promise<void> {
    const db = await openDb();
    if (!db) {
      lsSet(`surah:${detail.meta.number}`, detail);
      return;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAHS, 'readwrite');
        tx.objectStore(STORE_SURAHS).put(detail);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  },

  async getAllCachedSurahs(): Promise<SurahDetail[]> {
    const db = await openDb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAHS, 'readonly');
        const req = tx.objectStore(STORE_SURAHS).getAll();
        req.onsuccess = () => {
          db.close();
          resolve(Array.isArray(req.result) ? (req.result as SurahDetail[]) : []);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    });
  },

  async removeCachedSurah(surahNumber: number): Promise<void> {
    lsDelete(`surah:${surahNumber}`);
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAHS, 'readwrite');
        tx.objectStore(STORE_SURAHS).delete(surahNumber);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  },

  async clearAllCachedSurahs(): Promise<void> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const toRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith(`${LS_PREFIX}surah:`)) {
            toRemove.push(k);
          }
        }
        toRemove.forEach((k) => window.localStorage.removeItem(k));
      }
    } catch {
      // ignore
    }
    const db = await openDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_SURAHS, 'readwrite');
        tx.objectStore(STORE_SURAHS).clear();
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  },

  // Tasbih sessions store
  async getTasbihSessions(): Promise<TasbihSessionRecord[]> {
    const db = await openDb();
    if (!db) {
      return lsGet<TasbihSessionRecord[]>('tasbih_sessions_list') ?? [];
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_TASBIH_SESSIONS, 'readonly');
        const req = tx.objectStore(STORE_TASBIH_SESSIONS).getAll();
        req.onsuccess = () => {
          db.close();
          const list = Array.isArray(req.result) ? (req.result as TasbihSessionRecord[]) : [];
          resolve(list.sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 60));
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    });
  },

  async saveTasbihSession(record: TasbihSessionRecord): Promise<TasbihSessionRecord[]> {
    const db = await openDb();
    if (!db) {
      const current = lsGet<TasbihSessionRecord[]>('tasbih_sessions_list') ?? [];
      const next = [record, ...current].slice(0, 60);
      lsSet('tasbih_sessions_list', next);
      return next;
    }
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_TASBIH_SESSIONS, 'readwrite');
        tx.objectStore(STORE_TASBIH_SESSIONS).put(record);
        tx.oncomplete = async () => {
          db.close();
          resolve(await offlineDb.getTasbihSessions());
        };
        tx.onerror = async () => {
          db.close();
          resolve(await offlineDb.getTasbihSessions());
        };
      } catch {
        db.close();
        resolve([record]);
      }
    });
  },

  async getWidgetSnapshot(): Promise<QalbPrayerWidgetPayload | null> {
    return kvGet<QalbPrayerWidgetPayload>('qalb_widget_snapshot_v1');
  },

  async saveWidgetSnapshot(payload: QalbPrayerWidgetPayload): Promise<void> {
    await kvSet('qalb_widget_snapshot_v1', payload);
  },

  async getAppConfig(): Promise<AppRuntimeConfig | null> {
    return kvGet<AppRuntimeConfig>('qalb_runtime_config_v1');
  },

  async saveAppConfig(config: AppRuntimeConfig): Promise<void> {
    await kvSet('qalb_runtime_config_v1', config);
  },

  // Live Content Update System (additive keys in existing kv store — DB_VERSION stays 1)
  async getContentManifestCache(): Promise<StoredContentManifestCache | null> {
    return kvGet<StoredContentManifestCache>('qalb_content_manifest_v1');
  },

  async saveContentManifestCache(entry: StoredContentManifestCache): Promise<void> {
    await kvSet('qalb_content_manifest_v1', entry);
  },

  async getCachedSurahRevisions(): Promise<Record<string, number>> {
    return (await kvGet<Record<string, number>>('qalb_surah_revisions_v1')) ?? {};
  },

  async saveCachedSurahRevision(surahNumber: number, revision: number): Promise<void> {
    const current = await offlineDb.getCachedSurahRevisions();
    const safeRev = Math.max(1, Math.floor(revision || 1));
    await kvSet('qalb_surah_revisions_v1', {
      ...current,
      [String(surahNumber)]: safeRev,
    });
  },

  async getRemotePronunciationDataset(): Promise<StoredRemotePronunciationDataset | null> {
    return idbOnlyGet<StoredRemotePronunciationDataset>('qalb_bn_pronunciation_remote_v1');
  },

  async saveRemotePronunciationDataset(
    dataset: StoredRemotePronunciationDataset
  ): Promise<boolean> {
    return idbOnlySet('qalb_bn_pronunciation_remote_v1', dataset);
  },

  async clearRemotePronunciationDataset(): Promise<void> {
    await idbOnlyDelete('qalb_bn_pronunciation_remote_v1');
  },

  async getPrevRemotePronunciationDataset(): Promise<StoredRemotePronunciationDataset | null> {
    return idbOnlyGet<StoredRemotePronunciationDataset>('qalb_bn_pronunciation_prev_v1');
  },

  async savePrevRemotePronunciationDataset(
    dataset: StoredRemotePronunciationDataset
  ): Promise<boolean> {
    return idbOnlySet('qalb_bn_pronunciation_prev_v1', dataset);
  },
};


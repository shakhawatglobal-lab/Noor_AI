import type {
  PublicReelItem,
  ReelCategory,
  ReelWatchHistoryEntry,
} from '../types/reels';

const SAVED_REELS_STORAGE_KEY = 'qalb_saved_reels_v1';
const LIKED_REELS_STORAGE_KEY = 'qalb_liked_reels_v1';
const WATCH_HISTORY_STORAGE_KEY = 'qalb_reels_history_v1';
const MAX_SAVED_REELS = 150;
const MAX_LIKED_REELS = 300;
const MAX_HISTORY_ENTRIES = 120;

export const FALLBACK_REEL_CATEGORIES: ReelCategory[] = [
  { id: 'cat-for-you', slug: 'for-you', labelEn: 'For You', labelBn: 'আপনার জন্য', labelAr: 'لك', sortOrder: 0, isActive: true, createdAt: '', updatedAt: '' },
  { id: 'cat-quran', slug: 'quran', labelEn: 'Quran', labelBn: 'কুরআন', labelAr: 'القرآن', sortOrder: 10, isActive: true, createdAt: '', updatedAt: '' },
  { id: 'cat-hadith', slug: 'hadith', labelEn: 'Hadith', labelBn: 'হাদিস', labelAr: 'الحديث', sortOrder: 20, isActive: true, createdAt: '', updatedAt: '' },
  { id: 'cat-dua', slug: 'dua', labelEn: 'Dua', labelBn: 'দোয়া', labelAr: 'الدعاء', sortOrder: 30, isActive: true, createdAt: '', updatedAt: '' },
  { id: 'cat-reminders', slug: 'reminders', labelEn: 'Reminders', labelBn: 'স্মরণ', labelAr: 'تذكير', sortOrder: 40, isActive: true, createdAt: '', updatedAt: '' },
  { id: 'cat-islamic-stories', slug: 'islamic-stories', labelEn: 'Islamic Stories', labelBn: 'ইসলামিক গল্প', labelAr: 'قصص إسلامية', sortOrder: 50, isActive: true, createdAt: '', updatedAt: '' },
];

export function loadSavedReels(): PublicReelItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_REELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PublicReelItem[]) : [];
  } catch {
    return [];
  }
}

export function saveSavedReels(items: PublicReelItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SAVED_REELS_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_SAVED_REELS))
    );
  } catch {
    // Storage full or unavailable
  }
}

export function toggleSavedReel(
  current: PublicReelItem[],
  item: PublicReelItem
): { items: PublicReelItem[]; saved: boolean } {
  const exists = current.some((r) => r.id === item.id);
  const next = exists
    ? current.filter((r) => r.id !== item.id)
    : [item, ...current].slice(0, MAX_SAVED_REELS);
  saveSavedReels(next);
  return { items: next, saved: !exists };
}

export function loadLikedReelIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIKED_REELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveLikedReelIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LIKED_REELS_STORAGE_KEY,
      JSON.stringify(ids.slice(0, MAX_LIKED_REELS))
    );
  } catch {
    // Storage full or unavailable
  }
}

export function toggleLikedReel(
  currentIds: string[],
  reelId: string
): { ids: string[]; liked: boolean } {
  const exists = currentIds.includes(reelId);
  const next = exists
    ? currentIds.filter((id) => id !== reelId)
    : [reelId, ...currentIds].slice(0, MAX_LIKED_REELS);
  saveLikedReelIds(next);
  return { ids: next, liked: !exists };
}

/**
 * Local-first watch history — avoids unnecessary per-view network requests.
 */
export function recordLocalReelView(item: PublicReelItem): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(WATCH_HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: ReelWatchHistoryEntry[] = Array.isArray(parsed) ? parsed : [];
    const filtered = list.filter((e) => e.reelId !== item.id);
    const next: ReelWatchHistoryEntry[] = [
      {
        reelId: item.id,
        watchedAt: new Date().toISOString(),
        provider: item.provider,
        categorySlug: item.categorySlug,
      },
      ...filtered,
    ].slice(0, MAX_HISTORY_ENTRIES);
    window.localStorage.setItem(WATCH_HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
}

export function formatReelDuration(seconds?: number | null): string | null {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

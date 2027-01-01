import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { api } from '../../services/api';
import {
  FALLBACK_REEL_CATEGORIES,
  loadSavedReels,
  recordLocalReelView,
  toggleSavedReel,
} from '../../services/reelsService';
import type { PublicReelItem, ReelCategory } from '../../types/reels';
import { ReelPlayerCard } from './ReelPlayerCard';
import { ReelReportModal } from './ReelReportModal';
import { destroyAllYouTubePlayers } from '../../services/youtubePlayerApi';

interface CachedReelCategoryState {
  items: PublicReelItem[];
  nextCursor: string | null;
  hasMore: boolean;
  activeIndex: number;
  cachedAt: number;
}

const FEED_CACHE_TTL_MS = 2 * 60 * 1000;
const sessionFeedCache = new Map<string, CachedReelCategoryState>();
let lastSessionCategory = 'for-you';

export function IslamicReelsModule({ onBack }: { onBack?: () => void }) {
  const { preferences, isOnline } = useNoor();
  const lang = preferences.language;

  const [categories, setCategories] = useState<ReelCategory[]>(FALLBACK_REEL_CATEGORIES);
  const [activeCategory, setActiveCategory] = useState<string>(lastSessionCategory);
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const initialCache = sessionFeedCache.get(lastSessionCategory);
  const [items, setItems] = useState<PublicReelItem[]>(initialCache?.items ?? []);
  const [savedItems, setSavedItems] = useState<PublicReelItem[]>(() => loadSavedReels());
  const [nextCursor, setNextCursor] = useState<string | null>(initialCache?.nextCursor ?? null);
  const [hasMore, setHasMore] = useState(initialCache?.hasMore ?? false);
  const [loading, setLoading] = useState(!initialCache);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState(initialCache?.activeIndex ?? 0);
  const restoredScrollRef = useRef(false);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const [reportingReel, setReportingReel] = useState<PublicReelItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      destroyAllYouTubePlayers();
    };
  }, []);

  // Pause/unmount active iframe when the app or browser tab goes to the background
  useEffect(() => {
    const onVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsPageVisible(visible);
      if (!visible) {
        destroyAllYouTubePlayers();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Load categories once from cacheable public endpoint
  useEffect(() => {
    let active = true;
    void api.reels
      .getCategories()
      .then((res) => {
        if (active && Array.isArray(res.categories) && res.categories.length > 0) {
          setCategories(res.categories);
        }
      })
      .catch(() => {
        // Keep bundled fallback categories cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const loadFeed = useCallback(
    async (categorySlug: string, cursor?: string | null, append = false) => {
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await api.reels.getFeed({
          category: categorySlug,
          cursor: cursor ?? undefined,
          limit: 8,
        });
        if (!res || !Array.isArray(res.items)) {
          throw new Error(
            lang === 'bn'
              ? 'রিলস সার্ভিসটি এখনও এই সার্ভারে সক্রিয় নয়।'
              : lang === 'ar'
                ? 'خدمة الريلز غير متاحة على هذا الخادم حالياً.'
                : 'Islamic Reels API is not available on this server yet.'
          );
        }
        const incoming = res.items;
        const resolvedCursor = typeof res.nextCursor === 'string' ? res.nextCursor : null;
        const resolvedHasMore = Boolean(res.hasMore);
        setItems((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          const next = !append
            ? incoming
            : (() => {
                const seen = new Set(safePrev.map((r) => r.id));
                return [...safePrev, ...incoming.filter((r) => !seen.has(r.id))];
              })();
          sessionFeedCache.set(categorySlug, {
            items: next,
            nextCursor: resolvedCursor,
            hasMore: resolvedHasMore,
            activeIndex: append ? sessionFeedCache.get(categorySlug)?.activeIndex ?? 0 : 0,
            cachedAt: Date.now(),
          });
          return next;
        });
        setNextCursor(resolvedCursor);
        setHasMore(resolvedHasMore);
        if (!append) {
          setActiveIndex(0);
          restoredScrollRef.current = true;
          feedRef.current?.scrollTo({ top: 0, behavior: 'auto' });
        }
      } catch (err) {
        if (!append) {
          setItems([]);
          setHasMore(false);
          setNextCursor(null);
        }
        setError(
          err instanceof Error
            ? err.message
            : lang === 'bn'
              ? 'রিলস লোড করা যায়নি।'
              : lang === 'ar'
                ? 'تعذر تحميل الريلز.'
                : 'Could not load Islamic Reels right now.'
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    if (showSavedOnly) return;
    lastSessionCategory = activeCategory;
    const cached = sessionFeedCache.get(activeCategory);
    if (cached && cached.items.length > 0 && Date.now() - cached.cachedAt < FEED_CACHE_TTL_MS) {
      setItems(cached.items);
      setNextCursor(cached.nextCursor);
      setHasMore(cached.hasMore);
      setActiveIndex(cached.activeIndex);
      setLoading(false);
      setError(null);
      restoredScrollRef.current = false;
      return;
    }
    void loadFeed(activeCategory, null, false);
  }, [activeCategory, showSavedOnly, loadFeed]);

  // Restore scroll position once when returning to a cached category feed
  useEffect(() => {
    if (showSavedOnly || loading || restoredScrollRef.current) return;
    const el = cardRefs.current.get(activeIndex);
    if (el && activeIndex > 0) {
      restoredScrollRef.current = true;
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else {
      restoredScrollRef.current = true;
    }
  }, [showSavedOnly, loading, activeIndex, items.length]);

  const safeSavedItems = Array.isArray(savedItems) ? savedItems : [];
  const safeItems = Array.isArray(items) ? items : [];
  const displayedItems = showSavedOnly ? safeSavedItems : safeItems;
  const savedIdSet = useMemo(() => new Set(safeSavedItems.map((r) => r.id)), [safeSavedItems]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(
        c.slug,
        lang === 'bn' ? c.labelBn : lang === 'ar' ? c.labelAr : c.labelEn
      );
    }
    return map;
  }, [categories, lang]);

  // Track which card is currently centered in the vertical snap container
  useEffect(() => {
    const root = feedRef.current;
    if (!root || displayedItems.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            const idxAttr = entry.target.getAttribute('data-reel-index');
            const idx = idxAttr ? Number(idxAttr) : -1;
            if (Number.isInteger(idx) && idx >= 0) {
              bestIdx = idx;
              bestRatio = entry.intersectionRatio;
            }
          }
        }
        if (bestIdx >= 0 && bestRatio >= 0.55) {
          setActiveIndex(bestIdx);
        }
      },
      { root, threshold: [0.55, 0.75, 0.9] }
    );

    cardRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [displayedItems]);

  // Record local-first watch history, persist session position, & lazy-load next page
  useEffect(() => {
    if (!showSavedOnly) {
      const existing = sessionFeedCache.get(activeCategory);
      if (existing) {
        existing.activeIndex = activeIndex;
      }
    }
    const current = displayedItems[activeIndex];
    if (current) {
      recordLocalReelView(current);
    }
    if (
      !showSavedOnly &&
      hasMore &&
      !loadingMore &&
      nextCursor &&
      activeIndex >= displayedItems.length - 3
    ) {
      void loadFeed(activeCategory, nextCursor, true);
    }
  }, [
    activeIndex,
    displayedItems,
    showSavedOnly,
    hasMore,
    loadingMore,
    nextCursor,
    activeCategory,
    loadFeed,
  ]);

  const scrollToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(displayedItems.length - 1, nextIdx));
      const el = cardRefs.current.get(clamped);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveIndex(clamped);
      }
    },
    [displayedItems.length]
  );

  const handleToggleSave = useCallback(
    (reel: PublicReelItem) => {
      setSavedItems((prev) => {
        const res = toggleSavedReel(prev, reel);
        showToast(
          res.saved
            ? lang === 'bn'
              ? 'সংরক্ষণ করা হয়েছে'
              : lang === 'ar'
                ? 'تم الحفظ'
                : 'Saved to your collection'
            : lang === 'bn'
              ? 'সংরক্ষণ থেকে সরানো হয়েছে'
              : lang === 'ar'
                ? 'تمت الإزالة من المحفوظات'
                : 'Removed from saved'
        );
        return res.items;
      });
    },
    [lang, showToast]
  );

  const handleShare = useCallback(
    async (reel: PublicReelItem) => {
      const text = `${reel.title} — ${reel.provider === 'youtube' ? 'YouTube' : 'Facebook'} (via QALB)`;
      try {
        if (typeof navigator !== 'undefined' && navigator.share) {
          await navigator.share({ title: reel.title, text, url: reel.canonicalUrl });
          return;
        }
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
      try {
        await navigator.clipboard.writeText(reel.canonicalUrl);
        showToast(
          lang === 'bn'
            ? 'লিংক কপি হয়েছে'
            : lang === 'ar'
              ? 'تم نسخ الرابط'
              : 'Link copied to clipboard'
        );
      } catch {
        showToast(
          lang === 'bn'
            ? 'লিংক কপি করা যায়নি'
            : lang === 'ar'
              ? 'تعذر نسخ الرابط'
              : 'Could not copy link'
        );
      }
    },
    [lang, showToast]
  );

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-3 qalb-screen-enter">
      {/* Compact Header & Category Strip */}
      <header className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Tools"
                className="h-9 w-9 rounded-full border border-teal-200/70 dark:border-sky-400/20 bg-white/90 dark:bg-[#0D1E3A] text-[#0B4F4A] dark:text-[#ECF6F4] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold text-[#0B4F4A] dark:text-[#ECF6F4] leading-tight truncate">
                {lang === 'bn'
                  ? 'ইসলামিক রিলস'
                  : lang === 'ar'
                    ? 'الريلز الإسلامية'
                    : 'Islamic Reels'}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadFeed(activeCategory, null, false)}
            disabled={loading || showSavedOnly}
            aria-label="Refresh reels"
            className="h-9 w-9 rounded-full border border-teal-200/70 dark:border-sky-400/20 bg-white/90 dark:bg-[#0D1E3A] text-[#0B4F4A] dark:text-teal-200 flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((cat) => {
            const selected = !showSavedOnly && activeCategory === cat.slug;
            const label =
              lang === 'bn' ? cat.labelBn : lang === 'ar' ? cat.labelAr : cat.labelEn;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  setShowSavedOnly(false);
                  setActiveCategory(cat.slug);
                }}
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  selected
                    ? 'bg-gradient-to-r from-[#0B5D63] to-[#0D9488] text-white shadow-sm'
                    : 'bg-white/85 dark:bg-[#0D1E3A] border border-slate-200/80 dark:border-sky-400/20 text-[#2C4766] dark:text-[#C5DCF5]'
                }`}
              >
                {label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setShowSavedOnly((v) => !v);
              setActiveIndex(0);
              feedRef.current?.scrollTo({ top: 0, behavior: 'auto' });
            }}
            className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
              showSavedOnly
                ? 'bg-amber-500 text-white shadow-sm'
                : 'bg-white/85 dark:bg-[#0D1E3A] border border-slate-200/80 dark:border-sky-400/20 text-[#2C4766] dark:text-[#C5DCF5]'
            }`}
          >
            <Bookmark className="h-3 w-3" />
            <span>
              {lang === 'bn' ? 'সংরক্ষিত' : lang === 'ar' ? 'المحفوظة' : 'Saved'}
              {safeSavedItems.length > 0 ? ` (${safeSavedItems.length})` : ''}
            </span>
          </button>
        </div>
      </header>

      {/* Vertical Snap Feed Viewport */}
      <div className="relative h-[calc(100dvh-230px)] min-h-[460px] max-h-[760px] w-full rounded-[26px] overflow-hidden border border-teal-200/40 dark:border-sky-400/20 bg-[#061523] shadow-xl">
        {loading && !showSavedOnly ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 text-teal-100/85 p-6 text-center">
            <RefreshCw className="h-7 w-7 animate-spin text-teal-300" />
            <p className="text-xs font-medium">
              {lang === 'bn'
                ? 'ইসলামিক রিলস লোড হচ্ছে...'
                : lang === 'ar'
                  ? 'جارٍ تحميل الريلز الإسلامية...'
                  : 'Loading Islamic Reels...'}
            </p>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 text-center p-8 text-white">
            <div className="h-14 w-14 rounded-2xl bg-teal-500/18 border border-teal-300/30 flex items-center justify-center">
              {!isOnline ? (
                <WifiOff className="h-6 w-6 text-amber-300" />
              ) : (
                <Clapperboard className="h-6 w-6 text-teal-300" />
              )}
            </div>
            <h2 className="font-display text-base font-bold text-white">
              {showSavedOnly
                ? lang === 'bn'
                  ? 'কোনো সংরক্ষিত রিল নেই'
                  : lang === 'ar'
                    ? 'لا توجد مقاطع محفوظة بعد'
                    : 'No Saved Reels Yet'
                : error
                  ? lang === 'bn'
                    ? 'রিলস ফিড পাওয়া যায়নি'
                    : lang === 'ar'
                      ? 'تعذر تحميل الريلز'
                      : 'Reels Feed Unavailable'
                  : lang === 'bn'
                    ? 'শীঘ্রই আসছে কিউরেটেড রিলস'
                    : lang === 'ar'
                      ? 'مقاطع إسلامية مختارة قريباً'
                      : 'No Published Reels in This Category Yet'}
            </h2>
            <p className="text-xs text-teal-100/80 max-w-xs leading-relaxed">
              {showSavedOnly
                ? lang === 'bn'
                  ? 'পছন্দের ভিডিও সংরক্ষণ করতে বুকমার্ক আইকনে ট্যাপ করুন।'
                  : lang === 'ar'
                    ? 'اضغط على أيقونة الحفظ لإضافة المقاطع إلى قائمتك.'
                    : 'Tap the bookmark button on any reel to save it locally on this device.'
                : error
                  ? error
                  : lang === 'bn'
                    ? 'অ্যাডমিন অনুমোদিত YouTube ও Facebook ইসলামিক ভিডিওগুলো এখানে প্রদর্শিত হবে।'
                    : lang === 'ar'
                      ? 'ستظهر مقاطع يوتيوب وفيسبوك الإسلامية المعتمدة هنا فور نشرها.'
                      : 'Admin-approved YouTube and Facebook Islamic videos will appear here once published.'}
            </p>
            {!showSavedOnly && (
              <button
                type="button"
                onClick={() => void loadFeed(activeCategory, null, false)}
                className="min-h-[38px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              ref={feedRef}
              className="h-full w-full overflow-y-scroll snap-y snap-mandatory scroll-smooth"
            >
              {displayedItems.map((reel, idx) => (
                <div
                  key={reel.id}
                  data-reel-index={idx}
                  ref={(el) => {
                    if (el) cardRefs.current.set(idx, el);
                    else cardRefs.current.delete(idx);
                  }}
                  className="h-full w-full snap-start snap-always"
                >
                  <ReelPlayerCard
                    reel={reel}
                    isActive={idx === activeIndex}
                    isPageVisible={isPageVisible}
                    isOnline={isOnline}
                    isSaved={savedIdSet.has(reel.id)}
                    categoryLabel={categoryLabelMap.get(reel.categorySlug) ?? reel.categorySlug}
                    lang={lang}
                    onToggleSave={handleToggleSave}
                    onShare={(item) => void handleShare(item)}
                    onReport={setReportingReel}
                  />
                </div>
              ))}
            </div>

            {/* Subtle Desktop / Accessibility Up-Down Controls */}
            {displayedItems.length > 1 && (
              <div className="hidden sm:flex flex-col gap-1.5 absolute ltr:right-3 rtl:left-3 top-1/2 -translate-y-1/2 z-30">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => scrollToIndex(activeIndex - 1)}
                  aria-label="Previous reel"
                  className="h-9 w-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= displayedItems.length - 1}
                  onClick={() => scrollToIndex(activeIndex + 1)}
                  aria-label="Next reel"
                  className="h-9 w-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            )}

            {loadingMore && (
              <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 rounded-full bg-black/70 border border-white/20 px-3 py-1 text-[11px] font-medium text-white flex items-center gap-1.5">
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span>Loading more...</span>
              </div>
            )}
          </>
        )}

        {toast && (
          <div
            role="status"
            className="absolute top-14 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#072638]/95 border border-teal-300/40 px-4 py-1.5 text-xs font-semibold text-white shadow-lg whitespace-nowrap"
          >
            {toast}
          </div>
        )}
      </div>

      <ReelReportModal
        reel={reportingReel}
        lang={lang}
        onClose={() => setReportingReel(null)}
      />
    </div>
  );
}

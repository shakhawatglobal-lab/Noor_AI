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
  loadLikedReelIds,
  loadSavedReels,
  recordLocalReelView,
  toggleLikedReel,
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
  const [likedIds, setLikedIds] = useState<string[]>(() => loadLikedReelIds());
  const [nextCursor, setNextCursor] = useState<string | null>(initialCache?.nextCursor ?? null);
  const [hasMore, setHasMore] = useState(initialCache?.hasMore ?? false);
  const [loading, setLoading] = useState(!initialCache);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState(initialCache?.activeIndex ?? 0);
  const [hasSwipedOnce, setHasSwipedOnce] = useState(false);
  // Start muted so mobile/Android WebView autoplay succeeds without requiring a Play tap.
  const [isMuted, setIsMuted] = useState(true);
  const restoredScrollRef = useRef(false);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const [reportingReel, setReportingReel] = useState<PublicReelItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const consecutiveSkipsRef = useRef(0);
  const skippedReelIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
      destroyAllYouTubePlayers();
    };
  }, []);

  // Pause and destroy active player when the app or browser tab goes to the background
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
  const likedIdSet = useMemo(() => new Set(likedIds), [likedIds]);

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
          setActiveIndex((prev) => {
            if (prev !== bestIdx) setHasSwipedOnce(true);
            return bestIdx;
          });
        }
      },
      { root, threshold: [0.55, 0.75, 0.9] }
    );

    cardRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [displayedItems]);

  // Record local-first watch history, persist session position, preload next thumbnail, & lazy-load next page
  useEffect(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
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
    // Preload ONLY the next reel's thumbnail metadata (never a second active YouTube player).
    const nextItem = displayedItems[activeIndex + 1];
    if (nextItem?.thumbnailUrl && typeof Image !== 'undefined') {
      const preloadImg = new Image();
      preloadImg.referrerPolicy = 'no-referrer';
      preloadImg.src = nextItem.thumbnailUrl;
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
        setHasSwipedOnce(true);
      }
    },
    [displayedItems.length]
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleForceMute = useCallback(() => {
    setIsMuted(true);
  }, []);

  const handlePlaybackStarted = useCallback((reelId: string) => {
    consecutiveSkipsRef.current = 0;
    skippedReelIdsRef.current.delete(reelId);
  }, []);

  const handlePlaybackError = useCallback(
    (reelId: string) => {
      const current = displayedItems[activeIndex];
      if (!current || current.id !== reelId || !isPageVisible) return;
      if (skippedReelIdsRef.current.has(reelId)) return;
      if (activeIndex >= displayedItems.length - 1) return;
      if (consecutiveSkipsRef.current >= 3) return;

      skippedReelIdsRef.current.add(reelId);
      consecutiveSkipsRef.current += 1;
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        scrollToIndex(activeIndex + 1);
      }, 2600);
    },
    [activeIndex, displayedItems, isPageVisible, scrollToIndex]
  );

  // Desktop keyboard navigation (ArrowUp / ArrowDown / PageUp / PageDown)
  useEffect(() => {
    if (reportingReel || displayedItems.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'j') {
        if (activeIndex < displayedItems.length - 1) {
          e.preventDefault();
          scrollToIndex(activeIndex + 1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'k') {
        if (activeIndex > 0) {
          e.preventDefault();
          scrollToIndex(activeIndex - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportingReel, displayedItems.length, activeIndex, scrollToIndex]);

  const handleToggleLike = useCallback(
    (reel: PublicReelItem) => {
      setLikedIds((prev) => {
        const res = toggleLikedReel(prev, reel.id);
        return res.ids;
      });
    },
    []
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
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#030811] text-white flex items-center justify-center">
      {/* Subtle Desktop Theater Ambient Glow */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(13,148,136,0.14),rgba(3,8,17,1)_68%)]"
      />

      {/* Full-Screen on Mobile/Android · Crisp 9:16 Vertical Stage on Desktop */}
      <div className="relative z-10 h-full w-full lg:h-[min(calc(100dvh-1.5rem),900px)] lg:w-auto lg:aspect-[9/16] lg:rounded-[28px] lg:shadow-[0_28px_90px_-16px_rgba(0,0,0,0.9)] lg:ring-1 lg:ring-white/10 overflow-hidden bg-[#030811]">
        {/* Minimal Floating Top Navigation Overlay */}
        <header className="absolute top-0 inset-x-0 z-30 pointer-events-none bg-gradient-to-b from-black/82 via-black/42 to-transparent pt-[max(0.65rem,env(safe-area-inset-top,0px))] pb-5 pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 pointer-events-auto">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Back to Tools"
                  className="h-11 w-11 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
                </button>
              )}
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                  QALB
                </span>
                <span aria-hidden="true" className="text-white/40 text-xs">
                  ·
                </span>
                <span className="text-sm font-medium text-teal-200/95 truncate">
                  {lang === 'bn'
                    ? 'রিলস'
                    : lang === 'ar'
                      ? 'الريلز'
                      : 'Reels'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 pointer-events-auto">
              {displayedItems.length > 0 && (
                <span className="text-[11px] font-medium tabular-nums text-white/75 px-1.5 whitespace-nowrap">
                  {activeIndex + 1}/{displayedItems.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSavedOnly((v) => !v);
                  setActiveIndex(0);
                  feedRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                }}
                aria-label={lang === 'bn' ? 'সংরক্ষিত রিলস' : lang === 'ar' ? 'الريلز المحفوظة' : 'Saved reels'}
                aria-pressed={showSavedOnly}
                className={`h-11 w-11 rounded-full flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                  showSavedOnly
                    ? 'bg-teal-500/35 text-teal-200'
                    : 'bg-black/30 hover:bg-black/55 text-white'
                }`}
              >
                <Bookmark className={`h-4.5 w-4.5 ${showSavedOnly ? 'fill-teal-200' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => void loadFeed(activeCategory, null, false)}
                disabled={loading || showSavedOnly}
                aria-label="Refresh reels"
                className="h-11 w-11 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <RefreshCw className={`h-4.5 w-4.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Sleek Single-Row Category Selector */}
          <nav
            aria-label="Reel categories"
            className="mt-1.5 flex items-center gap-4 overflow-x-auto no-scrollbar pointer-events-auto px-1"
          >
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
                  aria-current={selected ? 'true' : undefined}
                  className={`relative min-h-[36px] py-1 text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'font-semibold text-white'
                      : 'font-medium text-white/65 hover:text-white/95'
                  }`}
                >
                  <span>{label}</span>
                  {selected && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-teal-400" />
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Vertical Snap Feed */}
        {loading && !showSavedOnly ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 text-teal-100/85 p-6 text-center">
            <RefreshCw className="h-7 w-7 animate-spin text-teal-400" />
            <p className="text-xs font-medium text-white/80">
              {lang === 'bn'
                ? 'ইসলামিক রিলস লোড হচ্ছে...'
                : lang === 'ar'
                  ? 'جارٍ تحميل الريلز الإسلامية...'
                  : 'Loading Islamic Reels...'}
            </p>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-3.5 text-center p-8 text-white">
            <div className="h-14 w-14 rounded-2xl bg-teal-500/15 flex items-center justify-center">
              {!isOnline ? (
                <WifiOff className="h-6 w-6 text-amber-300" />
              ) : (
                <Clapperboard className="h-6 w-6 text-teal-300" />
              )}
            </div>
            <h2 className="font-display text-lg font-semibold text-white">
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
                      : 'No Published Reels Here Yet'}
            </h2>
            <p className="text-xs text-white/70 max-w-xs leading-relaxed">
              {showSavedOnly
                ? lang === 'bn'
                  ? 'পছন্দের ভিডিও সংরক্ষণ করতে বুকমার্ক আইকনে ট্যাপ করুন।'
                  : lang === 'ar'
                    ? 'اضغط على أيقونة الحفظ لإضافة المقاطع إلى قائمتك.'
                    : 'Tap Save on any reel to keep it in your local collection.'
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
                className="min-h-[44px] px-6 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#031214] text-xs font-bold cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
              </button>
            )}
          </div>
        ) : (
          <div
            ref={feedRef}
            className="h-full w-full overflow-y-scroll snap-y snap-mandatory overscroll-y-contain scroll-smooth no-scrollbar"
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
                  isLiked={likedIdSet.has(reel.id)}
                  isSaved={savedIdSet.has(reel.id)}
                  isMuted={isMuted}
                  categoryLabel={categoryLabelMap.get(reel.categorySlug) ?? reel.categorySlug}
                  lang={lang}
                  onToggleLike={handleToggleLike}
                  onToggleSave={handleToggleSave}
                  onToggleMute={handleToggleMute}
                  onForceMute={handleForceMute}
                  onShare={(item) => void handleShare(item)}
                  onReport={setReportingReel}
                  onPlaybackStarted={handlePlaybackStarted}
                  onPlaybackError={handlePlaybackError}
                />
              </div>
            ))}
          </div>
        )}

        {/* Subtle First-Load Swipe Affordance */}
        {displayedItems.length > 1 && activeIndex === 0 && !hasSwipedOnce && (
          <div
            aria-hidden="true"
            className="lg:hidden pointer-events-none absolute top-[max(6.25rem,calc(env(safe-area-inset-top,0px)+5.5rem))] left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 text-[11px] font-medium text-white/75 drop-shadow"
          >
            <ChevronUp className="h-3.5 w-3.5" />
            <span>
              {lang === 'bn'
                ? 'পরবর্তী রিলের জন্য সোয়াইপ করুন'
                : lang === 'ar'
                  ? 'اسحب للأعلى للمقطع التالي'
                  : 'Swipe up for next'}
            </span>
          </div>
        )}

        {/* Progressive Load Indicator */}
        {loadingMore && (
          <div className="pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 text-[11px] font-medium text-teal-200">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>
              {lang === 'bn' ? 'আরও লোড হচ্ছে...' : lang === 'ar' ? 'جارٍ التحميل...' : 'Loading more...'}
            </span>
          </div>
        )}

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none absolute top-[max(5.5rem,calc(env(safe-area-inset-top,0px)+5.2rem))] left-1/2 -translate-x-1/2 z-40 rounded-full bg-black/80 backdrop-blur-md px-4 py-1.5 text-xs font-medium text-white shadow-lg whitespace-nowrap"
          >
            {toast}
          </div>
        )}
      </div>

      {/* Desktop Side Up/Down Controls (outside the 9:16 video stage) */}
      {displayedItems.length > 1 && (
        <div className="hidden lg:flex flex-col gap-3 ltr:ml-5 rtl:mr-5 z-20">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => scrollToIndex(activeIndex - 1)}
            aria-label="Previous reel"
            className="h-12 w-12 rounded-full bg-white/10 hover:bg-teal-500/30 text-white flex items-center justify-center disabled:opacity-25 cursor-pointer transition-colors"
          >
            <ChevronUp className="h-6 w-6" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= displayedItems.length - 1}
            onClick={() => scrollToIndex(activeIndex + 1)}
            aria-label="Next reel"
            className="h-12 w-12 rounded-full bg-white/10 hover:bg-teal-500/30 text-white flex items-center justify-center disabled:opacity-25 cursor-pointer transition-colors"
          >
            <ChevronDown className="h-6 w-6" />
          </button>
        </div>
      )}

      <ReelReportModal
        reel={reportingReel}
        lang={lang}
        onClose={() => setReportingReel(null)}
      />
    </div>
  );
}

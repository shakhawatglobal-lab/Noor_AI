import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Heart,
  Info,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  DUA_CATEGORIES,
  DUA_CATEGORY_LABELS,
  VERIFIED_DUAS,
} from '../../data/duas';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import type { DuaItem, DuaVerificationStatus } from '../../types/noor';
import {
  copyToClipboard,
  formatDuaShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

const VERIFICATION_LABELS: Record<DuaVerificationStatus, { en: string; bn: string; ar: string }> = {
  quranic: {
    en: 'Quranic Supplication',
    bn: 'কুরআনিক দোয়া',
    ar: 'دعاء قرآني',
  },
  authentic_hadith: {
    en: 'Authentic Hadith',
    bn: 'সহীহ হাদিস ভিত্তিক',
    ar: 'حديث صحيح',
  },
  recognized_source: {
    en: 'Recognized Classical Source',
    bn: 'স্বীকৃত প্রামাণ্য উৎস',
    ar: 'مصدر معتبر',
  },
  general_supplication: {
    en: 'General Supplication',
    bn: 'সাধারণ দোয়া',
    ar: 'دعاء عام',
  },
  partially_verified: {
    en: 'Partially Verified',
    bn: 'আংশিক যাচাইকৃত',
    ar: 'موثق جزئياً',
  },
  unverified: {
    en: 'Unverified',
    bn: 'অযাচাইকৃত',
    ar: 'غير موثق',
  },
};

type TextSizeScale = 'sm' | 'md' | 'lg';

export function DuaTool() {
  const {
    preferences,
    toggleBookmark,
    isBookmarked,
    toggleFavorite,
    isFavorited,
    askAiWithPrompt,
    requestedDuaCategory,
    clearRequestedDuaCategory,
  } = useNoor();

  const lang = preferences.language;
  const [selectedCategory, setSelectedCategory] = useState<
    DuaItem['category'] | 'All' | 'Bookmarks' | 'Favorites'
  >(() => requestedDuaCategory ?? 'All');

  useEffect(() => {
    if (requestedDuaCategory) {
      setSelectedCategory(requestedDuaCategory);
      setShowAll(true);
      clearRequestedDuaCategory();
    }
  }, [requestedDuaCategory, clearRequestedDuaCategory]);
  const [search, setSearch] = useState('');
  const [showControls, setShowControls] = useState(false);

  // Independent reading layers
  const [showArabic, setShowArabic] = useState(true);
  const [showBengali, setShowBengali] = useState(true);
  const [showEnglish, setShowEnglish] = useState(true);
  const [showEnglishTranslit, setShowEnglishTranslit] = useState(true);
  const [showBengaliTranslit, setShowBengaliTranslit] = useState(false);
  const [textSize, setTextSize] = useState<TextSizeScale>('md');

  const [showAll, setShowAll] = useState(false);
  const [selectedDua, setSelectedDua] = useState<DuaItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [audioNoticeId, setAudioNoticeId] = useState<string | null>(null);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of VERIFIED_DUAS) {
      counts.set(d.category, (counts.get(d.category) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const qRaw = search.trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    return VERIFIED_DUAS.filter((d) => {
      if (selectedCategory === 'Bookmarks' && !isBookmarked(`dua-${d.id}`)) {
        return false;
      }
      if (selectedCategory === 'Favorites' && !isFavorited(`fav-dua-${d.id}`)) {
        return false;
      }
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Bookmarks' &&
        selectedCategory !== 'Favorites' &&
        d.category !== selectedCategory
      ) {
        return false;
      }
      if (!qRaw) return true;
      return (
        d.title.toLowerCase().includes(qLower) ||
        d.titleBengali.includes(qRaw) ||
        d.titleArabic.includes(qRaw) ||
        d.english.toLowerCase().includes(qLower) ||
        d.bengali.includes(qRaw) ||
        d.transliteration.toLowerCase().includes(qLower) ||
        (d.transliterationBengali?.includes(qRaw) ?? false) ||
        d.source.toLowerCase().includes(qLower) ||
        d.reference.toLowerCase().includes(qLower) ||
        d.contextOfUse.toLowerCase().includes(qLower) ||
        d.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(d.arabic).includes(qNormAr))
      );
    });
  }, [selectedCategory, search, isBookmarked, isFavorited]);

  const visibleDuas = showAll ? filtered : filtered.slice(0, 12);

  const anyLayerEnabled =
    showArabic || showBengali || showEnglish || showEnglishTranslit || showBengaliTranslit;

  const arabicSizeClass =
    textSize === 'lg'
      ? 'text-3xl sm:text-4xl'
      : textSize === 'sm'
        ? 'text-xl sm:text-2xl'
        : 'text-2xl sm:text-3xl';

  const bodySizeClass =
    textSize === 'lg' ? 'text-base' : textSize === 'sm' ? 'text-xs sm:text-sm' : 'text-sm';

  const notify = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 2600);
  };

  const handleCopy = async (dua: DuaItem) => {
    const res = await copyToClipboard(formatDuaShareText(dua));
    if (res.ok) {
      setCopiedId(dua.id);
      setTimeout(() => setCopiedId(null), 2000);
      notify('Dua copied with Arabic, translation & verified reference.');
    } else {
      notify(res.error ?? 'Unable to copy.');
    }
  };

  const handleShare = async (dua: DuaItem) => {
    const res = await shareIslamicText({
      title: dua.title,
      text: formatDuaShareText(dua),
    });
    if (res.method === 'clipboard') {
      notify('Dua copied to clipboard for sharing.');
    } else if (res.method === 'failed') {
      notify(res.error ?? 'Unable to share on this device.');
    }
  };

  const toggleDuaBookmark = (dua: DuaItem) =>
    void toggleBookmark({
      id: `dua-${dua.id}`,
      type: 'dua',
      title: dua.title,
      subtitle: `${dua.category} · ${dua.reference}`,
      arabic: dua.arabic,
      translation: `${dua.english}\n${dua.bengali}`,
      reference: `${dua.reference} (${dua.source})`,
      createdAt: new Date().toISOString(),
    });

  const toggleDuaFavorite = (dua: DuaItem) =>
    void toggleFavorite({
      id: `fav-dua-${dua.id}`,
      type: 'dua',
      itemId: dua.id,
      title: dua.title,
      subtitle: `${dua.category} · ${dua.reference}`,
      arabic: dua.arabic,
      translation: `${dua.english}\n${dua.bengali}`,
      reference: `${dua.reference} (${dua.source})`,
      createdAt: new Date().toISOString(),
    });

  const headerTitle =
    lang === 'bn'
      ? 'যাচাইকৃত দোয়া ও যিকির লাইব্রেরি'
      : lang === 'ar'
        ? 'مكتبة الأدعية والأذكار الموثقة'
        : 'Verified Supplications (Dua)';

  const headerSubtitle =
    lang === 'bn'
      ? `${VERIFIED_DUAS.length}টি কুরআনিক ও সহীহ হাদিস ভিত্তিক দোয়া — আরবি, উচ্চারণ, অনুবাদ ও প্রামাণ্য রেফারেন্সসহ`
      : lang === 'ar'
        ? `${VERIFIED_DUAS.length} دعاءً موثقاً من القرآن والسنة الصحيحة مع التخريج وسياق الاستخدام`
        : `${VERIFIED_DUAS.length} verified Quranic and Prophetic supplications with references, context & reading controls`;

  return (
    <div className="space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <SectionHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        action={
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            aria-expanded={showControls}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF] hover:border-[#0D4A38] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300" />
            <span>Display Controls</span>
          </button>
        }
      />

      {/* Independent Reading Display Controls */}
      {showControls && (
        <SurfaceCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              Reading Layers (Toggle Independently)
            </p>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820]">
              {(
                [
                  { id: 'sm', label: 'Compact' },
                  { id: 'md', label: 'Standard' },
                  { id: 'lg', label: 'Large' },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setTextSize(sz.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                    textSize === sz.id
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { label: 'Arabic Script', active: showArabic, toggle: () => setShowArabic((v) => !v) },
                { label: 'বাংলা অনুবাদ', active: showBengali, toggle: () => setShowBengali((v) => !v) },
                { label: 'English Translation', active: showEnglish, toggle: () => setShowEnglish((v) => !v) },
                {
                  label: 'English Transliteration',
                  active: showEnglishTranslit,
                  toggle: () => setShowEnglishTranslit((v) => !v),
                },
                {
                  label: 'বাংলা উচ্চারণ (Beta Verified)',
                  active: showBengaliTranslit,
                  toggle: () => setShowBengaliTranslit((v) => !v),
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.label}
                type="button"
                aria-pressed={opt.active}
                onClick={opt.toggle}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  opt.active
                    ? 'bg-[#0D4A38] text-white border-[#0D4A38] dark:bg-emerald-600 dark:border-emerald-600'
                    : 'bg-transparent text-[#4F635B] dark:text-[#9CB3A8] border-[#D7DDD7] dark:border-[#244135]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {showBengaliTranslit && (
            <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] flex items-start gap-2">
              <Info className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300 shrink-0 mt-0.5" />
              <span>
                Bengali pronunciation is shown only on entries that have been individually reviewed. Entries without verified Bengali transliteration display an explicit unavailable notice instead of auto-generated text.
              </span>
            </p>
          )}
        </SurfaceCard>
      )}

      {/* Search & Categories */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#5F736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShowAll(false);
            }}
            placeholder="Search Duas in العربية, English, বাংলা, transliteration, or source..."
            aria-label="Search Duas"
            className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] pl-10 pr-11 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear Dua search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5F736B] hover:text-[#0D261E] dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
            }`}
          >
            {lang === 'bn' ? 'সকল' : lang === 'ar' ? 'الكل' : 'All'} ({VERIFIED_DUAS.length})
          </button>

          {DUA_CATEGORIES.map((cat) => {
            const label = DUA_CATEGORY_LABELS[cat][lang];
            const count = categoryCounts.get(cat) ?? 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setShowAll(false);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                    : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8] hover:text-[#0D261E] dark:hover:text-[#ECF3EF]'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Favorites');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'Favorites'
                ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
            }`}
          >
            Favorites
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Bookmarks');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'Bookmarks'
                ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
            }`}
          >
            Bookmarks
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
          <span>
            Showing {visibleDuas.length} of {filtered.length} matching supplication
            {filtered.length === 1 ? '' : 's'}
          </span>
          {actionNotice && (
            <span className="font-medium text-[#0D4A38] dark:text-emerald-300">
              {actionNotice}
            </span>
          )}
        </div>
      </div>

      {!anyLayerEnabled && (
        <EmptyState
          title="All reading layers are turned off"
          description="Enable at least one reading layer in Display Controls to view supplication texts."
          action={
            <button
              type="button"
              onClick={() => {
                setShowArabic(true);
                setShowBengali(true);
                setShowEnglish(true);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
            >
              Restore Reading Layers
            </button>
          }
        />
      )}

      {anyLayerEnabled && filtered.length === 0 ? (
        <EmptyState
          title="No Duas matched"
          description="Try another category, clear your search query, or check Favorites/Bookmarks."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('All');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        anyLayerEnabled && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {visibleDuas.map((dua) => {
                const bmId = `dua-${dua.id}`;
                const favId = `fav-dua-${dua.id}`;
                const saved = isBookmarked(bmId);
                const favorited = isFavorited(favId);
                const verificationLabel = VERIFICATION_LABELS[dua.verificationStatus][lang];

                return (
                  <SurfaceCard
                    key={dua.id}
                    className="p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
                            {DUA_CATEGORY_LABELS[dua.category][lang]} · {verificationLabel}
                          </p>
                          <h3 className="mt-1 text-base font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                            {lang === 'ar' ? dua.titleArabic : dua.title}
                          </h3>
                          <p className="font-bengali text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                            {dua.titleBengali} · {dua.reference}
                          </p>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Favorite Dua"
                            onClick={() => toggleDuaFavorite(dua)}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                          >
                            <Heart
                              className={`h-4 w-4 ${
                                favorited
                                  ? 'fill-rose-600 text-rose-600 dark:fill-rose-400 dark:text-rose-400'
                                  : 'text-[#5F736B]'
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            aria-label="Bookmark Dua"
                            onClick={() => toggleDuaBookmark(dua)}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                saved
                                  ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                                  : 'text-[#5F736B]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {showArabic && (
                        <p
                          dir="rtl"
                          className={`font-arabic ${arabicSizeClass} text-right text-[#0D261E] dark:text-[#ECF3EF]`}
                        >
                          {dua.arabic}
                        </p>
                      )}

                      {showEnglishTranslit && (
                        <p className={`${bodySizeClass} italic leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]`}>
                          {dua.transliteration}
                        </p>
                      )}

                      {showBengaliTranslit && (
                        <div className="pt-2 border-t border-[#EDF1ED] dark:border-[#193026]">
                          <p className="text-[11px] font-medium text-[#5F736B] dark:text-[#869E93] mb-0.5">
                            বাংলা উচ্চারণ (Pronunciation Guide)
                          </p>
                          {dua.transliterationBengali ? (
                            <p
                              className={`font-bengali ${bodySizeClass} text-[#0D4A38] dark:text-emerald-300`}
                            >
                              {dua.transliterationBengali}
                            </p>
                          ) : (
                            <p className="text-xs text-[#60736B] dark:text-[#869E93] italic">
                              Verified Bengali pronunciation is not available for this entry yet.
                            </p>
                          )}
                        </div>
                      )}

                      {showBengali && (
                        <p className={`font-bengali ${bodySizeClass} text-[#243B32] dark:text-[#D1DFD8]`}>
                          {dua.bengali}
                        </p>
                      )}

                      {showEnglish && (
                        <p className={`${bodySizeClass} leading-relaxed text-[#395047] dark:text-[#A9C0B5]`}>
                          {dua.english}
                        </p>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-[#E8ECE8] dark:border-[#1D352B] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(dua)}
                          aria-label={`Copy ${dua.title}`}
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                        >
                          {copiedId === dua.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === dua.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleShare(dua)}
                          aria-label={`Share ${dua.title}`}
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span>Share</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setAudioNoticeId((prev) => (prev === dua.id ? null : dua.id))
                          }
                          aria-label={`Audio availability for ${dua.title}`}
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#5F736B] dark:text-[#869E93] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                        >
                          <VolumeX className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Audio</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedDua(dua)}
                        className="min-h-[40px] px-2 inline-flex items-center gap-1 font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
                      >
                        <span>Details & Source</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {audioNoticeId === dua.id && (
                      <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8] bg-[#FAF8F3] dark:bg-[#091510] rounded-xl px-3 py-2 border border-[#E4E8E3] dark:border-[#1D352B]">
                        Verified Arabic audio recitation for this Dua is not bundled yet. Use the Arabic text and transliteration guide above, or ask Noor AI for pronunciation guidance.
                      </p>
                    )}
                  </SurfaceCard>
                );
              })}
            </div>

            {filtered.length > 12 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="min-h-[44px] px-5 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 hover:border-[#0D4A38] cursor-pointer"
                >
                  {showAll
                    ? 'Show fewer Duas'
                    : `Show all ${filtered.length} Duas`}
                </button>
              </div>
            )}
          </>
        )
      )}

      {/* Dua Detail Modal */}
      {selectedDua && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <SurfaceCard className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                  {DUA_CATEGORY_LABELS[selectedDua.category][lang]} ·{' '}
                  {VERIFICATION_LABELS[selectedDua.verificationStatus][lang]} ·{' '}
                  {selectedDua.reference}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                  {selectedDua.title}
                </h3>
                <p className="font-bengali text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                  {selectedDua.titleBengali} ·{' '}
                  <span className="font-arabic">{selectedDua.titleArabic}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Dua detail"
                onClick={() => setSelectedDua(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p
              dir="rtl"
              className="font-arabic text-2xl sm:text-3xl text-right text-[#0D261E] dark:text-[#ECF3EF]"
            >
              {selectedDua.arabic}
            </p>

            <div className="space-y-2">
              <p className="text-xs italic text-[#4F635B] dark:text-[#9CB3A8]">
                <strong className="not-italic text-[#0D261E] dark:text-[#ECF3EF]">
                  Transliteration:{' '}
                </strong>
                {selectedDua.transliteration}
              </p>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">
                  বাংলা উচ্চারণ:{' '}
                </strong>
                {selectedDua.transliterationBengali ?? (
                  <span className="italic">
                    Verified Bengali pronunciation is not available for this entry yet.
                  </span>
                )}
              </p>
            </div>

            <p className="text-base leading-relaxed text-[#1E352C] dark:text-[#D8E5DF]">
              {selectedDua.english}
            </p>

            <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
              {selectedDua.bengali}
            </p>

            <div className="pt-3 border-t border-[#E4E8E3] dark:border-[#1D352B] space-y-1.5 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">
                  When / Context:{' '}
                </strong>
                {selectedDua.contextOfUse}
                {selectedDua.contextOfUseBengali
                  ? ` (${selectedDua.contextOfUseBengali})`
                  : ''}
              </p>
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">
                  Source & Reference:{' '}
                </strong>
                {selectedDua.source} · {selectedDua.reference}
              </p>
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">
                  Provenance:{' '}
                </strong>
                {selectedDua.provenance}
              </p>
            </div>

            <div className="pt-3 border-t border-[#E4E8E3] dark:border-[#1D352B] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleDuaFavorite(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      isFavorited(`fav-dua-${selectedDua.id}`)
                        ? 'fill-rose-600 text-rose-600'
                        : ''
                    }`}
                  />
                  <span>Favorite</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleDuaBookmark(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      isBookmarked(`dua-${selectedDua.id}`)
                        ? 'fill-[#0D4A38] text-[#0D4A38] dark:fill-emerald-400 dark:text-emerald-400'
                        : ''
                    }`}
                  />
                  <span>Bookmark</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const prompt = `Explain the meaning, virtues, and source of the Dua "${selectedDua.title}" (${selectedDua.reference}).`;
                  setSelectedDua(null);
                  askAiWithPrompt(prompt);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask Noor AI</span>
              </button>
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}

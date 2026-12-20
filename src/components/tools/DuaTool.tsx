import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  Copy,
  Heart,
  HeartHandshake,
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
import { EmptyState, FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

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
      <FeatureHeroBanner
        accent="emerald"
        heritage="dua"
        showArtwork
        compact
        arabicTitle="الأدعية المأثورة"
        title={headerTitle}
        subtitle={headerSubtitle}
        icon={<HeartHandshake className="h-5 w-5" />}
        action={
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            aria-expanded={showControls}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              showControls
                ? 'border-emerald-700 bg-emerald-800 text-white'
                : 'border-emerald-900/15 dark:border-emerald-400/20 bg-white dark:bg-[#08151A] text-emerald-900 dark:text-emerald-200 hover:border-emerald-600/45'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Display Controls</span>
          </button>
        }
      />

      {/* Independent Reading Display Controls */}
      {showControls && (
        <SurfaceCard accent="royal" className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
              Reading Layers (Toggle Independently)
            </p>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-sky-100/75 dark:bg-[#09152B]">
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
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    textSize === sz.id
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                      : 'text-[#496584] dark:text-[#98B4D4]'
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
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  opt.active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-sm'
                    : 'bg-transparent text-[#496584] dark:text-[#98B4D4] border-sky-200/80 dark:border-sky-400/20 hover:border-blue-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {showBengaliTranslit && (
            <p className="text-xs text-[#496584] dark:text-[#98B4D4] flex items-start gap-2">
              <Info className="h-4 w-4 text-blue-600 dark:text-sky-300 shrink-0 mt-0.5" />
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
          <Search className="h-4 w-4 text-[#5C7896] dark:text-[#86A4C4] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShowAll(false);
            }}
            placeholder="Search Duas in العربية, English, বাংলা, transliteration, or source..."
            aria-label="Search Duas"
            className="w-full min-h-[44px] rounded-xl border border-sky-200/80 dark:border-sky-400/20 bg-white dark:bg-[#0D1E3A] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear Dua search"
              className="absolute ltr:right-1.5 rtl:left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5C7896] hover:text-[#0C1E38] dark:hover:text-white cursor-pointer"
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
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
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
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                    : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4] hover:text-[#0C1E38] dark:hover:text-[#F0F7FF]'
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
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'Favorites'
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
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
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategory === 'Bookmarks'
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            Bookmarks
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
          <span>
            Showing {visibleDuas.length} of {filtered.length} matching supplication
            {filtered.length === 1 ? '' : 's'}
          </span>
          {actionNotice && (
            <span className="font-semibold text-blue-600 dark:text-sky-300">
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
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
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
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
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
                    accent="royal"
                    className="p-4 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                            {DUA_CATEGORY_LABELS[dua.category][lang]} · {verificationLabel}
                          </p>
                          <h3 className="mt-1 text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                            {lang === 'ar' ? dua.titleArabic : dua.title}
                          </h3>
                          <p className="font-bengali text-xs text-[#496584] dark:text-[#98B4D4]">
                            {dua.titleBengali} · {dua.reference}
                          </p>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Favorite Dua"
                            onClick={() => toggleDuaFavorite(dua)}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                          >
                            <Heart
                              className={`h-4 w-4 ${
                                favorited
                                  ? 'fill-rose-600 text-rose-600 dark:fill-rose-400 dark:text-rose-400'
                                  : 'text-[#5C7896] dark:text-[#86A4C4]'
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            aria-label="Bookmark Dua"
                            onClick={() => toggleDuaBookmark(dua)}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                saved
                                  ? 'fill-sky-600 text-sky-600 dark:fill-sky-400 dark:text-sky-400'
                                  : 'text-[#5C7896] dark:text-[#86A4C4]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {showArabic && (
                        <p
                          dir="rtl"
                          className={`font-arabic ${arabicSizeClass} text-right text-[#0C1E38] dark:text-[#F0F7FF]`}
                        >
                          {dua.arabic}
                        </p>
                      )}

                      {showEnglishTranslit && (
                        <p className={`${bodySizeClass} italic leading-relaxed text-[#496584] dark:text-[#98B4D4]`}>
                          {dua.transliteration}
                        </p>
                      )}

                      {showBengaliTranslit && (
                        <div className="pt-2 border-t border-sky-100 dark:border-sky-400/15">
                          <p className="text-[11px] font-medium text-[#5C7896] dark:text-[#86A4C4] mb-0.5">
                            বাংলা উচ্চারণ (Pronunciation Guide)
                          </p>
                          {dua.transliterationBengali ? (
                            <p
                              className={`font-bengali ${bodySizeClass} text-blue-700 dark:text-sky-300`}
                            >
                              {dua.transliterationBengali}
                            </p>
                          ) : (
                            <p className="text-xs text-[#5C7896] dark:text-[#86A4C4] italic">
                              Verified Bengali pronunciation is not available for this entry yet.
                            </p>
                          )}
                        </div>
                      )}

                      {showBengali && (
                        <p className={`font-bengali ${bodySizeClass} text-[#1A3554] dark:text-[#DCEBFA]`}>
                          {dua.bengali}
                        </p>
                      )}

                      {showEnglish && (
                        <p className={`${bodySizeClass} leading-relaxed text-[#355373] dark:text-[#B4CCE6]`}>
                          {dua.english}
                        </p>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-sky-200/60 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(dua)}
                          aria-label={`Copy ${dua.title}`}
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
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
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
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
                          className="min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[#5C7896] dark:text-[#86A4C4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                        >
                          <VolumeX className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Audio</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedDua(dua)}
                        className="min-h-[40px] px-2 inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                      >
                        <span>Details & Source</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {audioNoticeId === dua.id && (
                      <p className="text-xs text-[#496584] dark:text-[#98B4D4] bg-sky-50/70 dark:bg-[#09152B] rounded-xl px-3 py-2 border border-sky-200/70 dark:border-sky-400/20">
                        Verified Arabic audio recitation for this Dua is not bundled yet. Use the Arabic text and transliteration guide above, or ask QALB AI for pronunciation guidance.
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
                  className="min-h-[44px] px-5 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-blue-700 dark:text-sky-300 hover:border-blue-500 cursor-pointer"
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
          className="fixed inset-0 z-50 pt-safe px-safe bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <SurfaceCard accent="royal" className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-h-[88dvh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-blue-700 dark:text-sky-300">
                  {DUA_CATEGORY_LABELS[selectedDua.category][lang]} ·{' '}
                  {VERIFICATION_LABELS[selectedDua.verificationStatus][lang]} ·{' '}
                  {selectedDua.reference}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {selectedDua.title}
                </h3>
                <p className="font-bengali text-xs text-[#496584] dark:text-[#98B4D4]">
                  {selectedDua.titleBengali} ·{' '}
                  <span className="font-arabic">{selectedDua.titleArabic}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Dua detail"
                onClick={() => setSelectedDua(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-sky-50 dark:hover:bg-sky-950/40 text-[#496584] dark:text-[#98B4D4] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p
              dir="rtl"
              className="font-arabic text-2xl sm:text-3xl text-right text-[#0C1E38] dark:text-[#F0F7FF]"
            >
              {selectedDua.arabic}
            </p>

            <div className="space-y-2">
              <p className="text-xs italic text-[#496584] dark:text-[#98B4D4]">
                <strong className="not-italic text-[#0C1E38] dark:text-[#F0F7FF]">
                  Transliteration:{' '}
                </strong>
                {selectedDua.transliteration}
              </p>
              <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  বাংলা উচ্চারণ:{' '}
                </strong>
                {selectedDua.transliterationBengali ?? (
                  <span className="italic">
                    Verified Bengali pronunciation is not available for this entry yet.
                  </span>
                )}
              </p>
            </div>

            <p className="text-base leading-relaxed text-[#1A3554] dark:text-[#DCEBFA]">
              {selectedDua.english}
            </p>

            <p className="font-bengali text-sm text-[#496584] dark:text-[#98B4D4]">
              {selectedDua.bengali}
            </p>

            <div className="pt-3 border-t border-sky-200/70 dark:border-sky-400/15 space-y-1.5 text-xs text-[#496584] dark:text-[#98B4D4]">
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  When / Context:{' '}
                </strong>
                {selectedDua.contextOfUse}
                {selectedDua.contextOfUseBengali
                  ? ` (${selectedDua.contextOfUseBengali})`
                  : ''}
              </p>
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  Source & Reference:{' '}
                </strong>
                {selectedDua.source} · {selectedDua.reference}
              </p>
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  Provenance:{' '}
                </strong>
                {selectedDua.provenance}
              </p>
            </div>

            <div className="pt-3 border-t border-sky-200/70 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleDuaFavorite(selectedDua)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      isBookmarked(`dua-${selectedDua.id}`)
                        ? 'fill-sky-600 text-sky-600 dark:fill-sky-400 dark:text-sky-400'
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
                className="noor-btn-3d min-h-[40px] px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask QALB AI</span>
              </button>
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}

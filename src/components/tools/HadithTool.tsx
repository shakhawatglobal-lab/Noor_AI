import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Check,
  ChevronRight,
  Copy,
  Heart,
  Search,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  HADITH_CATEGORIES,
  HADITH_CATEGORY_LABELS,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from '../../data/hadiths';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import type { HadithItem, HadithVerificationStatus } from '../../types/noor';
import {
  copyToClipboard,
  formatHadithShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import { EmptyState, FeatureHeroBanner, SurfaceCard } from '../ui/CommonUI';

const HADITH_VERIFICATION_LABELS: Record<HadithVerificationStatus, string> = {
  verified_primary: 'Primary Verified Collection',
  verified_secondary_compilation: 'Verified Classical Compilation',
  partially_verified: 'Partially Verified',
  unverified: 'Not Verified',
};

export function HadithTool() {
  const {
    preferences,
    toggleBookmark,
    isBookmarked,
    toggleFavorite,
    isFavorited,
    askAiWithPrompt,
  } = useNoor();

  const lang = preferences.language;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [collectionFilter, setCollectionFilter] = useState<string>('All');
  const [selectedHadith, setSelectedHadith] = useState<HadithItem | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const qRaw = search.trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    return VERIFIED_HADITHS.filter((h) => {
      if (categoryFilter === 'Bookmarks' && !isBookmarked(`hadith-${h.id}`)) {
        return false;
      }
      if (categoryFilter === 'Favorites' && !isFavorited(`fav-hadith-${h.id}`)) {
        return false;
      }
      if (
        categoryFilter !== 'All' &&
        categoryFilter !== 'Bookmarks' &&
        categoryFilter !== 'Favorites' &&
        h.category !== categoryFilter
      ) {
        return false;
      }
      if (collectionFilter !== 'All' && h.collection !== collectionFilter) {
        return false;
      }
      if (!qRaw) return true;
      return (
        h.english.toLowerCase().includes(qLower) ||
        h.bengali.includes(qRaw) ||
        h.collection.toLowerCase().includes(qLower) ||
        h.book.toLowerCase().includes(qLower) ||
        h.chapter.toLowerCase().includes(qLower) ||
        h.hadithNumber.toLowerCase().includes(qLower) ||
        (h.crossReferences?.toLowerCase().includes(qLower) ?? false) ||
        h.narrator.toLowerCase().includes(qLower) ||
        h.category.toLowerCase().includes(qLower) ||
        h.note.toLowerCase().includes(qLower) ||
        h.arabic.includes(qRaw) ||
        (qNormAr.length > 0 && normalizeArabicForSearch(h.arabic).includes(qNormAr))
      );
    });
  }, [search, categoryFilter, collectionFilter, isBookmarked, isFavorited]);

  const visibleHadiths = showAll ? filtered : filtered.slice(0, 10);

  const notify = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 2600);
  };

  const handleCopy = async (h: HadithItem) => {
    const res = await copyToClipboard(formatHadithShareText(h));
    if (res.ok) {
      setCopiedId(h.id);
      setTimeout(() => setCopiedId(null), 2000);
      notify('Hadith copied with collection, number, narrator & grading.');
    } else {
      notify(res.error ?? 'Unable to copy Hadith.');
    }
  };

  const handleShare = async (h: HadithItem) => {
    const res = await shareIslamicText({
      title: `${h.collection} #${h.hadithNumber}`,
      text: formatHadithShareText(h),
    });
    if (res.method === 'clipboard') {
      notify('Hadith copied to clipboard for sharing.');
    } else if (res.method === 'failed') {
      notify(res.error ?? 'Unable to share on this device.');
    }
  };

  const toggleHadithBookmark = (h: HadithItem) =>
    void toggleBookmark({
      id: `hadith-${h.id}`,
      type: 'hadith',
      title: `${h.collection} #${h.hadithNumber}`,
      subtitle: `${h.authenticity} · ${h.narrator}`,
      arabic: h.arabic,
      translation: `${h.english}\n${h.bengali}`,
      reference: `${h.collection} #${h.hadithNumber} (${h.gradingScholarOrSource})`,
      createdAt: new Date().toISOString(),
    });

  const toggleHadithFavorite = (h: HadithItem) =>
    void toggleFavorite({
      id: `fav-hadith-${h.id}`,
      type: 'hadith',
      itemId: h.id,
      title: `${h.collection} #${h.hadithNumber}`,
      subtitle: `${h.authenticity} · ${h.narrator}`,
      arabic: h.arabic,
      translation: `${h.english}\n${h.bengali}`,
      reference: `${h.collection} #${h.hadithNumber} (${h.gradingScholarOrSource})`,
      createdAt: new Date().toISOString(),
    });

  const headerTitle =
    lang === 'bn'
      ? 'প্রামাণ্য হাদিস লাইব্রেরি'
      : lang === 'ar'
        ? 'مكتبة الحديث النبوي الموثقة'
        : 'Authentic Hadith Library';

  const headerSubtitle =
    lang === 'bn'
      ? `সিহাহ সিত্তাহ ও রিয়াদুস সালেহীন থেকে ${VERIFIED_HADITHS.length}টি যাচাইকৃত হাদিস — সনদ, নম্বর ও মানসহ`
      : lang === 'ar'
        ? `${VERIFIED_HADITHS.length} حديثاً موثقاً من الكتب الستة ورياض الصالحين مع بيان الدرجة والمصدر`
        : `${VERIFIED_HADITHS.length} verified narrations across Kutub as-Sittah & Riyad as-Salihin with scholar grading`;

  return (
    <div className="space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <FeatureHeroBanner
        accent="amber"
        heritage="hadith"
        showArtwork
        compact
        arabicTitle="الحديث النبوي الشريف"
        title={headerTitle}
        subtitle={headerSubtitle}
        icon={<BookMarked className="h-5 w-5" />}
      />

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-[#5C7896] dark:text-[#86A4C4] absolute ltr:left-3.5 rtl:right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowAll(false);
              }}
              placeholder="Search العربية, English, বাংলা, narrator, collection, or Hadith #..."
              aria-label="Search Hadiths"
              className="w-full min-h-[44px] rounded-xl border border-amber-200/80 dark:border-amber-400/20 bg-white dark:bg-[#0D1E3A] ltr:pl-10 ltr:pr-11 rtl:pr-10 rtl:pl-11 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear Hadith search"
                className="absolute ltr:right-1.5 rtl:left-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5C7896] hover:text-[#0C1E38] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={collectionFilter}
            onChange={(e) => {
              setCollectionFilter(e.target.value);
              setShowAll(false);
            }}
            aria-label="Filter by Hadith collection"
            className="min-h-[44px] rounded-xl border border-amber-200/80 dark:border-amber-400/20 bg-white dark:bg-[#0D1E3A] px-3 text-sm text-[#0C1E38] dark:text-[#F0F7FF]"
          >
            <option value="All">All Collections ({HADITH_COLLECTIONS.length})</option>
            {HADITH_COLLECTIONS.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              categoryFilter === 'All'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            {lang === 'bn' ? 'সকল' : lang === 'ar' ? 'الكل' : 'All'}
          </button>

          {HADITH_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoryFilter(cat);
                setShowAll(false);
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                  : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
              }`}
            >
              {HADITH_CATEGORY_LABELS[cat][lang]}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setCategoryFilter('Favorites');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              categoryFilter === 'Favorites'
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            Favorites
          </button>

          <button
            type="button"
            onClick={() => {
              setCategoryFilter('Bookmarks');
              setShowAll(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              categoryFilter === 'Bookmarks'
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white shadow-sm'
                : 'bg-white/90 dark:bg-[#0D1E3A] border border-sky-200/75 dark:border-sky-400/20 text-[#496584] dark:text-[#98B4D4]'
            }`}
          >
            Bookmarks
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#496584] dark:text-[#98B4D4]">
          <span>
            Showing {visibleHadiths.length} of {filtered.length} verified Hadith
            {filtered.length === 1 ? '' : 's'}
          </span>
          {actionNotice && (
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              {actionNotice}
            </span>
          )}
        </div>
      </div>

      {/* Hadith Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No Hadiths matched"
          description="Try selecting a different collection, category, or clearing your search query."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('All');
                setCollectionFilter('All');
              }}
              className="noor-btn-3d min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {visibleHadiths.map((h) => {
            const bmId = `hadith-${h.id}`;
            const favId = `fav-hadith-${h.id}`;
            const saved = isBookmarked(bmId);
            const favorited = isFavorited(favId);

            return (
              <SurfaceCard key={h.id} accent="amber" className="p-4 sm:p-6 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                        {h.collection} #{h.hadithNumber}
                      </span>
                      <span className="rounded-md border border-amber-300/60 dark:border-amber-400/25 bg-amber-50 dark:bg-amber-950/35 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                        {h.authenticity}
                      </span>
                      <span className="text-[#496584] dark:text-[#98B4D4]">
                        {HADITH_CATEGORY_LABELS[h.category][lang]}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C7896] dark:text-[#86A4C4]">
                      {h.gradingScholarOrSource}
                      {h.crossReferences ? ` · Also in ${h.crossReferences}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label="Favorite Hadith"
                      onClick={() => toggleHadithFavorite(h)}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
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
                      aria-label="Bookmark Hadith"
                      onClick={() => toggleHadithBookmark(h)}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${
                          saved
                            ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                            : 'text-[#5C7896] dark:text-[#86A4C4]'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <p
                  dir="rtl"
                  className="font-arabic text-2xl text-right text-[#0C1E38] dark:text-[#F0F7FF]"
                >
                  {h.arabic}
                </p>

                <p className="text-[15px] leading-relaxed text-[#1A3554] dark:text-[#DCEBFA]">
                  “{h.english}”
                </p>

                <p className="font-bengali text-sm text-[#496584] dark:text-[#98B4D4]">
                  {h.bengali}
                </p>

                {/* Clearly separated Study Note */}
                <p className="text-xs text-[#496584] dark:text-[#98B4D4] bg-amber-50/60 dark:bg-[#09152B] rounded-xl px-3.5 py-2.5 border border-amber-200/70 dark:border-amber-400/15">
                  <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Study Note: </strong>
                  {h.note}
                </p>

                <div className="pt-2 border-t border-sky-200/60 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[#496584] dark:text-[#98B4D4] pr-2">
                      Narrated by {h.narrator}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(h)}
                      aria-label={`Copy ${h.collection} #${h.hadithNumber}`}
                      className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                    >
                      {copiedId === h.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === h.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShare(h)}
                      aria-label={`Share ${h.collection} #${h.hadithNumber}`}
                      className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#496584] dark:text-[#98B4D4] hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedHadith(h)}
                    className="min-h-[38px] inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    <span>Source & Detail</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </SurfaceCard>
            );
          })}

          {filtered.length > 10 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="min-h-[44px] px-5 rounded-xl border border-amber-300/60 dark:border-amber-400/25 bg-white dark:bg-[#0D1E3A] text-xs font-semibold text-amber-700 dark:text-amber-300 hover:border-amber-500 cursor-pointer"
              >
                {showAll
                  ? 'Show fewer Hadiths'
                  : `Show all ${filtered.length} Hadiths`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Hadith Detail Modal */}
      {selectedHadith && (
        <div
          className="fixed inset-0 z-50 pt-safe px-safe bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <SurfaceCard accent="amber" className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] max-h-[88dvh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  {selectedHadith.collection} #{selectedHadith.hadithNumber} ·{' '}
                  {selectedHadith.authenticity}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#0C1E38] dark:text-[#F0F7FF]">
                  {HADITH_CATEGORY_LABELS[selectedHadith.category][lang]}
                </h3>
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  {selectedHadith.book} · {selectedHadith.chapter}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close detail"
                onClick={() => setSelectedHadith(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-sky-50 dark:hover:bg-sky-950/40 text-[#496584] dark:text-[#98B4D4] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p
              dir="rtl"
              className="font-arabic text-2xl text-right text-[#0C1E38] dark:text-[#F0F7FF]"
            >
              {selectedHadith.arabic}
            </p>
            <p className="text-base leading-relaxed text-[#1A3554] dark:text-[#DCEBFA]">
              “{selectedHadith.english}”
            </p>
            <p className="font-bengali text-sm text-[#496584] dark:text-[#98B4D4]">
              {selectedHadith.bengali}
            </p>

            <div className="pt-3 border-t border-sky-200/70 dark:border-sky-400/15 space-y-1.5 text-xs text-[#496584] dark:text-[#98B4D4]">
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">Narrator: </strong>
                {selectedHadith.narrator}
              </p>
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  Authenticity & Grading:{' '}
                </strong>
                {selectedHadith.authenticity} ({selectedHadith.gradingScholarOrSource})
              </p>
              {selectedHadith.crossReferences && (
                <p>
                  <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                    Cross-References:{' '}
                  </strong>
                  {selectedHadith.crossReferences}
                </p>
              )}
              <p>
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  Verification:{' '}
                </strong>
                {HADITH_VERIFICATION_LABELS[selectedHadith.verificationStatus]} ·{' '}
                {selectedHadith.provenance}
              </p>
              <div className="mt-2 rounded-xl bg-amber-50/70 dark:bg-[#09152B] p-3 border border-amber-200/75 dark:border-amber-400/20">
                <strong className="text-[#0C1E38] dark:text-[#F0F7FF]">
                  Study Note (Not part of Hadith matn):{' '}
                </strong>
                {selectedHadith.note}
              </div>
            </div>

            <div className="pt-3 border-t border-sky-200/70 dark:border-sky-400/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(selectedHadith)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare(selectedHadith)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleHadithFavorite(selectedHadith)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      isFavorited(`fav-hadith-${selectedHadith.id}`)
                        ? 'fill-rose-600 text-rose-600'
                        : ''
                    }`}
                  />
                  <span>Favorite</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleHadithBookmark(selectedHadith)}
                  className="min-h-[40px] px-3 rounded-xl border border-sky-200/80 dark:border-sky-400/20 text-xs font-medium text-[#0C1E38] dark:text-[#F0F7FF] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      isBookmarked(`hadith-${selectedHadith.id}`)
                        ? 'fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                        : ''
                    }`}
                  />
                  <span>Bookmark</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const prompt = `Explain ${selectedHadith.collection} #${selectedHadith.hadithNumber} narrated by ${selectedHadith.narrator}, including its practical lessons.`;
                  setSelectedHadith(null);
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

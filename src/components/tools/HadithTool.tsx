import React, { useMemo, useState } from 'react';
import { Bookmark, ChevronRight, Search, X } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import {
  HADITH_CATEGORIES,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from '../../data/hadiths';
import type { HadithItem } from '../../types/noor';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function HadithTool() {
  const { toggleBookmark, isBookmarked } = useNoor();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [collectionFilter, setCollectionFilter] = useState<string>('All');
  const [selectedHadith, setSelectedHadith] = useState<HadithItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VERIFIED_HADITHS.filter((h) => {
      if (categoryFilter === 'Bookmarks' && !isBookmarked(`hadith-${h.id}`)) {
        return false;
      }
      if (
        categoryFilter !== 'All' &&
        categoryFilter !== 'Bookmarks' &&
        h.category !== categoryFilter
      ) {
        return false;
      }
      if (collectionFilter !== 'All' && h.collection !== collectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        h.english.toLowerCase().includes(q) ||
        h.bengali.includes(search.trim()) ||
        h.collection.toLowerCase().includes(q) ||
        h.hadithNumber.toLowerCase().includes(q) ||
        h.narrator.toLowerCase().includes(q)
      );
    });
  }, [search, categoryFilter, collectionFilter, isBookmarked]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Authentic Hadith Library"
        subtitle="Verified Prophetic traditions with collection numbers and authenticity grading"
      />

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-[#5F736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Hadith text, narrator, collection, or number..."
              aria-label="Search Hadiths"
              className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] pl-10 pr-4 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
            />
          </div>

          <select
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            aria-label="Filter by Hadith collection"
            className="min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] px-3 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
          >
            <option value="All">All Collections</option>
            {HADITH_COLLECTIONS.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...HADITH_CATEGORIES, 'Bookmarks'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                  : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Hadith Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No Hadiths matched"
          description="Try selecting a different collection or clearing your search query."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((h) => {
            const bmId = `hadith-${h.id}`;
            const saved = isBookmarked(bmId);
            return (
              <SurfaceCard key={h.id} className="p-5 sm:p-6 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                    <span className="font-semibold text-[#0D4A38] dark:text-emerald-300">
                      {h.collection} #{h.hadithNumber}
                    </span>{' '}
                    · {h.authenticity} · {h.category}
                  </div>
                  <button
                    type="button"
                    aria-label="Bookmark Hadith"
                    onClick={() =>
                      void toggleBookmark({
                        id: bmId,
                        type: 'hadith',
                        title: `${h.collection} #${h.hadithNumber}`,
                        subtitle: `${h.authenticity} · ${h.narrator}`,
                        arabic: h.arabic,
                        translation: `${h.english}\n${h.bengali}`,
                        reference: `${h.collection} #${h.hadithNumber}`,
                        createdAt: new Date().toISOString(),
                      })
                    }
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer shrink-0"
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

                <p className="font-arabic text-2xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                  {h.arabic}
                </p>

                <p className="text-[15px] leading-relaxed text-[#1E352C] dark:text-[#D8E5DF]">
                  “{h.english}”
                </p>

                <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
                  {h.bengali}
                </p>

                <div className="pt-2 border-t border-[#E8ECE8] dark:border-[#1D352B] flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#4F635B] dark:text-[#9CB3A8]">
                    Narrated by {h.narrator}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedHadith(h)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    <span>Hadith detail</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Hadith Detail Modal */}
      {selectedHadith && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <SurfaceCard className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0D4A38] dark:text-emerald-300">
                  {selectedHadith.collection} #{selectedHadith.hadithNumber} ·{' '}
                  {selectedHadith.authenticity}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                  {selectedHadith.category}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close detail"
                onClick={() => setSelectedHadith(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="font-arabic text-2xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
              {selectedHadith.arabic}
            </p>
            <p className="text-base leading-relaxed text-[#1E352C] dark:text-[#D8E5DF]">
              {selectedHadith.english}
            </p>
            <p className="font-bengali text-sm text-[#4F635B] dark:text-[#9CB3A8]">
              {selectedHadith.bengali}
            </p>

            <div className="pt-3 border-t border-[#E4E8E3] dark:border-[#1D352B] space-y-1.5 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">Narrator:</strong>{' '}
                {selectedHadith.narrator}
              </p>
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">Authenticity:</strong>{' '}
                {selectedHadith.authenticity}
              </p>
              <p>
                <strong className="text-[#0D261E] dark:text-[#ECF3EF]">Study Note:</strong>{' '}
                {selectedHadith.note}
              </p>
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}

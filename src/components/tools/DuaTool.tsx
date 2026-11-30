import React, { useMemo, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { DUA_CATEGORIES, VERIFIED_DUAS } from '../../data/duas';
import type { DuaItem } from '../../types/noor';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function DuaTool() {
  const { toggleBookmark, isBookmarked } = useNoor();
  const [selectedCategory, setSelectedCategory] = useState<
    DuaItem['category'] | 'All' | 'Bookmarks'
  >('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VERIFIED_DUAS.filter((d) => {
      if (selectedCategory === 'Bookmarks' && !isBookmarked(`dua-${d.id}`)) {
        return false;
      }
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Bookmarks' &&
        d.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.titleBengali.includes(search.trim()) ||
        d.english.toLowerCase().includes(q) ||
        d.bengali.includes(search.trim()) ||
        d.transliteration.toLowerCase().includes(q) ||
        d.source.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, search, isBookmarked]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Supplications (Dua)"
        subtitle="Verified Quranic and Prophetic supplications across daily moments"
      />

      {/* Search & Categories */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#5F736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Duas in English, বাংলা, or source..."
            aria-label="Search Duas"
            className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] pl-10 pr-4 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...DUA_CATEGORIES, 'Bookmarks'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                  : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8] hover:text-[#0D261E] dark:hover:text-[#ECF3EF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Duas matched"
          description="Try another category or clear your search filter."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((dua) => {
            const bmId = `dua-${dua.id}`;
            const saved = isBookmarked(bmId);
            return (
              <SurfaceCard key={dua.id} className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8]">
                      {dua.category} · {dua.source}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                      {dua.title}
                    </h3>
                    <p className="font-bengali text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                      {dua.titleBengali}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Bookmark Dua"
                    onClick={() =>
                      void toggleBookmark({
                        id: bmId,
                        type: 'dua',
                        title: dua.title,
                        subtitle: `${dua.category} · ${dua.source}`,
                        arabic: dua.arabic,
                        translation: `${dua.english}\n${dua.bengali}`,
                        reference: dua.source,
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
                  {dua.arabic}
                </p>

                <p className="text-xs italic leading-relaxed text-[#4F635B] dark:text-[#9CB3A8]">
                  {dua.transliteration}
                </p>

                <p className="font-bengali text-sm text-[#243B32] dark:text-[#D1DFD8]">
                  {dua.bengali}
                </p>

                <p className="text-sm leading-relaxed text-[#395047] dark:text-[#A9C0B5]">
                  {dua.english}
                </p>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

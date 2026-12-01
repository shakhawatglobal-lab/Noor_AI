import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Heart,
  MapPin,
  Moon,
  Search,
  Share2,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import { normalizeArabicForSearch } from '../../data/libraryValidation';
import type { AppLanguage, BookmarkType } from '../../types/noor';
import {
  copyToClipboard,
  formatSavedItemShareText,
  shareIslamicText,
} from '../../utils/shareUtils';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function ProfileModule() {
  const {
    preferences,
    prayerTimes,
    updatePreferences,
    toggleTheme,
    bookmarks,
    toggleBookmark,
    favorites,
    toggleFavorite,
    readingProgress,
    openSurah,
    openTool,
    prayerLogs,
    tasbihItems,
    quizAttempts,
    learningProgress,
  } = useNoor();

  const [savedCollection, setSavedCollection] = useState<'bookmarks' | 'favorites'>('bookmarks');
  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | BookmarkType>('all');
  const [savedSearch, setSavedSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const todayKey = getLocationDateKey(
    prayerTimes?.timezone ?? preferences.location.timezone
  );
  const todayLog = prayerLogs[todayKey];
  const todayPrayersDone = todayLog
    ? [
        todayLog.fajr,
        todayLog.dhuhr,
        todayLog.asr,
        todayLog.maghrib,
        todayLog.isha,
      ].filter(Boolean).length
    : 0;

  const totalTasbihLifetime = useMemo(
    () => tasbihItems.reduce((sum, item) => sum + item.totalLifetime, 0),
    [tasbihItems]
  );

  const filteredSavedItems = useMemo(() => {
    const sourceList = savedCollection === 'bookmarks' ? bookmarks : favorites;
    const qRaw = savedSearch.trim();
    const qLower = qRaw.toLowerCase();
    const qNormAr = normalizeArabicForSearch(qRaw);

    return sourceList.filter((item) => {
      if (bookmarkFilter !== 'all' && item.type !== bookmarkFilter) return false;
      if (!qRaw) return true;
      return (
        item.title.toLowerCase().includes(qLower) ||
        item.subtitle.toLowerCase().includes(qLower) ||
        (item.translation?.toLowerCase().includes(qLower) ?? false) ||
        (item.translation?.includes(qRaw) ?? false) ||
        (item.reference?.toLowerCase().includes(qLower) ?? false) ||
        (item.arabic?.includes(qRaw) ?? false) ||
        (qNormAr.length > 0 &&
          Boolean(item.arabic) &&
          normalizeArabicForSearch(item.arabic!).includes(qNormAr))
      );
    });
  }, [savedCollection, bookmarks, favorites, bookmarkFilter, savedSearch]);

  const handleCopySaved = async (item: {
    id: string;
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await copyToClipboard(formatSavedItemShareText(item));
    if (res.ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } else if (res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  const handleShareSaved = async (item: {
    title: string;
    subtitle?: string;
    arabic?: string;
    translation?: string;
    reference?: string;
  }) => {
    const res = await shareIslamicText({
      title: item.title,
      text: formatSavedItemShareText(item),
    });
    if (res.method === 'clipboard') {
      setShareNote('Copied to clipboard for sharing.');
      setTimeout(() => setShareNote(null), 2500);
    } else if (res.method === 'failed' && res.error) {
      setShareNote(res.error);
      setTimeout(() => setShareNote(null), 2500);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Profile & Saved Library"
        subtitle="Personal preferences, reading progress, Salah summary, and bookmarked knowledge"
      />

      {/* Top Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard className="p-5">
          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">Salah Today</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#0D261E] dark:text-[#ECF3EF]">
            {todayPrayersDone} / 5
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">Quran Progress</p>
          <button
            type="button"
            onClick={() => openSurah(readingProgress.surahNumber)}
            className="mt-1 text-left font-display text-lg font-semibold text-[#0D4A38] dark:text-emerald-300 hover:underline cursor-pointer truncate block w-full"
          >
            {readingProgress.surahNameEnglish} · {readingProgress.ayahNumber}
          </button>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">Total Dhikr</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#0D261E] dark:text-[#ECF3EF]">
            {totalTasbihLifetime.toLocaleString()}
          </p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">Learning & Quizzes</p>
          <button
            type="button"
            onClick={() => openTool('quiz')}
            className="mt-1 text-left cursor-pointer group"
          >
            <span className="font-mono-num text-2xl font-bold text-[#0D261E] dark:text-[#ECF3EF] group-hover:text-[#0D4A38] dark:group-hover:text-emerald-300">
              {learningProgress.completedTopicIds.length}/27
            </span>
            <span className="ml-2 font-mono-num text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              lessons · {quizAttempts.length} quizzes
            </span>
          </button>
        </SurfaceCard>
      </div>

      {/* Preferences Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            Appearance & Language
          </h3>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF]">
                Theme Mode
              </p>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                Switch between warm daylight and night sanctuary themes
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] px-4 rounded-xl border border-[#D7DDD7] dark:border-[#244135] inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
            >
              {preferences.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#0D4A38]" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </div>

          <div>
            <p className="text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF] mb-2">
              Preferred Language
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820]">
              {(
                [
                  { id: 'en', label: 'English' },
                  { id: 'bn', label: 'বাংলা' },
                  { id: 'ar', label: 'العربية' },
                ] as Array<{ id: AppLanguage; label: string }>
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => void updatePreferences({ language: lang.id })}
                  className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer ${
                    preferences.language === lang.id
                      ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                      : 'text-[#4F635B] dark:text-[#9CB3A8]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-6 space-y-5">
          <h3 className="font-display text-lg font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            Prayer Location & Alerts
          </h3>

          <div>
            <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
              Default City
            </label>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0D4A38] dark:text-emerald-400 shrink-0" />
              <select
                value={
                  PRESET_LOCATIONS.some((l) => l.city === preferences.location.city)
                    ? preferences.location.city
                    : 'custom'
                }
                onChange={(e) => {
                  const chosen = PRESET_LOCATIONS.find(
                    (l) => l.city === e.target.value
                  );
                  if (chosen) void updatePreferences({ location: chosen });
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm"
              >
                {!PRESET_LOCATIONS.some((l) => l.city === preferences.location.city) && (
                  <option value="custom">
                    {preferences.location.city} ({preferences.location.country})
                  </option>
                )}
                {PRESET_LOCATIONS.map((loc) => (
                  <option key={loc.city} value={loc.city}>
                    {loc.city}, {loc.country}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF]">
                Islamic Event Reminders
              </p>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                Ramadan, Eid, Ashura & Day of Arafah notices
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void updatePreferences({
                  notifications: {
                    ...preferences.notifications,
                    islamicEvents: !preferences.notifications.islamicEvents,
                  },
                })
              }
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                preferences.notifications.islamicEvents
                  ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                  : 'border border-[#D7DDD7] dark:border-[#244135] text-[#4F635B]'
              }`}
            >
              {preferences.notifications.islamicEvents && (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {preferences.notifications.islamicEvents ? 'Enabled' : 'Disabled'}
              </span>
            </button>
          </div>

          <div className="pt-3 border-t border-[#E4E8E3] dark:border-[#1D352B] flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#0D261E] dark:text-[#ECF3EF]">
                Adhan Audio & Sound Controls
              </p>
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                Select full Adhan recordings, volume, and per-prayer audio
              </p>
            </div>
            <button
              type="button"
              onClick={() => openTool('prayer-times')}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF3EF] dark:bg-[#173026] text-xs font-semibold text-[#0D4A38] dark:text-emerald-300 cursor-pointer shrink-0"
            >
              Adhan Settings
            </button>
          </div>
        </SurfaceCard>
      </div>

      {/* Saved Bookmarks & Favorites Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              Saved Library ({bookmarks.length} Bookmarks · {favorites.length} Favorites)
            </h3>
            <p className="text-xs text-[#5F736B] dark:text-[#869E93] mt-0.5">
              Stored locally in this app&apos;s SQLite database (no cloud account sync).
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF3EF] dark:bg-[#132820] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSavedCollection('bookmarks')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                savedCollection === 'bookmarks'
                  ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                  : 'text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Bookmarks ({bookmarks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedCollection('favorites');
                if (bookmarkFilter === 'ai_answer') setBookmarkFilter('all');
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                savedCollection === 'favorites'
                  ? 'bg-white dark:bg-[#0F2019] text-[#0D261E] dark:text-emerald-300 shadow-sm'
                  : 'text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>Favorites ({favorites.length})</span>
            </button>
          </div>
        </div>

        {/* Search Saved Items + Type Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#5F736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={savedSearch}
              onChange={(e) => setSavedSearch(e.target.value)}
              placeholder={`Search saved ${savedCollection} in English, বাংলা, العربية, or reference...`}
              aria-label="Search saved library"
              className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-white dark:bg-[#0F2019] pl-10 pr-11 text-sm text-[#0D261E] dark:text-[#ECF3EF]"
            />
            {savedSearch && (
              <button
                type="button"
                onClick={() => setSavedSearch('')}
                aria-label="Clear saved search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5F736B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ayah', label: 'Quran' },
                { id: 'dua', label: 'Dua' },
                { id: 'hadith', label: 'Hadith' },
                ...(savedCollection === 'bookmarks'
                  ? [{ id: 'ai_answer' as const, label: 'AI Answers' }]
                  : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBookmarkFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  bookmarkFilter === tab.id
                    ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                    : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {shareNote && (
          <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300">
            {shareNote}
          </p>
        )}

        {filteredSavedItems.length === 0 ? (
          <EmptyState
            title={`No ${savedCollection} matched`}
            description={
              savedSearch
                ? 'Try clearing your search filter or switching tabs.'
                : 'Save Duas, Hadiths, Quran Ayahs, or Noor AI answers to keep them organized here.'
            }
            action={
              <button
                type="button"
                onClick={() => openSurah(readingProgress.surahNumber)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D4A38] dark:bg-emerald-600 px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Open Quran</span>
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSavedItems.map((item) => (
              <SurfaceCard key={item.id} className="p-5 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300 flex items-center gap-1.5">
                        {savedCollection === 'bookmarks' ? (
                          <Bookmark className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                        )}
                        <span className="truncate">{item.subtitle}</span>
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                        {item.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove from ${savedCollection}`}
                      onClick={() => {
                        if (savedCollection === 'bookmarks') {
                          void toggleBookmark(item as (typeof bookmarks)[number]);
                        } else {
                          void toggleFavorite(item as (typeof favorites)[number]);
                        }
                      }}
                      className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#5F736B] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {item.arabic && (
                    <p
                      dir="rtl"
                      className="font-arabic text-xl text-right text-[#0D261E] dark:text-[#ECF3EF]"
                    >
                      {item.arabic}
                    </p>
                  )}

                  {item.translation && (
                    <p className="text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8] whitespace-pre-line line-clamp-4">
                      {item.translation}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-[#E8ECE8] dark:border-[#1D352B] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-[#5F736B] dark:text-[#869E93] truncate">
                    {item.reference ?? ''}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopySaved(item)}
                      aria-label={`Copy ${item.title}`}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareSaved(item)}
                      aria-label={`Share ${item.title}`}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#4F635B] dark:text-[#9CB3A8] hover:bg-[#EEF3EF] dark:hover:bg-[#173026] cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

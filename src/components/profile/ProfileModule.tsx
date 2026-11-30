import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  MapPin,
  Moon,
  Sun,
  Trash2,
} from 'lucide-react';
import { getLocationDateKey, useNoor } from '../../context/NoorContext';
import { PRESET_LOCATIONS } from '../../data/islamicEvents';
import type { AppLanguage, BookmarkType } from '../../types/noor';
import { EmptyState, SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function ProfileModule() {
  const {
    preferences,
    prayerTimes,
    updatePreferences,
    toggleTheme,
    bookmarks,
    toggleBookmark,
    readingProgress,
    openSurah,
    openTool,
    prayerLogs,
    tasbihItems,
    quizAttempts,
  } = useNoor();

  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | BookmarkType>('all');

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

  const filteredBookmarks = useMemo(() => {
    if (bookmarkFilter === 'all') return bookmarks;
    return bookmarks.filter((b) => b.type === bookmarkFilter);
  }, [bookmarks, bookmarkFilter]);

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
          <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">Quizzes Taken</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[#0D261E] dark:text-[#ECF3EF]">
            {quizAttempts.length}
          </p>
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

      {/* Saved Bookmarks Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            Saved Bookmarks ({bookmarks.length})
          </h3>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ayah', label: 'Quran' },
                { id: 'dua', label: 'Dua' },
                { id: 'hadith', label: 'Hadith' },
                { id: 'ai_answer', label: 'AI Answers' },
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

        {filteredBookmarks.length === 0 ? (
          <EmptyState
            title="No bookmarks in this category"
            description="Bookmark Ayahs in Quran, Duas, Hadiths, or Noor AI responses to keep them organized here."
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
            {filteredBookmarks.map((bm) => (
              <SurfaceCard key={bm.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#0D4A38] dark:text-emerald-300 flex items-center gap-1.5">
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>{bm.subtitle}</span>
                    </p>
                    <h4 className="mt-1 text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
                      {bm.title}
                    </h4>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove bookmark"
                    onClick={() => void toggleBookmark(bm)}
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#5F736B] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {bm.arabic && (
                  <p className="font-arabic text-xl text-right text-[#0D261E] dark:text-[#ECF3EF]">
                    {bm.arabic}
                  </p>
                )}

                {bm.translation && (
                  <p className="text-xs leading-relaxed text-[#4F635B] dark:text-[#9CB3A8] whitespace-pre-line line-clamp-4">
                    {bm.translation}
                  </p>
                )}
              </SurfaceCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

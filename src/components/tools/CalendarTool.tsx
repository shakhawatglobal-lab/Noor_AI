import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Calendar as CalendarIcon } from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { getHijriDate, ISLAMIC_EVENTS } from '../../data/islamicEvents';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';

export function CalendarTool() {
  const { preferences, updatePreferences } = useNoor();
  const [selectedDateStr, setSelectedDateStr] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const todayHijri = useMemo(() => getHijriDate(new Date()), []);
  const inspectedHijri = useMemo(() => {
    const parsed = new Date(`${selectedDateStr}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? todayHijri : getHijriDate(parsed);
  }, [selectedDateStr, todayHijri]);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'All') return ISLAMIC_EVENTS;
    return ISLAMIC_EVENTS.filter((e) => e.category === categoryFilter);
  }, [categoryFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Islamic Calendar & Events"
        subtitle="Hijri-Gregorian converter, Ramadan & Eid observances, and optional reminders"
        action={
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
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#DCE2DC] dark:border-[#1D352B] bg-white dark:bg-[#0F2019] px-3.5 py-2 text-xs font-medium cursor-pointer"
          >
            {preferences.notifications.islamicEvents ? (
              <>
                <Bell className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300" />
                <span>Event alerts on</span>
              </>
            ) : (
              <>
                <BellOff className="h-4 w-4 text-[#788B83]" />
                <span>Event alerts off</span>
              </>
            )}
          </button>
        }
      />

      {/* Today's Hijri Card + Date Converter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-5 p-6 bg-gradient-to-br from-[#0D4A38] to-[#072B20] text-white border-0 flex flex-col justify-between islamic-lattice">
          <div>
            <p className="text-xs text-emerald-200">Today in Hijri (Umm al-Qura)</p>
            <h3 className="mt-2 font-display text-3xl font-semibold">
              {todayHijri.formatted}
            </h3>
            <p className="mt-1 text-sm text-emerald-100/85">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>

          <p className="mt-6 pt-4 border-t border-white/15 text-xs text-emerald-100/80">
            Note: Actual start of Ramadan, Shawwal (Eid al-Fitr), and Dhu al-Hijjah depends on verified local crescent moon sighting.
          </p>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
            <CalendarIcon className="h-4 w-4 text-[#0D4A38] dark:text-emerald-300" />
            <span>Gregorian to Hijri Date Lookup</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-[#4F635B] dark:text-[#9CB3A8] mb-1.5">
                Select Gregorian Date
              </label>
              <input
                type="date"
                value={selectedDateStr}
                onChange={(e) => setSelectedDateStr(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D7DDD7] dark:border-[#244135] bg-[#FAF8F3] dark:bg-[#091510] px-3 text-sm font-mono-num"
              />
            </div>
            <div className="rounded-xl bg-[#EEF3EF] dark:bg-[#173026] p-4">
              <p className="text-xs text-[#4F635B] dark:text-[#9CB3A8]">
                Corresponding Hijri Date
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-[#0D4A38] dark:text-emerald-300">
                {inspectedHijri.formatted}
              </p>
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* Event Filters & Annual Milestones */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', 'Sacred Month', 'Eid', 'Fast & Night', 'Historical'] as const).map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0D4A38] text-white dark:bg-emerald-600'
                  : 'bg-[#EEF3EF] dark:bg-[#132820] text-[#4F635B] dark:text-[#9CB3A8]'
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEvents.map((ev) => (
          <SurfaceCard key={ev.id} className="p-5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              <span className="font-semibold text-[#0D4A38] dark:text-emerald-300">
                {ev.hijriLabel}
              </span>
              <span>{ev.category}</span>
            </div>
            <h3 className="text-base font-semibold text-[#0D261E] dark:text-[#ECF3EF]">
              {ev.title}
            </h3>
            <p className="font-bengali text-xs text-[#4F635B] dark:text-[#9CB3A8]">
              {ev.titleBengali}
            </p>
            <p className="text-sm text-[#395047] dark:text-[#A9C0B5] leading-relaxed">
              {ev.description}
            </p>
          </SurfaceCard>
        ))}
      </div>
    </div>
  );
}

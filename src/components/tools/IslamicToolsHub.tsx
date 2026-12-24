import React, { Suspense } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Calculator,
  Calendar,
  Clock,
  Compass,
  HeartHandshake,
  HelpCircle,
  MapPin,
  RotateCw,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { ToolId } from '../../types/noor';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import {
  LoadingState,
  SurfaceCard,
  type FeatureAccent,
} from '../ui/CommonUI';

const CalendarTool = lazyWithRetry(() =>
  import('./CalendarTool').then((m) => ({ default: m.CalendarTool }))
);
const DuaTool = lazyWithRetry(() =>
  import('./DuaTool').then((m) => ({ default: m.DuaTool }))
);
const HadithTool = lazyWithRetry(() =>
  import('./HadithTool').then((m) => ({ default: m.HadithTool }))
);
const PrayerTimesTool = lazyWithRetry(() =>
  import('./PrayerTimesTool').then((m) => ({ default: m.PrayerTimesTool }))
);
const NearbyMosquesTool = lazyWithRetry(() =>
  import('./NearbyMosquesTool').then((m) => ({ default: m.NearbyMosquesTool }))
);
const QiblaTool = lazyWithRetry(() =>
  import('./QiblaTool').then((m) => ({ default: m.QiblaTool }))
);
const QuizTool = lazyWithRetry(() =>
  import('./QuizTool').then((m) => ({ default: m.QuizTool }))
);
const TasbihTool = lazyWithRetry(() =>
  import('./TasbihTool').then((m) => ({ default: m.TasbihTool }))
);
const ZakatTool = lazyWithRetry(() =>
  import('./ZakatTool').then((m) => ({ default: m.ZakatTool }))
);

const TOOLS_LIST: Array<{
  id: Exclude<ToolId, 'overview'>;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: FeatureAccent;
  medallion: string;
}> = [
  {
    id: 'prayer-times',
    title: 'Prayer Times',
    icon: Clock,
    accent: 'sky',
    medallion: 'from-sky-400 to-blue-600 shadow-sky-500/35',
  },
  {
    id: 'qibla',
    title: 'Qibla Compass',
    icon: Compass,
    accent: 'turquoise',
    medallion: 'from-cyan-400 to-teal-600 shadow-teal-500/35',
  },
  {
    id: 'nearby-mosques',
    title: 'Nearby Mosques',
    icon: MapPin,
    accent: 'emerald',
    medallion: 'from-emerald-500 to-teal-700 shadow-emerald-500/35',
  },
  {
    id: 'dua',
    title: 'Daily Duas',
    icon: HeartHandshake,
    accent: 'royal',
    medallion: 'from-blue-500 to-indigo-600 shadow-indigo-500/35',
  },
  {
    id: 'hadith',
    title: 'Hadith Library',
    icon: BookMarked,
    accent: 'amber',
    medallion: 'from-amber-400 to-orange-500 shadow-amber-500/35',
  },
  {
    id: 'tasbih',
    title: 'Digital Tasbih',
    icon: RotateCw,
    accent: 'violet',
    medallion: 'from-violet-500 to-purple-600 shadow-violet-500/35',
  },
  {
    id: 'quiz',
    title: 'Learning & Quiz',
    icon: HelpCircle,
    accent: 'royal',
    medallion: 'from-indigo-500 to-violet-600 shadow-indigo-500/35',
  },
  {
    id: 'zakat',
    title: 'Zakat Calculator',
    icon: Calculator,
    accent: 'emerald',
    medallion: 'from-emerald-400 to-teal-600 shadow-emerald-500/35',
  },
  {
    id: 'calendar',
    title: 'Islamic Calendar',
    icon: Calendar,
    accent: 'orange',
    medallion: 'from-orange-400 to-rose-500 shadow-orange-500/35',
  },
];

export function IslamicToolsHub() {
  const { activeTool, openTool, isToolEnabled } = useNoor();
  const visibleTools = TOOLS_LIST.filter((tool) => isToolEnabled(tool.id));
  const resolvedTool =
    activeTool !== 'overview' && !isToolEnabled(activeTool) ? 'overview' : activeTool;

  if (resolvedTool === 'nearby-mosques') {
    return (
      <Suspense fallback={<LoadingState message="Loading Nearby Mosques..." />}>
        <NearbyMosquesTool onBack={() => openTool('overview')} />
      </Suspense>
    );
  }

  if (resolvedTool !== 'overview') {
    return (
      <div className="space-y-3.5 sm:space-y-5">
        <button
          type="button"
          onClick={() => openTool('overview')}
          className="inline-flex min-h-[40px] sm:min-h-[44px] items-center gap-2 rounded-xl border border-sky-300/60 dark:border-sky-400/25 bg-white/95 dark:bg-[#0D1E3A] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0C1E38] dark:text-[#F0F7FF] hover:border-sky-500 dark:hover:border-sky-400 shadow-sm cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180 text-sky-600 dark:text-sky-300" />
          <span>All Islamic Tools</span>
        </button>

        <Suspense fallback={<LoadingState message="Loading module..." />}>
          {resolvedTool === 'prayer-times' && <PrayerTimesTool />}
          {resolvedTool === 'qibla' && <QiblaTool />}
          {resolvedTool === 'dua' && <DuaTool />}
          {resolvedTool === 'hadith' && <HadithTool />}
          {resolvedTool === 'tasbih' && <TasbihTool />}
          {resolvedTool === 'quiz' && <QuizTool />}
          {resolvedTool === 'zakat' && <ZakatTool />}
          {resolvedTool === 'calendar' && <CalendarTool />}
        </Suspense>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="pt-1">
        <h1 className="font-display text-2xl sm:text-[1.7rem] font-semibold tracking-tight text-[#0B4F4A] dark:text-[#ECF6F4] leading-tight">
          Islamic Tools
        </h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {visibleTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => openTool(tool.id)}
              className="text-start group cursor-pointer"
            >
              <SurfaceCard
                interactive
                accent={tool.accent}
                className="p-4 sm:p-5 h-full flex flex-col justify-between gap-3.5 islamic-lattice"
              >
                <div
                  className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${tool.medallion} text-white shadow-md flex items-center justify-center group-hover:scale-105 transition-transform`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug">
                  {tool.title}
                </h3>
              </SurfaceCard>
            </button>
          );
        })}
      </div>
    </div>
  );
}

import React from 'react';
import {
  ArrowLeft,
  BookMarked,
  Calculator,
  Calendar,
  Clock,
  Compass,
  HeartHandshake,
  HelpCircle,
  RotateCw,
  Smartphone,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { ToolId } from '../../types/noor';
import { SectionHeader, SurfaceCard } from '../ui/CommonUI';
import { PrayerWidgetHub } from '../widgets/PrayerWidgetHub';
import { CalendarTool } from './CalendarTool';
import { DuaTool } from './DuaTool';
import { HadithTool } from './HadithTool';
import { PrayerTimesTool } from './PrayerTimesTool';
import { QiblaTool } from './QiblaTool';
import { QuizTool } from './QuizTool';
import { TasbihTool } from './TasbihTool';
import { ZakatTool } from './ZakatTool';

const TOOLS_LIST: Array<{
  id: Exclude<ToolId, 'overview'>;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'prayer-times',
    title: 'Prayer Times & Tracker',
    subtitle: 'Fajr to Isha schedules, countdown, calculation methods & Salah check-ins',
    icon: Clock,
  },
  {
    id: 'prayer-widget',
    title: 'Mobile Prayer Widget',
    subtitle: 'Futuristic HUD countdown widget & mobile home screen pin experience',
    icon: Smartphone,
  },
  {
    id: 'qibla',
    title: 'Qibla Compass',
    subtitle: 'Great-circle direction to Makkah with live orientation sensor support',
    icon: Compass,
  },
  {
    id: 'dua',
    title: 'Daily Duas',
    subtitle: 'Verified Quranic & Prophetic supplications across 19 daily categories',
    icon: HeartHandshake,
  },
  {
    id: 'hadith',
    title: 'Hadith Library',
    subtitle: 'Verified narrations from Kutub as-Sittah & Riyad as-Salihin with scholar grading',
    icon: BookMarked,
  },
  {
    id: 'tasbih',
    title: 'Digital Tasbih',
    subtitle: 'Mindful Dhikr counter with custom targets and lifetime progress',
    icon: RotateCw,
  },
  {
    id: 'quiz',
    title: 'Islamic Learning & Quiz',
    subtitle: '9 structured Islamic subjects, verified Quran & Hadith lessons, and quizzes',
    icon: HelpCircle,
  },
  {
    id: 'zakat',
    title: 'Zakat Calculator',
    subtitle: 'Configurable Silver & Gold Nisab calculator for assets and deductions',
    icon: Calculator,
  },
  {
    id: 'calendar',
    title: 'Islamic Calendar',
    subtitle: 'Hijri-Gregorian date lookup, Ramadan, Eid & sacred milestones',
    icon: Calendar,
  },
];

export function IslamicToolsHub() {
  const { activeTool, openTool, enterWidgetMode } = useNoor();

  if (activeTool !== 'overview') {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => openTool('overview')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-500/20 dark:border-cyan-500/25 bg-white/90 dark:bg-[#07181E] px-3.5 py-2 text-sm font-medium text-[#071A1E] dark:text-[#E6F7F8] hover:border-cyan-400/50 cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>All Islamic Tools</span>
        </button>

        {activeTool === 'prayer-times' && <PrayerTimesTool />}
        {activeTool === 'prayer-widget' && (
          <PrayerWidgetHub onLaunchStandaloneWidget={enterWidgetMode} />
        )}
        {activeTool === 'qibla' && <QiblaTool />}
        {activeTool === 'dua' && <DuaTool />}
        {activeTool === 'hadith' && <HadithTool />}
        {activeTool === 'tasbih' && <TasbihTool />}
        {activeTool === 'quiz' && <QuizTool />}
        {activeTool === 'zakat' && <ZakatTool />}
        {activeTool === 'calendar' && <CalendarTool />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Islamic Sanctuary Modules"
        subtitle="100% offline worship companions, authentic libraries, and scholarly calculators"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {TOOLS_LIST.map((tool) => {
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
                className="p-5 h-full flex flex-col justify-between gap-4 islamic-lattice"
              >
                <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-emerald-500/15 to-cyan-500/15 border border-cyan-500/25 text-teal-700 dark:text-cyan-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#071A1E] dark:text-[#E6F7F8]">
                    {tool.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#436468] dark:text-[#8FB4B8]">
                    {tool.subtitle}
                  </p>
                </div>
              </SurfaceCard>
            </button>
          );
        })}
      </div>
    </div>
  );
}

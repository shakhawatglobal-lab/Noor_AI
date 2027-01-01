import React, { Suspense } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Calculator,
  Calendar,
  Clapperboard,
  Clock,
  Compass,
  HeartHandshake,
  HelpCircle,
  MapPin,
  Moon,
  RotateCw,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import type { AppLanguage, ToolId } from '../../types/noor';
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
const RamadanCenterTool = lazyWithRetry(() =>
  import('./RamadanCenterTool').then((m) => ({ default: m.RamadanCenterTool }))
);
const IslamicReelsModule = lazyWithRetry(() =>
  import('../reels/IslamicReelsModule').then((m) => ({ default: m.IslamicReelsModule }))
);

const TOOLS_LIST: Array<{
  id: Exclude<ToolId, 'overview'>;
  title: Record<AppLanguage, string>;
  icon: React.ComponentType<{ className?: string }>;
  accent: FeatureAccent;
  medallion: string;
}> = [
  {
    id: 'prayer-times',
    title: { en: 'Prayer Times', bn: 'নামাজের সময়', ar: 'أوقات الصلاة' },
    icon: Clock,
    accent: 'sky',
    medallion: 'from-sky-400 to-blue-600 shadow-sky-500/35',
  },
  {
    id: 'qibla',
    title: { en: 'Qibla Compass', bn: 'কিবলা কম্পাস', ar: 'اتجاه القبلة' },
    icon: Compass,
    accent: 'turquoise',
    medallion: 'from-cyan-400 to-teal-600 shadow-teal-500/35',
  },
  {
    id: 'nearby-mosques',
    title: { en: 'Nearby Mosques', bn: 'কাছাকাছি মসজিদ', ar: 'المساجد القريبة' },
    icon: MapPin,
    accent: 'emerald',
    medallion: 'from-emerald-500 to-teal-700 shadow-emerald-500/35',
  },
  {
    id: 'dua',
    title: { en: 'Daily Duas', bn: 'দৈনিক দোয়া', ar: 'الأدعية اليومية' },
    icon: HeartHandshake,
    accent: 'royal',
    medallion: 'from-blue-500 to-indigo-600 shadow-indigo-500/35',
  },
  {
    id: 'hadith',
    title: { en: 'Hadith Library', bn: 'হাদিস লাইব্রেরি', ar: 'مكتبة الحديث' },
    icon: BookMarked,
    accent: 'amber',
    medallion: 'from-amber-400 to-orange-500 shadow-amber-500/35',
  },
  {
    id: 'tasbih',
    title: { en: 'Digital Tasbih', bn: 'ডিজিটাল তাসবিহ', ar: 'التسبيح الرقمي' },
    icon: RotateCw,
    accent: 'violet',
    medallion: 'from-violet-500 to-purple-600 shadow-violet-500/35',
  },
  {
    id: 'quiz',
    title: { en: 'Learning & Quiz', bn: 'শিক্ষা ও কুইজ', ar: 'التعلم والاختبار' },
    icon: HelpCircle,
    accent: 'royal',
    medallion: 'from-indigo-500 to-violet-600 shadow-indigo-500/35',
  },
  {
    id: 'zakat',
    title: { en: 'Zakat Calculator', bn: 'যাকাত ক্যালকুলেটর', ar: 'حاسبة الزكاة' },
    icon: Calculator,
    accent: 'emerald',
    medallion: 'from-emerald-400 to-teal-600 shadow-emerald-500/35',
  },
  {
    id: 'calendar',
    title: { en: 'Islamic Calendar', bn: 'ইসলামিক ক্যালেন্ডার', ar: 'التقويم الهجري' },
    icon: Calendar,
    accent: 'orange',
    medallion: 'from-orange-400 to-rose-500 shadow-orange-500/35',
  },
  {
    id: 'ramadan',
    title: { en: 'Ramadan Center', bn: 'রমজান সেন্টার', ar: 'مركز رمضان' },
    icon: Moon,
    accent: 'emerald',
    medallion: 'from-emerald-600 to-teal-700 shadow-emerald-600/35',
  },
  {
    id: 'reels',
    title: { en: 'Islamic Reels', bn: 'ইসলামিক রিলস', ar: 'الريلز الإسلامية' },
    icon: Clapperboard,
    accent: 'emerald',
    medallion: 'from-teal-500 to-emerald-700 shadow-teal-500/35',
  },
];

export function IslamicToolsHub() {
  const { activeTool, openTool, isToolEnabled, preferences } = useNoor();
  const lang = preferences.language;
  const visibleTools = TOOLS_LIST.filter((tool) => isToolEnabled(tool.id));
  const resolvedTool =
    activeTool !== 'overview' && !isToolEnabled(activeTool) ? 'overview' : activeTool;
  const activeToolMeta = TOOLS_LIST.find((item) => item.id === resolvedTool);

  if (resolvedTool === 'nearby-mosques') {
    return (
      <Suspense fallback={<LoadingState message="Loading Nearby Mosques..." />}>
        <NearbyMosquesTool onBack={() => openTool('overview')} />
      </Suspense>
    );
  }

  if (resolvedTool === 'reels') {
    return (
      <Suspense fallback={<LoadingState message="Loading Islamic Reels..." />}>
        <IslamicReelsModule onBack={() => openTool('overview')} />
      </Suspense>
    );
  }

  if (resolvedTool !== 'overview') {
    return (
      <div className="space-y-3 sm:space-y-4 qalb-screen-enter">
        <div className="flex items-center gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => openTool('overview')}
            aria-label={lang === 'bn' ? 'সকল টুলস' : lang === 'ar' ? 'جميع الأدوات' : 'All Tools'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sky-200/70 dark:border-sky-400/25 bg-white/85 dark:bg-[#0D1E3A]/90 text-[#0C1E38] dark:text-[#F0F7FF] shadow-sm cursor-pointer active:scale-95 transition-transform shrink-0"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </button>
          <span
            className={`text-sm sm:text-base font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate ${
              lang === 'bn' ? 'font-bengali' : ''
            }`}
          >
            {activeToolMeta ? activeToolMeta.title[lang] : 'Tools'}
          </span>
        </div>

        <Suspense fallback={<LoadingState message="Loading module..." />}>
          {resolvedTool === 'prayer-times' && <PrayerTimesTool />}
          {resolvedTool === 'qibla' && <QiblaTool />}
          {resolvedTool === 'dua' && <DuaTool />}
          {resolvedTool === 'hadith' && <HadithTool />}
          {resolvedTool === 'tasbih' && <TasbihTool />}
          {resolvedTool === 'quiz' && <QuizTool />}
          {resolvedTool === 'zakat' && <ZakatTool />}
          {resolvedTool === 'calendar' && <CalendarTool />}
          {resolvedTool === 'ramadan' && <RamadanCenterTool />}
        </Suspense>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 qalb-screen-enter">
      <header className="pt-1">
        <h1
          className={`font-display text-2xl sm:text-[1.7rem] font-semibold tracking-tight text-[#0B4F4A] dark:text-[#ECF6F4] leading-tight ${
            lang === 'bn' ? 'font-bengali' : ''
          }`}
        >
          {lang === 'bn' ? 'ইসলামিক টুলস' : lang === 'ar' ? 'الأدوات الإسلامية' : 'Islamic Tools'}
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
              className="text-start group cursor-pointer active:scale-[0.985] transition-transform"
            >
              <SurfaceCard
                interactive
                accent={tool.accent}
                className="p-4 sm:p-5 h-full flex flex-col justify-between gap-3.5 islamic-lattice min-h-[112px]"
              >
                <div
                  className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${tool.medallion} text-white shadow-md flex items-center justify-center group-hover:scale-105 transition-transform`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3
                  className={`text-sm sm:text-base font-semibold text-[#0C1E38] dark:text-[#F0F7FF] leading-snug ${
                    lang === 'bn' ? 'font-bengali' : ''
                  }`}
                >
                  {tool.title[lang]}
                </h3>
              </SurfaceCard>
            </button>
          );
        })}
      </div>
    </div>
  );
}

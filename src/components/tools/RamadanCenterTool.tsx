import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  HeartHandshake,
  MapPin,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  ScrollText,
  Settings,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useNoor } from '../../context/NoorContext';
import { VERIFIED_DUAS } from '../../data/duas';
import { getDateKeyInTimeZone, getHijriDate } from '../../data/islamicEvents';
import { LAST_TEN_NIGHTS_CHECKLIST, RAMADAN_MASAIL_ITEMS } from '../../data/ramadanGuide';
import {
  canOpenDeviceNotificationSettings,
  getRealNotificationPermissionState,
  openDeviceNotificationSettings,
  requestPrayerNotificationPermission,
  showNotificationViaServiceWorker,
  type BrowserNotificationSupport,
} from '../../services/prayerNotifications';
import {
  createEmptyRamadanDayProgress,
  loadAllRamadanProgress,
  loadRamadanSettings,
  saveRamadanDayProgress,
  saveRamadanSettings,
  type RamadanDayProgress,
  type RamadanNotificationPrefs,
  type RamadanUserSettings,
} from '../../services/ramadanStorage';
import type { AppLanguage, ObligatoryPrayerKey } from '../../types/noor';
import { resolveLocationTimezoneOffline } from '../../utils/offlinePrayers';
import {
  buildRamadanLiveSnapshot,
  generateRamadanTimetable,
  resolveRamadanCycle,
} from '../../utils/ramadanEngine';

type RamadanSection =
  | 'home'
  | 'status'
  | 'timetable'
  | 'taraweeh'
  | 'checklist'
  | 'duas'
  | 'masail'
  | 'quran'
  | 'last10'
  | 'zakat';

type TimetableFilter = 'all' | 'upcoming' | 'last10';

const LAST10_STORAGE_KEY = 'qalb_ramadan_last10_v1';

const SALAH_KEYS: ObligatoryPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const SALAH_LABELS: Record<ObligatoryPrayerKey, Record<AppLanguage, string>> = {
  fajr: { en: 'Fajr', bn: 'ফজর', ar: 'الفجر' },
  dhuhr: { en: 'Dhuhr', bn: 'যোহর', ar: 'الظهر' },
  asr: { en: 'Asr', bn: 'আসর', ar: 'العصر' },
  maghrib: { en: 'Maghrib', bn: 'মাগরিব', ar: 'المغرب' },
  isha: { en: 'Isha', bn: 'ইশা', ar: 'العشاء' },
};

function txt(lang: AppLanguage, en: string, bn: string, ar: string): string {
  if (lang === 'bn') return bn;
  if (lang === 'ar') return ar;
  return en;
}

function formatHHMMTo12h(hhmm: string): string {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h24 = Number(m[1]);
  const min = m[2];
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${min} ${suffix}`;
}

function formatExpectedDate(dateKey: string, lang: AppLanguage, timeZone: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const locale = lang === 'bn' ? 'bn-BD' : lang === 'ar' ? 'ar-SA' : 'en-US';
  try {
    return date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone,
    });
  } catch {
    return dateKey;
  }
}

function loadLast10Checklist(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LAST10_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveLast10Checklist(next: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST10_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function RamadanCenterTool() {
  const {
    preferences,
    appConfig,
    prayerLogs,
    togglePrayerLogged,
    openTool,
    openNobleQuran,
    openSettingsSection,
  } = useNoor();
  const lang = preferences.language;
  const isRtl = lang === 'ar';
  const isPremium3D = preferences.appTheme === 'premium-3d';
  const adminRamadan = appConfig.ramadan;
  const defaultImsak = adminRamadan?.defaultImsakMinutesBeforeFajr ?? 10;

  const [now, setNow] = useState<Date>(() => new Date());
  const [activeSection, setActiveSection] = useState<RamadanSection>('home');
  const [timetableFilter, setTimetableFilter] = useState<TimetableFilter>('all');
  const [previewLiveMode, setPreviewLiveMode] = useState(false);

  const [settings, setSettings] = useState<RamadanUserSettings>(() =>
    loadRamadanSettings(defaultImsak)
  );
  const [allProgress, setAllProgress] = useState<Record<string, RamadanDayProgress>>(() =>
    loadAllRamadanProgress()
  );
  const [last10Done, setLast10Done] = useState<Record<string, boolean>>(() =>
    loadLast10Checklist()
  );
  const [newGoalText, setNewGoalText] = useState('');
  const [notifPerm, setNotifPerm] = useState<BrowserNotificationSupport>('default');
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);
  const [canOpenAppSettings, setCanOpenAppSettings] = useState(false);

  const todayRowRef = useRef<HTMLTableRowElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Tick every second so countdown transitions smoothly to Live Ramadan Mode at 00:00:00
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Refresh real platform notification permission when checking notifications
  useEffect(() => {
    let cancelled = false;
    setCanOpenAppSettings(canOpenDeviceNotificationSettings());
    void getRealNotificationPermissionState().then((state) => {
      if (!cancelled) setNotifPerm(state);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSection]);

  // Android Back button support: return to Ramadan dashboard grid before exiting tool
  useEffect(() => {
    const handleBack = (e: Event) => {
      if (activeSection !== 'home') {
        e.preventDefault();
        setActiveSection('home');
      }
    };
    window.addEventListener('qalb:back', handleBack);
    return () => window.removeEventListener('qalb:back', handleBack);
  }, [activeSection]);

  // Smoothly scroll to top when switching into a sub-section
  useEffect(() => {
    if (activeSection !== 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeSection]);

  const updateSettings = (patch: Partial<RamadanUserSettings>) => {
    setSettings((prev) => {
      const next: RamadanUserSettings = { ...prev, ...patch };
      saveRamadanSettings(next);
      return next;
    });
  };

  const updateNotifPrefs = (patch: Partial<RamadanNotificationPrefs>) => {
    setSettings((prev) => {
      const next: RamadanUserSettings = {
        ...prev,
        notifications: { ...prev.notifications, ...patch },
      };
      saveRamadanSettings(next);
      return next;
    });
  };

  const localTimezone = useMemo(
    () => resolveLocationTimezoneOffline(preferences.location),
    [preferences.location]
  );
  const localDateKey = getDateKeyInTimeZone(now, localTimezone);

  const cycle = useMemo(
    () =>
      resolveRamadanCycle({
        now,
        location: preferences.location,
        hijriAdjustment: preferences.hijriAdjustment,
        userShiftDays: settings.manualStartShiftDays,
        adminRamadan,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      localDateKey,
      preferences.location,
      preferences.hijriAdjustment,
      settings.manualStartShiftDays,
      adminRamadan,
    ]
  );

  const timetable = useMemo(
    () =>
      generateRamadanTimetable({
        cycle,
        location: preferences.location,
        method: preferences.calculationMethod,
        madhab: preferences.madhab,
        language: lang,
        imsakOffsetMinutes: settings.imsakMinutesBeforeFajr,
      }),
    [
      cycle,
      preferences.location,
      preferences.calculationMethod,
      preferences.madhab,
      lang,
      settings.imsakMinutesBeforeFajr,
    ]
  );

  const live = useMemo(
    () =>
      buildRamadanLiveSnapshot({
        now,
        cycle,
        timetable,
        location: preferences.location,
        method: preferences.calculationMethod,
        madhab: preferences.madhab,
        language: lang,
        imsakOffsetMinutes: settings.imsakMinutesBeforeFajr,
        previewActive: previewLiveMode && cycle.mode === 'countdown',
      }),
    [
      now,
      cycle,
      timetable,
      preferences.location,
      preferences.calculationMethod,
      preferences.madhab,
      lang,
      settings.imsakMinutesBeforeFajr,
      previewLiveMode,
    ]
  );

  useEffect(() => {
    if (activeSection === 'timetable' && todayRowRef.current) {
      todayRowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [activeSection]);

  const filteredRows = useMemo(() => {
    if (timetableFilter === 'upcoming') {
      return timetable.filter((r) => !r.isPast || r.isToday);
    }
    if (timetableFilter === 'last10') {
      return timetable.filter((r) => r.isLastTenNights);
    }
    return timetable;
  }, [timetable, timetableFilter]);

  const ramadanDuas = useMemo(
    () => VERIFIED_DUAS.filter((d) => d.category === 'Ramadan & Fasting'),
    []
  );
  const laylatulQadrDua = useMemo(
    () => ramadanDuas.find((d) => d.id === 'dua-ramadan-1') ?? ramadanDuas[0],
    [ramadanDuas]
  );

  const hijriToday = useMemo(
    () => getHijriDate(now, preferences.hijriAdjustment, localTimezone),
    [now, preferences.hijriAdjustment, localTimezone]
  );

  const trackerDateKey = cycle.todayDateKey;
  const todayProgress =
    allProgress[trackerDateKey] ?? createEmptyRamadanDayProgress(trackerDateKey);
  const todaySalahLog = prayerLogs[trackerDateKey];
  const salahDoneCount = SALAH_KEYS.filter((k) => Boolean(todaySalahLog?.[k])).length;

  const coreDoneCount =
    (todayProgress.fasted ? 1 : 0) +
    (salahDoneCount === 5 ? 1 : 0) +
    (todayProgress.quranDone ? 1 : 0) +
    (todayProgress.taraweehDone ? 1 : 0) +
    (todayProgress.duaDhikrDone ? 1 : 0) +
    (todayProgress.charityDone ? 1 : 0);

  const totalFastedCount = useMemo(
    () => Object.values(allProgress).filter((p) => p.fasted).length,
    [allProgress]
  );

  const last10CompletedCount = LAST_TEN_NIGHTS_CHECKLIST.filter((item) => last10Done[item.id]).length;

  const persistDayProgress = (nextDay: RamadanDayProgress) => {
    const saved = saveRamadanDayProgress(trackerDateKey, nextDay);
    setAllProgress(saved);
  };

  const handleToggleLast10 = (id: string) => {
    setLast10Done((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveLast10Checklist(next);
      return next;
    });
  };

  const handleAddCustomGoal = () => {
    const cleaned = newGoalText.trim().slice(0, 80);
    if (!cleaned) return;
    persistDayProgress({
      ...todayProgress,
      customGoals: [
        ...todayProgress.customGoals,
        { id: `goal-${Date.now()}`, text: cleaned, done: false },
      ],
    });
    setNewGoalText('');
  };

  const handleRequestNotifPermission = async () => {
    setNotifStatusMsg(null);
    const result = await requestPrayerNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      updateNotifPrefs({ enabled: true });
      setNotifStatusMsg(
        txt(lang, 'Ramadan alerts enabled.', 'রমজানের অ্যালার্ট চালু হয়েছে।', 'تم تفعيل تنبيهات رمضان.')
      );
    } else if (result === 'denied') {
      setNotifStatusMsg(
        txt(
          lang,
          'Notifications are blocked in device/browser settings.',
          'ডিভাইস বা ব্রাউজার সেটিংসে নোটিফিকেশন বন্ধ আছে।',
          'الإشعارات محظورة من إعدادات الجهاز.'
        )
      );
    } else if (result === 'unsupported') {
      setNotifStatusMsg(
        txt(
          lang,
          'Notifications are unavailable on this browser.',
          'এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।',
          'الإشعارات غير مدعومة في هذا المتصفح.'
        )
      );
    }
  };

  const handleTestNotification = async () => {
    if (notifPerm !== 'granted') {
      await handleRequestNotifPermission();
      return;
    }
    const ok = await showNotificationViaServiceWorker({
      title: txt(lang, 'QALB Ramadan Reminder', 'QALB রমজান রিমাইন্ডার', 'تذكير رمضان من QALB'),
      body: txt(
        lang,
        'Sehri, Iftar & Taraweeh alerts are ready.',
        'সাহরি, ইফতার ও তারাবির অ্যালার্ট প্রস্তুত।',
        'تنبيهات السحور والإفطار والتراويح جاهزة.'
      ),
      tag: 'qalb-ramadan-test',
      url: '?tab=tools&tool=ramadan',
      category: 'test',
    });
    setNotifStatusMsg(
      ok
        ? txt(lang, 'Test reminder sent.', 'টেস্ট রিমাইন্ডার পাঠানো হয়েছে।', 'تم إرسال التذكير التجريبي.')
        : txt(lang, 'Could not show notification.', 'নোটিফিকেশন দেখানো যায়নি।', 'تعذّر إرسال الإشعار.')
    );
  };

  const expectedStartLabel = formatExpectedDate(cycle.startDateKey, lang, cycle.timezone);
  const accentText = isPremium3D
    ? 'text-[#0284C7] dark:text-cyan-300'
    : 'text-emerald-700 dark:text-sky-300';
  const accentRing = isPremium3D
    ? 'bg-gradient-to-br from-sky-500/14 via-cyan-400/12 to-emerald-500/14 dark:from-cyan-400/18 dark:to-sky-500/14 border-sky-400/30 dark:border-cyan-300/30'
    : 'bg-gradient-to-br from-emerald-500/12 to-sky-500/12 dark:from-amber-400/15 dark:to-sky-500/15 border-sky-300/40 dark:border-sky-400/25';

  const sourceShortLabel =
    cycle.source === 'user_override'
      ? txt(lang, 'Moon shift override', 'চাঁদ দেখার সমন্বয়', 'تعديل الرؤية')
      : cycle.source === 'admin_confirmed'
        ? txt(lang, 'Confirmed date', 'নিশ্চিত তারিখ', 'تاريخ مؤكد')
        : txt(lang, 'Estimated date', 'সম্ভাব্য তারিখ', 'تاريخ متوقع');

  const sectionTitleMap: Record<RamadanSection, string> = {
    home: txt(lang, 'Ramadan Center', 'রমজান সেন্টার', 'مركز رمضان'),
    status: txt(lang, 'Ramadan Status', 'রমজানের অবস্থা', 'حالة رمضان'),
    timetable: txt(lang, 'রমজানের সময়সূচি', 'রমজানের সময়সূচি', 'جدول رمضان'),
    taraweeh: txt(lang, 'Taraweeh & Prayer', 'তারাবি ও নামাজ', 'التراويح والصلاة'),
    checklist: txt(lang, 'Daily Checklist', 'দৈনিক আমল', 'قائمة العبادة'),
    duas: txt(lang, 'Ramadan Duas', 'রমজানের দোয়া', 'أدعية رمضان'),
    masail: txt(lang, 'Ramadan Masail', 'রমজানের মাসায়েল', 'مسائل الصيام'),
    quran: txt(lang, 'Quran Planner', 'কুরআন প্ল্যানার', 'خطة القرآن'),
    last10: txt(lang, 'Last 10 Nights', 'শেষ দশক', 'العشر الأواخر'),
    zakat: txt(lang, 'Zakat & Charity', 'যাকাত ও সদকা', 'الزكاة والصدقة'),
  };

  // Compact 9-section dashboard cards
  const dashboardCards: Array<{
    id: Exclude<RamadanSection, 'home'>;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    medallion: string;
  }> = [
    {
      id: 'status',
      title:
        live.mode === 'active'
          ? txt(lang, 'Ramadan Status', 'রমজানের অবস্থা', 'حالة رمضان')
          : txt(lang, 'Countdown', 'কাউন্টডাউন', 'العد التنازلي'),
      subtitle:
        live.mode === 'active'
          ? txt(
              lang,
              `Day ${cycle.currentRamadanDay ?? 1} of ${cycle.lengthDays}`,
              `দিন ${cycle.currentRamadanDay ?? 1}/${cycle.lengthDays}`,
              `اليوم ${cycle.currentRamadanDay ?? 1}`
            )
          : `${Math.max(0, cycle.daysUntilStart)} ${txt(lang, 'days left', 'দিন বাকি', 'يوم')}`,
      icon: Moon,
      medallion: 'from-sky-500 to-indigo-600 shadow-sky-500/25',
    },
    {
      id: 'timetable',
      title: txt(lang, 'Sehri & Iftar', 'রমজানের সময়সূচি', 'السحور والإفطار'),
      subtitle: live.todayRow
        ? `${live.todayRow.sehriEndFormatted} · ${live.todayRow.iftarFormatted}`
        : `${cycle.lengthDays} ${txt(lang, 'days', 'দিন', 'يوم')}`,
      icon: CalendarIcon,
      medallion: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
    },
    {
      id: 'taraweeh',
      title: txt(lang, 'Taraweeh', 'তারাবি ও নামাজ', 'التراويح'),
      subtitle: settings.personalTaraweehTime
        ? formatHHMMTo12h(settings.personalTaraweehTime)
        : live.todayRow?.ishaFormatted ?? txt(lang, 'After Isha', 'ইশার পর', 'بعد العشاء'),
      icon: Clock,
      medallion: 'from-cyan-500 to-blue-600 shadow-cyan-500/25',
    },
    {
      id: 'checklist',
      title: txt(lang, 'Daily Checklist', 'দৈনিক আমল', 'قائمة اليوم'),
      subtitle: `${coreDoneCount}/6 ${txt(lang, 'done today', 'সম্পন্ন', 'مكتمل')}`,
      icon: CheckCircle2,
      medallion: 'from-teal-500 to-emerald-600 shadow-teal-500/25',
    },
    {
      id: 'duas',
      title: txt(lang, 'Duas', 'রমজানের দোয়া', 'الأدعية'),
      subtitle: `${ramadanDuas.length} ${txt(lang, 'authentic', 'সহিহ দোয়া', 'صحيح')}`,
      icon: HeartHandshake,
      medallion: 'from-blue-500 to-indigo-600 shadow-indigo-500/25',
    },
    {
      id: 'masail',
      title: txt(lang, 'Ramadan Masail', 'রমজানের মাসায়েল', 'مسائل الصيام'),
      subtitle: `${RAMADAN_MASAIL_ITEMS.length} ${txt(lang, 'essential rulings', 'জরুরি বিষয়', 'مسائل')}`,
      icon: ScrollText,
      medallion: 'from-amber-500 to-orange-600 shadow-amber-500/25',
    },
    {
      id: 'quran',
      title: txt(lang, 'Quran Planner', 'কুরআন প্ল্যানার', 'خطة القرآن'),
      subtitle: `${todayProgress.quranPages}/${settings.quranDailyGoalPages} ${txt(
        lang,
        'pages',
        'পৃষ্ঠা',
        'صفحة'
      )}`,
      icon: BookOpen,
      medallion: 'from-emerald-600 to-green-700 shadow-emerald-600/25',
    },
    {
      id: 'last10',
      title: txt(lang, 'Last 10 Nights', 'শেষ দশক', 'العشر الأواخر'),
      subtitle: cycle.isLastTenNights
        ? txt(lang, 'Active now', 'চলছে এখন', 'نشطة الآن')
        : `${last10CompletedCount}/${LAST_TEN_NIGHTS_CHECKLIST.length} ${txt(
            lang,
            'ready',
            'প্রস্তুত',
            'جاهز'
          )}`,
      icon: Sparkles,
      medallion: 'from-violet-500 to-purple-600 shadow-violet-500/25',
    },
    {
      id: 'zakat',
      title: txt(lang, 'Zakat & Charity', 'যাকাত ও সদকা', 'الزكاة والصدقة'),
      subtitle: todayProgress.charityDone
        ? txt(lang, 'Sadaqah logged', 'সদকা সম্পন্ন', 'تمت الصدقة')
        : txt(lang, 'Nisab & Fitr', 'নিসাব ও ফিতরা', 'النصاب والفطرة'),
      icon: Compass,
      medallion: 'from-rose-500 to-orange-500 shadow-rose-500/25',
    },
  ];

  // Compact theme-adaptive Hero Status Card (shared at top of Home dashboard & Status view)
  const renderHeroCard = (showPreviewToggle: boolean) => (
    <section className="noor-card relative overflow-hidden p-4 sm:p-5">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full blur-3xl opacity-55 dark:opacity-35 ${
          isPremium3D ? 'bg-cyan-300/50 dark:bg-sky-400/25' : 'bg-sky-300/45 dark:bg-amber-400/20'
        }`}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 islamic-lattice opacity-40" />

      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 ${accentRing}`}>
              <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
                <path
                  d="M23.5 7.5A10.5 10.5 0 1 0 28.5 23.2A8.4 8.4 0 1 1 23.5 7.5Z"
                  className={
                    isPremium3D
                      ? 'fill-sky-600 dark:fill-amber-300'
                      : 'fill-emerald-700 dark:fill-amber-300'
                  }
                />
                <path
                  d="M26 10L26.85 12.15L29 13L26.85 13.85L26 16L25.15 13.85L23 13L25.15 12.15L26 10Z"
                  className="fill-amber-500 dark:fill-amber-200"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <h1
                className={`text-lg sm:text-xl font-bold tracking-tight text-[#0C1E38] dark:text-[#F0F7FF] leading-tight truncate ${
                  lang === 'bn' ? 'font-bengali' : ''
                }`}
              >
                {live.mode === 'active'
                  ? txt(lang, 'Ramadan Mubarak', 'রমজান মুবারক', 'رمضان مبارك')
                  : live.mode === 'completed'
                    ? txt(lang, 'Eid Mubarak', 'ঈদ মুবারক', 'عيد مبارك')
                    : txt(lang, 'Ramadan Countdown', 'রমজানের অপেক্ষায়', 'العد التنازلي لرمضان')}
              </h1>
              <p className="mt-0.5 text-xs text-[#496584] dark:text-[#98B4D4] truncate">
                {live.mode === 'active'
                  ? `${txt(lang, 'Day', 'দিন', 'يوم')} ${cycle.currentRamadanDay ?? 1}/${cycle.lengthDays} · ${hijriToday.formatted}`
                  : `${expectedStartLabel} · ${sourceShortLabel}`}
              </p>
            </div>
          </div>

          {showPreviewToggle && cycle.mode === 'countdown' && (
            <button
              type="button"
              onClick={() => setPreviewLiveMode((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-sky-300/50 dark:border-sky-400/25 bg-white/75 dark:bg-[#0D1E3A]/80 px-2.5 text-[11px] font-semibold text-[#0C1E38] dark:text-sky-100 cursor-pointer shrink-0"
              aria-pressed={previewLiveMode}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewLiveMode ? txt(lang, 'Exit', 'বন্ধ', 'إغلاق') : txt(lang, 'Preview', 'প্রিভিউ', 'معاينة')}</span>
            </button>
          )}
        </div>

        {/* Countdown Digits */}
        {live.mode === 'countdown' && live.countdownToRamadan && (
          <div className="grid grid-cols-4 gap-2">
            {[
              { v: live.countdownToRamadan.days, l: txt(lang, 'Days', 'দিন', 'أيام') },
              { v: live.countdownToRamadan.hours, l: txt(lang, 'Hours', 'ঘণ্টা', 'ساعات') },
              { v: live.countdownToRamadan.minutes, l: txt(lang, 'Min', 'মিনিট', 'دقائق') },
              { v: live.countdownToRamadan.seconds, l: txt(lang, 'Sec', 'সেকেন্ড', 'ثوانٍ') },
            ].map((cell) => (
              <div
                key={cell.l}
                className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 px-2 py-2.5 text-center"
              >
                <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none tabular-nums text-[#0C1E38] dark:text-[#F0F7FF]">
                  {String(cell.v).padStart(2, '0')}
                </div>
                <div className="mt-1 text-[10.5px] font-medium text-[#496584] dark:text-[#98B4D4]">
                  {cell.l}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Live Ramadan Dashboard Row */}
        {live.mode === 'active' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
                  <Utensils className="h-3.5 w-3.5 text-amber-500" />
                  <span>{txt(lang, 'Sehri Ends', 'সাহরি শেষ', 'نهاية السحور')}</span>
                </div>
                <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-[#0C1E38] dark:text-white">
                  {live.sehriCountdown?.formatted ?? '--:--:--'}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#496584] dark:text-[#98B4D4]">
                  <Sunset className="h-3.5 w-3.5 text-orange-500" />
                  <span>{txt(lang, 'Iftar In', 'ইফতার বাকি', 'الإفطار')}</span>
                </div>
                <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-[#0C1E38] dark:text-white">
                  {live.iftarCountdown?.formatted ?? '--:--:--'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              {[
                { l: txt(lang, 'Sehri', 'সাহরি', 'السحور'), v: live.todayRow?.sehriEndFormatted ?? '--' },
                { l: txt(lang, 'Iftar', 'ইফতার', 'الإفطار'), v: live.todayRow?.iftarFormatted ?? '--' },
                { l: txt(lang, 'Next', 'পরবর্তী', 'التالي'), v: live.nextPrayer?.formattedTime ?? '--' },
                {
                  l: txt(lang, 'Taraweeh', 'তারাবি', 'التراويح'),
                  v: settings.personalTaraweehTime
                    ? formatHHMMTo12h(settings.personalTaraweehTime)
                    : live.todayRow?.ishaFormatted ?? '--',
                },
              ].map((stat) => (
                <div
                  key={stat.l}
                  className="rounded-xl border border-sky-200/60 dark:border-sky-400/15 bg-white/55 dark:bg-[#0D1E3A]/55 px-1.5 py-2"
                >
                  <div className="text-[10px] font-medium text-[#496584] dark:text-[#98B4D4] truncate">
                    {stat.l}
                  </div>
                  <div className="mt-0.5 font-mono-num text-[11.5px] font-bold text-[#0C1E38] dark:text-[#F0F7FF] truncate">
                    {stat.v}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed Mode */}
        {live.mode === 'completed' && (
          <div className="rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 px-3.5 py-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
              {txt(lang, 'Fasts logged this Ramadan', 'এই রমজানে সংরক্ষিত রোজা', 'الصيام المسجل')}
            </span>
            <span className="font-mono-num text-lg font-bold text-[#0C1E38] dark:text-white">
              {totalFastedCount}
            </span>
          </div>
        )}
      </div>
    </section>
  );

  // Back Header for Dedicated Sub-Views
  const renderSubViewHeader = () => (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={() => setActiveSection('home')}
        aria-label={txt(lang, 'Back to Ramadan Center', 'রমজান সেন্টারে ফিরুন', 'العودة')}
        className="h-10 w-10 rounded-full flex items-center justify-center bg-white/80 dark:bg-[#0D1E3A]/90 border border-sky-200/70 dark:border-sky-400/25 text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer active:scale-95 transition-transform shrink-0"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
      </button>
      <div className="min-w-0">
        <h2
          className={`text-lg font-bold text-[#0C1E38] dark:text-[#F0F7FF] leading-tight truncate ${
            lang === 'bn' ? 'font-bengali' : ''
          }`}
        >
          {sectionTitleMap[activeSection]}
        </h2>
        <p className="text-[11px] text-[#496584] dark:text-[#98B4D4] truncate">
          {live.locationLabel}
        </p>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} dir={isRtl ? 'rtl' : 'ltr'} className="space-y-4 qalb-screen-enter">
      {/* MAIN DASHBOARD GRID */}
      {activeSection === 'home' && (
        <>
          {renderHeroCard(true)}

          <section
            aria-label={txt(lang, 'Ramadan sections', 'রমজান বিভাগসমূহ', 'أقسام رمضان')}
            className="grid grid-cols-2 gap-3 sm:gap-3.5"
          >
            {dashboardCards.map((card, idx) => {
              const Icon = card.icon;
              const isLastOdd = dashboardCards.length % 2 === 1 && idx === dashboardCards.length - 1;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveSection(card.id)}
                  className={`noor-card noor-card-interactive group text-start p-3.5 sm:p-4 cursor-pointer flex flex-col justify-between gap-3 min-h-[104px] active:scale-[0.985] transition-all ${
                    isLastOdd ? 'col-span-2 flex-row items-center min-h-[76px]' : ''
                  }`}
                >
                  <div className={`flex items-center gap-3 ${isLastOdd ? 'min-w-0 flex-1' : 'flex-col items-start gap-2.5'}`}>
                    <span
                      className={`h-10 w-10 rounded-2xl bg-gradient-to-br ${card.medallion} text-white shadow-md flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0 w-full">
                      <h3
                        className={`text-[13.5px] sm:text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] leading-tight truncate ${
                          lang === 'bn' ? 'font-bengali' : ''
                        }`}
                      >
                        {card.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-medium text-[#496584] dark:text-[#98B4D4] truncate">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>
                  {isLastOdd && (
                    <span className={`text-xs font-bold shrink-0 ${accentText}`}>
                      {isRtl ? '←' : '→'}
                    </span>
                  )}
                </button>
              );
            })}
          </section>
        </>
      )}

      {/* 1. STATUS & MOON SIGHTING SETTINGS */}
      {activeSection === 'status' && (
        <div className="space-y-4">
          {renderSubViewHeader()}
          {renderHeroCard(true)}

          <div className="noor-card p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {txt(lang, 'Moon Sighting Shift', 'চাঁদ দেখার সমন্বয়', 'تعديل الرؤية')}
              </h3>
              <span className="font-mono-num text-xs font-bold text-[#496584] dark:text-[#98B4D4]">
                {settings.manualStartShiftDays > 0
                  ? `+${settings.manualStartShiftDays}d`
                  : `${settings.manualStartShiftDays}d`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {([-2, -1, 0, 1, 2] as const).map((shift) => {
                const active = settings.manualStartShiftDays === shift;
                return (
                  <button
                    key={shift}
                    type="button"
                    onClick={() => updateSettings({ manualStartShiftDays: shift })}
                    className={`min-h-[44px] rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-600 text-white border-sky-600 dark:bg-cyan-500 dark:text-[#041126] dark:border-cyan-400'
                        : 'bg-white/70 dark:bg-[#0D1E3A]/80 border-sky-200/70 dark:border-sky-400/20 text-[#0C1E38] dark:text-sky-100'
                    }`}
                  >
                    {shift > 0 ? `+${shift}` : shift}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-sky-200/50 dark:border-sky-400/15 flex items-center justify-between gap-2">
              <span className="text-xs text-[#496584] dark:text-[#98B4D4] truncate">
                {live.methodLabel} · {live.madhabLabel}
              </span>
              <button
                type="button"
                onClick={() => openSettingsSection('location')}
                className={`inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold cursor-pointer shrink-0 ${accentText}`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>{txt(lang, 'Adjust', 'পরিবর্তন', 'تعديل')}</span>
              </button>
            </div>
          </div>

          <details className="noor-card p-4 group">
            <summary className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer list-none">
              <span>{txt(lang, 'Date Source & Calculation Note', 'তারিখ ও হিসাবের তথ্য', 'ملاحظة الحساب والتاريخ')}</span>
              <ChevronDown className="h-4 w-4 text-[#496584] transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2.5 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {txt(
                lang,
                `Ramadan dates follow Umm al-Qura calculations unless adjusted by local moon sighting or official confirmation. Prayer times use your current location (${live.locationLabel}) and selected method.`,
                `স্থানীয় চাঁদ দেখা বা আনুষ্ঠানিক ঘোষণা না থাকা পর্যন্ত উম্মুল কুরা হিসাব ব্যবহৃত হয়। নামাজের সময় আপনার বর্তমান অবস্থান (${live.locationLabel}) অনুযায়ী গণনা করা হয়েছে।`,
                `تعتمد التواريخ على تقويم أم القرى ما لم تُعدَّل برؤية الهلال المحلية. أوقات الصلاة محسوبة لموقعك الحالي (${live.locationLabel}).`
              )}
            </p>
          </details>
        </div>
      )}

      {/* 2. SEHRI & IFTAR TIMETABLE (রমজানের সময়সূচি) */}
      {activeSection === 'timetable' && (
        <div className="space-y-3.5">
          {renderSubViewHeader()}

          {/* Compact Filter Bar + Imsak Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 p-1 gap-1">
              {(
                [
                  { id: 'all', label: txt(lang, 'All', 'সব', 'الكل') },
                  { id: 'upcoming', label: txt(lang, 'Upcoming', 'আসন্ন', 'القادم') },
                  { id: 'last10', label: txt(lang, 'Last 10', 'শেষ ১০', 'العشر') },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTimetableFilter(f.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    timetableFilter === f.id
                      ? 'bg-sky-600 text-white dark:bg-cyan-500 dark:text-[#041126]'
                      : 'text-[#496584] dark:text-[#98B4D4]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => updateSettings({ showImsak: !settings.showImsak })}
              className="min-h-[36px] rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/70 dark:bg-[#0D1E3A]/75 px-3 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 cursor-pointer"
            >
              {txt(lang, 'Imsak', 'ইমসাক', 'إمساك')}: {settings.showImsak ? txt(lang, 'On', 'চালু', 'نعم') : txt(lang, 'Off', 'বন্ধ', 'لا')}
            </button>
          </div>

          <div className="noor-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-sky-200/60 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#0D1E3A]/85 text-[#496584] dark:text-[#98B4D4]">
                    <th className="py-2.5 px-2.5 text-start font-semibold">#</th>
                    <th className="py-2.5 px-2 text-start font-semibold">
                      {txt(lang, 'Date', 'তারিখ', 'التاريخ')}
                    </th>
                    {settings.showImsak && (
                      <th className="py-2.5 px-2 text-end font-semibold">
                        {txt(lang, 'Imsak', 'ইমসাক', 'الإمساك')}
                      </th>
                    )}
                    <th className="py-2.5 px-2 text-end font-semibold">
                      {txt(lang, 'Sehri', 'সাহরি', 'السحور')}
                    </th>
                    <th className="py-2.5 px-2.5 text-end font-semibold">
                      {txt(lang, 'Iftar', 'ইফতার', 'الإفطار')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100 dark:divide-sky-400/10">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.gregorianDateKey}
                      ref={row.isToday ? todayRowRef : undefined}
                      className={
                        row.isToday
                          ? 'bg-sky-100/80 dark:bg-cyan-500/18 font-bold text-[#0C1E38] dark:text-white'
                          : row.isPast
                            ? 'opacity-60 text-[#496584] dark:text-[#98B4D4]'
                            : 'text-[#0C1E38] dark:text-[#F0F7FF]'
                      }
                    >
                      <td className="py-2.5 px-2.5 font-mono-num whitespace-nowrap">
                        {row.dayNumber}
                        {row.isOddNight && <span className="ms-1 text-amber-500" title="Odd night">★</span>}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span>{row.gregorianShort}</span>
                        <span className="ms-1 text-[10px] text-[#496584] dark:text-[#98B4D4]">
                          {row.weekdayShort}
                        </span>
                      </td>
                      {settings.showImsak && (
                        <td className="py-2.5 px-2 text-end font-mono-num tabular-nums whitespace-nowrap text-[#496584] dark:text-[#98B4D4]">
                          {row.imsakFormatted}
                        </td>
                      )}
                      <td className="py-2.5 px-2 text-end font-mono-num tabular-nums whitespace-nowrap">
                        {row.sehriEndFormatted}
                      </td>
                      <td className="py-2.5 px-2.5 text-end font-mono-num tabular-nums whitespace-nowrap font-semibold">
                        {row.iftarFormatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <details className="noor-card p-4 group">
            <summary className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer list-none">
              <span>{txt(lang, 'Fiqh Note: Sehri End & Imsak', 'মাসায়েল: সাহরির শেষ সময় ও ইমসাক', 'ملاحظة فقهية: السحور والإمساك')}</span>
              <ChevronDown className="h-4 w-4 text-[#496584] transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              <p>
                {txt(
                  lang,
                  'Fasting starts strictly at Fajr (Sehri end). Imsak is an optional precaution before Fajr, not a religious obligation (Quran 2:187).',
                  'প্রকৃত রোজা শুরু হয় ফজরের ওয়াক্তে। ইমসাক কেবল সতর্কতামূলক সময়, বাধ্যতামূলক নয় (সূরা বাকারা ২:১৮৭)।',
                  'يبدأ الصيام بطلوع الفجر الصادق. الإمساك للاحتياط فقط وليس فرضاً (البقرة: 187).'
                )}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span>{txt(lang, 'Imsak precaution', 'ইমসাক সতর্কতা', 'دقائق الإمساك')}</span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease Imsak minutes"
                    onClick={() =>
                      updateSettings({
                        imsakMinutesBeforeFajr: Math.max(0, settings.imsakMinutesBeforeFajr - 1),
                      })
                    }
                    className="h-8 w-8 rounded-lg border border-sky-200 dark:border-sky-400/25 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-num font-bold text-[#0C1E38] dark:text-white min-w-[2.5rem] text-center">
                    {settings.imsakMinutesBeforeFajr}m
                  </span>
                  <button
                    type="button"
                    aria-label="Increase Imsak minutes"
                    onClick={() =>
                      updateSettings({
                        imsakMinutesBeforeFajr: Math.min(30, settings.imsakMinutesBeforeFajr + 1),
                      })
                    }
                    className="h-8 w-8 rounded-lg border border-sky-200 dark:border-sky-400/25 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </details>
        </div>
      )}

      {/* 3. TARAWEEH & PRAYER SCHEDULE + NOTIFICATIONS */}
      {activeSection === 'taraweeh' && (
        <div className="space-y-4">
          {renderSubViewHeader()}

          <div className="noor-card p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-sky-200/60 dark:border-sky-400/20 bg-white/65 dark:bg-[#0D1E3A]/70 p-3">
                <div className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                  {txt(lang, 'Isha (Calculated)', 'ইশা (গণনাকৃত)', 'العشاء')}
                </div>
                <div className="mt-1 font-mono-num text-lg font-bold text-[#0C1E38] dark:text-white">
                  {live.todayRow?.ishaFormatted ?? '--:--'}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/60 dark:border-sky-400/20 bg-white/65 dark:bg-[#0D1E3A]/70 p-3">
                <div className="text-[11px] text-[#496584] dark:text-[#98B4D4]">
                  {txt(lang, 'Taraweeh', 'তারাবি', 'التراويح')}
                </div>
                <div className="mt-1 font-mono-num text-lg font-bold text-[#0C1E38] dark:text-white">
                  {settings.personalTaraweehTime
                    ? formatHHMMTo12h(settings.personalTaraweehTime)
                    : live.todayRow?.taraweehEstimateFormatted ?? '--:--'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-sky-200/50 dark:border-sky-400/15">
              <input
                type="text"
                value={settings.mosqueName}
                onChange={(e) => updateSettings({ mosqueName: e.target.value })}
                placeholder={txt(lang, 'Local mosque name (optional)', 'স্থানীয় মসজিদের নাম (ঐচ্ছিক)', 'اسم المسجد (اختياري)')}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/80 dark:bg-[#0D1E3A]/80 px-3 text-sm text-[#0C1E38] dark:text-white placeholder:text-[#7A94B0] focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="taraweeh-time" className="text-xs font-medium text-[#496584] dark:text-[#98B4D4]">
                  {txt(lang, 'Mosque Jamaat Time', 'মসজিদে তারাবির সময়', 'وقت جماعة التراويح')}
                </label>
                <input
                  id="taraweeh-time"
                  type="time"
                  value={settings.personalTaraweehTime}
                  onChange={(e) => updateSettings({ personalTaraweehTime: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/80 dark:bg-[#0D1E3A]/80 px-2.5 text-sm font-mono-num text-[#0C1E38] dark:text-white"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => openTool('nearby-mosques')}
              className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-sky-300/50 dark:border-sky-400/25 bg-white/60 dark:bg-[#0D1E3A]/60 text-xs font-semibold cursor-pointer ${accentText}`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>{txt(lang, 'Find Nearby Mosques', 'কাছাকাছি মসজিদ খুঁজুন', 'البحث عن مساجد قريبة')}</span>
            </button>
          </div>

          {/* Expandable Ramadan Notifications Control */}
          <details className="noor-card p-4 group">
            <summary className="flex items-center justify-between gap-2 text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer list-none">
              <span className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 text-sky-500" />
                <span>{txt(lang, 'Ramadan Reminders', 'রমজানের অ্যালার্ট', 'تنبيهات رمضان')}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#496584] transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#496584] dark:text-[#98B4D4]">
                  {notifPerm === 'granted'
                    ? txt(lang, 'Permission granted', 'অনুমতি চালু আছে', 'الإذن مفعّل')
                    : notifPerm === 'denied'
                      ? txt(lang, 'Blocked in settings', 'সেটিংসে বন্ধ', 'محظور')
                      : txt(lang, 'Not enabled yet', 'এখনো চালু হয়নি', 'غير مفعّل')}
                </span>
                <div className="flex items-center gap-1.5">
                  {notifPerm !== 'granted' && (
                    <button
                      type="button"
                      onClick={() => void handleRequestNotifPermission()}
                      className="min-h-[36px] rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white cursor-pointer"
                    >
                      {txt(lang, 'Allow', 'চালু করুন', 'سماح')}
                    </button>
                  )}
                  {notifPerm === 'denied' && canOpenAppSettings && (
                    <button
                      type="button"
                      onClick={() => void openDeviceNotificationSettings()}
                      className="min-h-[36px] rounded-xl border border-sky-300/50 px-3 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 cursor-pointer"
                    >
                      {txt(lang, 'Settings', 'সেটিংস', 'الإعدادات')}
                    </button>
                  )}
                </div>
              </div>

              {(
                [
                  { key: 'sehriSoon', label: txt(lang, 'Sehri reminder', 'সাহরি রিমাইন্ডার', 'تذكير السحور') },
                  { key: 'iftarSoon', label: txt(lang, 'Iftar reminder', 'ইফতার রিমাইন্ডার', 'تذكير الإفطار') },
                  { key: 'ishaTaraweeh', label: txt(lang, 'Taraweeh reminder', 'তারাবি রিমাইন্ডার', 'تذكير التراويح') },
                  { key: 'lastTenNights', label: txt(lang, 'Last 10 nights reminder', 'শেষ দশক রিমাইন্ডার', 'تذكير العشر الأواخر') },
                ] as const
              ).map((row) => (
                <label
                  key={row.key}
                  className="flex items-center justify-between gap-2 min-h-[40px] text-xs text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer"
                >
                  <span>{row.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.notifications[row.key])}
                    onChange={(e) => updateNotifPrefs({ [row.key]: e.target.checked, enabled: true })}
                    className="h-4 w-4 accent-sky-600"
                  />
                </label>
              ))}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  className="min-h-[38px] rounded-xl border border-sky-200/70 dark:border-sky-400/20 px-3 text-xs font-semibold text-[#0C1E38] dark:text-sky-100 cursor-pointer"
                >
                  {txt(lang, 'Send Test', 'টেস্ট পাঠান', 'اختبار')}
                </button>
                <button
                  type="button"
                  onClick={() => openSettingsSection('notifications')}
                  className={`text-xs font-semibold cursor-pointer ${accentText}`}
                >
                  {txt(lang, 'All Alert Settings', 'সব সেটিংস', 'كل الإعدادات')}
                </button>
              </div>
              {notifStatusMsg && (
                <p className="text-xs text-[#496584] dark:text-[#98B4D4]">{notifStatusMsg}</p>
              )}
            </div>
          </details>
        </div>
      )}

      {/* 4. DAILY RAMADAN CHECKLIST */}
      {activeSection === 'checklist' && (
        <div className="space-y-4">
          {renderSubViewHeader()}

          <div className="noor-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#496584] dark:text-[#98B4D4]">
                {txt(lang, 'Today’s Progress', 'আজকের অগ্রগতি', 'تقدم اليوم')}
              </span>
              <span className="font-mono-num text-sm font-bold text-[#0C1E38] dark:text-white">
                {coreDoneCount}/6
              </span>
            </div>

            {(
              [
                {
                  label: txt(lang, 'Fasting today', 'আজকের রোজা', 'صيام اليوم'),
                  done: todayProgress.fasted,
                  toggle: () => persistDayProgress({ ...todayProgress, fasted: !todayProgress.fasted }),
                },
                {
                  label: txt(lang, 'Taraweeh prayer', 'তারাবির নামাজ', 'صلاة التراويح'),
                  done: todayProgress.taraweehDone,
                  toggle: () =>
                    persistDayProgress({ ...todayProgress, taraweehDone: !todayProgress.taraweehDone }),
                },
                {
                  label: txt(lang, 'Quran reading', 'কুরআন তেলাওয়াত', 'تلاوة القرآن'),
                  done: todayProgress.quranDone,
                  toggle: () =>
                    persistDayProgress({ ...todayProgress, quranDone: !todayProgress.quranDone }),
                },
                {
                  label: txt(lang, 'Dua & Dhikr', 'দোয়া ও জিকির', 'الدعاء والذكر'),
                  done: todayProgress.duaDhikrDone,
                  toggle: () =>
                    persistDayProgress({ ...todayProgress, duaDhikrDone: !todayProgress.duaDhikrDone }),
                },
                {
                  label: txt(lang, 'Charity / Sadaqah', 'সদকা / দান', 'الصدقة'),
                  done: todayProgress.charityDone,
                  toggle: () =>
                    persistDayProgress({ ...todayProgress, charityDone: !todayProgress.charityDone }),
                },
              ] as const
            ).map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.toggle}
                className={`w-full min-h-[48px] rounded-xl border px-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  item.done
                    ? 'bg-emerald-500/12 border-emerald-500/40 dark:bg-emerald-500/18 dark:border-emerald-400/35 text-[#0C1E38] dark:text-white'
                    : 'bg-white/65 dark:bg-[#0D1E3A]/65 border-sky-200/60 dark:border-sky-400/15 text-[#0C1E38] dark:text-[#F0F7FF]'
                }`}
              >
                <span className="text-sm font-medium">{item.label}</span>
                <span
                  className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                    item.done
                      ? 'bg-emerald-600 text-white'
                      : 'border border-sky-300 dark:border-sky-400/30'
                  }`}
                >
                  {item.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </button>
            ))}
          </div>

          {/* 5 Obligatory Salah synced with QALB prayerLogs */}
          <div className="noor-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {txt(lang, '5 Daily Salah', '৫ ওয়াক্ত নামাজ', 'الصلوات الخمس')}
              </span>
              <span className="font-mono-num text-xs font-bold text-[#496584] dark:text-[#98B4D4]">
                {salahDoneCount}/5
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {SALAH_KEYS.map((key) => {
                const done = Boolean(todaySalahLog?.[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void togglePrayerLogged(trackerDateKey, key)}
                    className={`min-h-[52px] rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                      done
                        ? 'bg-sky-600 border-sky-600 text-white dark:bg-cyan-500 dark:text-[#041126] dark:border-cyan-400'
                        : 'bg-white/65 dark:bg-[#0D1E3A]/65 border-sky-200/60 dark:border-sky-400/15 text-[#0C1E38] dark:text-sky-100'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Sun className="h-3.5 w-3.5 opacity-50" />}
                    <span className="text-[10.5px] font-bold leading-none">
                      {SALAH_LABELS[key][lang]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Personal Goals */}
          <div className="noor-card p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              {txt(lang, 'Personal Goals', 'নিজস্ব লক্ষ্য', 'أهداف شخصية')}
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newGoalText}
                onChange={(e) => setNewGoalText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCustomGoal()}
                placeholder={txt(lang, 'Add goal...', 'নতুন লক্ষ্য যোগ করুন...', 'أضف هدفاً...')}
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-sky-200/70 dark:border-sky-400/20 bg-white/80 dark:bg-[#0D1E3A]/80 px-3 text-sm text-[#0C1E38] dark:text-white placeholder:text-[#7A94B0]"
              />
              <button
                type="button"
                onClick={handleAddCustomGoal}
                aria-label={txt(lang, 'Add goal', 'যোগ করুন', 'إضافة')}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-sky-600 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {todayProgress.customGoals.map((goal) => (
              <div
                key={goal.id}
                className="min-h-[44px] rounded-xl border border-sky-200/50 dark:border-sky-400/15 bg-white/60 dark:bg-[#0D1E3A]/60 px-3 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() =>
                    persistDayProgress({
                      ...todayProgress,
                      customGoals: todayProgress.customGoals.map((g) =>
                        g.id === goal.id ? { ...g, done: !g.done } : g
                      ),
                    })
                  }
                  className={`flex-1 text-start text-sm cursor-pointer ${
                    goal.done
                      ? 'line-through text-[#7A94B0]'
                      : 'text-[#0C1E38] dark:text-[#F0F7FF]'
                  }`}
                >
                  {goal.text}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistDayProgress({
                      ...todayProgress,
                      customGoals: todayProgress.customGoals.filter((g) => g.id !== goal.id),
                    })
                  }
                  aria-label="Delete goal"
                  className="p-2 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. RAMADAN DUAS */}
      {activeSection === 'duas' && (
        <div className="space-y-3.5">
          {renderSubViewHeader()}
          {ramadanDuas.map((dua) => (
            <div key={dua.id} className="noor-card p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {lang === 'bn' ? dua.titleBengali : lang === 'ar' ? dua.titleArabic : dua.title}
              </h3>
              <p
                dir="rtl"
                className="font-arabic text-xl sm:text-2xl leading-[2] text-end text-[#0C1E38] dark:text-white"
              >
                {dua.arabic}
              </p>
              <p className="text-xs italic text-[#496584] dark:text-[#98B4D4]">
                {lang === 'bn' ? dua.transliterationBengali : dua.transliteration}
              </p>
              <p className="text-sm leading-relaxed text-[#0C1E38] dark:text-[#E6F1FF]">
                {lang === 'bn' ? dua.bengali : dua.english}
              </p>
              <details className="pt-2 border-t border-sky-200/50 dark:border-sky-400/15 group">
                <summary className="flex items-center justify-between text-[11px] font-semibold text-[#496584] dark:text-[#98B4D4] cursor-pointer list-none">
                  <span>{txt(lang, 'Source & Context', 'উৎস ও বিবরণ', 'المصدر والسياق')}</span>
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-2 space-y-1 text-xs text-[#496584] dark:text-[#98B4D4]">
                  <p className="font-semibold text-[#0C1E38] dark:text-sky-200">{dua.reference}</p>
                  <p>{lang === 'bn' ? dua.contextOfUseBengali : dua.contextOfUse}</p>
                </div>
              </details>
            </div>
          ))}
        </div>
      )}

      {/* 6. RAMADAN MASAIL (Concise cards with expandable Quran/Hadith evidence & fiqh note) */}
      {activeSection === 'masail' && (
        <div className="space-y-3">
          {renderSubViewHeader()}
          {RAMADAN_MASAIL_ITEMS.map((item) => (
            <details key={item.id} className="noor-card p-4 group">
              <summary className="flex items-center justify-between gap-2 cursor-pointer list-none">
                <div className="min-w-0">
                  <h3
                    className={`text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF] ${
                      lang === 'bn' ? 'font-bengali' : ''
                    }`}
                  >
                    {item.title[lang]}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#496584] dark:text-[#98B4D4] line-clamp-2">
                    {item.summary[lang]}
                  </p>
                </div>
                <ChevronDown className="h-4 w-4 text-[#496584] shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 pt-3 border-t border-sky-200/50 dark:border-sky-400/15 space-y-2 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
                <p className="text-[#0C1E38] dark:text-[#E6F1FF]">{item.evidence[lang]}</p>
                <p className="font-semibold text-[11px]">{item.source}</p>
                {item.fiqhNote && (
                  <p className="rounded-xl bg-sky-50/70 dark:bg-[#0D1E3A]/80 border border-sky-200/50 dark:border-sky-400/15 px-3 py-2 text-[11.5px]">
                    {item.fiqhNote[lang]}
                  </p>
                )}
              </div>
            </details>
          ))}
        </div>
      )}

      {/* 7. QURAN & WORSHIP PLANNER */}
      {activeSection === 'quran' && (
        <div className="space-y-4">
          {renderSubViewHeader()}

          <div className="noor-card p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {txt(lang, 'Daily Page Goal', 'দৈনিক পৃষ্ঠার লক্ষ্য', 'الهدف اليومي')}
              </span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease daily goal"
                  onClick={() =>
                    updateSettings({
                      quranDailyGoalPages: Math.max(1, settings.quranDailyGoalPages - 1),
                    })
                  }
                  className="h-9 w-9 rounded-xl border border-sky-200 dark:border-sky-400/25 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-num text-base font-bold min-w-[2.5rem] text-center text-[#0C1E38] dark:text-white">
                  {settings.quranDailyGoalPages}
                </span>
                <button
                  type="button"
                  aria-label="Increase daily goal"
                  onClick={() =>
                    updateSettings({
                      quranDailyGoalPages: Math.min(604, settings.quranDailyGoalPages + 1),
                    })
                  }
                  className="h-9 w-9 rounded-xl border border-sky-200 dark:border-sky-400/25 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#496584] dark:text-[#98B4D4]">
                <span>{txt(lang, 'Read today', 'আজ পড়েছেন', 'تمت قراءته اليوم')}</span>
                <span className="font-mono-num font-bold text-[#0C1E38] dark:text-white">
                  {todayProgress.quranPages} / {settings.quranDailyGoalPages}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-sky-100 dark:bg-sky-900/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((todayProgress.quranPages / Math.max(1, settings.quranDailyGoalPages)) * 100)
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    persistDayProgress({
                      ...todayProgress,
                      quranPages: Math.max(0, todayProgress.quranPages - 1),
                    })
                  }
                  className="min-h-[42px] px-3 rounded-xl border border-sky-200 dark:border-sky-400/25 text-xs font-bold cursor-pointer"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextPages = todayProgress.quranPages + 1;
                    persistDayProgress({
                      ...todayProgress,
                      quranPages: nextPages,
                      quranDone: nextPages >= settings.quranDailyGoalPages ? true : todayProgress.quranDone,
                    });
                  }}
                  className="flex-1 min-h-[42px] rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer"
                >
                  +1 {txt(lang, 'Page', 'পৃষ্ঠা', 'صفحة')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistDayProgress({
                      ...todayProgress,
                      quranPages: 0,
                      quranDone: false,
                    })
                  }
                  aria-label="Reset today's pages"
                  className="min-h-[42px] px-3 rounded-xl border border-sky-200 dark:border-sky-400/25 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4 text-[#496584]" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openNobleQuran()}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="h-4 w-4" />
              <span>{txt(lang, 'Open Quran', 'কুরআন খুলুন', 'افتح القرآن')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 8. LAST 10 NIGHTS */}
      {activeSection === 'last10' && (
        <div className="space-y-4">
          {renderSubViewHeader()}

          <div className="noor-card p-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
                {cycle.isLastTenNights
                  ? cycle.isOddNight
                    ? txt(lang, 'Odd Night — Seek Laylatul Qadr', 'বেজোড় রাত — শবে ক্বাদর অন্বেষণ করুন', 'ليلة وترية')
                    : txt(lang, 'Last 10 Nights Active', 'শেষ দশক চলছে', 'العشر الأواخر نشطة')
                  : txt(lang, 'Nights 21, 23, 25, 27, 29', '২১, ২৩, ২৫, ২৭, ২৯ তম রাত', 'الليالي الوترية')}
              </h3>
              <p className="mt-0.5 text-xs text-[#496584] dark:text-[#98B4D4]">
                {txt(lang, 'Checklist ready', 'প্রস্তুতি', 'جاهز')}: {last10CompletedCount}/
                {LAST_TEN_NIGHTS_CHECKLIST.length}
              </p>
            </div>
            <Sparkles className="h-6 w-6 text-amber-500 shrink-0" />
          </div>

          {laylatulQadrDua && (
            <div className="noor-card p-4 space-y-2">
              <p
                dir="rtl"
                className="font-arabic text-xl sm:text-2xl leading-[2] text-end text-[#0C1E38] dark:text-white"
              >
                {laylatulQadrDua.arabic}
              </p>
              <p className="text-xs italic text-[#496584] dark:text-[#98B4D4]">
                {lang === 'bn' ? laylatulQadrDua.transliterationBengali : laylatulQadrDua.transliteration}
              </p>
              <p className="text-sm text-[#0C1E38] dark:text-[#E6F1FF]">
                {lang === 'bn' ? laylatulQadrDua.bengali : laylatulQadrDua.english}
              </p>
              <details className="pt-1.5 border-t border-sky-200/50 dark:border-sky-400/15">
                <summary className="text-[11px] font-semibold text-[#496584] dark:text-[#98B4D4] cursor-pointer">
                  {txt(lang, 'Reference', 'সূত্র', 'المصدر')}
                </summary>
                <p className="mt-1 text-xs text-[#496584] dark:text-[#98B4D4]">
                  {laylatulQadrDua.reference}
                </p>
              </details>
            </div>
          )}

          <div className="noor-card p-4 space-y-2">
            {LAST_TEN_NIGHTS_CHECKLIST.map((item) => {
              const done = Boolean(last10Done[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleLast10(item.id)}
                  className={`w-full min-h-[48px] rounded-xl border px-3.5 flex items-center justify-between gap-3 cursor-pointer ${
                    done
                      ? 'bg-violet-500/12 border-violet-500/40 text-[#0C1E38] dark:text-white'
                      : 'bg-white/65 dark:bg-[#0D1E3A]/65 border-sky-200/60 dark:border-sky-400/15 text-[#0C1E38] dark:text-[#F0F7FF]'
                  }`}
                >
                  <span className="text-sm text-start">{item.label[lang]}</span>
                  <span
                    className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                      done ? 'bg-violet-600 text-white' : 'border border-sky-300 dark:border-sky-400/30'
                    }`}
                  >
                    {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 9. ZAKAT & CHARITY */}
      {activeSection === 'zakat' && (
        <div className="space-y-4">
          {renderSubViewHeader()}

          <div className="noor-card p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0C1E38] dark:text-[#F0F7FF]">
              {txt(lang, 'Zakat & Sadaqah al-Fitr', 'যাকাত ও সদকাতুল ফিতর', 'الزكاة وزكاة الفطر')}
            </h3>
            <p className="text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {txt(
                lang,
                '2.5% Zakat applies to qualifying savings held for one lunar year above Nisab. Sadaqah al-Fitr is paid before Eid prayer.',
                'নিসাব পরিমাণ সম্পদ এক চন্দ্রবছর থাকলে ২.৫% যাকাত ফরজ। ঈদের নামাজের আগেই সদকাতুল ফিতর আদায় করতে হয়।',
                'تجب الزكاة بنسبة 2.5% إذا بلغ المال النصاب وحال عليه الحول. وتُخرج زكاة الفطر قبل صلاة العيد.'
              )}
            </p>
            <button
              type="button"
              onClick={() =>
                persistDayProgress({ ...todayProgress, charityDone: !todayProgress.charityDone })
              }
              className={`w-full min-h-[46px] rounded-xl border px-3.5 flex items-center justify-between gap-2 cursor-pointer ${
                todayProgress.charityDone
                  ? 'bg-emerald-500/12 border-emerald-500/40 text-[#0C1E38] dark:text-white'
                  : 'bg-white/65 dark:bg-[#0D1E3A]/65 border-sky-200/60 dark:border-sky-400/20 text-[#0C1E38] dark:text-[#F0F7FF]'
              }`}
            >
              <span className="text-sm font-semibold">
                {txt(lang, 'Log today’s charity', 'আজকের সদকা সম্পন্ন', 'تسجيل صدقة اليوم')}
              </span>
              {todayProgress.charityDone && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            </button>

            <button
              type="button"
              onClick={() => openTool('zakat')}
              className="w-full min-h-[46px] rounded-xl bg-sky-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="h-4 w-4" />
              <span>{txt(lang, 'Open Zakat Calculator', 'যাকাত ক্যালকুলেটর খুলুন', 'افتح حاسبة الزكاة')}</span>
            </button>
          </div>

          <details className="noor-card p-4 group">
            <summary className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0C1E38] dark:text-[#F0F7FF] cursor-pointer list-none">
              <span>{txt(lang, 'Islamic Evidence', 'ইসলামী দলিল', 'الدليل الشرعي')}</span>
              <ChevronDown className="h-4 w-4 text-[#496584] transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-[#496584] dark:text-[#98B4D4]">
              {txt(
                lang,
                'Ibn Umar (RA) reported that the Prophet (peace be upon him) made Zakat al-Fitr obligatory — one sa’ of dates or barley — before people go out for Eid prayer (Sahih al-Bukhari 1503).',
                'ইবনে উমর (রা.) বলেন, নবীজি (সা.) ঈদের নামাজের আগেই এক সা’ খেজুর বা যব পরিমাণ সদকাতুল ফিতর ফরজ করেছেন (সহিহ বুখারী ১৫০৩)।',
                'فرض رسول الله ﷺ زكاة الفطر صاعاً من تمر أو شعير وأمر أن تُؤدى قبل خروج الناس إلى الصلاة (البخاري 1503).'
              )}
            </p>
          </details>
        </div>
      )}
    </div>
  );
}

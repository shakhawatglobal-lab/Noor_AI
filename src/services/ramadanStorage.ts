export interface RamadanNotificationPrefs {
  enabled: boolean;
  sehriSoon: boolean;
  sehriMinutesBefore: 15 | 30 | 45 | 60;
  fajrStart: boolean;
  iftarSoon: boolean;
  iftarMinutesBefore: 10 | 15 | 30;
  iftarTime: boolean;
  ishaTaraweeh: boolean;
  taraweehMinutesBefore: 15 | 30;
  dailyDua: boolean;
  dailyDuaTime: string; // HH:MM
  dailyChecklist: boolean;
  dailyChecklistTime: string; // HH:MM
  quranGoal: boolean;
  quranGoalTime: string; // HH:MM
  lastTenNights: boolean;
  lastTenNightsTime: string; // HH:MM
}

export interface RamadanUserSettings {
  /** Local moon sighting adjustment relative to expected/official Ramadan start (-2..+2) */
  manualStartShiftDays: -2 | -1 | 0 | 1 | 2;
  /** Toggle optional Imsak precaution row/column (clearly distinguished from Fajr!) */
  showImsak: boolean;
  /** Imsak precaution minutes before Fajr (0..30) */
  imsakMinutesBeforeFajr: number;
  /** Optional user-entered local mosque name (never fabricated) */
  mosqueName: string;
  /** Optional user-entered mosque Taraweeh Jamaat time (HH:MM, shown separately from Isha) */
  personalTaraweehTime: string;
  /** Daily Quran reading page goal */
  quranDailyGoalPages: number;
  notifications: RamadanNotificationPrefs;
}

export interface RamadanCustomGoal {
  id: string;
  text: string;
  done: boolean;
}

export interface RamadanDayProgress {
  dateKey: string;
  fasted: boolean;
  quranPages: number;
  quranDone: boolean;
  taraweehDone: boolean;
  duaDhikrDone: boolean;
  charityDone: boolean;
  customGoals: RamadanCustomGoal[];
  updatedAt: string;
}

const RAMADAN_SETTINGS_KEY = 'qalb_ramadan_prefs_v1';
const RAMADAN_PROGRESS_KEY = 'qalb_ramadan_progress_v1';
const RAMADAN_EVENTS_NAME = 'qalb-ramadan-settings-changed';

export const DEFAULT_RAMADAN_NOTIFICATION_PREFS: RamadanNotificationPrefs = {
  enabled: false,
  sehriSoon: true,
  sehriMinutesBefore: 30,
  fajrStart: true,
  iftarSoon: true,
  iftarMinutesBefore: 15,
  iftarTime: true,
  ishaTaraweeh: true,
  taraweehMinutesBefore: 15,
  dailyDua: true,
  dailyDuaTime: '11:00',
  dailyChecklist: false,
  dailyChecklistTime: '20:30',
  quranGoal: false,
  quranGoalTime: '16:00',
  lastTenNights: true,
  lastTenNightsTime: '22:00',
};

export function createDefaultRamadanSettings(
  defaultImsakMinutes = 10
): RamadanUserSettings {
  const safeImsak = Math.max(0, Math.min(30, Math.round(defaultImsakMinutes || 10)));
  return {
    manualStartShiftDays: 0,
    showImsak: true,
    imsakMinutesBeforeFajr: safeImsak,
    mosqueName: '',
    personalTaraweehTime: '',
    quranDailyGoalPages: 20,
    notifications: { ...DEFAULT_RAMADAN_NOTIFICATION_PREFS },
  };
}

function clampShift(val: unknown): -2 | -1 | 0 | 1 | 2 {
  const n = Math.round(Number(val));
  if (n === -2 || n === -1 || n === 1 || n === 2) return n;
  return 0;
}

function cleanTimeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? trimmed : fallback;
}

export function loadRamadanSettings(
  defaultImsakMinutes = 10
): RamadanUserSettings {
  const def = createDefaultRamadanSettings(defaultImsakMinutes);
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(RAMADAN_SETTINGS_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<RamadanUserSettings>;
    const rawImsak = Math.round(Number(parsed.imsakMinutesBeforeFajr));
    const rawGoal = Math.round(Number(parsed.quranDailyGoalPages));
    const np = parsed.notifications ?? ({} as Partial<RamadanNotificationPrefs>);

    const sehriMins: 15 | 30 | 45 | 60 =
      np.sehriMinutesBefore === 15 ||
      np.sehriMinutesBefore === 45 ||
      np.sehriMinutesBefore === 60
        ? np.sehriMinutesBefore
        : 30;
    const iftarMins: 10 | 15 | 30 =
      np.iftarMinutesBefore === 10 || np.iftarMinutesBefore === 30
        ? np.iftarMinutesBefore
        : 15;
    const tarMins: 15 | 30 = np.taraweehMinutesBefore === 30 ? 30 : 15;

    return {
      manualStartShiftDays: clampShift(parsed.manualStartShiftDays),
      showImsak: typeof parsed.showImsak === 'boolean' ? parsed.showImsak : def.showImsak,
      imsakMinutesBeforeFajr: Number.isFinite(rawImsak)
        ? Math.max(0, Math.min(30, rawImsak))
        : def.imsakMinutesBeforeFajr,
      mosqueName:
        typeof parsed.mosqueName === 'string'
          ? parsed.mosqueName.trim().slice(0, 80)
          : '',
      personalTaraweehTime:
        typeof parsed.personalTaraweehTime === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.personalTaraweehTime.trim())
          ? parsed.personalTaraweehTime.trim()
          : '',
      quranDailyGoalPages: Number.isFinite(rawGoal)
        ? Math.max(1, Math.min(604, rawGoal))
        : 20,
      notifications: {
        enabled: Boolean(np.enabled),
        sehriSoon: typeof np.sehriSoon === 'boolean' ? np.sehriSoon : true,
        sehriMinutesBefore: sehriMins,
        fajrStart: typeof np.fajrStart === 'boolean' ? np.fajrStart : true,
        iftarSoon: typeof np.iftarSoon === 'boolean' ? np.iftarSoon : true,
        iftarMinutesBefore: iftarMins,
        iftarTime: typeof np.iftarTime === 'boolean' ? np.iftarTime : true,
        ishaTaraweeh:
          typeof np.ishaTaraweeh === 'boolean' ? np.ishaTaraweeh : true,
        taraweehMinutesBefore: tarMins,
        dailyDua: typeof np.dailyDua === 'boolean' ? np.dailyDua : true,
        dailyDuaTime: cleanTimeHHMM(np.dailyDuaTime, '11:00'),
        dailyChecklist:
          typeof np.dailyChecklist === 'boolean' ? np.dailyChecklist : false,
        dailyChecklistTime: cleanTimeHHMM(np.dailyChecklistTime, '20:30'),
        quranGoal: typeof np.quranGoal === 'boolean' ? np.quranGoal : false,
        quranGoalTime: cleanTimeHHMM(np.quranGoalTime, '16:00'),
        lastTenNights:
          typeof np.lastTenNights === 'boolean' ? np.lastTenNights : true,
        lastTenNightsTime: cleanTimeHHMM(np.lastTenNightsTime, '22:00'),
      },
    };
  } catch {
    return def;
  }
}

export function saveRamadanSettings(next: RamadanUserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RAMADAN_SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(RAMADAN_EVENTS_NAME));
  } catch {
    // ignore quota errors
  }
}

export function subscribeRamadanSettings(
  listener: (settings: RamadanUserSettings) => void,
  defaultImsakMinutes = 10
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(loadRamadanSettings(defaultImsakMinutes));
  window.addEventListener(RAMADAN_EVENTS_NAME, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(RAMADAN_EVENTS_NAME, handler);
    window.removeEventListener('storage', handler);
  };
}

export function loadAllRamadanProgress(): Record<string, RamadanDayProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RAMADAN_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, RamadanDayProgress>;
  } catch {
    return {};
  }
}

export function createEmptyRamadanDayProgress(dateKey: string): RamadanDayProgress {
  return {
    dateKey,
    fasted: false,
    quranPages: 0,
    quranDone: false,
    taraweehDone: false,
    duaDhikrDone: false,
    charityDone: false,
    customGoals: [],
    updatedAt: new Date().toISOString(),
  };
}

export function saveRamadanDayProgress(
  dateKey: string,
  day: RamadanDayProgress
): Record<string, RamadanDayProgress> {
  const all = loadAllRamadanProgress();
  const next: Record<string, RamadanDayProgress> = {
    ...all,
    [dateKey]: {
      ...day,
      dateKey,
      updatedAt: new Date().toISOString(),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RAMADAN_PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

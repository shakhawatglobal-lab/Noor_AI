import type { AppLanguage, AppRamadanConfig, UserPreferences } from '../types/noor';
import {
  generateRamadanTimetable,
  getLocalMidnightMs,
  resolveRamadanCycle,
} from '../utils/ramadanEngine';
import {
  getNotificationPermissionState,
  showNotificationViaServiceWorker,
} from './prayerNotifications';
import { loadRamadanSettings } from './ramadanStorage';

const RAMADAN_DEDUPE_KEY = 'qalb_ramadan_notified_v1';
const sessionNotified = new Set<string>();

function loadDedupeSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(RAMADAN_DEDUPE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v) => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function wasNotified(key: string): boolean {
  return sessionNotified.has(key) || loadDedupeSet().has(key);
}

function markNotified(key: string): void {
  sessionNotified.add(key);
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(loadDedupeSet());
    if (!list.includes(key)) list.push(key);
    window.localStorage.setItem(RAMADAN_DEDUPE_KEY, JSON.stringify(list.slice(-80)));
  } catch {
    // ignore storage errors
  }
}

function parseTimeOnLocalDateMs(
  dateKey: string,
  hhmm: string,
  timeZone: string
): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!m) return null;
  const midnightMs = getLocalMidnightMs(dateKey, timeZone);
  return midnightMs + (Number(m[1]) * 60 + Number(m[2])) * 60_000;
}

function pickText(lang: AppLanguage, en: string, bn: string, ar: string): string {
  if (lang === 'bn') return bn;
  if (lang === 'ar') return ar;
  return en;
}

/**
 * Schedules deduplicated foreground/ServiceWorker Ramadan notifications
 * based on the user's active location, calculation method, timezone,
 * and Ramadan settings. Returns a cleanup function and scheduled event count.
 */
export function scheduleRamadanNotifications(params: {
  preferences: UserPreferences;
  adminRamadan?: AppRamadanConfig;
}): { scheduledCount: number; cleanup: () => void } {
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  const cleanup = () => {
    for (const id of timers) clearTimeout(id);
    timers.length = 0;
  };

  if (typeof window === 'undefined') return { scheduledCount: 0, cleanup };
  if (getNotificationPermissionState() !== 'granted') {
    return { scheduledCount: 0, cleanup };
  }

  const settings = loadRamadanSettings(
    params.adminRamadan?.defaultImsakMinutesBeforeFajr ?? 10
  );
  const notif = settings.notifications;
  if (!notif.enabled) {
    return { scheduledCount: 0, cleanup };
  }

  const now = new Date();
  const cycle = resolveRamadanCycle({
    now,
    location: params.preferences.location,
    hijriAdjustment: params.preferences.hijriAdjustment,
    userShiftDays: settings.manualStartShiftDays,
    adminRamadan: params.adminRamadan,
  });

  if (cycle.mode !== 'active') {
    return { scheduledCount: 0, cleanup };
  }

  const rows = generateRamadanTimetable({
    cycle,
    location: params.preferences.location,
    method: params.preferences.calculationMethod,
    madhab: params.preferences.madhab,
    language: params.preferences.language,
    imsakOffsetMinutes: settings.imsakMinutesBeforeFajr,
  });

  const todayRow = rows.find((r) => r.isToday);
  if (!todayRow) {
    return { scheduledCount: 0, cleanup };
  }

  const lang = params.preferences.language;
  const city = params.preferences.location.city;
  const nowMs = now.getTime();
  const MAX_DELAY_MS = 24 * 60 * 60 * 1000;
  let scheduledCount = 0;

  const scheduleAt = (
    dedupeKey: string,
    targetMs: number | null,
    title: string,
    body: string,
    tag: string
  ) => {
    if (targetMs === null || !Number.isFinite(targetMs)) return;
    const delayMs = targetMs - nowMs;
    if (delayMs <= 0 || delayMs > MAX_DELAY_MS) return;
    if (wasNotified(dedupeKey)) return;
    scheduledCount++;
    const id = setTimeout(() => {
      if (wasNotified(dedupeKey)) return;
      markNotified(dedupeKey);
      void showNotificationViaServiceWorker({
        title,
        body,
        tag,
        url: '?tab=tools&tool=ramadan',
        category: 'prayer',
      });
    }, delayMs);
    timers.push(id);
  };

  const fajrMs = new Date(todayRow.sehriEndIso).getTime();
  const maghribMs = new Date(todayRow.iftarIso).getTime();
  const ishaMs = new Date(todayRow.ishaIso).getTime();
  const dateKey = todayRow.gregorianDateKey;

  if (notif.sehriSoon) {
    const mins = notif.sehriMinutesBefore;
    scheduleAt(
      `ramadan:${dateKey}:sehri-soon:${mins}`,
      fajrMs - mins * 60_000,
      pickText(
        lang,
        `Sehri ends in ${mins} minutes`,
        `সাহরি শেষ হতে ${mins} মিনিট বাকি`,
        `ينتهي السحور خلال ${mins} دقيقة`
      ),
      pickText(
        lang,
        `Fajr / fasting starts at ${todayRow.sehriEndFormatted} · ${city}`,
        `ফজর / রোজা শুরু ${todayRow.sehriEndFormatted} · ${city}`,
        `يبدأ الفجر والصيام الساعة ${todayRow.sehriEndFormatted} · ${city}`
      ),
      `qalb-ramadan-sehri-${dateKey}`
    );
  }

  if (notif.fajrStart) {
    scheduleAt(
      `ramadan:${dateKey}:fajr-start`,
      fajrMs,
      pickText(
        lang,
        `Fajr — Fast Begins (${todayRow.sehriEndFormatted})`,
        `ফজর — রোজা শুরু (${todayRow.sehriEndFormatted})`,
        `الفجر — بداية الصيام (${todayRow.sehriEndFormatted})`
      ),
      pickText(
        lang,
        `Day ${todayRow.dayNumber} of Ramadan has begun. · ${city}`,
        `রমজানের ${todayRow.dayNumber}তম দিনের রোজা শুরু হয়েছে। · ${city}`,
        `بدأ صيام اليوم ${todayRow.dayNumber} من رمضان. · ${city}`
      ),
      `qalb-ramadan-fajr-${dateKey}`
    );
  }

  if (notif.iftarSoon) {
    const mins = notif.iftarMinutesBefore;
    scheduleAt(
      `ramadan:${dateKey}:iftar-soon:${mins}`,
      maghribMs - mins * 60_000,
      pickText(
        lang,
        `Iftar in ${mins} minutes`,
        `ইফতারের ${mins} মিনিট বাকি`,
        `الإفطار خلال ${mins} دقيقة`
      ),
      pickText(
        lang,
        `Maghrib / Iftar at ${todayRow.iftarFormatted}. Make Dua before breaking your fast. · ${city}`,
        `মাগরিব / ইফতার ${todayRow.iftarFormatted}। ইফতারের আগে দোয়া করুন। · ${city}`,
        `المغرب / الإفطار الساعة ${todayRow.iftarFormatted}. اغتنم وقت الدعاء. · ${city}`
      ),
      `qalb-ramadan-iftar-soon-${dateKey}`
    );
  }

  if (notif.iftarTime) {
    scheduleAt(
      `ramadan:${dateKey}:iftar-now`,
      maghribMs,
      pickText(
        lang,
        `Iftar Time (${todayRow.iftarFormatted})`,
        `ইফতারের সময় হয়েছে (${todayRow.iftarFormatted})`,
        `حان وقت الإفطار (${todayRow.iftarFormatted})`
      ),
      pickText(
        lang,
        `Maghrib has entered — Taqabbal Allahu minna wa minkum. · ${city}`,
        `মাগরিবের সময় হয়েছে — ইফতার করুন। · ${city}`,
        `دخل وقت المغرب — تقبل الله منا ومنكم. · ${city}`
      ),
      `qalb-ramadan-iftar-${dateKey}`
    );
  }

  if (notif.ishaTaraweeh) {
    const mins = notif.taraweehMinutesBefore;
    scheduleAt(
      `ramadan:${dateKey}:isha-taraweeh:${mins}`,
      ishaMs - mins * 60_000,
      pickText(
        lang,
        `Isha & Taraweeh in ${mins} minutes`,
        `ইশা ও তারাবির ${mins} মিনিট বাকি`,
        `العشاء والتراويح خلال ${mins} دقيقة`
      ),
      pickText(
        lang,
        `Isha at ${todayRow.ishaFormatted}. Taraweeh follows Isha (Jamaat varies by mosque).`,
        `ইশা ${todayRow.ishaFormatted}। ইশার পর তারাবি (জামাতের সময় মসজিদভেদে ভিন্ন)।`,
        `العشاء الساعة ${todayRow.ishaFormatted}. التراويح بعد العشاء (تختلف الجماعة حسب المسجد).`
      ),
      `qalb-ramadan-taraweeh-${dateKey}`
    );
  }

  if (notif.dailyDua) {
    scheduleAt(
      `ramadan:${dateKey}:daily-dua`,
      parseTimeOnLocalDateMs(dateKey, notif.dailyDuaTime, cycle.timezone),
      pickText(lang, 'Daily Ramadan Dua', 'দৈনিক রমজানের দোয়া', 'دعاء رمضان اليومي'),
      pickText(
        lang,
        'Take a moment to reflect and recite authentic supplications in QALB.',
        'কিছু সময় নিয়ে সহিহ রমজানের দোয়া পাঠ করুন।',
        'خذ لحظة لترديد الأدعية المأثورة في قلب.'
      ),
      `qalb-ramadan-dua-${dateKey}`
    );
  }

  if (notif.quranGoal) {
    scheduleAt(
      `ramadan:${dateKey}:quran-goal`,
      parseTimeOnLocalDateMs(dateKey, notif.quranGoalTime, cycle.timezone),
      pickText(lang, 'Ramadan Quran Reading Goal', 'রমজানের কুরআন তেলাওয়াত লক্ষ্য', 'ورد القرآن اليومي في رمضان'),
      pickText(
        lang,
        `Keep up your daily target of ${settings.quranDailyGoalPages} pages.`,
        `আজকের ${settings.quranDailyGoalPages} পৃষ্ঠা কুরআন তেলাওয়াতের লক্ষ্য পূরণ করুন।`,
        `واصل وردك اليومي البالغ ${settings.quranDailyGoalPages} صفحة.`
      ),
      `qalb-ramadan-quran-${dateKey}`
    );
  }

  if (notif.dailyChecklist) {
    scheduleAt(
      `ramadan:${dateKey}:checklist`,
      parseTimeOnLocalDateMs(dateKey, notif.dailyChecklistTime, cycle.timezone),
      pickText(lang, 'Daily Ramadan Worship Checklist', 'দৈনিক রমজানের আমল চেকলিস্ট', 'قائمة العبادات اليومية'),
      pickText(
        lang,
        'Update today’s Salah, fast, Quran, Taraweeh, and charity progress.',
        'আজকের নামাজ, রোজা, কুরআন, তারাবি ও সদকার অগ্রগতি চিহ্নিত করুন।',
        'حدّث متابعة الصيام والصلوات والقرآن والتراويح والصدقة.'
      ),
      `qalb-ramadan-checklist-${dateKey}`
    );
  }

  if (notif.lastTenNights && todayRow.isLastTenNights) {
    scheduleAt(
      `ramadan:${dateKey}:last-ten`,
      parseTimeOnLocalDateMs(dateKey, notif.lastTenNightsTime, cycle.timezone),
      todayRow.isOddNight
        ? pickText(
            lang,
            `Odd Night — Seek Laylatul Qadr (Day ${todayRow.dayNumber})`,
            `বিজোড় রাত — লাইলাতুল ক্বাদর অন্বেষণ (${todayRow.dayNumber} রমজান)`,
            `ليلة وترية — تحرَّ ليلة القدر (اليوم ${todayRow.dayNumber})`
          )
        : pickText(
            lang,
            'Last 10 Nights of Ramadan',
            'রমজানের শেষ দশক',
            'العشر الأواخر من رمضان'
          ),
      pickText(
        lang,
        'Allahumma innaka Afuwwun tuhibbul-afwa fa-fu anni. (Tirmidhi 3513)',
        'আল্লা-হুম্মা ইন্নাকা ‘আফুউউন তুহিব্বুল ‘আফওয়া ফা‘ফু ‘আন্নী। (তিরমিযী ৩৫১৩)',
        'اللهم إنك عفو تحب العفو فاعف عني. (الترمذي 3513)'
      ),
      `qalb-ramadan-last10-${dateKey}`
    );
  }

  return { scheduledCount, cleanup };
}

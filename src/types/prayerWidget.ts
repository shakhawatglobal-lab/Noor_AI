import type {
  AppLanguage,
  CalculationMethodId,
  MadhabId,
  ObligatoryPrayerKey,
} from './noor';

export const QALB_WIDGET_SCHEMA_VERSION = 1 as const;
export const QALB_IOS_APP_GROUP = 'group.com.qalb.companion.shared' as const;
export const QALB_IOS_WIDGET_KIND = 'QalbPrayerTimesWidget' as const;
export const QALB_ANDROID_PREFS_NAME = 'qalb_prayer_widget_prefs' as const;
export const QALB_SHARED_STORAGE_KEY = 'qalb_prayer_widget_payload_v1' as const;

export type WidgetPrayerKey = ObligatoryPrayerKey | 'sunrise';

export interface WidgetPrayerEntry {
  key: WidgetPrayerKey;
  name: string;
  nameArabic: string;
  nameBengali: string;
  /** Timezone-aware ISO-8601 timestamp (e.g. 2026-12-13T05:14:00+06:00). */
  timeIso: string;
  /** Epoch milliseconds for zero-ambiguity native sorting/countdowns. */
  epochMs: number;
  formattedTime: string;
  isNext: boolean;
}

export interface WidgetHijriDate {
  day: number;
  month: number;
  year: number;
  monthName: string;
  monthNameArabic: string;
  monthNameBengali: string;
  formatted: string;
  formattedArabic: string;
  formattedBengali: string;
}

export interface WidgetNextPrayer {
  key: ObligatoryPrayerKey;
  name: string;
  nameArabic: string;
  nameBengali: string;
  timeIso: string;
  epochMs: number;
  formattedTime: string;
  isTomorrow: boolean;
}

export interface WidgetTimelineDay {
  gregorianDate: string; // YYYY-MM-DD in location timezone
  gregorianDateFormatted: string;
  hijriDate: WidgetHijriDate;
  prayers: {
    fajr: WidgetPrayerEntry;
    sunrise: WidgetPrayerEntry;
    dhuhr: WidgetPrayerEntry;
    asr: WidgetPrayerEntry;
    maghrib: WidgetPrayerEntry;
    isha: WidgetPrayerEntry;
  };
}

export interface WidgetDeepLinks {
  home: string;
  prayerTimes: string;
  webHome: string;
  webPrayerTimes: string;
}

export interface QalbPrayerWidgetPayload {
  schemaVersion: typeof QALB_WIDGET_SCHEMA_VERSION;
  locationName: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  gregorianDate: string;
  gregorianDateFormatted: string;
  hijriDate: WidgetHijriDate;
  prayers: {
    fajr: WidgetPrayerEntry;
    sunrise: WidgetPrayerEntry;
    dhuhr: WidgetPrayerEntry;
    asr: WidgetPrayerEntry;
    maghrib: WidgetPrayerEntry;
    isha: WidgetPrayerEntry;
  };
  nextPrayer: WidgetNextPrayer;
  currentPrayerStatus: string;
  calculationMethod: CalculationMethodId;
  calculationMethodLabel: string;
  calculationMethodShortLabel: string;
  madhab: MadhabId;
  hijriAdjustment: -1 | 0 | 1;
  language: AppLanguage;
  theme: 'light' | 'dark';
  lastUpdatedAt: string;
  deepLinks: WidgetDeepLinks;
  /** Precomputed multi-day schedule from QALB's Adhan engine for offline & midnight rollover. */
  timelineDays: WidgetTimelineDay[];
}

export interface WidgetResolvedInstantState {
  gregorianDate: string;
  gregorianDateFormatted: string;
  hijriDate: WidgetHijriDate;
  prayers: WidgetTimelineDay['prayers'];
  nextPrayer: WidgetNextPrayer;
  remainingMs: number;
  isStaleOfflineFallback: boolean;
}

export interface NativeWidgetSyncResult {
  synced: boolean;
  platform: 'ios' | 'android' | 'web';
  syncedAt: string;
  reason?: string;
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createDefaultAdhanSettings } from '../src/data/adhanCatalog.ts';
import { getHijriDateForDateKey } from '../src/data/islamicEvents.ts';
import { parseQalbDeepLink } from '../src/services/nativeWidgetBridge.ts';
import type { UserPreferences } from '../src/types/noor.ts';
import {
  QALB_IOS_APP_GROUP,
  QALB_IOS_WIDGET_KIND,
  QALB_SHARED_STORAGE_KEY,
} from '../src/types/prayerWidget.ts';
import { calculatePrayerTimesOffline } from '../src/utils/offlinePrayers.ts';
import {
  buildPrayerWidgetPayload,
  formatIso8601WithTimezone,
  getWidgetPayloadFingerprint,
  resolveWidgetStateAtInstant,
} from '../src/utils/prayerWidgetContract.ts';
import { calculatePrayerTimes } from './prayers.ts';

function makeBasePreferences(overrides: Partial<UserPreferences> = {}): UserPreferences {
  return {
    language: 'en',
    theme: 'dark',
    appTheme: 'classic',
    location: {
      city: 'Dhaka',
      country: 'Bangladesh',
      countryCode: 'BD',
      latitude: 23.8103,
      longitude: 90.4125,
      timezone: 'Asia/Dhaka',
      source: 'preset',
    },
    locationAutoMode: false,
    calculationMethod: 'Karachi',
    calculationMethodAutoMode: false,
    madhab: 'Hanafi',
    madhabAutoMode: false,
    notifications: {
      fajr: true,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
      islamicEvents: true,
      adhanAudio: 'chime',
    },
    adhanSettings: createDefaultAdhanSettings(),
    quranShowArabic: true,
    quranShowBengali: true,
    quranShowEnglish: true,
    quranShowBengaliTranslit: false,
    quranShowEnglishTranslit: false,
    quranArabicSize: 'md',
    quranBengaliSize: 'md',
    quranEnglishSize: 'md',
    quranTranslitSize: 'md',
    quranLayout: 'comfortable',
    hijriAdjustment: 0,
    ...overrides,
  };
}

function runWidgetContractTests() {
  console.log('Running QALB Cross-Platform Widget Contract & Sync Tests...');

  // 1. Exact parity between QALB Adhan engine and Widget Payload
  const baseDate = new Date('2026-12-13T04:00:00.000Z'); // 10:00 AM Dhaka (+06:00)
  const prefsDhaka = makeBasePreferences();
  const serverSchedule = calculatePrayerTimes({
    location: prefsDhaka.location,
    method: prefsDhaka.calculationMethod,
    madhab: prefsDhaka.madhab,
    date: baseDate,
  });
  const clientSchedule = calculatePrayerTimesOffline({
    location: prefsDhaka.location,
    method: prefsDhaka.calculationMethod,
    madhab: prefsDhaka.madhab,
    date: baseDate,
  });
  const payload = buildPrayerWidgetPayload({
    preferences: prefsDhaka,
    currentPrayerTimes: clientSchedule,
    now: baseDate,
  });

  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.timezone, 'Asia/Dhaka');
  assert.equal(payload.locationName, 'Dhaka, Bangladesh');
  assert.equal(payload.gregorianDate, serverSchedule.locationDate);
  assert.equal(payload.prayers.fajr.formattedTime, serverSchedule.prayers[0].formattedTime);
  assert.equal(payload.prayers.sunrise.formattedTime, serverSchedule.sunrise.formattedTime);
  assert.equal(payload.prayers.dhuhr.formattedTime, serverSchedule.prayers[1].formattedTime);
  assert.equal(payload.prayers.asr.formattedTime, serverSchedule.prayers[2].formattedTime);
  assert.equal(payload.prayers.maghrib.formattedTime, serverSchedule.prayers[3].formattedTime);
  assert.equal(payload.prayers.isha.formattedTime, serverSchedule.prayers[4].formattedTime);
  assert.equal(payload.nextPrayer.key, serverSchedule.nextPrayer.key);

  // 2. Timezone-aware ISO-8601 format (whole seconds + offset, Swift & Java compatible)
  assert.match(payload.prayers.fajr.timeIso, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+06:00$/);
  assert.match(payload.lastUpdatedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+06:00$/);
  const londonWinterIso = formatIso8601WithTimezone(
    new Date('2026-01-15T12:00:00Z'),
    'Europe/London'
  );
  const londonSummerIso = formatIso8601WithTimezone(
    new Date('2026-07-15T12:00:00Z'),
    'Europe/London'
  );
  assert.equal(londonWinterIso, '2026-01-15T12:00:00Z');
  assert.equal(londonSummerIso, '2026-07-15T13:00:00+01:00');
  console.log('  ✓ Engine parity & DST/timezone-aware ISO-8601 serialization passed');

  // 3. Prayer transitions & midnight rollover
  assert.equal(payload.timelineDays.length, 7);
  const beforeFajr = new Date(payload.prayers.fajr.epochMs - 10 * 60_000);
  const atPreFajr = resolveWidgetStateAtInstant(payload, beforeFajr);
  assert.equal(atPreFajr.nextPrayer.key, 'fajr');
  assert.equal(atPreFajr.nextPrayer.isTomorrow, false);
  assert.equal(atPreFajr.remainingMs, 10 * 60_000);

  const afterMaghrib = new Date(payload.prayers.maghrib.epochMs + 60_000);
  const atMaghrib = resolveWidgetStateAtInstant(payload, afterMaghrib);
  assert.equal(atMaghrib.nextPrayer.key, 'isha');
  assert.equal(atMaghrib.prayers.isha.isNext, true);

  // After Isha (same Gregorian day before midnight): must roll next prayer to tomorrow's Fajr
  const afterIshaBeforeMidnight = new Date(payload.prayers.isha.epochMs + 15 * 60_000);
  const atNight = resolveWidgetStateAtInstant(payload, afterIshaBeforeMidnight);
  assert.equal(atNight.nextPrayer.key, 'fajr');
  assert.equal(atNight.nextPrayer.isTomorrow, true);
  assert.equal(atNight.gregorianDate, payload.gregorianDate);
  assert.equal(atNight.prayers.fajr.isNext, false);

  // Across midnight (+1 day in Asia/Dhaka): active day switches to day 1 (new Gregorian & Hijri dates!)
  const nextDayNoonDhaka = new Date(baseDate.getTime() + 24 * 3600 * 1000 - 4 * 3600 * 1000);
  const afterMidnight = resolveWidgetStateAtInstant(payload, nextDayNoonDhaka);
  assert.equal(afterMidnight.gregorianDate, payload.timelineDays[1].gregorianDate);
  assert.equal(afterMidnight.hijriDate.formatted, payload.timelineDays[1].hijriDate.formatted);
  assert.equal(afterMidnight.isStaleOfflineFallback, false);
  console.log('  ✓ Prayer transitions, post-Isha rollover, and midnight date advancement passed');

  // 4. Offline multi-day horizon fallback (Day 4 OK, Day 10 marks graceful stale fallback)
  const day4 = resolveWidgetStateAtInstant(payload, new Date(baseDate.getTime() + 3 * 86_400_000));
  assert.equal(day4.isStaleOfflineFallback, false);
  const day10 = resolveWidgetStateAtInstant(payload, new Date(baseDate.getTime() + 10 * 86_400_000));
  assert.equal(day10.isStaleOfflineFallback, true);
  assert.ok(day10.nextPrayer.epochMs > 0);
  console.log('  ✓ Multi-day offline fallback passed');

  // 5. Location, Timezone, Calculation Method, Madhab & Hijri Adjustment propagation
  const prefsNy = makeBasePreferences({
    location: {
      city: 'New York',
      country: 'United States',
      countryCode: 'US',
      latitude: 40.7128,
      longitude: -74.006,
      timezone: 'America/New_York',
      source: 'preset',
    },
    calculationMethod: 'NorthAmerica',
    madhab: 'Shafi',
  });
  const nyPayload = buildPrayerWidgetPayload({ preferences: prefsNy, now: baseDate });
  assert.equal(nyPayload.timezone, 'America/New_York');
  assert.match(nyPayload.prayers.fajr.timeIso, /-05:00$/);
  assert.notEqual(
    getWidgetPayloadFingerprint(payload),
    getWidgetPayloadFingerprint(nyPayload)
  );

  // Madhab switch changes Asr time on exact same date & location
  const prefsShafiDhaka = makeBasePreferences({ madhab: 'Shafi' });
  const shafiDhakaPayload = buildPrayerWidgetPayload({
    preferences: prefsShafiDhaka,
    now: baseDate,
  });
  assert.notEqual(
    shafiDhakaPayload.prayers.asr.timeIso,
    payload.prayers.asr.timeIso
  );

  // Hijri adjustment shifts Hijri date without altering Gregorian date
  const prefsHijriMinus = makeBasePreferences({ hijriAdjustment: -1 });
  const hijriMinusPayload = buildPrayerWidgetPayload({
    preferences: prefsHijriMinus,
    now: baseDate,
  });
  assert.equal(hijriMinusPayload.gregorianDate, payload.gregorianDate);
  assert.equal(
    hijriMinusPayload.hijriDate.formatted,
    getHijriDateForDateKey(payload.gregorianDate, -1).formatted
  );
  assert.notEqual(
    getWidgetPayloadFingerprint(payload),
    getWidgetPayloadFingerprint(hijriMinusPayload)
  );
  console.log('  ✓ Location, timezone, calculation method, madhab & Hijri adjustment sync passed');

  // 6. Deep Link Parsing
  assert.deepEqual(parseQalbDeepLink('qalb://home'), { tab: 'home' });
  assert.deepEqual(parseQalbDeepLink('qalb://prayer-times'), {
    tab: 'tools',
    tool: 'prayer-times',
  });
  assert.deepEqual(parseQalbDeepLink('/?tab=tools&tool=prayer-times'), {
    tab: 'tools',
    tool: 'prayer-times',
  });
  assert.deepEqual(parseQalbDeepLink('qalb://qibla'), {
    tab: 'tools',
    tool: 'qibla',
  });
  console.log('  ✓ Deep link routing verification passed');

  // 7. Native Project Files, Shared Identifiers & Consistency Audit
  const root = process.cwd();
  const requiredNativeFiles = [
    'capacitor.config.ts',
    'docs/NATIVE_WIDGETS_SETUP.md',
    'ios/App/App/AppDelegate.swift',
    'ios/App/App/App.entitlements',
    'ios/App/App/Info.plist',
    'ios/App/App/QalbWidgetBridgePlugin.swift',
    'ios/App/QalbWidgetExtension/Info.plist',
    'ios/App/QalbWidgetExtension/QalbWidgetExtension.entitlements',
    'ios/App/QalbWidgetExtension/QalbWidgetModels.swift',
    'ios/App/QalbWidgetExtension/QalbPrayerTimelineProvider.swift',
    'ios/App/QalbWidgetExtension/QalbPrayerTimesWidget.swift',
    'ios/App/project.yml',
    'ios/App/Podfile',
    'android/build.gradle',
    'android/settings.gradle',
    'android/app/build.gradle',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/qalb/companion/MainActivity.kt',
    'android/app/src/main/java/com/qalb/companion/widget/QalbPrayerModels.kt',
    'android/app/src/main/java/com/qalb/companion/widget/QalbWidgetBridgePlugin.kt',
    'android/app/src/main/java/com/qalb/companion/widget/QalbWidgetRefreshWorker.kt',
    'android/app/src/main/java/com/qalb/companion/widget/QalbPrayerGlanceWidget.kt',
    'android/app/src/main/java/com/qalb/companion/widget/QalbWidgetReceivers.kt',
    'android/app/src/main/res/xml/qalb_prayer_widget_small.xml',
    'android/app/src/main/res/xml/qalb_prayer_widget_medium.xml',
    'android/app/src/main/res/xml/qalb_prayer_widget_large.xml',
    'android/app/src/main/res/layout/qalb_widget_loading.xml',
    'android/app/src/main/res/layout/qalb_chronometer_countdown.xml',
  ];

  for (const rel of requiredNativeFiles) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing native file: ${rel}`);
  }

  const appEnt = fs.readFileSync(path.join(root, 'ios/App/App/App.entitlements'), 'utf8');
  const extEnt = fs.readFileSync(
    path.join(root, 'ios/App/QalbWidgetExtension/QalbWidgetExtension.entitlements'),
    'utf8'
  );
  const iosBridge = fs.readFileSync(
    path.join(root, 'ios/App/App/QalbWidgetBridgePlugin.swift'),
    'utf8'
  );
  const iosModels = fs.readFileSync(
    path.join(root, 'ios/App/QalbWidgetExtension/QalbWidgetModels.swift'),
    'utf8'
  );
  const androidManifest = fs.readFileSync(
    path.join(root, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  const androidModels = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/qalb/companion/widget/QalbPrayerModels.kt'),
    'utf8'
  );

  assert.ok(appEnt.includes(QALB_IOS_APP_GROUP), 'iOS App entitlements missing App Group');
  assert.ok(extEnt.includes(QALB_IOS_APP_GROUP), 'iOS Widget entitlements missing App Group');
  assert.ok(iosBridge.includes(QALB_IOS_APP_GROUP), 'iOS Bridge missing App Group');
  assert.ok(iosBridge.includes(QALB_IOS_WIDGET_KIND), 'iOS Bridge missing Widget kind');
  assert.ok(iosModels.includes(QALB_SHARED_STORAGE_KEY), 'iOS Models missing shared key');
  assert.ok(androidManifest.includes('android:scheme="qalb"'), 'AndroidManifest missing qalb:// scheme');
  assert.ok(androidModels.includes(QALB_SHARED_STORAGE_KEY), 'Android Models missing shared key');
  console.log('  ✓ Native project targets, App Group entitlements & deep link identifiers verified');

  console.log('\n✅ ALL QALB NATIVE WIDGET CONTRACT & ARCHITECTURE TESTS PASSED!');
}

runWidgetContractTests();

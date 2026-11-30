import assert from 'node:assert/strict';
import {
  calculatePrayerTimes,
  calculateQiblaBearing,
  validateCoordinates,
} from './prayers.ts';
import { PRESET_LOCATIONS } from '../src/data/islamicEvents.ts';
import type { CalculationMethodId } from '../src/types/noor.ts';

const ALL_METHODS: CalculationMethodId[] = [
  'MuslimWorldLeague',
  'NorthAmerica',
  'Egyptian',
  'UmmAlQura',
  'Karachi',
  'Dubai',
  'Singapore',
  'Tehran',
  'Turkey',
  'MoonsightingCommittee',
  'Kuwait',
  'Qatar',
];

function getPreset(city: string) {
  const loc = PRESET_LOCATIONS.find((l) => l.city === city);
  assert.ok(loc, `Preset location ${city} must exist`);
  return loc;
}

async function run() {
  console.log('=== PHASE 4 AUTOMATED VERIFICATION SUITE ===\n');

  // 1. Coordinate Validation Tests
  console.log('1. Coordinate Validation Tests...');
  assert.throws(() =>
    validateCoordinates({ city: 'Bad', country: 'X', latitude: 95, longitude: 10 })
  );
  assert.throws(() =>
    validateCoordinates({ city: 'Bad', country: 'X', latitude: 10, longitude: 185 })
  );
  assert.throws(() =>
    validateCoordinates({ city: 'Bad', country: 'X', latitude: Number.NaN, longitude: 90 })
  );
  assert.throws(
    () => validateCoordinates({ city: 'Swapped', country: 'X', latitude: 90.4125, longitude: 23.8103 }),
    /swapped/i
  );
  console.log('   PASS: Invalid & swapped coordinates rejected.');

  // 2. Multi-Region, High-Latitude, DST & Southern Hemisphere Prayer Times
  console.log('2. Multi-Region, DST, High-Latitude & Timezone Rollover Tests...');
  const dhaka = getPreset('Dhaka');
  const makkah = getPreset('Makkah');
  const london = getPreset('London');
  const ny = getPreset('New York');
  const sydney = getPreset('Sydney');

  // Fixed UTC instant: 2026-06-15T02:30:00Z -> June 14 22:30 EDT in New York, June 15 08:30 in Dhaka
  const juneNightUtc = new Date('2026-06-15T02:30:00.000Z');
  const nyRes = calculatePrayerTimes({
    location: ny,
    method: 'NorthAmerica',
    madhab: 'Shafi',
    date: juneNightUtc,
  });
  assert.equal(nyRes.timezone, 'America/New_York');
  assert.equal(nyRes.locationDate, '2026-06-14', 'NY should resolve to June 14 while UTC is June 15');
  assert.equal(nyRes.prayers.length, 5, 'prayers[] must contain strictly 5 obligatory prayers');
  assert.ok(!nyRes.prayers.some((p) => p.key === 'sunrise'), 'Sunrise must NOT be inside prayers[]');
  assert.equal(nyRes.sunrise.key, 'sunrise');

  // London Winter (GMT) vs Summer (BST) DST check
  const londonWinter = calculatePrayerTimes({
    location: london,
    method: 'MuslimWorldLeague',
    madhab: 'Shafi',
    date: new Date('2026-01-15T12:00:00.000Z'),
  });
  const londonSummer = calculatePrayerTimes({
    location: london,
    method: 'MuslimWorldLeague',
    madhab: 'Shafi',
    date: new Date('2026-07-15T12:00:00.000Z'),
  });
  assert.equal(londonWinter.highLatitudeRule, 'seventhofthenight');
  assert.equal(londonSummer.highLatitudeRule, 'seventhofthenight');
  assert.notEqual(
    londonWinter.prayers.find((p) => p.key === 'dhuhr')?.formattedTime,
    londonSummer.prayers.find((p) => p.key === 'dhuhr')?.formattedTime,
    'London Dhuhr local clock must shift ~1h across GMT/BST DST'
  );

  // Sydney Southern Hemisphere check
  const sydneyRes = calculatePrayerTimes({
    location: sydney,
    method: 'MuslimWorldLeague',
    madhab: 'Shafi',
    date: new Date('2026-06-15T02:00:00.000Z'), // 12:00 PM AEST in Sydney
  });
  assert.equal(sydneyRes.timezone, 'Australia/Sydney');
  assert.equal(sydneyRes.locationDate, '2026-06-15');
  // Ensure chronological order Fajr < Sunrise < Dhuhr < Asr < Maghrib < Isha
  const sydneyTimes = [
    sydneyRes.prayers[0],
    sydneyRes.sunrise,
    sydneyRes.prayers[1],
    sydneyRes.prayers[2],
    sydneyRes.prayers[3],
    sydneyRes.prayers[4],
  ].map((e) => new Date(e.timeIso).getTime());
  for (let i = 1; i < sydneyTimes.length; i++) {
    assert.ok(sydneyTimes[i] > sydneyTimes[i - 1], `Sydney prayer sequence index ${i} must be strictly increasing`);
  }

  // Reproducibility check
  const dhakaA = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date('2026-03-10T06:00:00.000Z'),
  });
  const dhakaB = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date('2026-03-10T06:00:00.000Z'),
  });
  assert.deepEqual(dhakaA, dhakaB, 'Same inputs must produce identical prayer schedule');
  console.log('   PASS: Dhaka, Makkah, London (DST + high-lat), NY rollover, Sydney, reproducibility verified.');

  // 3. All 12 Calculation Methods + Standard vs Hanafi Asr
  console.log('3. Calculation Methods (12) & Asr Shadow Convention Tests...');
  const fajrByMethod = new Set<string>();
  const ishaByMethod = new Set<string>();
  for (const method of ALL_METHODS) {
    const res = calculatePrayerTimes({
      location: makkah,
      method,
      madhab: 'Shafi',
      date: new Date('2026-03-10T09:00:00.000Z'),
    });
    assert.equal(res.prayers.length, 5);
    fajrByMethod.add(res.prayers[0].formattedTime);
    ishaByMethod.add(res.prayers[4].formattedTime);
  }
  assert.ok(fajrByMethod.size >= 3, 'Methods should produce distinct Fajr timings');
  assert.ok(ishaByMethod.size >= 3, 'Methods should produce distinct Isha timings');

  const shafiDhaka = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Shafi',
    date: new Date('2026-03-10T06:00:00.000Z'),
  });
  const hanafiDhaka = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date('2026-03-10T06:00:00.000Z'),
  });
  assert.equal(shafiDhaka.prayers[1].timeIso, hanafiDhaka.prayers[1].timeIso, 'Dhuhr must not change between Standard and Hanafi Asr');
  assert.equal(shafiDhaka.prayers[3].timeIso, hanafiDhaka.prayers[3].timeIso, 'Maghrib must not change between Standard and Hanafi Asr');
  assert.ok(
    new Date(hanafiDhaka.prayers[2].timeIso).getTime() > new Date(shafiDhaka.prayers[2].timeIso).getTime(),
    'Hanafi Asr must be later than Standard (1x) Asr'
  );
  console.log('   PASS: All 12 methods & Standard vs Hanafi Asr verified.');

  // 4. Countdown & Next-Prayer Transition Tests (including Fajr->Sunrise->Dhuhr and post-Isha rollover)
  console.log('4. Prayer Transition & Midnight/Post-Isha Rollover Tests...');
  const daySchedule = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date('2026-03-10T00:00:00.000+06:00'),
  });
  const fajrMs = new Date(daySchedule.prayers[0].timeIso).getTime();
  const sunriseMs = new Date(daySchedule.sunrise.timeIso).getTime();
  const ishaMs = new Date(daySchedule.prayers[4].timeIso).getTime();

  // Between Fajr and Sunrise -> nextPrayer must be Dhuhr (never Sunrise!)
  const midFajr = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date(fajrMs + (sunriseMs - fajrMs) / 2),
  });
  assert.equal(midFajr.nextPrayer.key, 'dhuhr', 'Between Fajr and Sunrise, nextPrayer must be Dhuhr (not Sunrise)');
  assert.match(midFajr.currentPrayerStatus, /Fajr window active.*Sunrise/i);

  // 2 minutes after Isha -> must roll over to tomorrow's Fajr
  const afterIsha = calculatePrayerTimes({
    location: dhaka,
    method: 'Karachi',
    madhab: 'Hanafi',
    date: new Date(ishaMs + 120_000),
  });
  assert.equal(afterIsha.nextPrayer.key, 'fajr', 'After Isha, nextPrayer must roll over to tomorrow Fajr');
  assert.ok(
    new Date(afterIsha.nextPrayer.timeIso).getTime() > ishaMs + 120_000,
    'Tomorrow Fajr ISO timestamp must be strictly in the future'
  );
  console.log('   PASS: Fajr->Sunrise->Dhuhr and Post-Isha->Tomorrow Fajr transitions verified.');

  // 5. Qibla Great-Circle Bearing Verification
  console.log('5. Qibla Great-Circle Bearing Tests...');
  const qDhaka = calculateQiblaBearing(dhaka.latitude, dhaka.longitude);
  const qLondon = calculateQiblaBearing(london.latitude, london.longitude);
  const qNy = calculateQiblaBearing(ny.latitude, ny.longitude);
  const qSydney = calculateQiblaBearing(sydney.latitude, sydney.longitude);
  const qTokyo = calculateQiblaBearing(35.6762, 139.6503);

  assert.ok(qDhaka >= 276 && qDhaka <= 279, `Dhaka Qibla expected ~277.5°, got ${qDhaka}`);
  assert.ok(qLondon >= 118 && qLondon <= 120, `London Qibla expected ~119°, got ${qLondon}`);
  assert.ok(qNy >= 57 && qNy <= 60, `New York Qibla expected ~58.5°, got ${qNy}`);
  assert.ok(qSydney >= 276 && qSydney <= 279, `Sydney Qibla expected ~277.5°, got ${qSydney}`);
  assert.ok(qTokyo >= 292 && qTokyo <= 295, `Tokyo Qibla expected ~293°, got ${qTokyo}`);
  console.log(`   PASS: Bearings verified (Dhaka ${qDhaka}°, London ${qLondon}°, NY ${qNy}°, Sydney ${qSydney}°, Tokyo ${qTokyo}°).`);

  // 6. Live HTTP API Integration Tests (against running Express server on port 3000)
  console.log('6. Live Express API & SQLite Persistence Tests...');
  const baseUrl = 'http://localhost:3000';

  // POST /api/prayers valid & invalid
  const validApiRes = await fetch(`${baseUrl}/api/prayers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      location: london,
      method: 'MuslimWorldLeague',
      madhab: 'Shafi',
      dateIso: '2026-07-15T12:00:00.000Z',
    }),
  });
  assert.equal(validApiRes.status, 200);
  const validJson = await validApiRes.json();
  assert.equal(validJson.prayers.length, 5);
  assert.equal(validJson.timezone, 'Europe/London');

  const invalidApiRes = await fetch(`${baseUrl}/api/prayers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      location: { city: 'Invalid', country: 'X', latitude: 95, longitude: 10 },
      method: 'MuslimWorldLeague',
      madhab: 'Shafi',
    }),
  });
  assert.equal(invalidApiRes.status, 400);

  // Salah Tracker persistence & unmark on future test dates (2099-01-01, 2099-01-02)
  const badDateRes = await fetch(`${baseUrl}/api/prayer-logs`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dateKey: 'not-a-date', fajr: true }),
  });
  assert.equal(badDateRes.status, 400);

  const markRes = await fetch(`${baseUrl}/api/prayer-logs`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateKey: '2099-01-01',
      fajr: true,
      dhuhr: true,
      asr: false,
      maghrib: false,
      isha: true,
    }),
  });
  assert.equal(markRes.status, 200);
  const afterMark = await markRes.json();
  assert.equal(afterMark['2099-01-01']?.fajr, true);
  assert.equal(afterMark['2099-01-01']?.isha, true);

  // Unmark fajr and verify persistence across GET /api/state
  const unmarkRes = await fetch(`${baseUrl}/api/prayer-logs`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateKey: '2099-01-01',
      fajr: false,
      dhuhr: true,
      asr: false,
      maghrib: false,
      isha: true,
    }),
  });
  assert.equal(unmarkRes.status, 200);

  const stateRes = await fetch(`${baseUrl}/api/state`);
  assert.equal(stateRes.status, 200);
  const stateJson = await stateRes.json();
  assert.equal(stateJson.prayerLogs['2099-01-01']?.fajr, false, 'Unmark must persist in SQLite');
  assert.equal(stateJson.prayerLogs['2099-01-01']?.dhuhr, true);

  // Preferences persistence round-trip & clean restore
  const origPrefs = stateJson.preferences;
  const savePrefRes = await fetch(`${baseUrl}/api/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...origPrefs,
      calculationMethod: 'Kuwait',
      madhab: 'Shafi',
    }),
  });
  assert.equal(savePrefRes.status, 200);

  const stateAfterPref = await (await fetch(`${baseUrl}/api/state`)).json();
  assert.equal(stateAfterPref.preferences.calculationMethod, 'Kuwait');
  assert.equal(stateAfterPref.preferences.madhab, 'Shafi');

  // Restore original preferences
  await fetch(`${baseUrl}/api/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(origPrefs),
  });

  // Clean up synthetic 2099-01-01 test row from SQLite
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync('./data/noor.db');
  db.prepare('DELETE FROM prayer_logs WHERE date_key = ?').run('2099-01-01');
  db.close();

  console.log('   PASS: HTTP API validation, Salah log mark/unmark SQLite persistence, and preferences round-trip verified.');

  // 7. Browser Notification Scheduling, Deduplication & Cleanup Verification
  console.log('7. Notification Scheduling, Deduplication & Cleanup Tests...');
  const storageMap = new Map<string, string>();
  const firedNotifications: Array<{ title: string; body?: string }> = [];

  class MockNotification {
    static permission: NotificationPermission = 'granted';
    constructor(title: string, options?: NotificationOptions) {
      firedNotifications.push({ title, body: options?.body });
    }
  }

  (globalThis as unknown as { window: unknown }).window = {
    Notification: MockNotification,
  };
  (globalThis as unknown as { Notification: unknown }).Notification = MockNotification;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageMap.set(k, v);
    },
    removeItem: (k: string) => {
      storageMap.delete(k);
    },
    clear: () => storageMap.clear(),
    key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
    get length() {
      return storageMap.size;
    },
  };

  const { schedulePrayerNotifications } = await import('../src/services/prayerNotifications.ts');
  const soonIso = new Date(Date.now() + 40).toISOString();
  const laterIso = new Date(Date.now() + 5000).toISOString();
  const pastIso = new Date(Date.now() - 5000).toISOString();

  const mockSchedule = {
    ...dhakaA,
    prayers: [
      { ...dhakaA.prayers[0], key: 'fajr' as const, timeIso: pastIso },
      { ...dhakaA.prayers[1], key: 'dhuhr' as const, timeIso: soonIso },
      { ...dhakaA.prayers[2], key: 'asr' as const, timeIso: laterIso },
      { ...dhakaA.prayers[3], key: 'maghrib' as const, timeIso: laterIso },
      { ...dhakaA.prayers[4], key: 'isha' as const, timeIso: laterIso },
    ],
  };

  const baseNotifPrefs = {
    fajr: true,
    dhuhr: true,
    asr: false,
    maghrib: true,
    isha: true,
    islamicEvents: true,
    browserEnabled: false,
    adhanAudio: 'silent' as const,
  };

  const disabledRes = schedulePrayerNotifications(mockSchedule, baseNotifPrefs);
  assert.equal(disabledRes.scheduledCount, 0, 'Disabled browser alerts must schedule 0 timers');
  disabledRes.cleanup();

  const enabledRes = schedulePrayerNotifications(mockSchedule, {
    ...baseNotifPrefs,
    browserEnabled: true,
  });
  // fajr is in the past, asr is toggled off -> dhuhr, maghrib, isha = 3 scheduled
  assert.equal(enabledRes.scheduledCount, 3, 'Should schedule only future enabled obligatory prayers');

  // Wait for soonIso (dhuhr) to fire
  await new Promise((r) => setTimeout(r, 90));
  enabledRes.cleanup();
  assert.equal(firedNotifications.length, 1, 'Dhuhr alert should fire once');
  assert.match(firedNotifications[0].title, /Dhuhr/i);

  // Re-running scheduler for same locationDate/timeIso must dedupe dhuhr -> only 2 remaining (maghrib, isha)
  const dedupedRes = schedulePrayerNotifications(mockSchedule, {
    ...baseNotifPrefs,
    browserEnabled: true,
  });
  assert.equal(dedupedRes.scheduledCount, 2, 'Already-notified prayer must be deduplicated via localStorage');
  dedupedRes.cleanup();

  console.log('   PASS: Notification gating, cleanup, and localStorage deduplication verified.');

  // 8. Full Adhan Audio Assets, Controller, Settings Persistence & Scheduling Tests
  console.log('8. Full Adhan Audio Assets, Playback Controller & Per-Prayer Persistence Tests...');
  const { ADHAN_TRACKS, createDefaultAdhanSettings } = await import('../src/data/adhanCatalog.ts');

  // 8a. Verify all 3 local Adhan MP3 files are served over HTTP by Express+Vite
  for (const track of ADHAN_TRACKS) {
    const audioRes = await fetch(`${baseUrl}${track.url}`);
    assert.equal(audioRes.status, 200, `${track.url} must return HTTP 200`);
    const buf = await audioRes.arrayBuffer();
    assert.ok(buf.byteLength > 100_000, `${track.url} must return valid audio payload`);
  }

  // 8b. Mock HTMLAudioElement & verify AdhanAudioController lifecycle
  let createdAudioCount = 0;
  let nextPlayRejectName: string | null = null;
  let nextLoadErrorUrl: string | null = null;

  class MockAudioElement {
    src = '';
    preload = 'auto';
    volume = 1;
    muted = false;
    currentTime = 0;
    duration = 154;
    ended = false;
    paused = true;
    private listeners = new Map<string, Set<() => void>>();

    constructor() {
      createdAudioCount++;
    }
    addEventListener(ev: string, fn: () => void, opts?: { once?: boolean }) {
      const set = this.listeners.get(ev) ?? new Set();
      const wrapped = opts?.once
        ? () => {
            set.delete(fn);
            set.delete(wrapped);
            fn();
          }
        : fn;
      set.add(wrapped);
      this.listeners.set(ev, set);
    }
    removeEventListener(ev: string, fn: () => void) {
      this.listeners.get(ev)?.delete(fn);
    }
    private emit(ev: string) {
      for (const fn of Array.from(this.listeners.get(ev) ?? [])) fn();
    }
    removeAttribute(attr: string) {
      if (attr === 'src') this.src = '';
    }
    load() {
      // reset mock
    }
    pause() {
      this.paused = true;
      this.emit('pause');
    }
    async play() {
      if (nextLoadErrorUrl && this.src.includes(nextLoadErrorUrl)) {
        nextLoadErrorUrl = null;
        this.emit('error');
        throw new Error('Failed to load audio');
      }
      if (nextPlayRejectName) {
        const name = nextPlayRejectName;
        nextPlayRejectName = null;
        const err = new Error('Autoplay blocked');
        err.name = name;
        throw err;
      }
      this.paused = false;
      this.ended = false;
      this.emit('loadedmetadata');
      this.emit('play');
    }
  }

  (globalThis as unknown as { Audio: unknown }).Audio = MockAudioElement;
  const { adhanPlayer } = await import('../src/services/adhanPlayer.ts');
  const { resetNotificationDedupeForTests } = await import('../src/services/prayerNotifications.ts');

  // Play track 1 at 65% volume
  await adhanPlayer.playTrack({
    track: ADHAN_TRACKS[0],
    volume: 65,
    muted: false,
    contextLabel: 'Fajr Adhan · 5:12 AM',
    kind: 'prayer',
    fallbackTrack: ADHAN_TRACKS[0],
  });
  assert.equal(createdAudioCount, 1, 'Controller must use a single Audio instance');
  assert.equal(adhanPlayer.getState().status, 'playing');
  assert.equal(adhanPlayer.getState().volume, 65);

  // Volume & Mute updates
  adhanPlayer.setVolume(40);
  adhanPlayer.setMuted(true);
  assert.equal(adhanPlayer.getState().volume, 40);
  assert.equal(adhanPlayer.getState().muted, true);

  // Pause & Resume
  adhanPlayer.pause();
  assert.equal(adhanPlayer.getState().status, 'paused');
  await adhanPlayer.resume();
  assert.equal(adhanPlayer.getState().status, 'playing');

  // Switching tracks stops previous and reuses same single Audio instance
  await adhanPlayer.playTrack({
    track: ADHAN_TRACKS[1],
    volume: 75,
    muted: false,
    contextLabel: 'Preview',
    kind: 'preview',
    fallbackTrack: ADHAN_TRACKS[0],
  });
  assert.equal(createdAudioCount, 1, 'Switching tracks must NOT leak/create duplicate Audio instances');
  assert.equal(adhanPlayer.getState().activeTrack?.id, ADHAN_TRACKS[1].id);

  // Stop cleans up cleanly
  adhanPlayer.stop();
  assert.equal(adhanPlayer.getState().status, 'idle');
  assert.equal(adhanPlayer.getState().activeTrack, null);

  // Autoplay block & manual recovery
  nextPlayRejectName = 'NotAllowedError';
  await adhanPlayer.playTrack({
    track: ADHAN_TRACKS[0],
    volume: 80,
    muted: false,
    contextLabel: 'Dhuhr Adhan',
    kind: 'prayer',
  });
  assert.equal(adhanPlayer.getState().status, 'autoplay_blocked');
  await adhanPlayer.retryBlockedPlayback();
  assert.equal(adhanPlayer.getState().status, 'playing');
  adhanPlayer.stop();

  // Error fallback recovery from secondary track -> primary track
  nextLoadErrorUrl = ADHAN_TRACKS[2].url;
  await adhanPlayer.playTrack({
    track: ADHAN_TRACKS[2],
    volume: 80,
    muted: false,
    contextLabel: 'Asr Adhan',
    kind: 'prayer',
    fallbackTrack: ADHAN_TRACKS[0],
  });
  assert.equal(adhanPlayer.getState().status, 'playing');
  assert.equal(adhanPlayer.getState().activeTrack?.id, ADHAN_TRACKS[0].id);
  assert.equal(adhanPlayer.getState().usedFallback, true);
  adhanPlayer.stop();

  // 8c. Scheduler triggers full Adhan audio even when browser popup permission is off, and prevents duplicates
  resetNotificationDedupeForTests();
  const baseAdhan = createDefaultAdhanSettings();
  baseAdhan.playbackMode = 'full_adhan';
  baseAdhan.volume = 72;
  baseAdhan.perPrayer.fajr.adhanTrackId = ADHAN_TRACKS[1].id;
  baseAdhan.perPrayer.dhuhr.adhanEnabled = true;

  const fullAdhanSoonIso = new Date(Date.now() + 45).toISOString();
  const fullAdhanSchedule = {
    ...dhakaA,
    prayers: [
      { ...dhakaA.prayers[0], key: 'fajr' as const, timeIso: pastIso },
      { ...dhakaA.prayers[1], key: 'dhuhr' as const, timeIso: fullAdhanSoonIso },
      { ...dhakaA.prayers[2], key: 'asr' as const, timeIso: laterIso },
      { ...dhakaA.prayers[3], key: 'maghrib' as const, timeIso: laterIso },
      { ...dhakaA.prayers[4], key: 'isha' as const, timeIso: laterIso },
    ],
  };

  const adhanOnlyRes = schedulePrayerNotifications(
    fullAdhanSchedule,
    { ...baseNotifPrefs, browserEnabled: false },
    baseAdhan
  );
  assert.equal(adhanOnlyRes.scheduledAdhanCount, 4, 'Should schedule Dhuhr, Asr, Maghrib, Isha Adhans even when OS popups are paused');
  await new Promise((r) => setTimeout(r, 110));
  adhanOnlyRes.cleanup();
  assert.equal(adhanPlayer.getState().status, 'playing', 'Full Adhan audio must auto-start when prayer timer fires');
  assert.equal(adhanPlayer.getState().volume, 72);
  adhanPlayer.stop();

  // Re-scheduling same prayer must dedupe Dhuhr -> 3 remaining (Asr, Maghrib, Isha)
  const afterDedupeAdhan = schedulePrayerNotifications(
    fullAdhanSchedule,
    { ...baseNotifPrefs, browserEnabled: false },
    baseAdhan
  );
  assert.equal(afterDedupeAdhan.scheduledAdhanCount, 3, 'Triggered Dhuhr Adhan must not schedule twice');
  afterDedupeAdhan.cleanup();

  // 8d. Persist adhanSettings to SQLite via PUT /api/preferences & verify clamping + restore
  const adhanSaveRes = await fetch(`${baseUrl}/api/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...origPrefs,
      adhanSettings: {
        ...baseAdhan,
        volume: 150, // should clamp to 100 on server
        defaultTrackId: ADHAN_TRACKS[2].id,
      },
    }),
  });
  assert.equal(adhanSaveRes.status, 200);
  const reloadedState = await (await fetch(`${baseUrl}/api/state`)).json();
  assert.equal(reloadedState.preferences.adhanSettings.volume, 100);
  assert.equal(reloadedState.preferences.adhanSettings.defaultTrackId, ADHAN_TRACKS[2].id);
  assert.equal(reloadedState.preferences.adhanSettings.perPrayer.fajr.adhanTrackId, ADHAN_TRACKS[1].id);

  // Restore original preferences cleanly
  await fetch(`${baseUrl}/api/preferences`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(origPrefs),
  });

  console.log('   PASS: Local MP3 serving, single-instance player, volume/mute/stop/pause/resume, autoplay & error fallback, full-Adhan scheduling, and SQLite persistence verified.');
  console.log('\n=== ALL PHASE 4 AUTOMATED CHECKS PASSED ===');
}

run().catch((err) => {
  console.error('PHASE 4 TEST FAILED:', err);
  process.exit(1);
});

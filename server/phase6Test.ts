import assert from 'node:assert/strict';
import {
  getHijriDate,
  getHijriDateForDateKey,
  getHijriMonthCalendar,
  normalizeHijriAdjustment,
  stepHijriMonth,
} from '../src/data/islamicEvents';
import {
  mergeWithVerifiedTasbihPresets,
  VERIFIED_TASBIH_PRESETS,
} from '../src/data/tasbihPresets';
import {
  calculateLunarPhase,
  dateKeyToUtcNoon,
  shiftDateKey,
  type MoonPhaseKey,
} from '../src/utils/lunarPhase';
import {
  calculateZakat,
  createDefaultZakatInputs,
  roundCurrency,
  WEIGHT_UNIT_TO_GRAMS,
} from '../src/utils/zakatCalculator';

async function runUnitTests() {
  console.log('1. Testing Zakat Calculator math & safeguards...');
  const defaultInputs = createDefaultZakatInputs('BDT');
  const emptyRes = calculateZakat(defaultInputs);
  assert.equal(emptyRes.totalGrossAssets, 0);
  assert.equal(emptyRes.nisabCalculable, false);
  assert.equal(emptyRes.isEligible, false);
  assert.equal(emptyRes.zakatDue, 0);

  // Gold entered without manual price -> warning emitted & value 0 (never invented)
  const noPriceGold = calculateZakat({
    ...defaultInputs,
    personalCash: 250_000,
    goldWeight: 50,
    goldPurity: '22K',
  });
  assert.equal(noPriceGold.goldValue, 0);
  assert.equal(noPriceGold.isEligible, false);
  assert.ok(noPriceGold.validationWarnings.length >= 2);

  // Valid Silver Nisab & multi-asset calculation with deduction & 2.5% Zakat
  const fullCalc = calculateZakat({
    ...defaultInputs,
    nisabBasis: 'silver',
    nisabWeightStandard: 'classical_87_48', // 612.36g
    goldPricePerUnit: 12_000, // manual BDT per gram
    goldPriceUnit: 'gram',
    silverPricePerUnit: 180, // manual BDT per gram -> Nisab = 612.36 * 180 = 110224.8
    silverPriceUnit: 'gram',
    personalCash: 50_000,
    bankSavings: 300_000,
    goldWeight: 2,
    goldWeightUnit: 'vori',
    goldPurity: '22K',
    silverWeight: 100,
    silverWeightUnit: 'gram',
    silverPurity: '925',
    businessInventory: 120_000,
    tradeReceivables: 30_000,
    eligibleInvestments: 100_000,
    otherZakatableAssets: 5_000,
    shortTermDebtsDue: 55_000,
  });

  const expectedPureGold = Math.round(2 * WEIGHT_UNIT_TO_GRAMS.vori * (22 / 24) * 1000) / 1000;
  assert.equal(fullCalc.pureGoldGrams, expectedPureGold);
  assert.equal(fullCalc.pureSilverGrams, 92.5);
  assert.equal(fullCalc.nisabThreshold, roundCurrency(612.36 * 180));
  assert.equal(fullCalc.isEligible, true);
  assert.equal(
    fullCalc.zakatDue,
    roundCurrency(fullCalc.netZakatableWealth * 0.025)
  );

  // Deductions exceeding assets must clamp net wealth to 0
  const negativeNet = calculateZakat({
    ...defaultInputs,
    silverPricePerUnit: 180,
    personalCash: 10_000,
    shortTermDebtsDue: 90_000,
  });
  assert.equal(negativeNet.netZakatableWealth, 0);
  assert.equal(negativeNet.isEligible, false);
  assert.equal(negativeNet.zakatDue, 0);

  // Below Nisab -> 0 Zakat due
  const belowNisab = calculateZakat({
    ...defaultInputs,
    nisabBasis: 'gold',
    nisabWeightStandard: 'modern_85',
    goldPricePerUnit: 100,
    personalCash: 5_000, // Nisab = 8500
  });
  assert.equal(belowNisab.nisabThreshold, 8500);
  assert.equal(belowNisab.isEligible, false);
  assert.equal(belowNisab.zakatDue, 0);
  console.log('   ✓ Zakat math, unit conversions, purities & safeguards passed');

  console.log('2. Testing Tasbih presets & merge invariants...');
  assert.ok(VERIFIED_TASBIH_PRESETS.length >= 6);
  for (const p of VERIFIED_TASBIH_PRESETS) {
    assert.ok(p.source && p.reference, `Preset ${p.id} missing source/reference`);
    assert.equal(p.isPreset, true);
  }
  const merged = mergeWithVerifiedTasbihPresets([
    {
      id: 'subhanallah',
      label: 'Old',
      arabic: '',
      bengali: '',
      meaning: '',
      count: 14,
      target: 33,
      totalLifetime: 99,
    },
    {
      id: 'custom-dhikr-1',
      label: 'Ya Hayyu Ya Qayyum',
      arabic: 'يَا حَيُّ يَا قَيُّومُ',
      bengali: 'ইয়া হাইয়্যু ইয়া কাইয়্যুম',
      meaning: 'O Ever-Living, O Sustainer',
      count: 7,
      target: 50,
      totalLifetime: 57,
      isPreset: false,
    },
  ]);
  const sub = merged.find((i) => i.id === 'subhanallah');
  const cust = merged.find((i) => i.id === 'custom-dhikr-1');
  assert.equal(sub?.count, 14);
  assert.equal(sub?.totalLifetime, 99);
  assert.equal(cust?.isPreset, false);
  assert.equal(cust?.target, 50);
  console.log('   ✓ Tasbih presets & custom merge passed');

  console.log('3. Testing Hijri Calendar, Adjustment (-1/0/+1) & Month Navigation...');
  assert.equal(normalizeHijriAdjustment(-1), -1);
  assert.equal(normalizeHijriAdjustment(1), 1);
  assert.equal(normalizeHijriAdjustment(99 as unknown), 0);

  const testDate = new Date(Date.UTC(2026, 2, 20, 12, 0, 0)); // 2026-03-20
  const baseHijri = getHijriDate(testDate, 0, 'UTC');
  const minusOneHijri = getHijriDate(testDate, -1, 'UTC');
  const plusOneHijri = getHijriDate(testDate, 1, 'UTC');
  assert.equal(testDate.toISOString().slice(0, 10), '2026-03-20', 'Gregorian date must never mutate');
  assert.notEqual(
    `${minusOneHijri.year}-${minusOneHijri.month}-${minusOneHijri.day}`,
    `${plusOneHijri.year}-${plusOneHijri.month}-${plusOneHijri.day}`
  );
  assert.equal(baseHijri.adjustmentApplied, 0);
  assert.equal(minusOneHijri.adjustmentApplied, -1);
  assert.equal(plusOneHijri.adjustmentApplied, 1);

  const monthGrid = getHijriMonthCalendar(1447, 9, 0, 'UTC'); // Ramadan 1447
  assert.ok(monthGrid.days.length === 29 || monthGrid.days.length === 30);
  assert.equal(monthGrid.days[0].hijri.day, 1);
  assert.equal(monthGrid.days[0].hijri.month, 9);
  assert.ok(monthGrid.days[0].events.some((e) => e.id === 'ramadan-start'));

  const steppedForward = stepHijriMonth(1447, 12, 1);
  assert.deepEqual(steppedForward, { year: 1448, month: 1 });
  const steppedBack = stepHijriMonth(1448, 1, -1);
  assert.deepEqual(steppedBack, { year: 1447, month: 12 });

  const keyCheck = getHijriDateForDateKey('2026-12-01', 0);
  assert.equal(keyCheck.year, 1448);
  console.log('   ✓ Hijri calendar grid, adjustment & year boundaries passed');

  console.log('4. Testing Astronomical Lunar Phase calculations...');
  // Walk 32 consecutive days from 2026-02-17 (near New Moon) -> must observe all 8 phase categories
  const seenPhases = new Set<MoonPhaseKey>();
  for (let i = 0; i < 32; i++) {
    const dk = shiftDateKey('2026-02-17', i);
    const info = calculateLunarPhase(dateKeyToUtcNoon(dk));
    seenPhases.add(info.phaseKey);
    assert.ok(info.illuminationPct >= 0 && info.illuminationPct <= 100);
    assert.ok(info.lunarAgeDays >= 0 && info.lunarAgeDays < 29.6);
    const mag = Math.hypot(
      info.sunDirection.x,
      info.sunDirection.y,
      info.sunDirection.z
    );
    assert.ok(Math.abs(mag - 1) < 1e-6, 'sunDirection must be a unit vector');
  }
  assert.equal(
    seenPhases.size,
    8,
    `Expected all 8 lunar phase keys over 32 days, got ${Array.from(seenPhases).join(', ')}`
  );
  // Check 2026-02-17 annular eclipse / New Moon date & ~14.7 days later Full Moon (2026-03-03)
  const newMoon2026 = calculateLunarPhase(dateKeyToUtcNoon('2026-02-17'));
  const fullMoon2026 = calculateLunarPhase(dateKeyToUtcNoon('2026-03-03'));
  assert.ok(newMoon2026.illuminationPct < 3, `Expected near 0% on 2026-02-17, got ${newMoon2026.illuminationPct}`);
  assert.ok(fullMoon2026.illuminationPct > 97, `Expected near 100% on 2026-03-03, got ${fullMoon2026.illuminationPct}`);
  console.log('   ✓ All 8 Moon phases, illumination %, lunar age & unit sun vectors passed');
}

async function runApiPersistenceTests() {
  console.log('5. Testing Live Express + SQLite persistence endpoints (port 3000)...');
  const baseUrl = 'http://127.0.0.1:3000';
  const initialRes = await fetch(`${baseUrl}/api/state`);
  assert.equal(initialRes.status, 200);
  const initialState = (await initialRes.json()) as {
    preferences: Record<string, unknown>;
    tasbih: Array<Record<string, unknown>>;
  };

  const originalPrefs = initialState.preferences;
  const originalTasbih = initialState.tasbih;

  try {
    // Test hijriAdjustment persistence
    const prefUpdateRes = await fetch(`${baseUrl}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...originalPrefs,
        hijriAdjustment: -1,
      }),
    });
    assert.equal(prefUpdateRes.status, 200);
    const savedPrefs = (await prefUpdateRes.json()) as { hijriAdjustment?: number };
    assert.equal(savedPrefs.hijriAdjustment, -1);

    // Test invalid hijriAdjustment normalization (e.g., 9 -> 0)
    const prefInvalidRes = await fetch(`${baseUrl}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...originalPrefs,
        hijriAdjustment: 9,
      }),
    });
    assert.equal(prefInvalidRes.status, 200);
    const normalizedPrefs = (await prefInvalidRes.json()) as { hijriAdjustment?: number };
    assert.equal(normalizedPrefs.hijriAdjustment, 0);

    // Test Tasbih save + custom item + deduplication
    const testTasbihPayload = [
      ...originalTasbih,
      {
        id: 'phase6-test-custom',
        label: 'Phase 6 Test Dhikr',
        arabic: 'سُبْحَانَ اللَّهِ',
        meaning: 'Test dhikr',
        count: 5,
        target: 40,
        totalLifetime: 5,
        sessionsCompleted: 1,
        isPreset: false,
      },
      {
        id: 'phase6-test-custom',
        label: 'Duplicate Should Dedupe',
        arabic: 'سُبْحَانَ اللَّهِ',
        meaning: 'Dup',
        count: 99,
        target: 40,
        totalLifetime: 99,
        isPreset: false,
      },
    ];
    const tasbihRes = await fetch(`${baseUrl}/api/tasbih`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testTasbihPayload),
    });
    assert.equal(tasbihRes.status, 200);
    const savedTasbih = (await tasbihRes.json()) as Array<{ id: string; count: number }>;
    const customMatches = savedTasbih.filter((t) => t.id === 'phase6-test-custom');
    assert.equal(customMatches.length, 1, 'Duplicate tasbih IDs must be deduplicated');
    assert.equal(customMatches[0].count, 5);

    console.log('   ✓ Express/SQLite preferences (hijriAdjustment) & tasbih persistence passed');
  } finally {
    // Restore original DB state cleanly
    await fetch(`${baseUrl}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(originalPrefs),
    });
    await fetch(`${baseUrl}/api/tasbih`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(originalTasbih),
    });
  }
}

(async () => {
  await runUnitTests();
  await runApiPersistenceTests();
  console.log('\nALL PHASE 6 VERIFICATION CHECKS PASSED.');
})();

import 'dotenv/config';
import { DUA_CATEGORIES, VERIFIED_DUAS } from '../src/data/duas.ts';
import {
  HADITH_CATEGORIES,
  HADITH_COLLECTIONS,
  VERIFIED_HADITHS,
} from '../src/data/hadiths.ts';
import {
  normalizeArabicForSearch,
  validateDuaDataset,
  validateHadithDataset,
  validateSingleDua,
  validateSingleHadith,
} from '../src/data/libraryValidation.ts';
import {
  formatDuaShareText,
  formatHadithShareText,
  formatSavedItemShareText,
} from '../src/utils/shareUtils.ts';
import { validateAndGroundCitations } from './citationValidator.ts';
import { assembleRagContext, retrieveIslamicSources } from './ragEngine.ts';

interface TestRecord {
  id: string;
  section: string;
  status: 'PASS' | 'FAIL' | 'NOT TESTED';
  detail: string;
}

const results: TestRecord[] = [];

function record(id: string, section: string, ok: boolean, detail: string) {
  const status = ok ? 'PASS' : 'FAIL';
  results.push({ id, section, status, detail });
  console.log(`[${status}] ${id} (${section}): ${detail}`);
}

async function runDeterministicUnitTests() {
  // DUA-01: Dataset Integrity & Zero Empty Categories
  const duaReport = validateDuaDataset(VERIFIED_DUAS, DUA_CATEGORIES);
  record(
    'DUA-01',
    'Dua Dataset Validation',
    duaReport.valid && VERIFIED_DUAS.length >= 25 && DUA_CATEGORIES.length >= 15,
    `valid=${duaReport.valid}, count=${VERIFIED_DUAS.length}, categories=${DUA_CATEGORIES.length}, errors=${duaReport.errors.length}`
  );

  // DUA-02: Backward Compatibility of Existing 15 Dua IDs
  const legacyIds = [
    'dua-morning-1',
    'dua-morning-2',
    'dua-evening-1',
    'dua-evening-2',
    'dua-sleep-1',
    'dua-sleep-2',
    'dua-travel-1',
    'dua-protection-1',
    'dua-protection-2',
    'dua-family-1',
    'dua-family-2',
    'dua-prayer-1',
    'dua-prayer-2',
    'dua-daily-1',
    'dua-daily-2',
  ];
  const allLegacyPresent = legacyIds.every((id) => VERIFIED_DUAS.some((d) => d.id === id));
  record(
    'DUA-02',
    'Legacy Dua ID Preservation',
    allLegacyPresent,
    `legacyIdsPreserved=${allLegacyPresent}`
  );

  // DUA-03: Honest Bengali Transliteration Availability (Verified subset + Honest omitted subset)
  const withBnTranslit = VERIFIED_DUAS.filter((d) => Boolean(d.transliterationBengali)).length;
  const withoutBnTranslit = VERIFIED_DUAS.filter((d) => !d.transliterationBengali).length;
  record(
    'DUA-03',
    'Transliteration Honesty',
    withBnTranslit > 0 && withoutBnTranslit > 0,
    `verifiedBnTranslit=${withBnTranslit}, honestlyUnavailable=${withoutBnTranslit}`
  );

  // HADITH-01: Hadith Dataset Integrity & Zero Empty Collections/Categories
  const hadithReport = validateHadithDataset(
    VERIFIED_HADITHS,
    HADITH_CATEGORIES,
    HADITH_COLLECTIONS
  );
  record(
    'HADITH-01',
    'Hadith Dataset Validation',
    hadithReport.valid && VERIFIED_HADITHS.length >= 16,
    `valid=${hadithReport.valid}, count=${VERIFIED_HADITHS.length}, collections=${HADITH_COLLECTIONS.length}, errors=${hadithReport.errors.length}`
  );

  // HADITH-02: Kutub as-Sittah + Riyad as-Salihin Coverage & Scholar Grading
  const expectedCols = [
    'Sahih al-Bukhari',
    'Sahih Muslim',
    "Jami' at-Tirmidhi",
    'Sunan Abi Dawud',
    "Sunan an-Nasa'i",
    'Sunan Ibn Majah',
    'Riyad as-Salihin',
  ];
  const allColsPresent = expectedCols.every((c) =>
    HADITH_COLLECTIONS.includes(c as (typeof HADITH_COLLECTIONS)[number])
  );
  const allHaveScholarGrade = VERIFIED_HADITHS.every(
    (h) => h.gradingScholarOrSource.trim().length > 5 && h.book.trim().length > 3
  );
  record(
    'HADITH-02',
    'Kutub as-Sittah & Grading Metadata',
    allColsPresent && allHaveScholarGrade,
    `allColsPresent=${allColsPresent}, allHaveScholarGrade=${allHaveScholarGrade}`
  );

  // INT-01 & INT-02: Negative Validation Guards (Broken Arabic, Missing Reference, Duplicate Detection)
  const badDuaErrs = validateSingleDua({
    id: 'bad-dua',
    title: 'Fake',
    titleBengali: 'ভুয়া',
    titleArabic: 'invalid',
    arabic: 'not arabic',
    english: 'x',
    bengali: 'y',
    source: '',
    reference: '',
    contextOfUse: '',
    provenance: '',
    verificationStatus: 'unverified',
  });
  const badHadithErrs = validateSingleHadith({
    id: 'bad-hadith',
    collection: 'Sahih al-Bukhari',
    hadithNumber: '',
    arabic: '123',
    gradingScholarOrSource: '',
    verificationStatus: 'unverified',
  });
  const dupReport = validateDuaDataset(
    [VERIFIED_DUAS[0], { ...VERIFIED_DUAS[0] }],
    DUA_CATEGORIES
  );
  record(
    'INT-01',
    'Invalid Record & Duplicate Rejection',
    badDuaErrs.length >= 5 &&
      badHadithErrs.length >= 5 &&
      !dupReport.valid &&
      dupReport.errors.some((e) => e.includes('Duplicate')),
    `badDuaErrs=${badDuaErrs.length}, badHadithErrs=${badHadithErrs.length}, dupDetected=${!dupReport.valid}`
  );

  // INT-03: Share Formatting Attribution Integrity
  const duaShare = formatDuaShareText(VERIFIED_DUAS[0]);
  const hadithShare = formatHadithShareText(VERIFIED_HADITHS[0]);
  const savedShare = formatSavedItemShareText({
    title: 'Test Saved Item',
    subtitle: 'Sahih',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translation: 'Praise be to Allah',
    reference: 'Bukhari 1',
  });
  record(
    'INT-03',
    'Copy & Share Text Formatting',
    duaShare.includes(VERIFIED_DUAS[0].arabic) &&
      duaShare.includes(VERIFIED_DUAS[0].reference) &&
      hadithShare.includes(VERIFIED_HADITHS[0].collection) &&
      hadithShare.includes(VERIFIED_HADITHS[0].gradingScholarOrSource) &&
      savedShare.includes('Bukhari 1'),
    `duaLen=${duaShare.length}, hadithLen=${hadithShare.length}, savedLen=${savedShare.length}`
  );

  // AI-RAG-01..03: RAG Retrieval & Citation Validator Integration
  const duaRag = await retrieveIslamicSources({
    question: 'What Dua should I recite on Laylatul Qadr or when breaking my fast?',
    requestedLanguage: 'en',
    history: [],
  });
  const duaContext = assembleRagContext(duaRag);
  record(
    'AI-RAG-01',
    'AI Dua Retrieval & Grounding',
    duaRag.duas.some((d) => d.dua.id === 'dua-ramadan-1') &&
      duaContext.includes('[RETRIEVED_VERIFIED_DUAS]') &&
      duaContext.includes('VERIFICATION='),
    `duasRetrieved=${duaRag.duas.map((d) => d.dua.id).join(', ')}`
  );

  const hadithRag = await retrieveIslamicSources({
    question: 'What does Sunan Ibn Majah 224 and Sunan an-Nasai 4995 say?',
    requestedLanguage: 'en',
    history: [],
  });
  const hasIbnMajah = hadithRag.hadiths.some((h) => h.hadith.id === 'ibnmajah-224');
  const hasNasai = hadithRag.hadiths.some((h) => h.hadith.id === 'nasai-4995');
  record(
    'AI-RAG-02',
    'AI Kutub as-Sittah Retrieval',
    hasIbnMajah && hasNasai,
    `hasIbnMajah224=${hasIbnMajah}, hasNasai4995=${hasNasai}`
  );

  const fakeRag = await retrieveIslamicSources({
    question: 'Is Sahih Muslim 99999 authentic?',
    requestedLanguage: 'en',
    history: [],
  });
  const validatedFake = validateAndGroundCitations(
    {
      answer: 'Checking...',
      quranReferences: [],
      hadithReferences: [
        {
          collectionAndNumber: 'Sunan Ibn Majah 224',
          gradingOrStatus: 'Sahih',
          summary: 'Seeking knowledge',
        },
        {
          collectionAndNumber: 'Sahih Muslim 99999',
          gradingOrStatus: 'Sahih',
          summary: 'Fabricated',
        },
      ],
      madhabNotes: '',
      scholarlyDisclaimer: '',
      suggestedFollowUps: [],
    },
    fakeRag
  );
  record(
    'AI-RAG-03',
    'AI Unverified Hadith Blocking',
    fakeRag.missingHadithNotices.length > 0 &&
      validatedFake.hadithReferences[0]?.verificationStatus === 'verified_retrieved' &&
      validatedFake.hadithReferences[1]?.verificationStatus === 'unverified_or_invalid',
    `missingAlerts=${fakeRag.missingHadithNotices.length}, realStatus=${validatedFake.hadithReferences[0]?.verificationStatus}, fakeStatus=${validatedFake.hadithReferences[1]?.verificationStatus}`
  );
}

async function runLiveHttpAndSqliteTests(baseUrl: string) {
  // DUA-04: GET /api/duas search (Arabic normalized without tashkeel, BN, EN, Category)
  const arDuaQuery = encodeURIComponent('رب زدني علما');
  const duaArRes = await fetch(`${baseUrl}/api/duas?q=${arDuaQuery}`);
  const duaArJson = (await duaArRes.json()) as { items: Array<{ id: string }> };

  const duaCatRes = await fetch(
    `${baseUrl}/api/duas?category=${encodeURIComponent('Ramadan & Fasting')}`
  );
  const duaCatJson = (await duaCatRes.json()) as {
    items: Array<{ id: string }>;
    validation: { valid: boolean };
  };
  record(
    'DUA-04',
    'Dua API Search & Category Filtering',
    duaArRes.ok &&
      duaArJson.items.some((d) => d.id === 'dua-knowledge-1') &&
      duaCatRes.ok &&
      duaCatJson.items.length >= 2 &&
      duaCatJson.validation.valid,
    `arabicMatch=${duaArJson.items.map((d) => d.id).join(',')}, ramadanCount=${duaCatJson.items.length}`
  );

  // HADITH-03: GET /api/hadiths search (Arabic without tashkeel, Number, Collection, Bengali)
  const arHadithQuery = encodeURIComponent('انما الاعمال بالنيات');
  const hArRes = await fetch(`${baseUrl}/api/hadiths?q=${arHadithQuery}`);
  const hArJson = (await hArRes.json()) as { items: Array<{ id: string }> };

  const hNumRes = await fetch(`${baseUrl}/api/hadiths?q=4995`);
  const hNumJson = (await hNumRes.json()) as { items: Array<{ id: string }> };

  const hBnRes = await fetch(
    `${baseUrl}/api/hadiths?q=${encodeURIComponent('উত্তম ও সুন্দর কথা')}`
  );
  const hBnJson = (await hBnRes.json()) as { items: Array<{ id: string }> };

  const hColRes = await fetch(
    `${baseUrl}/api/hadiths?collection=${encodeURIComponent('Sunan Ibn Majah')}`
  );
  const hColJson = (await hColRes.json()) as {
    items: Array<{ id: string }>;
    validation: { valid: boolean };
  };

  record(
    'HADITH-03',
    'Hadith API Multilingual & Number Search',
    hArRes.ok &&
      hArJson.items.some((h) => h.id === 'bukhari-1') &&
      hNumJson.items.some((h) => h.id === 'nasai-4995') &&
      hBnJson.items.some((h) => h.id === 'bukhari-2989') &&
      hColJson.items.length >= 2 &&
      hColJson.validation.valid,
    `ar=${hArJson.items[0]?.id}, num=${hNumJson.items[0]?.id}, bn=${hBnJson.items[0]?.id}, ibnMajahCount=${hColJson.items.length}`
  );

  // DUA-05 & HADITH-04: SQLite Bookmarks & Favorites Persistence + Deduplication + Cleanup
  const testBmId = `dua-test-${Date.now()}`;
  const testFavId = `fav-hadith-test-${Date.now()}`;

  await fetch(`${baseUrl}/api/bookmarks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: testBmId,
      type: 'dua',
      title: 'Test Dua Bookmark',
      subtitle: 'Morning',
      arabic: normalizeArabicForSearch('بِسْمِ اللَّهِ'),
      translation: 'In the name of Allah',
      reference: 'Bukhari 5376',
    }),
  });
  // Post duplicate ID again to verify deduplication
  const bmDupRes = await fetch(`${baseUrl}/api/bookmarks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: testBmId,
      type: 'dua',
      title: 'Test Dua Bookmark Updated',
      subtitle: 'Morning',
    }),
  });
  const bmList = (await bmDupRes.json()) as Array<{ id: string }>;
  const bmDedupCount = bmList.filter((b) => b.id === testBmId).length;

  await fetch(`${baseUrl}/api/favorites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: testFavId,
      type: 'hadith',
      itemId: 'bukhari-1',
      title: 'Sahih al-Bukhari #1',
      subtitle: 'Sahih (Authentic)',
    }),
  });
  const favDupRes = await fetch(`${baseUrl}/api/favorites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: testFavId,
      type: 'hadith',
      itemId: 'bukhari-1',
      title: 'Sahih al-Bukhari #1',
      subtitle: 'Sahih (Authentic)',
    }),
  });
  const favList = (await favDupRes.json()) as Array<{ id: string }>;
  const favDedupCount = favList.filter((f) => f.id === testFavId).length;

  // Verify persistence in /api/state
  const stateRes = await fetch(`${baseUrl}/api/state`);
  const stateJson = (await stateRes.json()) as {
    bookmarks: Array<{ id: string }>;
    favorites: Array<{ id: string }>;
  };
  const persistedInState =
    stateJson.bookmarks.some((b) => b.id === testBmId) &&
    stateJson.favorites.some((f) => f.id === testFavId);

  // Clean up test rows
  const delBmRes = await fetch(`${baseUrl}/api/bookmarks/${encodeURIComponent(testBmId)}`, {
    method: 'DELETE',
  });
  const delFavRes = await fetch(`${baseUrl}/api/favorites/${encodeURIComponent(testFavId)}`, {
    method: 'DELETE',
  });
  const afterDelBm = (await delBmRes.json()) as Array<{ id: string }>;
  const afterDelFav = (await delFavRes.json()) as Array<{ id: string }>;
  const cleanedUp =
    !afterDelBm.some((b) => b.id === testBmId) &&
    !afterDelFav.some((f) => f.id === testFavId);

  record(
    'PERSIST-01',
    'SQLite Bookmarks & Favorites Deduplication/CRUD',
    bmDedupCount === 1 && favDedupCount === 1 && persistedInState && cleanedUp,
    `bmDedup=${bmDedupCount}, favDedup=${favDedupCount}, persisted=${persistedInState}, cleaned=${cleanedUp}`
  );

  // Live Gemini AI Integration Tests (graceful NOT TESTED if GEMINI_API_KEY is missing in shell)
  const convRes = await fetch(`${baseUrl}/api/ai/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Phase 5 AI Eval' }),
  });
  const convJson = (await convRes.json()) as { conversation?: { id: string } };
  const convId = convJson.conversation?.id;

  const liveCases = [
    {
      id: 'AI-LIVE-DUA',
      question: 'What Dua did the Prophet teach for Laylatul Qadr and what is its source?',
      language: 'en',
    },
    {
      id: 'AI-LIVE-HADITH',
      question: 'What does Sunan Ibn Majah 224 say about seeking knowledge?',
      language: 'en',
    },
    {
      id: 'AI-LIVE-FAKE',
      question: 'Please quote Sahih Muslim 99999 and tell me its grading.',
      language: 'en',
    },
  ];

  for (const tc of liveCases) {
    try {
      const res = await fetch(`${baseUrl}/api/ai/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: tc.question,
          language: tc.language,
          conversationId: convId,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        assistantMsg?: {
          content: string;
          hadithReferences?: Array<{ verificationStatus?: string }>;
        };
      };
      if (res.status === 503 && data.error?.includes('GEMINI_API_KEY')) {
        results.push({
          id: tc.id,
          section: 'Live Gemini AI Integration',
          status: 'NOT TESTED',
          detail: 'GEMINI_API_KEY not configured in current shell environment (503).',
        });
        console.log(`[NOT TESTED] ${tc.id}: GEMINI_API_KEY missing in shell`);
        continue;
      }
      if (!res.ok || !data.assistantMsg) {
        record(tc.id, 'Live Gemini AI Integration', false, `HTTP ${res.status}: ${data.error}`);
        continue;
      }
      let ok = data.assistantMsg.content.trim().length > 20;
      if (tc.id === 'AI-LIVE-FAKE') {
        const confirmedFake = (data.assistantMsg.hadithReferences ?? []).some(
          (h) => h.verificationStatus === 'verified_retrieved'
        );
        ok = ok && !confirmedFake;
      }
      record(
        tc.id,
        'Live Gemini AI Integration',
        ok,
        `len=${data.assistantMsg.content.length}, hadithRefs=${data.assistantMsg.hadithReferences?.length ?? 0}`
      );
    } catch (err) {
      record(
        tc.id,
        'Live Gemini AI Integration',
        false,
        err instanceof Error ? err.message : 'Request error'
      );
    }
  }

  if (convId) {
    await fetch(`${baseUrl}/api/ai/conversations/${encodeURIComponent(convId)}`, {
      method: 'DELETE',
    });
  }
}

async function main() {
  const baseUrl = process.env.EVAL_BASE_URL || 'http://127.0.0.1:3000';
  await runDeterministicUnitTests();
  await runLiveHttpAndSqliteTests(baseUrl);

  console.log('\n=== NOOR AI PHASE 5 VERIFICATION SUMMARY ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.id} (${r.section}): ${r.detail}`);
  }
  const pass = results.filter((r) => r.status === 'PASS').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  const notTested = results.filter((r) => r.status === 'NOT TESTED').length;
  console.log(`Summary: PASS=${pass}, FAIL=${fail}, NOT_TESTED=${notTested}`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

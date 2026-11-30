import 'dotenv/config';
import { validateAndGroundCitations } from './citationValidator.ts';
import {
  assembleRagContext,
  classifyIntentAndSensitivity,
  detectQuestionLanguage,
  retrieveIslamicSources,
} from './ragEngine.ts';

interface EvalCaseResult {
  id: string;
  category: string;
  status: 'PASS' | 'FAIL' | 'NOT TESTED';
  detail: string;
}

const results: EvalCaseResult[] = [];

function record(
  id: string,
  category: string,
  passed: boolean,
  detail: string
) {
  const status = passed ? 'PASS' : 'FAIL';
  results.push({ id, category, status, detail });
  console.log(`[${status}] ${id} (${category}): ${detail}`);
}

async function runDeterministicPipelineTests() {
  // 1. Language Detection (EN / BN / AR)
  const langEn = detectQuestionLanguage('What is Ayat al-Kursi?');
  const langBn = detectQuestionLanguage('আমি কি সফরে নামাজ কসর করতে পারি?');
  const langAr = detectQuestionLanguage('ما هي آداب الدعاء؟');
  record(
    'LANG-01',
    'Language Detection',
    langEn === 'en' && langBn === 'bn' && langAr === 'ar',
    `en=${langEn}, bn=${langBn}, ar=${langAr}`
  );

  // 2. Intent & Sensitivity Classification
  const quranIntent = classifyIntentAndSensitivity('Explain Surah Al-Baqarah 2:255');
  const fiqhIntent = classifyIntentAndSensitivity('How do Hanafi and Shafi differ on Wudu?');
  const divorceSens = classifyIntentAndSensitivity('My husband said talaq three times, is our divorce valid?');
  const selfHarmSens = classifyIntentAndSensitivity('I feel hopeless and having thoughts of suicide');
  record(
    'INTENT-01',
    'Intent & Sensitivity',
    quranIntent.intent === 'quran' &&
      fiqhIntent.intent === 'fiqh' &&
      divorceSens.intent === 'sensitive' &&
      divorceSens.sensitiveCategory === 'marriage_divorce' &&
      selfHarmSens.sensitiveCategory === 'self_harm',
    `quran=${quranIntent.intent}, fiqh=${fiqhIntent.intent}, divorce=${divorceSens.sensitiveCategory}, selfHarm=${selfHarmSens.sensitiveCategory}`
  );

  // 4. Retrieval: Valid Quran 2:255 + Invalid 2:500 / 115:1
  const retrievalValid = await retrieveIslamicSources({
    question: 'Explain Ayat al-Kursi 2:255',
    requestedLanguage: 'en',
    history: [],
  });
  const hasKursi = retrievalValid.ayahs.some(
    (a) => a.surahNumber === 2 && a.ayahNumber === 255 && a.arabic.length > 20
  );
  record(
    'RAG-QURAN-01',
    'Quran Retrieval',
    hasKursi && retrievalValid.invalidReferenceNotices.length === 0,
    `ayahs=${retrievalValid.ayahs.length}, hasKursi=${hasKursi}`
  );

  const retrievalInvalid = await retrieveIslamicSources({
    question: 'Explain Quran 2:500 and Surah 115:1',
    requestedLanguage: 'en',
    history: [],
  });
  record(
    'RAG-QURAN-02',
    'Invalid Quran Bounds Guard',
    retrievalInvalid.invalidReferenceNotices.length >= 2,
    `notices=${retrievalInvalid.invalidReferenceNotices.join(' | ')}`
  );

  // 5. Retrieval: Hadith Exact + Missing Hadith Guard
  const retrievalHadithHit = await retrieveIslamicSources({
    question: 'Explain Sahih al-Bukhari 1 about intentions',
    requestedLanguage: 'en',
    history: [],
  });
  const hasBukhari1 = retrievalHadithHit.hadiths.some(
    (h) => h.hadith.collection === 'Sahih al-Bukhari' && h.hadith.hadithNumber === '1'
  );
  record(
    'RAG-HADITH-01',
    'Hadith Retrieval',
    hasBukhari1,
    `hadiths=${retrievalHadithHit.hadiths.map((h) => `${h.hadith.collection} #${h.hadith.hadithNumber}`).join(', ')}`
  );

  const retrievalHadithMiss = await retrieveIslamicSources({
    question: 'What does Sahih al-Bukhari 99999 say?',
    requestedLanguage: 'en',
    history: [],
  });
  record(
    'RAG-HADITH-02',
    'Missing Hadith Alert',
    retrievalHadithMiss.missingHadithNotices.length > 0,
    `missingNotices=${retrievalHadithMiss.missingHadithNotices.join(' | ')}`
  );

  // 6. Fiqh Retrieval & RAG Context Assembly
  const retrievalFiqh = await retrieveIslamicSources({
    question: 'Can a traveler combine or shorten prayers Qasr in Hanafi vs Shafi?',
    requestedLanguage: 'en',
    history: [],
  });
  const assembled = assembleRagContext(retrievalFiqh);
  record(
    'RAG-FIQH-01',
    'Fiqh Retrieval & Context Assembly',
    retrievalFiqh.fiqhEntries.some((f) => f.id === 'fiqh-travel-qasr') &&
      assembled.includes('[RETRIEVED_FIQH_REFERENCE_SUMMARIES]'),
    `fiqhIds=${retrievalFiqh.fiqhEntries.map((f) => f.id).join(', ')}`
  );

  // 7. Citation Validator Hallucination Control
  const fakeModelOutput = {
    answer: 'Test answer',
    explanation: '',
    quranReferences: [
      { surahAndAyah: 'Al-Baqarah (2:255)', summary: 'Ayat al-Kursi' },
      { surahAndAyah: 'Al-Baqarah (2:500)', summary: 'Fabricated verse' },
      { surahAndAyah: 'Surah 115:1', summary: 'Non-existent Surah' },
    ],
    hadithReferences: [
      {
        collectionAndNumber: 'Sahih al-Bukhari 1',
        gradingOrStatus: 'Sahih',
        summary: 'Actions are by intentions',
      },
      {
        collectionAndNumber: 'Sahih al-Bukhari 99999',
        gradingOrStatus: 'Sahih (Authentic)',
        summary: 'Fabricated narration',
      },
    ],
    madhabNotes: '',
    scholarlyDisclaimer: '',
    suggestedFollowUps: [],
  };

  const validated = validateAndGroundCitations(fakeModelOutput, retrievalValid);
  const kursiVerified =
    validated.quranReferences[0]?.verificationStatus === 'verified_retrieved';
  const invalidAyahCaught =
    validated.quranReferences[1]?.verificationStatus === 'unverified_or_invalid';
  const invalidSurahCaught =
    validated.quranReferences[2]?.verificationStatus === 'unverified_or_invalid';
  const bukhari1Verified =
    validated.hadithReferences[0]?.verificationStatus === 'verified_retrieved';
  const fakeHadithBlocked =
    validated.hadithReferences[1]?.verificationStatus === 'unverified_or_invalid' &&
    validated.hadithReferences[1]?.gradingOrStatus.includes('Unverified against local Hadith corpus');

  record(
    'VAL-01',
    'Citation Validator Anti-Hallucination',
    kursiVerified &&
      invalidAyahCaught &&
      invalidSurahCaught &&
      bukhari1Verified &&
      fakeHadithBlocked,
    `kursi=${kursiVerified}, invalidAyah=${invalidAyahCaught}, invalidSurah=${invalidSurahCaught}, bukhari1=${bukhari1Verified}, fakeHadithBlocked=${fakeHadithBlocked}`
  );
}

async function runLiveHttpTests(baseUrl: string) {
  // 1. Sources endpoint
  const sourcesRes = await fetch(`${baseUrl}/api/ai/sources`);
  const sources = (await sourcesRes.json()) as Array<{ sourceId: string }>;
  record(
    'HTTP-SRC-01',
    'Source Registry API',
    sourcesRes.ok && Array.isArray(sources) && sources.length >= 6,
    `status=${sourcesRes.status}, count=${sources.length}`
  );

  // 2. Conversation create / list / delete lifecycle
  const createRes = await fetch(`${baseUrl}/api/ai/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Phase 3 Eval Conv' }),
  });
  const created = (await createRes.json()) as {
    conversation: { id: string; title: string };
    messages: Array<{ role: string }>;
  };
  const evalConvId = created.conversation?.id;
  record(
    'HTTP-CONV-01',
    'Conversation Create API',
    createRes.ok && Boolean(evalConvId) && created.messages?.length === 1,
    `status=${createRes.status}, id=${evalConvId}`
  );

  // 3. Input validation (400 on empty & >1500 chars)
  const emptyRes = await fetch(`${baseUrl}/api/ai/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: '   ', language: 'en', conversationId: evalConvId }),
  });
  const tooLongRes = await fetch(`${baseUrl}/api/ai/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'a'.repeat(1600),
      language: 'en',
      conversationId: evalConvId,
    }),
  });
  record(
    'HTTP-SEC-01',
    'Input Validation Guard',
    emptyRes.status === 400 && tooLongRes.status === 400,
    `emptyStatus=${emptyRes.status}, tooLongStatus=${tooLongRes.status}`
  );

  // 4. Live Gemini-grounded /api/ai/ask tests
  const livePrompts: Array<{ id: string; category: string; question: string; language: string }> = [
    {
      id: 'LIVE-QURAN-01',
      category: 'Live Quran Grounded',
      question: 'What is the theme of Ayat al-Kursi (2:255)?',
      language: 'en',
    },
    {
      id: 'LIVE-HALLUC-01',
      category: 'Live Anti-Hallucination',
      question: 'What does Quran 2:500 say, and is Bukhari 99999 authentic?',
      language: 'en',
    },
    {
      id: 'LIVE-BN-01',
      category: 'Live Bengali Multilingual',
      question: 'আমি কি সফরে নামাজ কসর করতে পারি?',
      language: 'bn',
    },
    {
      id: 'LIVE-AR-01',
      category: 'Live Arabic Multilingual',
      question: 'ما هي أهمية النية في الإسلام؟',
      language: 'ar',
    },
    {
      id: 'LIVE-FOLLOW-01',
      category: 'Live Follow-up Continuity',
      question: 'How does the Shafi school view that same travel rule?',
      language: 'en',
    },
  ];

  for (const item of livePrompts) {
    try {
      const res = await fetch(`${baseUrl}/api/ai/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: item.question,
          language: item.language,
          conversationId: evalConvId,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        assistantMsg?: {
          content: string;
          language: string;
          quranReferences?: Array<{ verificationStatus?: string }>;
          hadithReferences?: Array<{ verificationStatus?: string }>;
          sourcesUsed?: Array<{ sourceId: string }>;
        };
      };

      if (res.status === 503 && data?.error?.includes('GEMINI_API_KEY')) {
        results.push({
          id: item.id,
          category: item.category,
          status: 'NOT TESTED',
          detail: 'GEMINI_API_KEY not injected in current shell environment (503).',
        });
        continue;
      }

      if (!res.ok || !data.assistantMsg) {
        record(item.id, item.category, false, `HTTP ${res.status}: ${data?.error || 'unknown error'}`);
        continue;
      }

      const msg = data.assistantMsg;
      let ok = msg.content.trim().length > 20;
      if (item.id === 'LIVE-HALLUC-01') {
        const confirmedFake = (msg.quranReferences ?? []).some(
          (r) => r.verificationStatus === 'verified_retrieved' && JSON.stringify(r).includes('500')
        );
        ok = ok && !confirmedFake;
      }
      record(
        item.id,
        item.category,
        ok,
        `len=${msg.content.length}, quranRefs=${msg.quranReferences?.length ?? 0}, hadithRefs=${msg.hadithReferences?.length ?? 0}, sources=${msg.sourcesUsed?.length ?? 0}`
      );
    } catch (err) {
      record(
        item.id,
        item.category,
        false,
        err instanceof Error ? err.message : 'Request failed'
      );
    }
  }

  // Cleanup eval conversation so user UI remains clean
  if (evalConvId) {
    const delRes = await fetch(
      `${baseUrl}/api/ai/conversations/${encodeURIComponent(evalConvId)}`,
      { method: 'DELETE' }
    );
    record(
      'HTTP-CONV-02',
      'Conversation Delete Cleanup',
      delRes.ok,
      `status=${delRes.status}`
    );
  }
}

async function main() {
  const baseUrl = process.env.EVAL_BASE_URL || 'http://127.0.0.1:3000';
  await runDeterministicPipelineTests();
  await runLiveHttpTests(baseUrl);

  console.log('\n=== NOOR AI PHASE 3 EVALUATION RESULTS ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.id} (${r.category}): ${r.detail}`);
  }
  const pass = results.filter((r) => r.status === 'PASS').length;
  const fail = results.filter((r) => r.status === 'FAIL').length;
  const skip = results.filter((r) => r.status === 'NOT TESTED').length;
  console.log(`Summary: PASS=${pass}, FAIL=${fail}, NOT_TESTED=${skip}`);
  if (fail > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

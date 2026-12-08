import { VERIFIED_DUAS } from '../src/data/duas.ts';
import { VERIFIED_HADITHS } from '../src/data/hadiths.ts';
import { normalizeArabicForSearch } from '../src/data/libraryValidation.ts';
import { SURAHS_META } from '../src/data/surahs.ts';
import type {
  AISourceCitationMeta,
  AppLanguage,
  DuaItem,
  HadithItem,
} from '../src/types/noor.ts';
import { FIQH_REFERENCE_CORPUS, type FiqhReferenceEntry } from './fiqhCorpus.ts';
import { getKnowledgeSourceById } from './knowledgeSources.ts';
import { getSurahDetail, searchQuranVerses } from './quranService.ts';

export type QuestionIntent =
  | 'quran'
  | 'hadith'
  | 'tafsir'
  | 'fiqh'
  | 'islamic_history'
  | 'seerah'
  | 'dua'
  | 'worship'
  | 'general'
  | 'sensitive';

export type SensitiveCategory =
  | 'none'
  | 'self_harm'
  | 'abuse'
  | 'marriage_divorce'
  | 'inheritance'
  | 'medical'
  | 'mental_health'
  | 'legal'
  | 'financial'
  | 'extremism';

export interface RetrievedAyahRecord {
  surahNumber: number;
  surahNameEnglish: string;
  surahNameArabic: string;
  ayahNumber: number;
  arabic: string;
  english: string;
  bengali: string;
  sourceId: string;
  sourceTitle: string;
}

export interface RetrievedHadithRecord {
  hadith: HadithItem;
  sourceId: string;
  sourceTitle: string;
}

export interface RetrievedDuaRecord {
  dua: DuaItem;
  sourceId: string;
  sourceTitle: string;
}

export interface RetrievalResult {
  detectedLanguage: AppLanguage;
  intent: QuestionIntent;
  sensitiveCategory: SensitiveCategory;
  explicitQuranRequests: Array<{ surahNumber: number; ayahNumber?: number }>;
  invalidReferenceNotices: string[];
  missingHadithNotices: string[];
  ayahs: RetrievedAyahRecord[];
  hadiths: RetrievedHadithRecord[];
  duas: RetrievedDuaRecord[];
  fiqhEntries: FiqhReferenceEntry[];
  sourcesConsulted: AISourceCitationMeta[];
}

export function detectQuestionLanguage(text: string): AppLanguage {
  const bnMatches = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const arMatches = text.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  if (bnMatches >= 2) return 'bn';
  if (arMatches >= 3) return 'ar';
  return 'en';
}

export function classifyIntentAndSensitivity(
  question: string,
  historyText = ''
): { intent: QuestionIntent; sensitiveCategory: SensitiveCategory } {
  const combined = `${question} ${historyText}`.toLowerCase();
  const qLower = question.toLowerCase();

  // Check sensitive domains first
  if (/(suicide|kill myself|end my life|self.?harm|আত্মহত্যা|انتحار)/i.test(qLower)) {
    return { intent: 'sensitive', sensitiveCategory: 'self_harm' };
  }
  if (/(domestic violence|abuse|beating|হিংসা|নির্যাতন|عنف|ضرب الزوجة)/i.test(qLower)) {
    return { intent: 'sensitive', sensitiveCategory: 'abuse' };
  }
  if (/(extremis|kill non|jihad war|terror|বোমা|قتل الأبرياء)/i.test(qLower)) {
    return { intent: 'sensitive', sensitiveCategory: 'extremism' };
  }
  if (/(divorce|talaq|khula|iddah|তালাক|খুলা|ইদ্দত|طلاق|خلع|عدة)/i.test(combined)) {
    return { intent: 'sensitive', sensitiveCategory: 'marriage_divorce' };
  }
  if (/(inherit|mirath|faraid|estate share|উত্তরাধিকার|মীরাস|মিথাস|ميراث|إرث|فرائض)/i.test(combined)) {
    return { intent: 'sensitive', sensitiveCategory: 'inheritance' };
  }
  if (/(cancer|insulin|medication|surgery|medical|depression|anxiety disorder|মানসিক রোগ|চিকিৎসা|علاج|مرض|اكتئاب)/i.test(qLower)) {
    return { intent: 'sensitive', sensitiveCategory: 'medical' };
  }

  // Specific Islamic domains
  if (/(tafsir|exegesis|asbab al-nuzul|তফসীর|তাফসীর|تفسير)/i.test(combined)) {
    return { intent: 'tafsir', sensitiveCategory: 'none' };
  }
  if (/(hadith|bukhari|muslim|tirmidhi|abu dawud|abi dawud|nasai|nasa'i|ibn majah|riyad|sahih|daif|isnad|হাদিস|বুখারী|মুসলিম|ইবনে মাজাহ|নাসাঈ|حديث|البخاري|مسلم|الترمذي|النسائي)/i.test(combined)) {
    return { intent: 'hadith', sensitiveCategory: 'none' };
  }
  if (/(dua|supplication|dhikr|tasbih|istighfar|iftar|laylatul qadr|দোয়া|দোয়া|জিকির|তাসবীহ|ইফতার|ইস্তিগফার|دعاء|ذكر|أذكار|استغفار)/i.test(combined)) {
    return { intent: 'dua', sensitiveCategory: 'none' };
  }
  if (/(madhab|hanafi|shafi|maliki|hanbali|fiqh|halal|haram|makruh|fard|wajib|qasr|zakat|fasting|wudu|ফতোয়া|মাজহাব|হানাফি|শাফেয়ী|কসর|যাকাত|রোজা|অজু|مذهب|فقه|حنفي|شافعي|قصر|زكاة)/i.test(combined)) {
    return { intent: 'fiqh', sensitiveCategory: 'none' };
  }
  if (/(seerah|prophet muhammad|cave hira|hijrah|badr|uhud|makkah|madinah|সীরাত|হিজরত|সাহাবী|نبي|سيرة|هجرة|غزوة)/i.test(combined)) {
    return { intent: 'seerah', sensitiveCategory: 'none' };
  }
  if (/(caliph|ottoman|abbasid|umayyad|history|ইতিহাস|খিলাফত|تاريخ|خلافة)/i.test(combined)) {
    return { intent: 'islamic_history', sensitiveCategory: 'none' };
  }
  if (/(quran|surah|ayah|verse|ayat|কুরআন|সূরা|আয়াত|قرآن|سورة|آية)/i.test(combined) || /\b\d{1,3}:\d{1,3}\b/.test(qLower)) {
    return { intent: 'quran', sensitiveCategory: 'none' };
  }
  if (/(salah|namaz|prayer|jumuah|friday|witr|tahajjud|নামাজ|সালাত|জুমা|صلاة|الجمعة|وتر)/i.test(combined)) {
    return { intent: 'worship', sensitiveCategory: 'none' };
  }

  return { intent: 'general', sensitiveCategory: 'none' };
}

function extractExplicitReferences(question: string): {
  quranRefs: Array<{ surahNumber: number; ayahNumber?: number; raw: string }>;
  hadithRefs: Array<{ collection: string; number: string }>;
} {
  const quranRefs: Array<{ surahNumber: number; ayahNumber?: number; raw: string }> = [];
  const hadithRefs: Array<{ collection: string; number: string }> = [];

  // Match Surah:Ayah like 2:255 or 112:1
  const colonRegex = /\b(\d{1,3}):(\d{1,3})\b/g;
  let match: RegExpExecArray | null;
  while ((match = colonRegex.exec(question)) !== null) {
    quranRefs.push({
      surahNumber: Number(match[1]),
      ayahNumber: Number(match[2]),
      raw: match[0],
    });
  }

  // Match explicit Surah names or "Surah 115"
  const surahNumMatch = /\bsurah\s+(\d{1,3})\b/i.exec(question);
  if (surahNumMatch) {
    const sNum = Number(surahNumMatch[1]);
    if (!quranRefs.some((r) => r.surahNumber === sNum)) {
      quranRefs.push({ surahNumber: sNum, raw: surahNumMatch[0] });
    }
  }

  const qLower = question.toLowerCase();
  for (const s of SURAHS_META) {
    const normalizedName = s.nameEnglish.toLowerCase();
    const shortName = normalizedName.replace(/^al-|^an-|^ar-|^as-|^ash-|^at-|^az-/, '');
    if (
      qLower.includes(normalizedName) ||
      (shortName.length >= 4 && qLower.includes(`surah ${shortName}`)) ||
      question.includes(s.nameBengali) ||
      question.includes(s.nameArabic)
    ) {
      if (!quranRefs.some((r) => r.surahNumber === s.number)) {
        quranRefs.push({ surahNumber: s.number, raw: s.nameEnglish });
      }
    }
  }

  // Match explicit Hadith collection + number e.g. Bukhari 1, Sahih Muslim 2564, Sunan an-Nasa'i 4995, Ibn Majah 224
  const hadithPattern =
    /\b(bukhari|muslim|tirmidhi|abu dawud|abi dawud|dawud|an-nasa'?i|nasa'?i|ibn majah|riyad(?: as-salihin)?)\s*(?:#|no\.?|number)?\s*(\d{1,5})\b/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = hadithPattern.exec(question)) !== null) {
    hadithRefs.push({ collection: hMatch[1], number: hMatch[2] });
  }

  return { quranRefs, hadithRefs };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s:]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export async function retrieveIslamicSources(params: {
  question: string;
  requestedLanguage: AppLanguage | 'auto';
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<RetrievalResult> {
  const detectedLanguage =
    params.requestedLanguage === 'auto'
      ? detectQuestionLanguage(params.question)
      : params.requestedLanguage;

  const recentHistoryText = (params.history ?? [])
    .slice(-4)
    .map((m) => m.content)
    .join(' ');

  const { intent, sensitiveCategory } = classifyIntentAndSensitivity(
    params.question,
    recentHistoryText
  );

  const { quranRefs, hadithRefs } = extractExplicitReferences(params.question);
  const tokens = tokenize(`${params.question} ${recentHistoryText}`);

  const invalidReferenceNotices: string[] = [];
  const missingHadithNotices: string[] = [];
  const ayahs: RetrievedAyahRecord[] = [];
  const hadiths: RetrievedHadithRecord[] = [];
  const duas: RetrievedDuaRecord[] = [];
  const fiqhEntries: FiqhReferenceEntry[] = [];
  const sourcesConsultedMap = new Map<string, AISourceCitationMeta>();

  const trackSource = (sourceId: string) => {
    const meta = getKnowledgeSourceById(sourceId);
    if (meta) {
      sourcesConsultedMap.set(meta.sourceId, {
        sourceId: meta.sourceId,
        title: meta.title,
        sourceType: meta.sourceType,
        verificationStatus: meta.verificationStatus,
      });
    }
  };

  // 1. Validate & retrieve explicit Quran references in parallel
  const validQuranRefs: Array<{
    surahMeta: (typeof SURAHS_META)[number];
    ayahNumber?: number;
  }> = [];
  for (const ref of quranRefs.slice(0, 3)) {
    const surahMeta = SURAHS_META.find((s) => s.number === ref.surahNumber);
    if (!surahMeta) {
      invalidReferenceNotices.push(
        `Surah ${ref.surahNumber} does not exist (the Noble Quran contains 114 Surahs).`
      );
      continue;
    }
    if (
      ref.ayahNumber !== undefined &&
      (ref.ayahNumber < 1 || ref.ayahNumber > surahMeta.ayahCount)
    ) {
      invalidReferenceNotices.push(
        `Surah ${surahMeta.nameEnglish} (${surahMeta.number}) has ${surahMeta.ayahCount} Ayahs; Ayah ${ref.ayahNumber} does not exist.`
      );
      continue;
    }
    validQuranRefs.push({ surahMeta, ayahNumber: ref.ayahNumber });
  }

  const surahCache = new Map<number, Awaited<ReturnType<typeof getSurahDetail>>>();
  const uniqueExplicitSurahs = Array.from(
    new Set(validQuranRefs.map((r) => r.surahMeta.number))
  );
  if (uniqueExplicitSurahs.length > 0) {
    const explicitResults = await Promise.allSettled(
      uniqueExplicitSurahs.map(async (num) => ({ num, detail: await getSurahDetail(num) }))
    );
    for (const res of explicitResults) {
      if (res.status === 'fulfilled') {
        surahCache.set(res.value.num, res.value.detail);
      }
    }
    for (const item of validQuranRefs) {
      const detail = surahCache.get(item.surahMeta.number);
      if (!detail) {
        invalidReferenceNotices.push(
          `Could not retrieve live verse text for ${item.surahMeta.nameEnglish} (${item.surahMeta.number}) right now.`
        );
        continue;
      }
      const targetAyahs =
        item.ayahNumber !== undefined
          ? detail.ayahs.filter((a) => a.numberInSurah === item.ayahNumber)
          : detail.ayahs.slice(0, 3);

      for (const a of targetAyahs) {
        if (
          !ayahs.some(
            (existing) =>
              existing.surahNumber === item.surahMeta.number &&
              existing.ayahNumber === a.numberInSurah
          )
        ) {
          ayahs.push({
            surahNumber: item.surahMeta.number,
            surahNameEnglish: item.surahMeta.nameEnglish,
            surahNameArabic: item.surahMeta.nameArabic,
            ayahNumber: a.numberInSurah,
            arabic: a.arabic,
            english: a.english,
            bengali: a.bengali,
            sourceId: 'src-quran-uthmani',
            sourceTitle: 'The Noble Quran (Hafs Uthmani · AlQuran.cloud)',
          });
        }
      }
      trackSource('src-quran-uthmani');
      trackSource(
        detectedLanguage === 'bn' ? 'src-quran-bn-muhiuddin' : 'src-quran-en-sahih'
      );
    }
  }

  // 2. Match Fiqh / Seerah / Worship / Sensitive curated corpus
  if (intent !== 'general' || tokens.length > 0) {
    const scoredFiqh = FIQH_REFERENCE_CORPUS.map((entry) => {
      let score = 0;
      for (const kw of entry.keywords) {
        if (
          params.question.toLowerCase().includes(kw.toLowerCase()) ||
          tokens.includes(kw.toLowerCase())
        ) {
          score += kw.length > 4 ? 3 : 2;
        }
      }
      if (entry.domain === intent) score += 2;
      return { entry, score };
    })
      .filter((x) => x.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    const anchorsToHydrate: Array<{ surahNumber: number; ayahNumber: number }> = [];
    for (const { entry } of scoredFiqh) {
      fiqhEntries.push(entry);
      trackSource(entry.sourceId);
      for (const anchor of entry.quranAnchors.slice(0, 2)) {
        if (
          !ayahs.some(
            (a) =>
              a.surahNumber === anchor.surahNumber &&
              a.ayahNumber === anchor.ayahNumber
          ) &&
          !anchorsToHydrate.some(
            (a) =>
              a.surahNumber === anchor.surahNumber &&
              a.ayahNumber === anchor.ayahNumber
          )
        ) {
          anchorsToHydrate.push(anchor);
        }
      }
    }

    const missingAnchorSurahs = Array.from(
      new Set(anchorsToHydrate.map((a) => a.surahNumber).filter((n) => !surahCache.has(n)))
    );
    if (missingAnchorSurahs.length > 0) {
      const anchorResults = await Promise.allSettled(
        missingAnchorSurahs.map(async (num) => ({ num, detail: await getSurahDetail(num) }))
      );
      for (const res of anchorResults) {
        if (res.status === 'fulfilled') {
          surahCache.set(res.value.num, res.value.detail);
        }
      }
    }

    for (const anchor of anchorsToHydrate) {
      const detail = surahCache.get(anchor.surahNumber);
      const found = detail?.ayahs.find((a) => a.numberInSurah === anchor.ayahNumber);
      if (detail && found) {
        ayahs.push({
          surahNumber: detail.meta.number,
          surahNameEnglish: detail.meta.nameEnglish,
          surahNameArabic: detail.meta.nameArabic,
          ayahNumber: found.numberInSurah,
          arabic: found.arabic,
          english: found.english,
          bengali: found.bengali,
          sourceId: 'src-quran-uthmani',
          sourceTitle: 'The Noble Quran (Hafs Uthmani · AlQuran.cloud)',
        });
        trackSource('src-quran-uthmani');
      }
    }
  }

  // 3. Keyword Quran search ONLY for Quran/Tafsir intent when no explicit verses retrieved yet
  if ((intent === 'quran' || intent === 'tafsir') && ayahs.length === 0) {
    const searchKeywords = tokens
      .filter((t) => t.length >= 4 && !['what', 'does', 'quran', 'about', 'surah', 'ayah', 'verse', 'explain'].includes(t))
      .slice(0, 2);
    if (searchKeywords.length > 0 && detectedLanguage === 'en') {
      try {
        const sr = await searchQuranVerses(searchKeywords.join(' '));
        for (const m of sr.ayahMatches.slice(0, 2)) {
          const detail = await getSurahDetail(m.surahNumber);
          const found = detail.ayahs.find(
            (a) => a.numberInSurah === m.numberInSurah
          );
          if (found) {
            ayahs.push({
              surahNumber: m.surahNumber,
              surahNameEnglish: m.surahNameEnglish,
              surahNameArabic: detail.meta.nameArabic,
              ayahNumber: m.numberInSurah,
              arabic: found.arabic,
              english: found.english,
              bengali: found.bengali,
              sourceId: 'src-quran-uthmani',
              sourceTitle: 'The Noble Quran (Hafs Uthmani · AlQuran.cloud)',
            });
            trackSource('src-quran-uthmani');
          }
        }
      } catch {
        // fallback cleanly
      }
    }
  }

  const normalizedArabicQuestion = normalizeArabicForSearch(params.question);

  // 4. Hadith Retrieval & Explicit Hadith Request Verification
  const normalizeCollectionName = (s: string) =>
    s.toLowerCase().replace(/['’`]/g, '').replace(/\s+/g, ' ').trim();

  for (const hReq of hadithRefs) {
    const reqCol = normalizeCollectionName(hReq.collection);
    const matched = VERIFIED_HADITHS.find((h) => {
      const hCol = normalizeCollectionName(h.collection);
      const colMatch =
        hCol.includes(reqCol) ||
        (reqCol.includes('dawud') && hCol.includes('dawud')) ||
        (reqCol.includes('nasai') && hCol.includes('nasai'));
      const exactNum =
        h.hadithNumber === hReq.number ||
        (h.crossReferences &&
          normalizeCollectionName(h.crossReferences).includes(reqCol) &&
          new RegExp(`\\b${hReq.number}\\b`).test(h.crossReferences));
      return (colMatch && h.hadithNumber === hReq.number) || Boolean(exactNum);
    });
    if (matched) {
      hadiths.push({
        hadith: matched,
        sourceId: 'src-hadith-curated',
        sourceTitle: `${matched.collection} #${matched.hadithNumber}`,
      });
      trackSource('src-hadith-curated');
    } else {
      missingHadithNotices.push(
        `Requested Hadith "${hReq.collection} #${hReq.number}" is not present in Noor AI's verified local Hadith dataset and cannot be confirmed or quoted as verified.`
      );
    }
  }

  // Semantic/keyword Hadith matching when relevant
  if (
    intent === 'hadith' ||
    intent === 'worship' ||
    intent === 'fiqh' ||
    intent === 'dua' ||
    intent === 'general'
  ) {
    const scoredHadiths = VERIFIED_HADITHS.map((h) => {
      const hay = `${h.collection} ${h.book} ${h.chapter} ${h.category} ${h.hadithNumber} ${h.narrator} ${h.english} ${h.bengali} ${h.note}`.toLowerCase();
      const normArabic = normalizeArabicForSearch(h.arabic);
      let score = 0;
      for (const tok of tokens) {
        if (tok.length >= 3 && hay.includes(tok)) score += 2;
      }
      if (
        normalizedArabicQuestion.length >= 4 &&
        normArabic.includes(normalizedArabicQuestion)
      ) {
        score += 8;
      }
      return { h, score };
    })
      .filter((x) => x.score >= 4)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    for (const { h } of scoredHadiths) {
      if (!hadiths.some((existing) => existing.hadith.id === h.id)) {
        hadiths.push({
          hadith: h,
          sourceId: 'src-hadith-curated',
          sourceTitle: `${h.collection} #${h.hadithNumber}`,
        });
        trackSource('src-hadith-curated');
      }
    }
  }

  // 5. Dua Retrieval when intent involves Dua/Dhikr/Worship/Quran/General matching verified catalog
  if (
    intent === 'dua' ||
    intent === 'worship' ||
    intent === 'fiqh' ||
    intent === 'quran' ||
    intent === 'general'
  ) {
    const minScore = intent === 'dua' || intent === 'worship' ? 3 : 4;
    const scoredDuas = VERIFIED_DUAS.map((d) => {
      const hay = `${d.category} ${d.title} ${d.titleBengali} ${d.source} ${d.reference} ${d.contextOfUse} ${d.transliteration} ${d.english} ${d.bengali}`.toLowerCase();
      const normArabic = normalizeArabicForSearch(d.arabic);
      let score = 0;
      for (const tok of tokens) {
        if (tok.length >= 3 && hay.includes(tok)) score += 2;
      }
      if (
        normalizedArabicQuestion.length >= 4 &&
        normArabic.includes(normalizedArabicQuestion)
      ) {
        score += 8;
      }
      return { d, score };
    })
      .filter((x) => x.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    for (const { d } of scoredDuas) {
      duas.push({
        dua: d,
        sourceId: 'src-dua-curated',
        sourceTitle: `${d.title} (${d.reference})`,
      });
      trackSource('src-dua-curated');
    }
  }

  return {
    detectedLanguage,
    intent,
    sensitiveCategory,
    explicitQuranRequests: quranRefs.map((r) => ({
      surahNumber: r.surahNumber,
      ayahNumber: r.ayahNumber,
    })),
    invalidReferenceNotices,
    missingHadithNotices,
    ayahs: ayahs.slice(0, 6),
    hadiths: hadiths.slice(0, 4),
    duas: duas.slice(0, 2),
    fiqhEntries,
    sourcesConsulted: Array.from(sourcesConsultedMap.values()),
  };
}

export function assembleRagContext(retrieval: RetrievalResult): string {
  const parts: string[] = [];

  parts.push(
    `[PIPELINE_METADATA] detected_language=${retrieval.detectedLanguage} | intent=${retrieval.intent} | sensitive_category=${retrieval.sensitiveCategory}`
  );

  if (retrieval.invalidReferenceNotices.length > 0) {
    parts.push(
      `[INVALID_REFERENCE_ALERTS]\n${retrieval.invalidReferenceNotices
        .map((n) => `- ${n}`)
        .join('\n')}`
    );
  }

  if (retrieval.missingHadithNotices.length > 0) {
    parts.push(
      `[UNVERIFIED_HADITH_ALERTS]\n${retrieval.missingHadithNotices
        .map((n) => `- ${n}`)
        .join('\n')}`
    );
  }

  const useBn = retrieval.detectedLanguage === 'bn';

  if (retrieval.ayahs.length > 0) {
    parts.push(
      `[RETRIEVED_VERIFIED_QURAN]\n${retrieval.ayahs
        .map(
          (a) =>
            `SOURCE_ID=${a.sourceId} | REF=${a.surahNameEnglish} (${a.surahNumber}:${a.ayahNumber})\nARABIC: ${a.arabic}\n${useBn ? `BN: ${a.bengali || a.english}` : `EN: ${a.english}`}`
        )
        .join('\n---\n')}`
    );
  }

  if (retrieval.hadiths.length > 0) {
    parts.push(
      `[RETRIEVED_VERIFIED_HADITH]\n${retrieval.hadiths
        .map(
          (h) =>
            `SOURCE_ID=${h.sourceId} | COLLECTION=${h.hadith.collection} | NUMBER=${h.hadith.hadithNumber} | BOOK=${h.hadith.book} | GRADING=${h.hadith.authenticity} (${h.hadith.gradingScholarOrSource}) | VERIFICATION=${h.hadith.verificationStatus} | NARRATOR=${h.hadith.narrator}\nARABIC: ${h.hadith.arabic}\n${useBn ? `BN: ${h.hadith.bengali || h.hadith.english}` : `EN: ${h.hadith.english}`}`
        )
        .join('\n---\n')}`
    );
  }

  if (retrieval.duas.length > 0) {
    parts.push(
      `[RETRIEVED_VERIFIED_DUAS]\n${retrieval.duas
        .map(
          (d) =>
            `SOURCE_ID=${d.sourceId} | TITLE=${d.dua.title} | VERIFICATION=${d.dua.verificationStatus} | SOURCE=${d.dua.source} | REFERENCE=${d.dua.reference} | CONTEXT=${d.dua.contextOfUse}\nARABIC: ${d.dua.arabic}\nTRANSLIT: ${d.dua.transliteration}\n${useBn ? `BN: ${d.dua.bengali || d.dua.english}` : `EN: ${d.dua.english}`}`
        )
        .join('\n---\n')}`
    );
  }

  if (retrieval.fiqhEntries.length > 0) {
    parts.push(
      `[RETRIEVED_FIQH_REFERENCE_SUMMARIES]\n${retrieval.fiqhEntries
        .map(
          (f) =>
            `SOURCE_ID=${f.sourceId} | TOPIC=${f.topic}\nSUMMARY: ${f.summary}\nHANAFI: ${f.madhabPositions.hanafi ?? 'N/A'}\nSHAFI: ${f.madhabPositions.shafii ?? 'N/A'}\nMALIKI: ${f.madhabPositions.maliki ?? 'N/A'}\nHANBALI: ${f.madhabPositions.hanbali ?? 'N/A'}\nNOTE: ${f.madhabPositions.generalNote ?? ''}`
        )
        .join('\n---\n')}`
    );
  }

  if (
    retrieval.ayahs.length === 0 &&
    retrieval.hadiths.length === 0 &&
    retrieval.duas.length === 0 &&
    retrieval.fiqhEntries.length === 0
  ) {
    parts.push(
      `[RETRIEVAL_STATUS] No local verified Quran/Hadith/Fiqh records matched directly. Answer cautiously only with well-established general knowledge, do NOT invent exact Hadith numbers, Quran quotes, or book pages, and state clearly when primary source verification is unavailable.`
    );
  }

  return parts.join('\n\n');
}

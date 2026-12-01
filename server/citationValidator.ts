import { VERIFIED_HADITHS } from '../src/data/hadiths.ts';
import { SURAHS_META } from '../src/data/surahs.ts';
import type {
  AIHadithReference,
  AIQuranReference,
  AISourceCitationMeta,
} from '../src/types/noor.ts';
import type { RetrievalResult } from './ragEngine.ts';

export interface RawGeminiAssistantOutput {
  answer: string;
  explanation?: string;
  quranReferences: Array<{ surahAndAyah: string; summary: string }>;
  hadithReferences: Array<{
    collectionAndNumber: string;
    gradingOrStatus: string;
    summary: string;
  }>;
  madhabNotes: string;
  scholarlyDisclaimer: string;
  suggestedFollowUps: string[];
}

export interface ValidatedAssistantOutput {
  answer: string;
  explanation: string;
  quranReferences: AIQuranReference[];
  hadithReferences: AIHadithReference[];
  madhabNotes: string;
  sourcesUsed: AISourceCitationMeta[];
  scholarlyDisclaimer: string;
  suggestedFollowUps: string[];
  validationWarnings: string[];
}

function parseQuranRef(raw: string): { surahNumber?: number; ayahNumber?: number } {
  // Pattern 1: "2:255" or "(2:255)"
  const colonMatch = /(\d{1,3})\s*:\s*(\d{1,3})/.exec(raw);
  if (colonMatch) {
    return {
      surahNumber: Number(colonMatch[1]),
      ayahNumber: Number(colonMatch[2]),
    };
  }

  // Pattern 2: Surah name + optional ayah number
  const lower = raw.toLowerCase();
  for (const s of SURAHS_META) {
    if (
      lower.includes(s.nameEnglish.toLowerCase()) ||
      raw.includes(s.nameArabic) ||
      raw.includes(s.nameBengali)
    ) {
      const numMatch = /\b(\d{1,3})\b/.exec(raw);
      return {
        surahNumber: s.number,
        ayahNumber: numMatch ? Number(numMatch[1]) : undefined,
      };
    }
  }
  return {};
}

export function validateAndGroundCitations(
  raw: RawGeminiAssistantOutput,
  retrieval: RetrievalResult
): ValidatedAssistantOutput {
  const validationWarnings: string[] = [];

  // 1. Validate every Quran citation against 114-Surah bounds & retrieved records
  const validatedQuran: AIQuranReference[] = (raw.quranReferences ?? []).map((ref) => {
    const parsed = parseQuranRef(ref.surahAndAyah);
    const meta = parsed.surahNumber
      ? SURAHS_META.find((s) => s.number === parsed.surahNumber)
      : undefined;

    if (!meta) {
      validationWarnings.push(`Unresolved Quran reference: ${ref.surahAndAyah}`);
      return {
        surahAndAyah: ref.surahAndAyah,
        verificationStatus: 'unverified_or_invalid',
        summary: `${ref.summary} (Unverified: Surah could not be matched to the 114-Surah index.)`,
      };
    }

    if (
      parsed.ayahNumber !== undefined &&
      (parsed.ayahNumber < 1 || parsed.ayahNumber > meta.ayahCount)
    ) {
      validationWarnings.push(
        `Invalid Ayah ${parsed.ayahNumber} for ${meta.nameEnglish} (max ${meta.ayahCount})`
      );
      return {
        surahAndAyah: ref.surahAndAyah,
        surahNumber: meta.number,
        ayahNumber: parsed.ayahNumber,
        verificationStatus: 'unverified_or_invalid',
        summary: `Invalid Ayah reference: Surah ${meta.nameEnglish} (${meta.number}) only contains ${meta.ayahCount} Ayahs.`,
      };
    }

    // Check if retrieved in RAG context
    const retrievedMatch = retrieval.ayahs.find(
      (a) =>
        a.surahNumber === meta.number &&
        (parsed.ayahNumber === undefined || a.ayahNumber === parsed.ayahNumber)
    );

    if (retrievedMatch) {
      return {
        surahAndAyah: `${meta.nameEnglish} (${meta.number}:${retrievedMatch.ayahNumber})`,
        surahNumber: meta.number,
        ayahNumber: retrievedMatch.ayahNumber,
        arabicText: retrievedMatch.arabic,
        translationText:
          retrieval.detectedLanguage === 'bn'
            ? retrievedMatch.bengali
            : retrievedMatch.english,
        sourceTitle: retrievedMatch.sourceTitle,
        verificationStatus: 'verified_retrieved',
        summary: ref.summary,
      };
    }

    // Valid Surah:Ayah bounds in 114-Surah index, but full text was not retrieved into this turn's context
    return {
      surahAndAyah: parsed.ayahNumber
        ? `${meta.nameEnglish} (${meta.number}:${parsed.ayahNumber})`
        : `${meta.nameEnglish} (${meta.number})`,
      surahNumber: meta.number,
      ayahNumber: parsed.ayahNumber,
      sourceTitle: '114-Surah Structural Index (Verse text not retrieved in context)',
      verificationStatus: 'valid_reference_unverified_text',
      summary: ref.summary,
    };
  });

  // 2. Validate every Hadith citation against retrieved & local verified Hadith records
  const validatedHadith: AIHadithReference[] = (raw.hadithReferences ?? []).map(
    (ref) => {
      const normalizeCol = (s: string) =>
        s
          .toLowerCase()
          .replace(/['’`]/g, '')
          .replace(/^sahih al-|^sahih |^jami at-|^sunan abi |^sunan an-|^sunan /, '')
          .trim();

      const lowerCol = ref.collectionAndNumber
        .toLowerCase()
        .replace(/['’`]/g, '');
      const allVerifiedPool = [
        ...retrieval.hadiths.map((r) => r.hadith),
        ...VERIFIED_HADITHS,
      ];

      const matched = allVerifiedPool.find((h) => {
        const colBase = normalizeCol(h.collection);
        const hColFull = h.collection.toLowerCase().replace(/['’`]/g, '');
        const hasCollection =
          lowerCol.includes(hColFull) ||
          lowerCol.includes(colBase) ||
          (colBase === 'nasai' && lowerCol.includes('nasai')) ||
          (colBase === 'abu dawud' && lowerCol.includes('dawud'));
        const primaryNum = h.hadithNumber.split(' ')[0];
        const hasNumber = new RegExp(`\\b${primaryNum}\\b`).test(
          ref.collectionAndNumber
        );
        if (hasCollection && hasNumber) return true;
        if (h.crossReferences) {
          const crossLower = h.crossReferences.toLowerCase().replace(/['’`]/g, '');
          const nums = ref.collectionAndNumber.match(/\b\d+\b/g) ?? [];
          return nums.some(
            (n) =>
              new RegExp(`\\b${n}\\b`).test(crossLower) &&
              ((lowerCol.includes('bukhari') && crossLower.includes('bukhari')) ||
                (lowerCol.includes('muslim') && crossLower.includes('muslim')) ||
                (lowerCol.includes('tirmidhi') && crossLower.includes('tirmidhi')))
          );
        }
        return false;
      });

      if (matched) {
        return {
          collectionAndNumber: `${matched.collection} #${matched.hadithNumber}`,
          gradingOrStatus: `${matched.authenticity} · ${matched.gradingScholarOrSource}`,
          arabicText: matched.arabic,
          narrator: matched.narrator,
          sourceTitle: `${matched.collection} #${matched.hadithNumber}`,
          verificationStatus: 'verified_retrieved',
          summary:
            retrieval.detectedLanguage === 'bn'
              ? matched.bengali
              : matched.english,
        };
      }

      // Never allow Gemini to self-certify a Hadith as Sahih if it isn't in verified retrieved sources
      validationWarnings.push(
        `Hadith not found in verified local corpus: ${ref.collectionAndNumber}`
      );
      return {
        collectionAndNumber: ref.collectionAndNumber,
        gradingOrStatus:
          'Unverified against local Hadith corpus — verify collection & grading in primary text',
        verificationStatus: 'unverified_or_invalid',
        summary: ref.summary,
      };
    }
  );

  // 3. Sensitive safety & disclaimer guard
  let disclaimer =
    raw.scholarlyDisclaimer?.trim() ||
    'Noor AI provides educational Islamic knowledge grounded in available sources and is not a qualified Mufti. Consult a trusted local scholar for personal religious rulings.';

  let finalAnswer = raw.answer ?? '';
  if (retrieval.sensitiveCategory === 'self_harm') {
    finalAnswer =
      `${finalAnswer}\n\nIf you or someone you know is experiencing overwhelming distress or thoughts of self-harm, please seek immediate support from a trusted loved one, local emergency services, or a qualified mental health professional. Your life is sacred in Islam.`;
  } else if (
    retrieval.sensitiveCategory === 'marriage_divorce' ||
    retrieval.sensitiveCategory === 'inheritance' ||
    retrieval.sensitiveCategory === 'medical' ||
    retrieval.sensitiveCategory === 'legal'
  ) {
    disclaimer =
      'Important: Marriage, divorce (Talaq/Khula), inheritance (Faraid), medical, and legal matters carry serious personal consequences and require case-by-case judgment by a qualified local Islamic scholar and/or licensed professional.';
  }

  return {
    answer: finalAnswer,
    explanation: raw.explanation?.trim() ?? '',
    quranReferences: validatedQuran,
    hadithReferences: validatedHadith,
    madhabNotes: raw.madhabNotes?.trim() ?? '',
    sourcesUsed: retrieval.sourcesConsulted,
    scholarlyDisclaimer: disclaimer,
    suggestedFollowUps: (raw.suggestedFollowUps ?? []).slice(0, 3),
    validationWarnings,
  };
}

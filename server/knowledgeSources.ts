export type KnowledgeSourceType =
  | 'quran'
  | 'quran_translation'
  | 'quran_transliteration'
  | 'tafsir'
  | 'hadith'
  | 'hadith_commentary'
  | 'fiqh'
  | 'seerah'
  | 'islamic_history'
  | 'dua'
  | 'reference_book';

export type VerificationStatus =
  | 'verified_primary'
  | 'verified_translation'
  | 'reviewed_reference'
  | 'unverified';

export interface KnowledgeSourceMetadata {
  sourceId: string;
  sourceType: KnowledgeSourceType;
  title: string;
  authorOrCompiler: string;
  language: 'ar' | 'en' | 'bn' | 'multilingual';
  editionOrVersion: string;
  sourceLocation: string;
  provenance: string;
  licenseOrPermission: string;
  verificationStatus: VerificationStatus;
  authorityRank: 1 | 2 | 3 | 4; // 1 = Primary Scripture/Sahih Hadith, 2 = Verified Translation/Dua, 3 = Fiqh Reference/Transliteration
  importDate: string;
  integrityNote: string;
}

const SOURCE_REGISTRY: KnowledgeSourceMetadata[] = [
  {
    sourceId: 'src-quran-uthmani',
    sourceType: 'quran',
    title: 'The Noble Quran (Hafs Uthmani Script)',
    authorOrCompiler: 'Standardized Uthmani Mushaf',
    language: 'ar',
    editionOrVersion: 'quran-uthmani',
    sourceLocation: 'AlQuran.cloud API + data/quran-cache',
    provenance: 'Tanzil / AlQuran.cloud Verified Uthmani Text',
    licenseOrPermission: 'Public religious scripture corpus via AlQuran.cloud API',
    verificationStatus: 'verified_primary',
    authorityRank: 1,
    importDate: '2026-11-30',
    integrityNote: '114 Surahs indexed with exact Ayah counts in src/data/surahs.ts',
  },
  {
    sourceId: 'src-quran-bn-muhiuddin',
    sourceType: 'quran_translation',
    title: 'Bengali Quran Translation (Muhiuddin Khan)',
    authorOrCompiler: 'Maulana Muhiuddin Khan',
    language: 'bn',
    editionOrVersion: 'bn.bengali',
    sourceLocation: 'AlQuran.cloud API + data/quran-cache',
    provenance: 'AlQuran.cloud Verified Bengali Edition',
    licenseOrPermission: 'Open API distribution via AlQuran.cloud',
    verificationStatus: 'verified_translation',
    authorityRank: 2,
    importDate: '2026-11-30',
    integrityNote: 'Ayah-by-Ayah mapped to quran-uthmani',
  },
  {
    sourceId: 'src-quran-en-sahih',
    sourceType: 'quran_translation',
    title: 'English Quran Translation (Saheeh International)',
    authorOrCompiler: 'Saheeh International',
    language: 'en',
    editionOrVersion: 'en.sahih',
    sourceLocation: 'AlQuran.cloud API + data/quran-cache',
    provenance: 'AlQuran.cloud Verified English Edition',
    licenseOrPermission: 'Open API distribution via AlQuran.cloud',
    verificationStatus: 'verified_translation',
    authorityRank: 2,
    importDate: '2026-11-30',
    integrityNote: 'Ayah-by-Ayah mapped to quran-uthmani',
  },
  {
    sourceId: 'src-hadith-curated',
    sourceType: 'hadith',
    title: 'Noor AI Verified Hadith Corpus (Kutub as-Sittah & Riyad as-Salihin)',
    authorOrCompiler:
      'Al-Bukhari, Muslim, At-Tirmidhi, Abu Dawud, An-Nasa’i, Ibn Majah & An-Nawawi',
    language: 'multilingual',
    editionOrVersion: 'v2.0-curated-verified',
    sourceLocation: 'src/data/hadiths.ts',
    provenance:
      'Verified citations across Kutub as-Sittah and Riyad as-Salihin with scholar grading & chapter metadata',
    licenseOrPermission: 'Classical public domain Arabic texts with reviewed translations',
    verificationStatus: 'verified_primary',
    authorityRank: 1,
    importDate: '2026-12-01',
    integrityNote:
      'Includes explicit collection, book, chapter, Hadith number, narrator, authenticity grade, and grading scholar/source',
  },
  {
    sourceId: 'src-dua-curated',
    sourceType: 'dua',
    title: 'Verified Quranic & Prophetic Duas (Hisn al-Muslim / Sahihayn / Sunan)',
    authorOrCompiler: 'Quranic Supplications & Classical Hadith Compilations',
    language: 'multilingual',
    editionOrVersion: 'v2.0-curated-verified',
    sourceLocation: 'src/data/duas.ts',
    provenance:
      'Verified against the Noble Quran, Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami at-Tirmidhi & Ibn Majah',
    licenseOrPermission: 'Curated educational compilation',
    verificationStatus: 'verified_primary',
    authorityRank: 2,
    importDate: '2026-12-01',
    integrityNote:
      'Includes Arabic, English transliteration, optional verified Bengali pronunciation, EN/BN translations, reference, context & verificationStatus',
  },
  {
    sourceId: 'src-fiqh-reference',
    sourceType: 'fiqh',
    title: 'Comparative Sunni Fiqh & Seerah Reference Summaries',
    authorOrCompiler: 'Noor AI Structured Reference Corpus',
    language: 'multilingual',
    editionOrVersion: 'v1.0-reviewed',
    sourceLocation: 'server/fiqhCorpus.ts',
    provenance: 'Mainstream Hanafi, Maliki, Shafi’i, and Hanbali primer summaries',
    licenseOrPermission: 'Original educational summary anchored in primary citations',
    verificationStatus: 'reviewed_reference',
    authorityRank: 3,
    importDate: '2026-11-30',
    integrityNote: 'Never issues binding fatwas; highlights differences respectfully',
  },
];

export function listKnowledgeSources(): KnowledgeSourceMetadata[] {
  return [...SOURCE_REGISTRY].sort((a, b) => a.authorityRank - b.authorityRank);
}

export function getKnowledgeSourceById(
  sourceId: string
): KnowledgeSourceMetadata | undefined {
  return SOURCE_REGISTRY.find((s) => s.sourceId === sourceId);
}

export function registerKnowledgeSource(meta: KnowledgeSourceMetadata): void {
  if (meta.verificationStatus === 'unverified') {
    throw new Error('Cannot register unverified source directly into active RAG registry.');
  }
  const existingIdx = SOURCE_REGISTRY.findIndex((s) => s.sourceId === meta.sourceId);
  if (existingIdx >= 0) {
    SOURCE_REGISTRY[existingIdx] = meta;
  } else {
    SOURCE_REGISTRY.push(meta);
  }
}

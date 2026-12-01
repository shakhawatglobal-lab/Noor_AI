import type { DuaCategory, DuaItem, HadithCategory, HadithCollection, HadithItem } from '../types/noor';

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const HAS_ARABIC_LETTERS_REGEX = /[\u0621-\u064A]/;

export function normalizeArabicForSearch(text: string): string {
  return text
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface DatasetValidationReport {
  valid: boolean;
  itemCount: number;
  errors: string[];
  warnings: string[];
}

export function validateSingleDua(item: Partial<DuaItem>): string[] {
  const errs: string[] = [];
  if (!item.id || !item.id.trim()) errs.push('Missing Dua id.');
  if (!item.title || !item.title.trim()) errs.push(`${item.id ?? 'unknown'}: Missing English title.`);
  if (!item.titleBengali || !item.titleBengali.trim()) errs.push(`${item.id ?? 'unknown'}: Missing Bengali title.`);
  if (!item.titleArabic || !HAS_ARABIC_LETTERS_REGEX.test(item.titleArabic)) {
    errs.push(`${item.id ?? 'unknown'}: Missing or invalid Arabic title.`);
  }
  if (!item.arabic || !HAS_ARABIC_LETTERS_REGEX.test(item.arabic)) {
    errs.push(`${item.id ?? 'unknown'}: Missing or invalid Arabic Dua text.`);
  }
  if (!item.english || !item.english.trim()) errs.push(`${item.id ?? 'unknown'}: Missing English translation.`);
  if (!item.bengali || !item.bengali.trim()) errs.push(`${item.id ?? 'unknown'}: Missing Bengali translation.`);
  if (!item.source || !item.source.trim()) errs.push(`${item.id ?? 'unknown'}: Missing primary source.`);
  if (!item.reference || !item.reference.trim()) errs.push(`${item.id ?? 'unknown'}: Missing source reference.`);
  if (!item.contextOfUse || !item.contextOfUse.trim()) errs.push(`${item.id ?? 'unknown'}: Missing context of use.`);
  if (!item.provenance || !item.provenance.trim()) errs.push(`${item.id ?? 'unknown'}: Missing dataset provenance.`);
  if (!item.verificationStatus || item.verificationStatus === 'unverified') {
    errs.push(`${item.id ?? 'unknown'}: Unverified Dua cannot be included in verified catalog.`);
  }
  return errs;
}

export function validateDuaDataset(
  duas: DuaItem[],
  declaredCategories: DuaCategory[]
): DatasetValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const seenArabic = new Set<string>();

  for (const dua of duas) {
    errors.push(...validateSingleDua(dua));

    if (seenIds.has(dua.id)) {
      errors.push(`Duplicate Dua ID: ${dua.id}`);
    }
    seenIds.add(dua.id);

    const normAr = normalizeArabicForSearch(dua.arabic);
    if (seenArabic.has(normAr)) {
      errors.push(`Duplicate Arabic Dua text detected on ID: ${dua.id}`);
    }
    seenArabic.add(normAr);

    if (!dua.transliterationBengali) {
      warnings.push(`${dua.id}: Bengali transliteration not provided (must show unavailable state).`);
    }
  }

  for (const cat of declaredCategories) {
    if (!duas.some((d) => d.category === cat)) {
      errors.push(`Empty Dua category declared: ${cat}`);
    }
  }

  return {
    valid: errors.length === 0,
    itemCount: duas.length,
    errors,
    warnings,
  };
}

export function validateSingleHadith(item: Partial<HadithItem>): string[] {
  const errs: string[] = [];
  if (!item.id || !item.id.trim()) errs.push('Missing Hadith id.');
  if (!item.collection || !item.collection.trim()) errs.push(`${item.id ?? 'unknown'}: Missing collection.`);
  if (!item.hadithNumber || !item.hadithNumber.trim()) errs.push(`${item.id ?? 'unknown'}: Missing Hadith number.`);
  if (!item.book || !item.book.trim()) errs.push(`${item.id ?? 'unknown'}: Missing book name.`);
  if (!item.chapter || !item.chapter.trim()) errs.push(`${item.id ?? 'unknown'}: Missing chapter name.`);
  if (!item.narrator || !item.narrator.trim()) errs.push(`${item.id ?? 'unknown'}: Missing narrator.`);
  if (!item.arabic || !HAS_ARABIC_LETTERS_REGEX.test(item.arabic)) {
    errs.push(`${item.id ?? 'unknown'}: Missing or invalid Arabic matn.`);
  }
  if (!item.english || !item.english.trim()) errs.push(`${item.id ?? 'unknown'}: Missing English translation.`);
  if (!item.bengali || !item.bengali.trim()) errs.push(`${item.id ?? 'unknown'}: Missing Bengali translation.`);
  if (!item.authenticity) errs.push(`${item.id ?? 'unknown'}: Missing authenticity grade.`);
  if (!item.gradingScholarOrSource || !item.gradingScholarOrSource.trim()) {
    errs.push(`${item.id ?? 'unknown'}: Missing scholar/source grading attribution.`);
  }
  if (!item.provenance || !item.provenance.trim()) errs.push(`${item.id ?? 'unknown'}: Missing provenance.`);
  if (!item.verificationStatus || item.verificationStatus === 'unverified') {
    errs.push(`${item.id ?? 'unknown'}: Unverified Hadith cannot be placed in verified catalog.`);
  }
  return errs;
}

export function validateHadithDataset(
  hadiths: HadithItem[],
  declaredCategories: HadithCategory[],
  declaredCollections: HadithCollection[]
): DatasetValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const seenColNum = new Set<string>();
  const seenArabic = new Set<string>();

  for (const h of hadiths) {
    errors.push(...validateSingleHadith(h));

    if (seenIds.has(h.id)) {
      errors.push(`Duplicate Hadith ID: ${h.id}`);
    }
    seenIds.add(h.id);

    const colNumKey = `${h.collection}::${h.hadithNumber}`;
    if (seenColNum.has(colNumKey)) {
      errors.push(`Duplicate collection + number: ${colNumKey}`);
    }
    seenColNum.add(colNumKey);

    const normAr = normalizeArabicForSearch(h.arabic);
    if (seenArabic.has(normAr)) {
      errors.push(`Duplicate Arabic Hadith text detected on ID: ${h.id}`);
    }
    seenArabic.add(normAr);
  }

  for (const cat of declaredCategories) {
    if (!hadiths.some((h) => h.category === cat)) {
      errors.push(`Empty Hadith category declared: ${cat}`);
    }
  }

  for (const col of declaredCollections) {
    if (!hadiths.some((h) => h.collection === col)) {
      errors.push(`Empty Hadith collection declared: ${col}`);
    }
  }

  return {
    valid: errors.length === 0,
    itemCount: hadiths.length,
    errors,
    warnings,
  };
}

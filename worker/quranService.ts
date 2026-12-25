import { VERIFIED_BENGALI_TRANSLITERATION } from '../server/bengaliTransliteration.ts';
import { SURAHS_META } from '../src/data/surahs.ts';
import type { AyahItem, SurahDetail } from '../src/types/noor.ts';
import {
  getAllCachedSurahsFromD1,
  getCachedSurahFromD1,
  saveCachedSurahToD1,
} from './db.ts';
import { getLiveContentManifest } from './liveContentDb.ts';
import { computeExpectedSurahRevision } from '../src/utils/liveContent.ts';

interface AlQuranEditionAyah {
  number: number;
  text: string;
  numberInSurah: number;
}

interface AlQuranEditionData {
  number: number;
  ayahs: AlQuranEditionAyah[];
}

const VERIFIED_FALLBACK: Record<number, AyahItem[]> = {
  1: [
    {
      number: 1,
      numberInSurah: 1,
      arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
      english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
      bengali: 'পরম করুণাময় অতি দয়ালু আল্লাহর নামে শুরু করছি।',
      transliterationEnglish: 'Bismillaahir Rahmaanir Raheem',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][0],
      tafsir:
        'Every Surah (except At-Tawbah) opens with Bismillah, invoking Allah’s mercy and blessing before recitation and action.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001001.mp3',
    },
    {
      number: 2,
      numberInSurah: 2,
      arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
      english: '[All] praise is [due] to Allah, Lord of the worlds -',
      bengali: 'যাবতীয় প্রশংসা একমাত্র আল্লাহর জন্য, যিনি সকল সৃষ্টির প্রতিপালক।',
      transliterationEnglish: "Alhamdu lillaahi Rabbil 'aalameen",
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][1],
      tafsir:
        'Al-Hamd combines gratitude and praise for Allah’s perfection and His nurturing care over every realm of creation.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001002.mp3',
    },
    {
      number: 3,
      numberInSurah: 3,
      arabic: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
      english: 'The Entirely Merciful, the Especially Merciful,',
      bengali: 'যিনি পরম করুণাময়, অতি দয়ালু।',
      transliterationEnglish: 'Ar-Rahmaanir-Raheem',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][2],
      tafsir:
        'Ar-Rahman expresses vast mercy encompassing all creation; Ar-Rahim expresses enduring, special mercy to believers.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001003.mp3',
    },
    {
      number: 4,
      numberInSurah: 4,
      arabic: 'مَٰلِكِ يَوْمِ ٱلدِّينِ',
      english: 'Sovereign of the Day of Recompense.',
      bengali: 'বিচার দিবসের একমাত্র মালিক।',
      transliterationEnglish: 'Maaliki Yawmid-Deen',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][3],
      tafsir:
        'Reminds the believer of accountability and ultimate justice on the Day of Judgment.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001004.mp3',
    },
    {
      number: 5,
      numberInSurah: 5,
      arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      english: 'It is You we worship and You we ask for help.',
      bengali: 'আমরা কেবল আপনারই ইবাদত করি এবং কেবল আপনারই সাহায্য প্রার্থনা করি।',
      transliterationEnglish: "Iyyaaka na'budu wa Iyyaaka nasta'een",
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][4],
      tafsir:
        'The core covenant of Tawhid: worship and ultimate reliance belong exclusively to Allah.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001005.mp3',
    },
    {
      number: 6,
      numberInSurah: 6,
      arabic: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
      english: 'Guide us to the straight path -',
      bengali: 'আমাদেরকে সরল ও সঠিক পথ প্রদর্শন করুন।',
      transliterationEnglish: 'Ihdinas-Siraatal-Mustaqeem',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][5],
      tafsir:
        'A daily supplication for clarity, steadiness, and continuous moral and spiritual guidance.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001006.mp3',
    },
    {
      number: 7,
      numberInSurah: 7,
      arabic: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
      english:
        'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.',
      bengali:
        'তাদের পথ, যাদেরকে আপনি অনুগ্রহ করেছেন; তাদের পথ নয়, যারা আপনার ক্রোধে পতিত এবং যারা পথভ্রষ্ট।',
      transliterationEnglish:
        "Siraatal-lazeena an'amta 'alaihim ghayril-maghdoobi 'alaihim wa lad-daaalleen",
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[1][6],
      tafsir:
        'Asks to follow the path of the prophets, truthful, martyrs, and righteous who unite knowledge with sincere action.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001007.mp3',
    },
  ],
  112: [
    {
      number: 6222,
      numberInSurah: 1,
      arabic: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      english: 'Say, "He is Allah, [who is] One,',
      bengali: 'বলুন, তিনিই আল্লাহ, এক ও অদ্বিতীয়।',
      transliterationEnglish: 'Qul huwal laahu ahad',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[112][0],
      tafsir: 'Affirmation of Allah’s absolute, indivisible Oneness (Tawhid).',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112001.mp3',
    },
    {
      number: 6223,
      numberInSurah: 2,
      arabic: 'ٱللَّهُ ٱلصَّمَدُ',
      english: 'Allah, the Eternal Refuge.',
      bengali: 'আল্লাহ অমুখাপেক্ষী, সকলেই তাঁর মুখাপেক্ষী।',
      transliterationEnglish: 'Allaahus-Samad',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[112][1],
      tafsir: 'As-Samad means the Self-Sufficient Master upon whom all creation depends.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112002.mp3',
    },
    {
      number: 6224,
      numberInSurah: 3,
      arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
      english: 'He neither begets nor is born,',
      bengali: 'তিনি কাউকে জন্ম দেননি এবং তাঁকেও জন্ম দেওয়া হয়নি।',
      transliterationEnglish: 'Lam yalid wa lam yoolad',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[112][2],
      tafsir: 'Negates any biological origin, offspring, or likeness to created beings.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112003.mp3',
    },
    {
      number: 6225,
      numberInSurah: 4,
      arabic: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      english: 'Nor is there to Him any equivalent."',
      bengali: 'আর তাঁর সমতুল্য কেউই নেই।',
      transliterationEnglish: 'Wa lam yakul-lahoo kufuwan ahad',
      transliterationBengali: VERIFIED_BENGALI_TRANSLITERATION[112][3],
      tafsir: 'Nothing in creation resembles Allah in essence, attributes, or sovereignty.',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112004.mp3',
    },
  ],
};

function attachBengaliTransliteration(
  surahNumber: number,
  ayahs: AyahItem[]
): {
  ayahs: AyahItem[];
  hasVerifiedBengaliTranslit: boolean;
  bengaliTranslitNote: string;
} {
  const verifiedBn = VERIFIED_BENGALI_TRANSLITERATION[surahNumber];
  const hasVerified = Boolean(verifiedBn && verifiedBn.length === ayahs.length);

  const enriched = ayahs.map((a, idx) => ({
    ...a,
    transliterationBengali: hasVerified ? verifiedBn[idx] : undefined,
  }));

  return {
    ayahs: enriched,
    hasVerifiedBengaliTranslit: hasVerified,
    bengaliTranslitNote: hasVerified
      ? 'Reviewed Ayah-by-Ayah Bengali pronunciation guide (বাংলা উচ্চারণ). Pronunciation aids are not a translation and do not replace reciting the Arabic Quran.'
      : 'A verified Ayah-by-Ayah Bengali pronunciation dataset is currently available for selected daily Surahs (Al-Fatihah, Al-Qadr, Al-Asr, and Al-Fil through An-Nas). To uphold Quranic integrity, QALB does not fabricate unverified Bengali transliterations for remaining Surahs—please use the Arabic text, verified English Transliteration, or Mishary Alafasy audio recitation.',
  };
}

export async function getSurahDetail(
  db: D1Database,
  surahNumber: number,
  ctx?: ExecutionContext
): Promise<SurahDetail> {
  const meta = SURAHS_META.find((s) => s.number === surahNumber);
  if (!meta) {
    throw new Error(`Invalid Surah number: ${surahNumber}`);
  }

  let expectedRevision = 1;
  try {
    const manifest = await getLiveContentManifest(db);
    expectedRevision = computeExpectedSurahRevision(
      surahNumber,
      manifest.quranRevision,
      manifest.quranSurahRevisions
    );
  } catch {
    expectedRevision = 1;
  }

  // 1. Check Workers D1 quran_surah_cache
  try {
    const cached = await getCachedSurahFromD1(db, surahNumber);
    const cachedRev =
      typeof cached?.contentRevision === 'number' && Number.isFinite(cached.contentRevision)
        ? Math.floor(cached.contentRevision)
        : 1;
    if (
      cached &&
      Array.isArray(cached.ayahs) &&
      cached.ayahs.length > 0 &&
      typeof cached.ayahs[0]?.transliterationEnglish === 'string' &&
      cachedRev >= expectedRevision
    ) {
      const attached = attachBengaliTransliteration(surahNumber, cached.ayahs);
      return {
        ...cached,
        ayahs: attached.ayahs,
        hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
        bengaliTranslitNote: attached.bengaliTranslitNote,
        contentRevision: cachedRev,
      };
    }
  } catch {
    // non-fatal, continue to live fetch or fallback
  }

  // 2. Fetch live verified editions from AlQuran.cloud
  try {
    const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,bn.bengali,en.transliteration`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`Quran API returned ${res.status}`);
    }

    const json = (await res.json()) as {
      code: number;
      data: AlQuranEditionData[];
    };

    if (!json.data || json.data.length < 4) {
      throw new Error('Incomplete edition data returned');
    }

    const [arabicEd, englishEd, bengaliEd, englishTranslitEd] = json.data;
    const rawAyahs: AyahItem[] = arabicEd.ayahs.map((ar, idx) => ({
      number: ar.number,
      numberInSurah: ar.numberInSurah,
      arabic: ar.text,
      english: englishEd.ayahs[idx]?.text ?? '',
      bengali: bengaliEd.ayahs[idx]?.text ?? '',
      transliterationEnglish: englishTranslitEd.ayahs[idx]?.text ?? '',
      audioUrl: `https://verses.quran.foundation/Alafasy/mp3/${String(surahNumber).padStart(3, '0')}${String(ar.numberInSurah).padStart(3, '0')}.mp3`,
    }));

    const attached = attachBengaliTransliteration(surahNumber, rawAyahs);
    const detail: SurahDetail = {
      meta,
      ayahs: attached.ayahs,
      source:
        'AlQuran.cloud · Uthmani Script · Muhiuddin Khan (BN) · Saheeh International (EN) · English Transliteration (en.transliteration) · Mishary Alafasy Audio',
      hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
      bengaliTranslitNote: attached.bengaliTranslitNote,
      contentRevision: expectedRevision,
    };

    const persistPromise = saveCachedSurahToD1(db, surahNumber, detail).catch(() => {});
    if (ctx) {
      ctx.waitUntil(persistPromise);
    } else {
      await persistPromise;
    }

    return detail;
  } catch (err) {
    if (VERIFIED_FALLBACK[surahNumber]) {
      const attached = attachBengaliTransliteration(
        surahNumber,
        VERIFIED_FALLBACK[surahNumber]
      );
      return {
        meta,
        ayahs: attached.ayahs,
        source:
          'Verified Offline Corpus · Uthmani Script · Saheeh International · English Transliteration',
        hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
        bengaliTranslitNote: attached.bengaliTranslitNote,
      };
    }
    throw err instanceof Error
      ? err
      : new Error('Unable to load verified Quran text at this time.');
  }
}

export async function getLocalCachedOrFallbackSurahs(db: D1Database): Promise<SurahDetail[]> {
  const result: SurahDetail[] = [];
  const seen = new Set<number>();

  try {
    const cachedList = await getAllCachedSurahsFromD1(db);
    for (const cached of cachedList) {
      const num = cached?.meta?.number;
      if (!Number.isInteger(num) || seen.has(num)) continue;
      const attached = attachBengaliTransliteration(num, cached.ayahs);
      result.push({
        ...cached,
        ayahs: attached.ayahs,
        hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
        bengaliTranslitNote: attached.bengaliTranslitNote,
      });
      seen.add(num);
    }
  } catch {
    // non-fatal
  }

  for (const numStr of Object.keys(VERIFIED_FALLBACK)) {
    const num = Number(numStr);
    if (seen.has(num)) continue;
    const meta = SURAHS_META.find((s) => s.number === num);
    if (!meta) continue;
    const attached = attachBengaliTransliteration(num, VERIFIED_FALLBACK[num]);
    result.push({
      meta,
      ayahs: attached.ayahs,
      source:
        'Verified Offline Corpus · Uthmani Script · Saheeh International · English Transliteration',
      hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
      bengaliTranslitNote: attached.bengaliTranslitNote,
    });
    seen.add(num);
  }

  return result.sort((a, b) => a.meta.number - b.meta.number);
}

export async function searchQuranVerses(query: string): Promise<{
  surahMatches: typeof SURAHS_META;
  ayahMatches: Array<{
    surahNumber: number;
    surahNameEnglish: string;
    numberInSurah: number;
    english: string;
    arabic?: string;
  }>;
}> {
  const q = query.trim().toLowerCase();
  const surahMatches = SURAHS_META.filter(
    (s) =>
      s.nameEnglish.toLowerCase().includes(q) ||
      s.meaningEnglish.toLowerCase().includes(q) ||
      s.nameArabic.includes(query.trim()) ||
      s.nameBengali.includes(query.trim()) ||
      String(s.number) === q
  );

  if (q.length < 3) {
    return { surahMatches, ayahMatches: [] };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.alquran.cloud/v1/search/${encodeURIComponent(query.trim())}/all/en.sahih`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) {
      return { surahMatches, ayahMatches: [] };
    }
    const json = (await res.json()) as {
      data?: {
        matches?: Array<{
          numberInSurah: number;
          text: string;
          surah: { number: number; englishName: string };
        }>;
      };
    };
    const matches = (json.data?.matches ?? []).slice(0, 12).map((m) => ({
      surahNumber: m.surah.number,
      surahNameEnglish: m.surah.englishName,
      numberInSurah: m.numberInSurah,
      english: m.text,
    }));
    return { surahMatches, ayahMatches: matches };
  } catch {
    return { surahMatches, ayahMatches: [] };
  }
}

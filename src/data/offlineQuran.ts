import type { AyahItem, SurahDetail } from '../types/noor';
import {
  getCachedFullBengaliPronunciation,
  hasActiveRemotePronunciation,
  type BengaliPronunciationMap,
} from './bengaliPronunciationLoader';
import { SURAHS_META } from './surahs';
import {
  VERIFIED_BENGALI_NOTE_AVAILABLE,
  VERIFIED_BENGALI_NOTE_MISSING,
  VERIFIED_BENGALI_TRANSLITERATION,
} from './verifiedBengaliTranslit';

export function attachVerifiedBengaliTranslitClient(
  surahNumber: number,
  ayahs: AyahItem[],
  fullMap?: BengaliPronunciationMap | null
): {
  ayahs: AyahItem[];
  hasVerifiedBengaliTranslit: boolean;
  bengaliTranslitNote: string;
} {
  const curatedBn = VERIFIED_BENGALI_TRANSLITERATION[surahNumber];
  const resolvedMap = fullMap ?? getCachedFullBengaliPronunciation();
  const bundledBn = resolvedMap?.[String(surahNumber)];
  const remoteActive = hasActiveRemotePronunciation();
  const verifiedBn = remoteActive
    ? bundledBn && bundledBn.length === ayahs.length
      ? bundledBn
      : curatedBn && curatedBn.length === ayahs.length
        ? curatedBn
        : undefined
    : curatedBn && curatedBn.length === ayahs.length
      ? curatedBn
      : bundledBn && bundledBn.length === ayahs.length
        ? bundledBn
        : undefined;
  const hasVerified = Boolean(verifiedBn && verifiedBn.length === ayahs.length);

  const enriched = ayahs.map((a, idx) => ({
    ...a,
    transliterationBengali: hasVerified
      ? verifiedBn![idx]
      : a.transliterationBengali || undefined,
  }));

  const allHaveExisting =
    enriched.length > 0 &&
    enriched.every((a) => Boolean(a.transliterationBengali && a.transliterationBengali.trim()));

  return {
    ayahs: enriched,
    hasVerifiedBengaliTranslit: hasVerified || allHaveExisting,
    bengaliTranslitNote:
      hasVerified || allHaveExisting
        ? VERIFIED_BENGALI_NOTE_AVAILABLE
        : VERIFIED_BENGALI_NOTE_MISSING,
  };
}

function buildStaticSurah(number: number, ayahs: AyahItem[]): SurahDetail {
  const meta = SURAHS_META.find((s) => s.number === number)!;
  const attached = attachVerifiedBengaliTranslitClient(number, ayahs);
  return {
    meta,
    ayahs: attached.ayahs,
    source:
      'Bundled Offline Verified Corpus · Uthmani Script · Muhiuddin Khan (BN) · Saheeh International (EN) · English Transliteration',
    hasVerifiedBengaliTranslit: attached.hasVerifiedBengaliTranslit,
    bengaliTranslitNote: attached.bengaliTranslitNote,
  };
}

// Pre-bundled verified Surahs immediately available offline before any network call
export const BUNDLED_OFFLINE_SURAHS: Record<number, SurahDetail> = {
  1: buildStaticSurah(1, [
    {
      number: 1,
      numberInSurah: 1,
      arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
      english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
      bengali: 'পরম করুণাময় অতি দয়ালু আল্লাহর নামে শুরু করছি।',
      transliterationEnglish: 'Bismillaahir Rahmaanir Raheem',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001001.mp3',
    },
    {
      number: 2,
      numberInSurah: 2,
      arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
      english: '[All] praise is [due] to Allah, Lord of the worlds -',
      bengali: 'যাবতীয় প্রশংসা একমাত্র আল্লাহর জন্য, যিনি সকল সৃষ্টির প্রতিপালক।',
      transliterationEnglish: "Alhamdu lillaahi Rabbil 'aalameen",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001002.mp3',
    },
    {
      number: 3,
      numberInSurah: 3,
      arabic: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
      english: 'The Entirely Merciful, the Especially Merciful,',
      bengali: 'যিনি পরম করুণাময়, অতি দয়ালু।',
      transliterationEnglish: 'Ar-Rahmaanir-Raheem',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001003.mp3',
    },
    {
      number: 4,
      numberInSurah: 4,
      arabic: 'مَٰلِكِ يَوْمِ ٱلدِّينِ',
      english: 'Sovereign of the Day of Recompense.',
      bengali: 'বিচার দিবসের একমাত্র মালিক।',
      transliterationEnglish: 'Maaliki Yawmid-Deen',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001004.mp3',
    },
    {
      number: 5,
      numberInSurah: 5,
      arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      english: 'It is You we worship and You we ask for help.',
      bengali: 'আমরা কেবল আপনারই ইবাদত করি এবং কেবল আপনারই সাহায্য প্রার্থনা করি।',
      transliterationEnglish: "Iyyaaka na'budu wa Iyyaaka nasta'een",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001005.mp3',
    },
    {
      number: 6,
      numberInSurah: 6,
      arabic: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
      english: 'Guide us to the straight path -',
      bengali: 'আমাদেরকে সরল ও সঠিক পথ প্রদর্শন করুন।',
      transliterationEnglish: 'Ihdinas-Siraatal-Mustaqeem',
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
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/001007.mp3',
    },
  ]),
  105: buildStaticSurah(105, [
    {
      number: 6189,
      numberInSurah: 1,
      arabic:
        'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَٰبِ ٱلْفِيلِ',
      english:
        'Have you not considered, [O Muhammad], how your Lord dealt with the companions of the elephant?',
      bengali: 'আপনি কি দেখেননি আপনার পালনকর্তা হস্তীবাহিনীর সাথে কিরূপ ব্যবহার করেছেন?',
      transliterationEnglish: "Alam tara kaifa fa'ala rabbuka bi ashaabil feel",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/105001.mp3',
    },
    {
      number: 6190,
      numberInSurah: 2,
      arabic: 'أَلَمْ يَجْعَلْ كَيْدَهُمْ فِى تَضْلِيلٍۢ',
      english: 'Did He not make their plan into misguidance?',
      bengali: 'তিনি কি তাদের চক্রান্ত নস্যাৎ করে দেননি?',
      transliterationEnglish: "Alam yaj'al kai dahum fee tad leel",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/105002.mp3',
    },
    {
      number: 6191,
      numberInSurah: 3,
      arabic: 'وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ',
      english: 'And He sent against them birds in flocks,',
      bengali: 'তিনি তাদের উপর প্রেরণ করেছেন ঝাঁকে ঝাঁকে পাখী,',
      transliterationEnglish: "Wa arsala 'alaihim tairan abaabeel",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/105003.mp3',
    },
    {
      number: 6192,
      numberInSurah: 4,
      arabic: 'تَرْمِيهِم بِحِجَارَةٍۢ مِّن سِجِّيلٍۢ',
      english: 'Striking them with stones of hard clay,',
      bengali: 'যারা তাদের উপর পাথরের কংকর নিক্ষেপ করছিল।',
      transliterationEnglish: 'Tar meehim bi hi jaaratim min sij jeel',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/105004.mp3',
    },
    {
      number: 6193,
      numberInSurah: 5,
      arabic: 'فَجَعَلَهُمْ كَعَصْفٍۢ مَّأْكُولٍۭ',
      english: 'And He made them like eaten straw.',
      bengali: 'অতঃপর তিনি তাদেরকে ভক্ষিত তৃণসদৃশ করে দেন।',
      transliterationEnglish: "Faja 'alahum ka'asfim m'akool",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/105005.mp3',
    },
  ]),
  112: buildStaticSurah(112, [
    {
      number: 6222,
      numberInSurah: 1,
      arabic: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      english: 'Say, "He is Allah, [who is] One,',
      bengali: 'বলুন, তিনিই আল্লাহ, এক ও অদ্বিতীয়।',
      transliterationEnglish: 'Qul huwal laahu ahad',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112001.mp3',
    },
    {
      number: 6223,
      numberInSurah: 2,
      arabic: 'ٱللَّهُ ٱلصَّمَدُ',
      english: 'Allah, the Eternal Refuge.',
      bengali: 'আল্লাহ অমুখাপেক্ষী, সকলেই তাঁর মুখাপেক্ষী।',
      transliterationEnglish: 'Allaahus-Samad',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112002.mp3',
    },
    {
      number: 6224,
      numberInSurah: 3,
      arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
      english: 'He neither begets nor is born,',
      bengali: 'তিনি কাউকে জন্ম দেননি এবং তাঁকেও জন্ম দেওয়া হয়নি।',
      transliterationEnglish: 'Lam yalid wa lam yoolad',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112003.mp3',
    },
    {
      number: 6225,
      numberInSurah: 4,
      arabic: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      english: 'Nor is there to Him any equivalent."',
      bengali: 'আর তাঁর সমতুল্য কেউই নেই।',
      transliterationEnglish: 'Wa lam yakul-lahoo kufuwan ahad',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/112004.mp3',
    },
  ]),
  114: buildStaticSurah(114, [
    {
      number: 6231,
      numberInSurah: 1,
      arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ',
      english: 'Say, "I seek refuge in the Lord of mankind,',
      bengali: 'বলুন, আমি আশ্রয় গ্রহণ করিতেছি মানুষের পালনকর্তার,',
      transliterationEnglish: "Qul a'uzu birabbin naas",
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114001.mp3',
    },
    {
      number: 6232,
      numberInSurah: 2,
      arabic: 'مَلِكِ ٱلنَّاسِ',
      english: 'The Sovereign of mankind.',
      bengali: 'মানুষের অধিপতির,',
      transliterationEnglish: 'Malikin naas',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114002.mp3',
    },
    {
      number: 6233,
      numberInSurah: 3,
      arabic: 'إِلَٰهِ ٱلنَّاسِ',
      english: 'The God of mankind,',
      bengali: 'মানুষের মা’বুদের',
      transliterationEnglish: 'Ilaahin naas',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114003.mp3',
    },
    {
      number: 6234,
      numberInSurah: 4,
      arabic: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ',
      english: 'From the evil of the retreating whisperer -',
      bengali: 'তার অনিষ্ট থেকে, যে কুমন্ত্রণা দেয় ও আত্নগোপন করে,',
      transliterationEnglish: 'Min sharril was waasil khannaas',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114004.mp3',
    },
    {
      number: 6235,
      numberInSurah: 5,
      arabic: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ',
      english: 'Who whispers [evil] into the breasts of mankind -',
      bengali: 'যে কুমন্ত্রণা দেয় মানুষের অন্তরে',
      transliterationEnglish: 'Al lazee yuwas wisu fee sudoorin naas',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114005.mp3',
    },
    {
      number: 6236,
      numberInSurah: 6,
      arabic: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
      english: 'From among the jinn and mankind."',
      bengali: 'জ্বিনের মধ্য থেকে অথবা মানুষের মধ্য থেকে।',
      transliterationEnglish: 'Minal jinnati wan naas',
      audioUrl: 'https://verses.quran.foundation/Alafasy/mp3/114006.mp3',
    },
  ]),
};

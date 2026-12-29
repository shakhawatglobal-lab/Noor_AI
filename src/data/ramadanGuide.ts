import type { AppLanguage } from '../types/noor';

export interface RamadanMasailItem {
  id: string;
  title: Record<AppLanguage, string>;
  summary: Record<AppLanguage, string>;
  evidence: Record<AppLanguage, string>;
  source: string;
  fiqhNote?: Record<AppLanguage, string>;
}

export const RAMADAN_MASAIL_ITEMS: RamadanMasailItem[] = [
  {
    id: 'niyyah',
    title: {
      en: 'Intention (Niyyah) for Fasting',
      bn: 'রোজার নিয়ত',
      ar: 'نية الصيام',
    },
    summary: {
      en: 'Intention is in the heart; no specific Arabic phrase is required. Decide before Fajr for obligatory Ramadan fasts.',
      bn: 'নিয়ত অন্তরের সংকল্প; নির্দিষ্ট কোনো আরবি বাক্য জরুরি নয়। ফরজ রোজার জন্য ফজরের আগেই নিয়ত করা উত্তম।',
      ar: 'النية محلها القلب ولا يشترط التلفظ بها، وتُعقد قبل الفجر لصيام الفرض.',
    },
    evidence: {
      en: 'Actions are judged by intentions (Sahih al-Bukhari 1). Eating Sehri with the intent to fast fulfills niyyah.',
      bn: 'সকল আমল নিয়তের উপর নির্ভরশীল (সহিহ বুখারী ১)। রোজার উদ্দেশ্যে সাহরি খাওয়াও নিয়তের অন্তর্ভুক্ত।',
      ar: '«إنما الأعمال بالنيات» (متفق عليه). والسحور بنية الصيام يكفي.',
    },
    source: 'Sahih al-Bukhari 1 · Sunan Abi Dawud 2454',
    fiqhNote: {
      en: 'Hanafi: niyyah may be made until before mid-day (dahwah kubra) if nothing invalidated the fast. Majority (Shafi’i, Maliki, Hanbali): required before Fajr.',
      bn: 'হানাফি মতে কিছু না খেলে দ্বিপ্রহরের আগ পর্যন্ত নিয়ত করা যায়। অন্যান্য ইমামদের মতে ফজরের আগেই জরুরি।',
      ar: 'الحنفية: يجوز حتى قبل نصف النهار الشرعي إن لم يقع مفطر. الجمهور: قبل الفجر.',
    },
  },
  {
    id: 'sehri-imsak',
    title: {
      en: 'Sehri Cutoff & Imsak',
      bn: 'সাহরির শেষ সময় ও ইমসাক',
      ar: 'وقت السحور والإمساك',
    },
    summary: {
      en: 'Fasting begins strictly at true dawn (Fajr). Imsak (5–15 min earlier) is only a precaution, not a mandatory stop.',
      bn: 'প্রকৃত রোজা শুরু হয় ফজরের ওয়াক্তে। ইমসাক (৫–১৫ মিনিট আগে) কেবল সতর্কতামূলক, বাধ্যতামূলক নয়।',
      ar: 'يبدأ الصيام بطلوع الفجر الصادق. والإمساك قبل ذلك للاحتياط فقط وليس فرضاً.',
    },
    evidence: {
      en: '“Eat and drink until the white thread of dawn becomes distinct to you from the black thread.” (Quran 2:187)',
      bn: '“তোমরা পানাহার করো যতক্ষণ না রাতের কালো রেখা থেকে ভোরের সাদা রেখা স্পষ্ট হয়।” (সূরা বাকারা ২:১৮৭)',
      ar: '﴿وَكُلُوا وَاشْرَبُوا حَتَّىٰ يَتَبَيَّنَ لَكُمُ الْخَيْطُ الْأَبْيَضُ مِنَ الْخَيْطِ الْأَسْوَدِ مِنَ الْفَجْرِ﴾ (البقرة: 187)',
    },
    source: 'Surah Al-Baqarah 2:187',
  },
  {
    id: 'forgetful-eating',
    title: {
      en: 'Eating or Drinking Forgetfully',
      bn: 'ভুলে খেয়ে ফেললে',
      ar: 'الأكل أو الشرب ناسياً',
    },
    summary: {
      en: 'Your fast remains completely valid. Stop immediately upon remembering and continue fasting.',
      bn: 'ভুলে কিছু খেলে বা পান করলে রোজা ভাঙে না। মনে পড়ামাত্র বন্ধ করে রোজা পূর্ণ করুন।',
      ar: 'صيامك صحيح؛ توقف فوراً عند التذكر وأتمّ صومك.',
    },
    evidence: {
      en: '“If anyone forgets and eats or drinks, let him complete his fast, for Allah has fed him and given him drink.” (Sahih al-Bukhari 1933)',
      bn: '“যে ব্যক্তি ভুলে পানাহার করে, সে যেন রোজা পূর্ণ করে; কারণ আল্লাহই তাকে খাইয়েছেন।” (সহিহ বুখারী ১৯৩৩)',
      ar: '«فليتم صومه، فإنما أطعمه الله وسقاه» (رواه البخاري 1933).',
    },
    source: 'Sahih al-Bukhari 1933 · Sahih Muslim 1155',
  },
  {
    id: 'exemptions',
    title: {
      en: 'Illness, Travel & Missed Fasts',
      bn: 'অসুস্থতা, সফর ও কাজা/ফিদইয়া',
      ar: 'المرض والسفر والقضاء والفدية',
    },
    summary: {
      en: 'Travelers and the ill may break the fast and make up days (Qaza) later. Those permanently unable pay Fidyah.',
      bn: 'অসুস্থ বা মুসাফির ব্যক্তি রোজা ভেঙে পরে কাজা করতে পারবেন। স্থায়ীভাবে অক্ষম ব্যক্তির জন্য ফিদইয়া প্রযোজ্য।',
      ar: 'يُرخص للمريض والمسافر الإفطار والقضاء، وللعاجز الدائم إطعام مسكين (فدية).',
    },
    evidence: {
      en: 'Quran 2:184–185 permits exemption for illness or journey with equal days made up later.',
      bn: 'সূরা বাকারা ২:১৮৪–১৮৫ অনুযায়ী অসুস্থ বা মুসাফিরদের জন্য সমপরিমাণ দিন কাজা করার বিধান রয়েছে।',
      ar: '﴿فَمَن كَانَ مِنكُم مَّرِيضًا أَوْ عَلَىٰ سَفَرٍ فَعِدَّةٌ مِّنْ أَيَّامٍ أُخَرَ﴾ (البقرة: 184).',
    },
    source: 'Surah Al-Baqarah 2:184–185',
    fiqhNote: {
      en: 'Consult a trusted local scholar regarding medical treatments, injections, chronic conditions, and local Fidyah amounts.',
      bn: 'চিকিৎসা, ইনজেকশন বা স্থানীয় ফিদইয়ার পরিমাণ জানতে বিশ্বস্ত আলেমের পরামর্শ নিন।',
      ar: 'استشر عالماً موثوقاً في المسائل الطبية ومقدار الفدية المحلي.',
    },
  },
  {
    id: 'iftar-sunnah',
    title: {
      en: 'Breaking Fast Promptly (Iftar)',
      bn: 'দ্রুত ইফতার করা',
      ar: 'تعجيل الإفطار',
    },
    summary: {
      en: 'Break the fast right at Maghrib (sunset), preferably with dates or water, then offer Maghrib prayer.',
      bn: 'সূর্যাস্ত/মাগরিব হওয়ার সাথে সাথে খেজুর বা পানি দিয়ে ইফতার করা সুন্নাহ, এরপর মাগরিব আদায় করুন।',
      ar: 'يُسن تعجيل الإفطار عند غروب الشمس بتمر أو ماء قبل صلاة المغرب.',
    },
    evidence: {
      en: '“The people will remain upon goodness as long as they hasten to break the fast.” (Sahih al-Bukhari 1957)',
      bn: '“মানুষ কল্যাণের উপর থাকবে যতক্ষণ তারা দ্রুত ইফতার করবে।” (সহিহ বুখারী ১৯৫৭)',
      ar: '«لا يزال الناس بخير ما عجلوا الفطر» (رواه البخاري 1957).',
    },
    source: 'Sahih al-Bukhari 1957 · Sunan Abi Dawud 2356',
  },
];

export const LAST_TEN_NIGHTS_CHECKLIST: Array<{
  id: string;
  label: Record<AppLanguage, string>;
}> = [
  {
    id: 'qadr-dua',
    label: {
      en: 'Recite Laylatul Qadr Dua often',
      bn: 'লাইলাতুল ক্বাদরের দোয়া বেশি পড়া',
      ar: 'الإكثار من دعاء ليلة القدر',
    },
  },
  {
    id: 'tahajjud',
    label: {
      en: 'Pray Tahajjud / Qiyam at night',
      bn: 'তাহাজ্জুদ ও কিয়ামুল লাইল আদায়',
      ar: 'أداء قيام الليل والتهجد',
    },
  },
  {
    id: 'charity',
    label: {
      en: 'Give daily Sadaqah in the last 10 nights',
      bn: 'শেষ দশকে প্রতিদিন কিছু সদকা করা',
      ar: 'الصدقة اليومية في العشر الأواخر',
    },
  },
  {
    id: 'quran-reflect',
    label: {
      en: 'Read & reflect on the Quran',
      bn: 'কুরআন তেলাওয়াত ও অনুধাবন',
      ar: 'تلاوة القرآن وتدبره',
    },
  },
];

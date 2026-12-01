import type {
  LearningCategoryId,
  LearningCategoryMeta,
  LearningTopic,
} from '../types/noor';

export const LEARNING_CATEGORIES: LearningCategoryMeta[] = [
  {
    id: 'aqeedah',
    titleEn: 'Aqeedah & Beliefs',
    titleBn: 'আকীদা ও ঈমান',
    titleAr: 'العقيدة والإيمان',
    subtitleEn: 'Pillars of Iman, Tawhid, Allah’s Names, and Al-Qadr',
    subtitleBn: 'ঈমানের রুকন, তাওহীদ, আসমাউল হুসনা ও তাকদির',
    subtitleAr: 'أركان الإيمان والتوحيد والأسماء والصفات والقدر',
  },
  {
    id: 'salah',
    titleEn: 'Salah & Worship',
    titleBn: 'সালাত ও ইবাদত',
    titleAr: 'الصلاة والعبادة',
    subtitleEn: 'Wudu pillars, daily prayers, Khushu, and traveler rules',
    subtitleBn: 'ওযুর ফরজ, পাঁচ ওয়াক্ত সালাত, খুশু ও সফরের বিধান',
    subtitleAr: 'فرائض الوضوء والصلوات الخمس والخشوع وصلاة السفر',
  },
  {
    id: 'quran',
    titleEn: 'Quran Knowledge',
    titleBn: 'কুরআন পরিচিতি',
    titleAr: 'علوم القرآن',
    subtitleEn: 'Structure of the Mushaf, compilation, and Tafsir principles',
    subtitleBn: 'কুরআনের গঠন, সংকলনের ইতিহাস ও তাফসীরের মূলনীতি',
    subtitleAr: 'بنية المصحف وتاريخ جمعه وأصول التفسير',
  },
  {
    id: 'hadith',
    titleEn: 'Hadith Knowledge',
    titleBn: 'হাদীস শাস্ত্র',
    titleAr: 'علوم الحديث',
    subtitleEn: 'Sanad & Matn, Kutub as-Sittah, and grading methodology',
    subtitleBn: 'সনদ ও মতন, সিহাহ সিত্তাহ এবং হাদীসের মান নির্ণয়',
    subtitleAr: 'السند والمتن والكتب الستة ومناهج التصحيح والتضعيف',
  },
  {
    id: 'seerah',
    titleEn: 'Seerah of Prophet ﷺ',
    titleBn: 'সীরাতুন নবী ﷺ',
    titleAr: 'السيرة النبوية ﷺ',
    subtitleEn: 'Makkan revelation, Hijrah to Madinah, and Farewell Sermon',
    subtitleBn: 'মক্কায় ওহীর সূচনা, মদিনায় হিজরত ও বিদায় হজের ভাষণ',
    subtitleAr: 'الوحي في مكة والهجرة إلى المدينة وخطبة الوداع',
  },
  {
    id: 'manners',
    titleEn: 'Manners & Character',
    titleBn: 'আখলাক ও আদব',
    titleAr: 'الأخلاق والآداب',
    subtitleEn: 'Truthfulness, parental honor, anger restraint, and sincerity',
    subtitleBn: 'সত্যবাদিতা, পিতামাতার সম্মান, ক্রোধ নিয়ন্ত্রণ ও ইখলাস',
    subtitleAr: 'الصدق وبر الوالدين وكظم الغيظ والإخلاص',
  },
  {
    id: 'ramadan',
    titleEn: 'Ramadan & Fasting',
    titleBn: 'রমজান ও সিয়াম',
    titleAr: 'رمضان والصيام',
    subtitleEn: 'Obligations of Sawm, Laylat al-Qadr, and exemptions',
    subtitleBn: 'রোজার বিধান, লাইলাতুল কদর এবং কাযা ও ফিদইয়া',
    subtitleAr: 'أحكام الصيام وليلة القدر والقضاء والفدية',
  },
  {
    id: 'zakat_hajj',
    titleEn: 'Zakat & Hajj',
    titleBn: 'যাকাত ও হজ',
    titleAr: 'الزكاة والحج',
    subtitleEn: 'Nisab, 8 Asnaf recipients, Hajj pillars, and Fiqh nuances',
    subtitleBn: 'নিসাব, যাকাতের ৮ খাত, হজের ফরজ ও মাযহাবের তুলনা',
    subtitleAr: 'النصاب ومصارف الزكاة وأركان الحج وأنساكه',
  },
  {
    id: 'history',
    titleEn: 'Islamic History',
    titleBn: 'ইসলামের ইতিহাস',
    titleAr: 'التاريخ الإسلامي',
    subtitleEn: 'Rightly Guided Caliphs, centers of learning, and the 4 Madhabs',
    subtitleBn: 'খুলাফায়ে রাশেদীন, জ্ঞানচর্চার কেন্দ্র ও চার মাযহাব',
    subtitleAr: 'الخلفاء الراشدون ومراكز العلم ونشأة المذاهب الأربعة',
  },
];

export const LEARNING_CATEGORY_MAP: Record<LearningCategoryId, LearningCategoryMeta> =
  LEARNING_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<LearningCategoryId, LearningCategoryMeta>
  );

export const LEARNING_TOPICS: LearningTopic[] = [
  // ===================== 1. AQEEDAH =====================
  {
    id: 'aqeedah-six-pillars',
    categoryId: 'aqeedah',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'The Six Articles of Faith (Arkan al-Iman)',
    titleBn: 'ঈমানের ছয়টি মৌলিক স্তম্ভ (আরকানুল ঈমান)',
    titleAr: 'أركان الإيمان الستة',
    summaryEn:
      'Learn the six foundational beliefs taught in Surah Al-Baqarah (2:285) and the famous Hadith of Jibril (Sahih Muslim 8).',
    summaryBn:
      'সূরা আল-বাকারা (২:২৮৫) ও হাদীসে জিবরীল (সহীহ মুসলিম ৮) অনুযায়ী ঈমানের ছয়টি মৌলিক ভিত্তি জানুন।',
    summaryAr:
      'تعرّف على أركان الإيمان الستة كما وردت في سورة البقرة (٢:٢٨٥) وحديث جبريل في صحيح مسلم (٨).',
    keyTakeawaysEn: [
      'Belief in Allah, His Angels, His Revealed Books, His Messengers, the Last Day, and Al-Qadr (good and hardship by His decree).',
      'Faith (Iman) unites conviction of the heart, affirmation of the tongue, and righteous action.',
    ],
    keyTakeawaysBn: [
      'আল্লাহ, ফেরেশতাগণ, আসমানী কিতাবসমূহ, রাসূলগণ, আখিরাত এবং তাকদিরের ভালো-মন্দের ওপর বিশ্বাস।',
      'ঈমান অন্তরের বিশ্বাস, মুখের স্বীকৃতি এবং আমলের সমন্বয়ে পূর্ণতা পায়।',
    ],
    keyTakeawaysAr: [
      'الإيمان بالله وملائكته وكتبه ورسله واليوم الآخر والقدر خيره وشره.',
      'الإيمان يجمع بين تصديق القلب وإقرار اللسان وعمل الجوارح.',
    ],
    sections: [
      {
        headingEn: 'Prophetic Foundation: Hadith Jibril',
        headingBn: 'নববী ভিত্তি: হাদীসে জিবরীল',
        headingAr: 'الأساس النبوي: حديث جبريل',
        bodyEn:
          'When Angel Jibril (AS) asked the Prophet ﷺ about Iman, he replied: "It is to believe in Allah, His angels, His books, His messengers, and the Last Day, and to believe in divine decree (Al-Qadr), both its good and its hardship" (Sahih Muslim 8).',
        bodyBn:
          'জিবরীল (আ.) নবী করীম ﷺ-কে ঈমান সম্পর্কে জিজ্ঞেস করলে তিনি বলেন: "ঈমান হলো আল্লাহ, তাঁর ফেরেশতাগণ, তাঁর কিতাবসমূহ, তাঁর রাসূলগণ এবং শেষ দিবসের ওপর বিশ্বাস স্থাপন করা, এবং তাকদিরের ভালো ও মন্দের ওপর বিশ্বাস রাখা" (সহীহ মুসলিম ৮)।',
        bodyAr:
          'لما سأل جبريل عليه السلام النبي ﷺ عن الإيمان قال: «أن تؤمن بالله، وملائكته، وكتبه، ورسله، واليوم الآخر، وتؤمن بالقدر خيره وشره» (رواه مسلم ٨).',
        arabicQuote:
          'آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ',
        quoteSource: 'Surah Al-Baqarah 2:285',
      },
      {
        headingEn: 'Living the Six Articles Daily',
        headingBn: 'দৈনন্দিন জীবনে ঈমানের প্রতিফলন',
        headingAr: 'أثر أركان الإيمان في الحياة',
        bodyEn:
          'Knowing that Allah sees every deed brings sincerity; remembering accountability on the Last Day builds justice and patience; and trusting divine decree relieves despair after honest effort.',
        bodyBn:
          'আল্লাহ সর্বদ্রষ্টা—এই বিশ্বাস ইখলাস আনে; আখিরাতের জবাবদিহিতা ন্যায় ও ধৈর্য শেখায়; আর চেষ্টা করার পর তাকদিরের ওপর ভরসা হতাশা দূর করে।',
        bodyAr:
          'استحضار مراقبة الله يثمر الإخلاص، وتذكّر اليوم الآخر يغرس العدل والصبر، والرضا بالقدر بعد الأخذ بالأسباب يبعث الطمأنينة.',
      },
    ],
    primarySources: ['Surah Al-Baqarah 2:285', 'Sahih Muslim 8 (Hadith Jibril)'],
  },
  {
    id: 'aqeedah-tawhid-names',
    categoryId: 'aqeedah',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Tawhid & Allah’s Most Beautiful Names (Al-Asma al-Husna)',
    titleBn: 'তাওহীদ ও আল্লাহর সুন্দরতম নামসমূহ (আসমাউল হুসনা)',
    titleAr: 'التوحيد والأسماء الحسنى',
    summaryEn:
      'Explore the Quranic meaning of pure monotheism in Surah Al-Ikhlas (112:1–4) and calling upon Allah by His Beautiful Names (7:180).',
    summaryBn:
      'সূরা আল-ইখলাস (১১২:১-৪) অনুযায়ী একত্ববাদ এবং আসমাউল হুসনার মাধ্যমে আল্লাহকে ডাকার নির্দেশনা (৭:১৮০) জানুন।',
    summaryAr:
      'تدبّر معاني التوحيد الخالص في سورة الإخلاص (١١٢:١-٤) والدعاء بالأسماء الحسنى (٧:١٨٠).',
    keyTakeawaysEn: [
      'Allah is One in Lordship (Rububiyyah), sole worthiness of worship (Uluhiyyah), and perfection of Names and Attributes.',
      'Surah Ash-Shura (42:11) affirms: "There is nothing like unto Him, and He is the Hearing, the Seeing."',
    ],
    keyTakeawaysBn: [
      'আল্লাহ প্রতিপালন, ইবাদত ও গুণাবলিতে এক ও অদ্বিতীয়।',
      'সূরা আশ-শূরা (৪২:১১)-এ ঘোষণা করা হয়েছে: তাঁর সদৃশ কোনো কিছুই নেই এবং তিনি সর্বশ্রোতা ও সর্বদ্রষ্টা।',
    ],
    keyTakeawaysAr: [
      'توحيد الله في ربوبيته وألوهيته وأسمائه وصفاته.',
      'قال تعالى: ﴿لَيْسَ كَمِثْلِهِ شَيْءٌ وَهُوَ السَّمِيعُ الْبَصِيرُ﴾ (الشورى ٤٢:١١).',
    ],
    sections: [
      {
        headingEn: 'The Declaration of Pure Monotheism',
        headingBn: 'বিশুদ্ধ তাওহীদের ঘোষণা',
        headingAr: 'إعلان التوحيد الخالص',
        bodyEn:
          'Surah Al-Ikhlas summarizes Islamic theology: Allah is the One, the Self-Sufficient Eternal Refuge (As-Samad), neither begetting nor begotten, with zero equal or rival.',
        bodyBn:
          'সূরা আল-ইখলাস ইসলামী আকীদার সারসংক্ষেপ: আল্লাহ এক ও অদ্বিতীয়, অমুখাপেক্ষী (আস-সামাদ), তিনি কাউকে জন্ম দেননি এবং কারো থেকে জন্ম নেননি।',
        bodyAr:
          'تختصر سورة الإخلاص عقيدة التوحيد: الله أحد، الصمد، لم يلد ولم يولد، ولم يكن له كفواً أحد.',
        arabicQuote: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ',
        quoteSource: 'Surah Al-Ikhlas 112:1–2',
      },
      {
        headingEn: 'Calling Upon Allah Through His Names',
        headingBn: 'আল্লাহর নামসমূহের ওসিলায় দোয়া',
        headingAr: 'الدعاء بأسماء الله الحسنى',
        bodyEn:
          'Allah commands: "And to Allah belong the best names, so invoke Him by them" (Surah Al-A’raf 7:180). Reflecting on Ar-Rahman (Most Merciful), Al-Hakim (All-Wise), and Al-Ghafur (All-Forgiving) shapes a believer’s Dua.',
        bodyBn:
          'আল্লাহ বলেন: "আল্লাহর রয়েছে সুন্দরতম নামসমূহ; অতএব তোমরা তাঁকে সেই সব নামে ডাকো" (সূরা আরাফ ৭:১৮০)।',
        bodyAr:
          'قال تعالى: ﴿وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا﴾ (الأعراف ٧:١٨٠).',
      },
    ],
    primarySources: [
      'Surah Al-Ikhlas 112:1–4',
      'Surah Al-A’raf 7:180',
      'Surah Ash-Shura 42:11',
      'Surah Al-Baqarah 2:255 (Ayat al-Kursi)',
    ],
  },
  {
    id: 'aqeedah-qadr-nuance',
    categoryId: 'aqeedah',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Divine Decree (Al-Qadr) & Human Moral Responsibility',
    titleBn: 'তাকদির ও মানুষের নৈতিক দায়বদ্ধতা',
    titleAr: 'القدر ومسؤولية الإنسان',
    summaryEn:
      'Examine how Quran and Sunnah balance Allah’s all-encompassing knowledge and will with genuine human choice and accountability.',
    summaryBn:
      'আল্লাহর সর্বব্যাপী জ্ঞান ও ইচ্ছার সাথে মানুষের স্বাধীন ইচ্ছা ও কর্মদায়ের ভারসাম্য কুরআন ও সুন্নাহর আলোকে বুঝুন।',
    summaryAr:
      'فهم التوازن بين علم الله الشامل ومشيئته وبين اختيار الإنسان ومسؤوليته في ضوء الكتاب والسنة.',
    keyTakeawaysEn: [
      'Allah’s knowledge is eternal and comprehensive (Surah Al-Qamar 54:49), while humans genuinely choose their deeds (Surah Al-Kahf 18:29; Surah An-Najm 53:39).',
      'Believers actively take sound means (Asbab) while entrusting outcomes to Allah (Sahih Muslim 2664).',
    ],
    keyTakeawaysBn: [
      'আল্লাহ সবকিছু পরিমিতভাবে সৃষ্টি করেছেন (সূরা কামার ৫৪:৪৯), আর মানুষ তার নিজস্ব কর্মের জন্য দায়ী (সূরা নাজম ৫৩:৩৯)।',
      'মুমিন উপযুক্ত চেষ্টা (আসবাব) গ্রহণ করে এবং ফলাফলের জন্য আল্লাহর ওপর তাওয়াক্কুল করে (সহীহ মুসলিম ২৬৬৪)।',
    ],
    keyTakeawaysAr: [
      'خلق الله كل شيء بقدر (القمر ٥٤:٤٩)، والإنسان مسؤول عن كسبه واختياره (النجم ٥٣:٣٩).',
      'يجمع المؤمن بين الأخذ بالأسباب النافعة والتوكل على الله (صحيح مسلم ٢٦٦٤).',
    ],
    sections: [
      {
        headingEn: 'Four Classical Aspects of Al-Qadr',
        headingBn: 'তাকদিরের চারটি মৌলিক স্তর',
        headingAr: 'مراتب القدر الأربع',
        bodyEn:
          'Sunni scholars organize Al-Qadr around four Quranic affirmations: Allah’s eternal Knowledge (Al-‘Ilm), Recording in Al-Lawh al-Mahfuz (Al-Kitabah), Sovereign Will (Al-Mashi’ah), and Creation (Al-Khalq).',
        bodyBn:
          'আহলে সুন্নাহর আলেমগণ তাকদিরকে চারটি স্তরে ব্যাখ্যা করেন: অনাদি জ্ঞান (ইলম), লাওহে মাহফুজে লিপিবদ্ধকরণ (কিতাবা), আল্লাহর ইচ্ছা (মাশিআত) এবং সৃষ্টি (খালক)।',
        bodyAr:
          'يقرر علماء أهل السنة مراتب القدر الأربع: العلم الأزلي، والكتابة في اللوح المحفوظ، والمشيئة النافذة، والخلق.',
        arabicQuote: 'إِنَّا كُلَّ شَيْءٍ خَلَقْنَاهُ بِقَدَرٍ',
        quoteSource: 'Surah Al-Qamar 54:49',
      },
      {
        headingEn: 'Effort Without Fatalism',
        headingBn: 'তাওয়াক্কুল ও চেষ্টার সমন্বয়',
        headingAr: 'العمل والأخذ بالأسباب دون تواكل',
        bodyEn:
          'In Sahih Muslim 2664, the Prophet ﷺ taught: "Strive for that which benefits you, seek help from Allah, and do not feel helpless." Thus Al-Qadr inspires resilience rather than passivity.',
        bodyBn:
          'সহীহ মুসলিম (২৬৬৪)-এ নবী ﷺ বলেন: "যা তোমার উপকার করে তার প্রতি আগ্রহী হও, আল্লাহর সাহায্য চাও এবং অক্ষমতা প্রকাশ করো না।"',
        bodyAr:
          'قال النبي ﷺ: «احرص على ما ينفعك، واستعن بالله ولا تعجز» (صحيح مسلم ٢٦٦٤).',
      },
    ],
    primarySources: [
      'Surah Al-Qamar 54:49',
      'Surah An-Najm 53:39',
      'Sahih Muslim 2664',
    ],
    scholarlyDifferenceNoteEn:
      'Within mainstream Sunni theology, Ash‘ari, Maturidi, and Athari scholars all affirm both Allah’s sovereignty and human accountability, using slightly distinct philosophical vocabularies (such as Kasb / acquisition) to explain how human choice operates under Divine Will.',
    scholarlyDifferenceNoteBn:
      'মূলধারার সুন্নি আকীদায় আশআরি, মাতুরিদি ও আসারি আলেমগণ আল্লাহর সার্বভৌমত্ব ও মানুষের দায়বদ্ধতা—উভয়ই স্বীকার করেন; তবে মানুষের ইচ্ছার ধরন (যেমন কাসব) ব্যাখ্যায় পরিভাষাগত সূক্ষ্ম পার্থক্য রয়েছে।',
    scholarlyDifferenceNoteAr:
      'يتفق علماء أهل السنة (الأشاعرة والماتريدية والأثرية) على إثبات مشيئة الله الشاملة ومسؤولية العبد، مع اختلاف في بعض المصطلحات الكلامية كمسألة الكسب.',
  },

  // ===================== 2. SALAH & WORSHIP =====================
  {
    id: 'salah-wudu-five',
    categoryId: 'salah',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Pillars of Wudu & the Five Daily Prayers',
    titleBn: 'ওযুর ফরজ ও পাঁচ ওয়াক্ত ফরজ সালাত',
    titleAr: 'فرائض الوضوء والصلوات الخمس',
    summaryEn:
      'Understand the four Quranic pillars of Wudu (5:6) and the purifying role of the five obligatory prayers.',
    summaryBn:
      'কুরআনে বর্ণিত ওযুর চারটি ফরজ (৫:৬) এবং দৈনিক পাঁচ ওয়াক্ত সালাতের আধ্যাত্মিক গুরুত্ব জানুন।',
    summaryAr:
      'تعلّم فرائض الوضوء الأربعة في القرآن (٥:٦) ومكانة الصلوات الخمس في تطهير القلب.',
    keyTakeawaysEn: [
      'Surah Al-Maidah 5:6 mandates washing the face, arms up to elbows, wiping the head, and washing feet up to ankles.',
      'The five daily prayers wash away minor sins like bathing in a pure river five times daily (Sahih al-Bukhari 528).',
    ],
    keyTakeawaysBn: [
      'সূরা আল-মায়িদা (৫:৬) অনুযায়ী মুখমণ্ডল ধোয়া, কনুইসহ দুই হাত ধোয়া, মাথা মাসেহ করা এবং টাখনুসহ দুই পা ধোয়া ওযুর ফরজ।',
      'পাঁচ ওয়াক্ত নামাজ প্রবাহমান নদীতে প্রতিদিন পাঁচবার গোসল করার মতো পাপমুক্ত করে (সহীহ বুখারী ৫২৮)।',
    ],
    keyTakeawaysAr: [
      'فرائض الوضوء في سورة المائدة (٥:٦): غسل الوجه واليدين إلى المرفقين ومسح الرأس وغسل الرجلين إلى الكعبين.',
      'الصلوات الخمس تمحو الخطايا كما ينقي النهر الجاري (صحيح البخاري ٥٢٨).',
    ],
    sections: [
      {
        headingEn: 'Quranic Foundation of Ablution (Wudu)',
        headingBn: 'ওযুর কুরআনী বিধান',
        headingAr: 'الأصل القرآني للوضوء',
        bodyEn:
          'Allah states in Surah Al-Maidah (5:6): "O you who have believed, when you rise to [perform] prayer, wash your faces and your forearms to the elbows and wipe over your heads and wash your feet to the ankles."',
        bodyBn:
          'আল্লাহ সূরা আল-মায়িদায় (৫:৬) নির্দেশ দিয়েছেন: যখন তোমরা সালাতের জন্য দাঁড়াবে তখন মুখমণ্ডল ও কনুই পর্যন্ত হাত ধোও, মাথা মাসেহ করো এবং টাখনু পর্যন্ত পা ধোও।',
        bodyAr:
          'قال تعالى: ﴿يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا قُمْتُمْ إِلَى الصَّلَاةِ فَاغْسِلُوا وُجُوهَكُمْ وَأَيْدِيَكُمْ إِلَى الْمَرَافِقِ وَامْسَحُوا بِرُءُوسِكُمْ وَأَرْجُلَكُمْ إِلَى الْكَعْبَيْنِ﴾.',
        arabicQuote: 'الطُّهُورُ شَطْرُ الإِيمَانِ',
        quoteSource: 'Sahih Muslim 223',
      },
      {
        headingEn: 'Guardrails of the Five Daily Prayers',
        headingBn: 'দৈনিক পাঁচ ওয়াক্ত সালাতের সময় ও যত্ন',
        headingAr: 'المحافظة على الصلوات الخمس',
        bodyEn:
          'Fajr, Dhuhr, Asr, Maghrib, and Isha anchor the believer’s day from dawn to night. Performing each prayer within its prescribed window is among the deeds most beloved to Allah.',
        bodyBn:
          'ফজর, যোহর, আসর, মাগরিব ও এশা ভোর থেকে রাত পর্যন্ত মুমিনের দিনকে আল্লাহর স্মরণে সুশৃঙ্খল রাখে।',
        bodyAr:
          'الفجر والظهر والعصر والمغرب والعشاء تنظم يوم المسلم في أوقات معلومة وهي أحب الأعمال إلى الله.',
      },
    ],
    primarySources: [
      'Surah Al-Maidah 5:6',
      'Sahih al-Bukhari 528',
      'Sahih Muslim 223',
    ],
  },
  {
    id: 'salah-khushu-sunnah',
    categoryId: 'salah',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Khushu (Humility in Prayer) & Sunnah Rawatib',
    titleBn: 'সালাতে খুশু (একাগ্রতা) ও সুন্নাতে মুয়াক্কাদা',
    titleAr: 'الخشوع في الصلاة والسنن الرواتب',
    summaryEn:
      'Cultivate deep presence in Salah (23:1–2) and learn the 12 daily Sunnah Rawatib rak‘ahs praised in Sahih Muslim (728).',
    summaryBn:
      'সালাতে একাগ্রতা অর্জনের উপায় (২৩:১-২) এবং দৈনিক ১২ রাকাত সুন্নাতে রাওয়াতিবের ফজিলত (সহীহ মুসলিম ৭২৮) জানুন।',
    summaryAr:
      'تعلّم سبل تحقيق الخشوع في الصلاة (٢٣:١-٢) وفضل السنن الرواتب الاثنتي عشرة (صحيح مسلم ٧٢٨).',
    keyTakeawaysEn: [
      'Surah Al-Mu’minun (23:1–2) highlights believers who are humble and attentive (Khashi‘un) in their prayers.',
      'Praying 12 voluntary Rawatib rak‘ahs daily is rewarded with a house in Paradise (Sahih Muslim 728).',
    ],
    keyTakeawaysBn: [
      'সূরা আল-মুমিনূন (২৩:১-২)-এ সালাতে বিনয়ী ও মনোযোগী মুমিনদের সফল ঘোষণা করা হয়েছে।',
      'দৈনিক ১২ রাকাত সুন্নাতে রাওয়াতিব আদায় করলে জান্নাতে ঘর নির্মাণের সুসংবাদ রয়েছে (সহীহ মুসলিম ৭২৮)।',
    ],
    keyTakeawaysAr: [
      'وصف الله المؤمنين المفلحين بالخشوع في صلاتهم (المؤمنون ٢٣:١-٢).',
      'من صلى اثنتي عشرة ركعة تطوعاً في اليوم والليلة بنى الله له بيتاً في الجنة (صحيح مسلم ٧٢٨).',
    ],
    sections: [
      {
        headingEn: 'Building Presence of Heart',
        headingBn: 'অন্তরের উপস্থিতি ও মনোযোগ',
        headingAr: 'تحقيق حضور القلب',
        bodyEn:
          'Rushing movements undermines tranquility (Tuma’ninah). Pausing briefly in Ruku and Sujud, reciting Surah Al-Fatihah deliberately, and reflecting on its meanings nurture Khushu.',
        bodyBn:
          'তাড়াহুড়ো না করে রুকু-সিজদায় ধীরস্থিরতা (তুমআনীনা) বজায় রাখা এবং সূরা ফাতিহার অর্থ চিন্তা করা খুশু বৃদ্ধি করে।',
        bodyAr:
          'الطمأنينة في الركوع والسجود وتدبر معاني الفاتحة والأذكار من أعظم أسباب الخشوع.',
        arabicQuote: 'قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۝ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ',
        quoteSource: 'Surah Al-Mu’minun 23:1–2',
      },
      {
        headingEn: 'The 12 Daily Sunnah Rawatib',
        headingBn: 'দৈনিক ১২ রাকাত সুন্নাতে রাওয়াতিব',
        headingAr: 'السنن الرواتب الاثنتا عشرة',
        bodyEn:
          'Narrated by Umm Habibah (RA) in Sahih Muslim 728 and Jami’ at-Tirmidhi 415: 2 before Fajr, 4 before Dhuhr, 2 after Dhuhr, 2 after Maghrib, and 2 after Isha.',
        bodyBn:
          'উম্মে হাবীবা (রা.) বর্ণিত হাদীসে ১২ রাকাত হলো: ফজরের আগে ২, যোহরের আগে ৪ ও পরে ২, মাগরিবের পরে ২ এবং এশার পরে ২ রাকাত।',
        bodyAr:
          'وهي كما في رواية أم حبيبة رضي الله عنها: ركعتان قبل الفجر، وأربع قبل الظهر وركعتان بعدها، وركعتان بعد المغرب، وركعتان بعد العشاء.',
      },
    ],
    primarySources: [
      'Surah Al-Mu’minun 23:1–2',
      'Sahih Muslim 728',
    ],
  },
  {
    id: 'salah-travel-madhab-differences',
    categoryId: 'salah',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Traveler Prayer (Qasr & Jam‘) & Madhab Differences in Salah',
    titleBn: 'সফরের নামাজ (কসর ও জমা) ও মাযহাবগত মাসআলার তুলনা',
    titleAr: 'صلاة المسافر والاختلافات الفقهية في الصلاة',
    summaryEn:
      'Learn Quranic permission for shortening 4-rak‘ah prayers (4:101) and how the four Sunni schools approach travel distance, combining prayers, and Wudu/Salah details.',
    summaryBn:
      'সফরে ৪ রাকাত ফরজ সংক্ষিপ্ত করার বিধান (৪:১০১) এবং চার মাযহাবে কসর, জমা ও ওযু-সালাতের কিছু পার্থক্য জানুন।',
    summaryAr:
      'تعلم أحكام قصر الصلاة في السفر (٤:١٠١) وفروق المذاهب الأربعة في المسافة والجمع وبعض هيئات الصلاة.',
    keyTakeawaysEn: [
      'Only 4-rak‘ah obligatory prayers (Dhuhr, Asr, Isha) are shortened to 2 rak‘ahs; Fajr (2) and Maghrib (3) remain unchanged.',
      'Classical Madhabs share the core pillars of Salah while differing respectfully on details rooted in authentic narrations.',
    ],
    keyTakeawaysBn: [
      'শুধুমাত্র ৪ রাকাত ফরজ সালাত (যোহর, আসর, এশা) ২ রাকাত পড়া হয়; ফজর (২) ও মাগরিব (৩) কসর হয় না।',
      'মাযহাবসমূহ সালাতের মৌলিক ফরজে একমত; শাখাগত বিষয়ে প্রামাণ্য হাদীসের ভিত্তিতে সম্মানজনক পার্থক্য রয়েছে।',
    ],
    keyTakeawaysAr: [
      'تُقصر الرباعيات فقط (الظهر والعصر والعشاء) إلى ركعتين، ولا قصر في الفجر والمغرب.',
      'تتفق المذاهب في الأركان وتختلف في الفروع بناءً على الأدلة والأصول المعتبرة.',
    ],
    sections: [
      {
        headingEn: 'Shortening Prayer During Travel',
        headingBn: 'সফরে সালাত সংক্ষিপ্ত করার ভিত্তি',
        headingAr: 'مشروعية القصر في السفر',
        bodyEn:
          'Surah An-Nisa (4:101) permits believers traveling across the earth to shorten prayer. Scholars unanimously agree Dhuhr, Asr, and Isha reduce to two rak‘ahs when qualifying travel begins.',
        bodyBn:
          'সূরা আন-নিসা (৪:১০১)-এ সফরে সালাত সংক্ষিপ্ত করার অনুমতি দেওয়া হয়েছে। সফরের শর্ত পূর্ণ হলে যোহর, আসর ও এশা দুই রাকাত আদায় করা হয়।',
        bodyAr:
          'أباح القرآن قصر الصلاة في السفر في سورة النساء (٤:١٠١) وتُقصر الصلوات الرباعية إلى ركعتين.',
        arabicQuote:
          'وَإِذَا ضَرَبْتُمْ فِي الْأَرْضِ فَلَيْسَ عَلَيْكُمْ جُنَاحٌ أَن تَقْصُرُوا مِنَ الصَّلَاةِ',
        quoteSource: 'Surah An-Nisa 4:101',
      },
      {
        headingEn: 'Respecting Juristic Diversity',
        headingBn: 'মাযহাবসমূহের ফিকহি পার্থক্য',
        headingAr: 'تنوع الاجتهادات الفقهية',
        bodyEn:
          'All four Sunni Madhabs base their rulings on Quran and Sunnah. Understanding these positions fosters unity and avoids harshness over legitimate differences in worship details.',
        bodyBn:
          'চারটি সুন্নি মাযহাবই কুরআন ও সুন্নাহ থেকে দলীল গ্রহণ করে। এই মতভেদ জানা থাকলে ইবাদতের ক্ষেত্রে পারস্পরিক শ্রদ্ধা বাড়ে।',
        bodyAr:
          'تقوم المذاهب الأربعة على الكتاب والسنة، ومعرفة أسباب الخلاف الفقهي تورث الاحترام والسعة في الدين.',
      },
    ],
    primarySources: ['Surah An-Nisa 4:101', 'Sahih al-Bukhari & Sahih Muslim travel chapters'],
    scholarlyDifferenceNoteEn:
      'Hanafi jurists hold Qasr Wajib during travel (~77–81 km) and generally restrict actual combining (Jam‘) to Arafah & Muzdalifah, while Shafi‘i, Maliki, and Hanbali schools allow combining Dhuhr/Asr and Maghrib/Isha during qualifying travel. Differences also exist on Raf al-Yadayn at Ruku, wiping part vs. all of the head in Wudu, and reciting Basmalah aloud.',
    scholarlyDifferenceNoteBn:
      'হানাফি মাযহাবে সফরে কসর করা ওয়াজিব (~৭৭-৮১ কিমি) এবং আরাফাহ-মুজদালিফা ছাড়া প্রকৃত জমা (একত্রে পড়া) সাধারণত করা হয় না; অপরদিকে শাফেয়ী, মালিকী ও হাম্বলি মাযহাবে সফরে যোহর-আসর বা মাগরিব-এশা একত্রে আদায় জায়েয। এছাড়া রুকুতে রাফউল ইয়াদাইন ও মাথা মাসেহের পরিমাণেও মাযহাবভেদে পার্থক্য রয়েছে।',
    scholarlyDifferenceNoteAr:
      'يرى الحنفية وجوب القصر في السفر (~٧٧-٨١ كم) وحصر الجمع الحقيقي في عرفة ومزدلفة، بينما يجيز الشافعية والمالكية والحنابلة الجمع في السفر. كما تختلف المذاهب في رفع اليدين عند الركوع، ومقدار مسح الرأس في الوضوء.',
  },

  // ===================== 3. QURAN KNOWLEDGE =====================
  {
    id: 'quran-structure-overview',
    categoryId: 'quran',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Structure of the Noble Quran: Surahs, Ayahs & Juz',
    titleBn: 'পবিত্র কুরআনের গঠন: সূরা, আয়াত ও পারা (জুজ)',
    titleAr: 'بنية القرآن الكريم: السور والآيات والأجزاء',
    summaryEn:
      'Learn how the Quran is organized into 114 Surahs, 30 Juz divisions, and why Surah Al-Fatihah is called Umm al-Kitab.',
    summaryBn:
      '১১৪টি সূরা, ৩০ পারা এবং কেন সূরা আল-ফাতিহাকে উম্মুল কিতাব বলা হয় তা জানুন।',
    summaryAr:
      'تعرّف على تقسيم المصحف إلى ١١٤ سورة و٣٠ جزءاً وسبب تسمية الفاتحة بأم الكتاب.',
    keyTakeawaysEn: [
      'The Noble Quran consists of 114 Surahs and 30 Juz (parts) for monthly recitation.',
      'Surah Al-Fatihah is called "Umm al-Kitab" (Sahih al-Bukhari 4704), and Surah At-Tawbah (9) is the only Surah opening without Bismillah.',
    ],
    keyTakeawaysBn: [
      'পবিত্র কুরআনে ১১৪টি সূরা ও তিলাওয়াতের সুবিধার্থে ৩০টি পারা (জুজ) রয়েছে।',
      'সূরা আল-ফাতিহাকে "উম্মুল কিতাব" বলা হয় (সহীহ বুখারী ৪৭০৪), এবং সূরা আত-তাওবা (৯) বিসমিল্লাহ ছাড়া শুরু হয়েছে।',
    ],
    keyTakeawaysAr: [
      'يتكون القرآن الكريم من ١١٤ سورة ومقسم إلى ٣٠ جزءاً لتيسير التلاوة.',
      'الفاتحة هي أم الكتاب (البخاري ٤٧٠٤)، وسورة التوبة هي الوحيدة التي لم تبدأ بالبسملة.',
    ],
    sections: [
      {
        headingEn: 'Surah Al-Fatihah & Surah Organization',
        headingBn: 'সূরা আল-ফাতিহা ও সূরাসমূহের বিন্যাস',
        headingAr: 'الفاتحة وترتيب السور',
        bodyEn:
          'Surah Al-Fatihah opens the Quran with praise, mercy, and guidance, and is recited in every rak‘ah of Salah. Surah An-Naml (27:30) uniquely contains Bismillah twice—at its opening and inside Prophet Sulayman’s letter.',
        bodyBn:
          'সূরা আল-ফাতিহা আল্লাহর প্রশংসা ও হিদায়াতের প্রার্থনা দিয়ে শুরু হয়েছে। আর সূরা আন-নামলে (২৭:৩০) দুবার বিসমিল্লাহ রয়েছে—সূরার শুরুতে এবং সুলাইমান (আ.)-এর পত্রে।',
        bodyAr:
          'تفتتح الفاتحة المصحف بالحمد والهداية وتُقرأ في كل ركعة، وتنفرد سورة النمل بوجود البسملة مرتين (في أولها وفي الآية ٣٠).',
        arabicQuote: 'إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ',
        quoteSource: 'Surah Al-Hijr 15:9',
      },
    ],
    primarySources: [
      'Surah Al-Fatihah 1:1–7',
      'Surah At-Tawbah 9:1',
      'Surah Al-Hijr 15:9',
      'Surah An-Naml 27:30',
      'Sahih al-Bukhari 4704',
    ],
  },
  {
    id: 'quran-compilation-meccan-medinan',
    categoryId: 'quran',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Meccan vs. Medinan Revelations & Compilation History',
    titleBn: 'মক্কী ও মাদানী সূরা এবং কুরআন সংকলনের ইতিহাস',
    titleAr: 'المكي والمدني وتاريخ جمع القرآن',
    summaryEn:
      'Trace how the Quran was revealed over 23 years and preserved through memorization, prophetic scribes, Abu Bakr (RA), and Uthman (RA).',
    summaryBn:
      '২৩ বছরে কুরআন অবতরণ এবং হিফজ, ওহী লেখক, আবু বকর (রা.) ও উসমান (রা.)-এর যুগে সংকলনের ইতিহাস জানুন।',
    summaryAr:
      'تتبع نزول القرآن عبر ٢٣ عاماً وحفظه وجمعه في عهد أبي بكر الصديق وعثمان بن عفان رضي الله عنهما.',
    keyTakeawaysEn: [
      'Meccan Surahs generally emphasize Tawhid, the Hereafter, and moral resilience; Medinan Surahs add community law, worship detail, and social treaties.',
      'Abu Bakr (RA) compiled the scattered written records into one Suhuf, and Uthman (RA) standardized and distributed copies (Sahih al-Bukhari 4986–4987).',
    ],
    keyTakeawaysBn: [
      'মক্কী সূরায় প্রধানত তাওহীদ, আখিরাত ও ধৈর্যের আলোচনা এবং মাদানী সূরায় পারিবারিক, সামাজিক ও শরয়ী বিধান এসেছে।',
      'আবু বকর (রা.) লিখিত অংশসমূহ একত্র করেন এবং উসমান (রা.) প্রামাণ্য কপি প্রস্তুত করে বিভিন্ন অঞ্চলে প্রেরণ করেন (বুখারী ৪৯৮৬-৪৯৮৭)।',
    ],
    keyTakeawaysAr: [
      'السور المكية تركز غالباً على التوحيد والآخرة، والمدنية تفصّل التشريعات والأحكام.',
      'جُمِع القرآن في صحف في عهد أبي بكر، ونُسخ في مصاحف معتمدة في عهد عثمان رضي الله عنهما (البخاري ٤٩٨٦-٤٩٨٧).',
    ],
    sections: [
      {
        headingEn: 'Gradual Revelation Over 23 Years',
        headingBn: '২৩ বছর ধরে ধাপে ধাপে অবতরণ',
        headingAr: 'التدرج في النزول عبر ٢٣ سنة',
        bodyEn:
          'Scholars define Meccan verses as those revealed before the Hijrah and Medinan verses as those revealed after the Hijrah, regardless of exact geography.',
        bodyBn:
          'আলেমদের পরিভাষায় হিজরতের পূর্বে অবতীর্ণ অংশকে মক্কী এবং হিজরতের পরে অবতীর্ণ অংশকে মাদানী বলা হয়।',
        bodyAr:
          'المكي عند جمهور العلماء ما نزل قبل الهجرة، والمدني ما نزل بعد الهجرة.',
      },
      {
        headingEn: 'Two-Stage Official Written Preservation',
        headingBn: 'দুই ধাপে রাষ্ট্রীয় সংকলন ও প্রচার',
        headingAr: 'الجمع الرسمي على مرحلتين',
        bodyEn:
          'Following the Battle of Yamamah, Zayd ibn Thabit (RA) led the compilation under Caliph Abu Bakr (RA). Later, Caliph Uthman (RA) commissioned Zayd and Qurayshi scribes to distribute standardized Mushafs (Sahih al-Bukhari 4987).',
        bodyBn:
          'ইয়ামামার যুদ্ধের পর আবু বকর (রা.)-এর নির্দেশে যায়েদ ইবনে সাবিত (রা.) প্রথম সংকলন করেন এবং পরবর্তীতে উসমান (রা.) তা সুসংহত করে বিভিন্ন প্রদেশে প্রেরণ করেন।',
        bodyAr:
          'أشرف زيد بن ثابت رضي الله عنه على جمع الصحف في عهد أبي بكر، ثم ترأس لجنة نسخ المصاحف في عهد عثمان رضي الله عنه.',
      },
    ],
    primarySources: [
      'Surah Al-Isra 17:106',
      'Sahih al-Bukhari 4986 & 4987',
    ],
  },
  {
    id: 'quran-tafsir-principles',
    categoryId: 'quran',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Principles of Tafsir & Asbab al-Nuzul',
    titleBn: 'তাফসীরের মূলনীতি ও শানে নুযূল (আসবাবুন নুযূল)',
    titleAr: 'أصول التفسير وأسباب النزول',
    summaryEn:
      'Discover classical Quranic interpretation methods, Muhkamat vs. Mutashabihat (3:7), and why historical context prevents misreading verses.',
    summaryBn:
      'কুরআনের তাফসীরের ধাপসমূহ, মুহকামাত বনাম মুতাশাবিহাত (৩:৭) এবং শানে নুযূলের গুরুত্ব জানুন।',
    summaryAr:
      'تعرّف على منهجية التفسير بالمأثور والمحكم والمتشابه (٣:٧) ودور أسباب النزول في الفهم الصحيح.',
    keyTakeawaysEn: [
      'Classical scholars prioritize explaining the Quran by the Quran itself, then authentic Sunnah, then Companions’ understanding, and classical Arabic linguistics.',
      'Surah Al-Imran (3:7) distinguishes clear foundational verses (Muhkamat) from verses whose deeper realities belong to Allah alone (Mutashabihat).',
    ],
    keyTakeawaysBn: [
      'কুরআনের তাফসীরে প্রথমত কুরআন দিয়ে কুরআনের ব্যাখ্যা, অতঃপর সহীহ সুন্নাহ, সাহাবায়ে কেরামের বক্তব্য ও আরবি ভাষা অনুসরণ করা হয়।',
      'সূরা আলে-ইমরানে (৩:৭) স্পষ্ট বিধানমূলক আয়াত (মুহকামাত) ও অস্পষ্ট আয়াতের (মুতাশাবিহাত) পার্থক্য বর্ণিত হয়েছে।',
    ],
    keyTakeawaysAr: [
      'أول مراتب التفسير: تفسير القرآن بالقرآن، ثم بالسنة الصحيحة، ثم بأقوال الصحابة، وبمقتضى اللغة العربية.',
      'تُميّز سورة آل عمران (٣:٧) بين الآيات المحكمات والآيات المتشابهات.',
    ],
    sections: [
      {
        headingEn: 'Clear vs. Allegorical Verses (3:7)',
        headingBn: 'মুহকামাত ও মুতাশাবিহাত (৩:৭)',
        headingAr: 'المحكم والمتشابه في سورة آل عمران',
        bodyEn:
          'Sound scholarship interprets ambiguous expressions in light of clear, explicit Quranic principles (Muhkamat), avoiding speculative personal distortion.',
        bodyBn:
          'বিশুদ্ধ তাফসীরে অস্পষ্ট আয়াতকে সুস্পষ্ট আয়াতের (মুহকামাত) আলোকে বোঝা হয়, যাতে মনগড়া ব্যাখ্যা এড়ানো যায়।',
        bodyAr:
          'يُردّ المتشابه إلى المحكم في المنهج العلمي الأصيل لصيانة النص من التأويل الفاسد.',
        arabicQuote:
          'مِنْهُ آيَاتٌ مُّحْكَمَاتٌ هُنَّ أُمُّ الْكِتَابِ وَأُخَرُ مُتَشَابِهَاتٌ',
        quoteSource: 'Surah Al-Imran 3:7',
      },
    ],
    primarySources: [
      'Surah Al-Imran 3:7',
      'Surah Muhammad 47:24',
      'Classical Muqaddimah fi Usul al-Tafsir',
    ],
  },

  // ===================== 4. HADITH KNOWLEDGE =====================
  {
    id: 'hadith-sanad-matn',
    categoryId: 'hadith',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Introduction to Hadith: Sanad, Matn & Sincerity',
    titleBn: 'হাদীস পরিচিতি: সনদ, মতন ও নিয়তের গুরুত্ব',
    titleAr: 'مدخل إلى الحديث: السند والمتن والإخلاص',
    summaryEn:
      'Learn what constitutes a Hadith (Sanad and Matn) and reflect on the opening narration of Sahih al-Bukhari (#1).',
    summaryBn:
      'হাদীসের সনদ ও মতন কী এবং সহীহ আল-বুখারীর প্রথম হাদীসের (#১) শিক্ষা জানুন।',
    summaryAr:
      'تعرّف على مكونات الحديث (السند والمتن) وتدبّر الحديث الأول في صحيح البخاري (١).',
    keyTakeawaysEn: [
      'Every Hadith has two parts: the Sanad (chain of narrators) and the Matn (the reported text/action).',
      'Sahih al-Bukhari begins with Hadith #1: "Actions are judged by intentions" (Innamal a‘malu bin-niyyat).',
    ],
    keyTakeawaysBn: [
      'প্রতিটি হাদীসের দুটি অংশ: সনদ (বর্ণনাকারীদের পরম্পরা) এবং মতন (মূল বক্তব্য)।',
      'সহীহ আল-বুখারীর প্রথম হাদীস: "সকল আমল নিয়তের ওপর নির্ভরশীল" (হাদীস ১)।',
    ],
    keyTakeawaysAr: [
      'يتكون الحديث من السند (سلسلة الرواة) والمتن (نص الحديث).',
      'افتتح الإمام البخاري صحيحه بحديث «إنما الأعمال بالنيات» (البخاري ١).',
    ],
    sections: [
      {
        headingEn: 'Chain & Text Verification',
        headingBn: 'সনদ ও মতনের যাচাই',
        headingAr: 'التثبت في السند والمتن',
        bodyEn:
          'Muslim Hadith scholars developed the science of Isnad (chain verification) to verify that reports traced faithfully back to Prophet Muhammad ﷺ without fabrication or distortion.',
        bodyBn:
          'মুসলিম মুহাদ্দিসগণ সনদ যাচাইয়ের অনন্য বিজ্ঞান গড়ে তুলেছিলেন যাতে রাসূলুল্লাহ ﷺ-এর বাণী অবিকৃতভাবে সংরক্ষিত থাকে।',
        bodyAr:
          'أسس المحدثون علم الإسناد للتثبت من اتصال الرواية وصحة نسبتها إلى النبي ﷺ.',
        arabicQuote: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
        quoteSource: 'Sahih al-Bukhari 1 · Sahih Muslim 1907',
      },
    ],
    primarySources: ['Sahih al-Bukhari 1', 'Sahih Muslim 1907', 'Surah An-Najm 53:3–4'],
  },
  {
    id: 'hadith-collections-grades',
    categoryId: 'hadith',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Kutub as-Sittah & Hadith Authenticity Grades',
    titleBn: 'সিহাহ সিত্তাহ ও হাদীসের বিশুদ্ধতার স্তরসমূহ',
    titleAr: 'الكتب الستة ومراتب الحديث',
    summaryEn:
      'Identify the Six Canonical Hadith Collections, As-Sahihayn (Bukhari & Muslim), and the criteria separating Sahih, Hasan, and Da‘if narrations.',
    summaryBn:
      'সিহাহ সিত্তাহ, সহীহাইন (বুখারী ও মুসলিম) এবং সহীহ, হাসান ও যঈফ হাদীসের মূল শর্তসমূহ জানুন।',
    summaryAr:
      'تعرّف على الكتب الستة والصحيحين وشروط الحديث الصحيح والحسن والضعيف.',
    keyTakeawaysEn: [
      'Kutub as-Sittah comprises Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami‘ at-Tirmidhi, Sunan an-Nasa’i, and Sunan Ibn Majah.',
      'A Sahih Hadith requires five conditions: continuous chain, righteous character (‘Adalah), precise memory (Dabt), no anomaly (Shudhudh), and no hidden defect (‘Illah).',
    ],
    keyTakeawaysBn: [
      'কুতুবে সিত্তাহ হলো: বুখারী, মুসলিম, আবু দাউদ, তিরমিযী, নাসাঈ ও ইবনে মাজাহ।',
      'সহীহ হাদীসের পাঁচটি শর্ত: সনদ বিচ্ছিন্ন না হওয়া, রাবীর বিশ্বস্ততা (আদালাত), স্মৃতিশক্তি (যবত), শায না হওয়া এবং সূক্ষ্ম ত্রুটিমুক্ত হওয়া।',
    ],
    keyTakeawaysAr: [
      'الكتب الستة هي: البخاري ومسلم وأبو داود والترمذي والنسائي وابن ماجه.',
      'شروط الصحيح خمسة: اتصال السند، وعدالة الرواة، وضبطهم، وعدم الشذوذ، وعدم العلة.',
    ],
    sections: [
      {
        headingEn: 'As-Sahihayn & the Four Sunan',
        headingBn: 'সহীহাইন ও সুনানে আরবাআ',
        headingAr: 'الصحيحان والسنن الأربعة',
        bodyEn:
          'Sahih al-Bukhari and Sahih Muslim ("As-Sahihayn") exclusively compiled narrations judged Sahih. The four Sunan works (Abu Dawud, Tirmidhi, Nasa’i, Ibn Majah) also preserved legal narrations across varying grades, which scholars evaluate individually.',
        bodyBn:
          'বুখারী ও মুসলিমকে "সহীহাইন" বলা হয়, কারণ ইমামদ্বয় কেবল সহীহ হাদীস সংকলন করেছেন। সুনান গ্রন্থগুলোতে সহীহ ও হাসান ছাড়াও কিছু যঈফ হাদীস রয়েছে যেগুলোর মান আলেমগণ আলাদাভাবে নির্ণয় করেন।',
        bodyAr:
          'التزم البخاري ومسلم الصحة في كتابيهما، بينما جمعت السنن الأربعة أحاديث الأحكام بمراتب متفاوتة يبيّنها العلماء.',
      },
    ],
    primarySources: ['Classical Ulum al-Hadith (Ibn al-Salah, Ibn Hajar)'],
  },
  {
    id: 'hadith-daif-scholarly-nuance',
    categoryId: 'hadith',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Scholarly Methodology on Da‘if (Weak) Narrations',
    titleBn: 'যঈফ হাদীসের বিষয়ে মুহাদ্দিসদের মূলনীতি ও মতপার্থক্য',
    titleAr: 'مناهج المحدثين في التعامل مع الحديث الضعيف',
    summaryEn:
      'Learn why scholars reject weak narrations in matters of creed and law, while differing on strict conditions for mentioning them in virtuous encouragement.',
    summaryBn:
      'আকীদা ও হালাল-হারামে যঈফ হাদীস গ্রহণ না করার ঐকমত্য এবং ফজিলতের ক্ষেত্রে শর্তসাপেক্ষ মতভেদ সম্পর্কে জানুন।',
    summaryAr:
      'تعرّف على اتفاق العلماء في عدم الاحتجاج بالضعيف في العقائد والأحكام، واختلافهم بشروط في فضائل الأعمال.',
    keyTakeawaysEn: [
      'A Da‘if (weak) narration is NOT a fabricated (Mawdu‘) Hadith; Mawdu‘ reports are strictly rejected and never attributed to the Prophet ﷺ.',
      'Legal rulings (Halal/Haram) and Aqeedah require authentic (Sahih/Hasan) evidence.',
    ],
    keyTakeawaysBn: [
      'যঈফ (দুর্বল সনদ) এবং মাওযূ (জাল/বানোয়াট) এক নয়; জাল হাদীস বর্ণনা করা সর্বসম্মতিক্রমে নিষিদ্ধ।',
      'আকীদা ও শরয়ী বিধান প্রমাণের জন্য সহীহ বা হাসান হাদীস আবশ্যক।',
    ],
    keyTakeawaysAr: [
      'الحديث الضعيف يختلف عن الموضوع المكذوب الذي يحرم نسبته إلى النبي ﷺ.',
      'تثبت العقائد والأحكام بالأدلة الصحيحة أو الحسنة.',
    ],
    sections: [
      {
        headingEn: 'Distinguishing Da‘if from Fabricated Reports',
        headingBn: 'যঈফ ও মাওযূ (জাল) বর্ণনার পার্থক্য',
        headingAr: 'الفرق بين الضعيف والموضوع',
        bodyEn:
          'When a reliable scholar grades a narration "Grade Not Verified" or "Weak", Noor AI discloses the exact grade transparently rather than presenting uncertain narrations as Sahih.',
        bodyBn:
          'কোনো হাদীসের মান দুর্বল বা অনির্ণীত হলে তা গোপন না করে সুস্পষ্টভাবে উল্লেখ করাই ইলমী আমানতদারি।',
        bodyAr:
          'بيان درجة الحديث بدقة وأمانة علمية يمنع نسبة ما لم يثبت إلى النبي ﷺ جزمًا.',
      },
    ],
    primarySources: ['Sahih Muslim Introduction', 'Ibn Hajar al-Asqalani (Tabyin al-‘Ajab)'],
    scholarlyDifferenceNoteEn:
      'Scholars such as Imam an-Nawawi and Ibn Hajar permitted narrating mildly weak (non-fabricated) Hadiths exclusively in moral encouragement (Fada’il al-A‘mal) under three strict conditions—including clearly signaling uncertainty—whereas other Hadith authorities (e.g., Yahya ibn Ma‘in, al-Albani) restrict narration solely to Sahih and Hasan reports.',
    scholarlyDifferenceNoteBn:
      'ইমাম নববী ও ইবনে হাজার (রহ.)-সহ অনেক আলেম শর্তসাপেক্ষে (হাদীসটি জাল না হলে এবং নিশ্চিতভাবে রাসূলের বাণী দাবি না করে) ফজিলতের ক্ষেত্রে মৃদু যঈফ বর্ণনা উল্লেখ করার অনুমতি দিয়েছেন; অন্যদিকে কিছু মুহাদ্দিস শুধুমাত্র সহীহ ও হাসান হাদীসের ওপর সীমাবদ্ধ থাকার মত দিয়েছেন।',
    scholarlyDifferenceNoteAr:
      'أجاز بعض الأئمة كالنووي وابن حجر رواية الضعيف غير الشديد في فضائل الأعمال بشروط منضبطة مع بيان ضعفه، بينما اقتصر فريق آخر من المحدثين على الصحيح والحسن مطلقاً.',
  },

  // ===================== 5. SEERAH OF PROPHET MUHAMMAD ﷺ =====================
  {
    id: 'seerah-makkah-revelation',
    categoryId: 'seerah',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Early Life in Makkah & First Revelation at Cave Hira',
    titleBn: 'মক্কার প্রারম্ভিক জীবন ও হেরা গুহায় প্রথম ওহী',
    titleAr: 'النشأة في مكة ونزول الوحي الأول في غار حراء',
    summaryEn:
      'Learn how Prophet Muhammad ﷺ was known as As-Sadiq Al-Amin before prophethood and received Surah Al-Alaq (96:1–5) in Cave Hira.',
    summaryBn:
      'নবুওয়াতের পূর্বে নবী ﷺ কীভাবে আস-সাদিক আল-আমীন হিসেবে পরিচিত ছিলেন এবং হেরা গুহায় সূরা আলাকের (৯৬:১-৫) প্রথম ওহী নাযিল হয়।',
    summaryAr:
      'تعرّف على لقبه بالصادق الأمين قبل البعثة ونزول أوائل سورة العلق (٩٦:١-٥) في غار حراء.',
    keyTakeawaysEn: [
      'Before age 40, the Makkans entrusted their valuables to Muhammad ﷺ as As-Sadiq Al-Amin (The Truthful, The Trustworthy).',
      'The first command revealed by Angel Jibril (AS) was "Iqra" (Read) in Surah Al-Alaq 96:1–5 (Sahih al-Bukhari 3).',
    ],
    keyTakeawaysBn: [
      'নবুওয়াতের পূর্বেই মক্কাবাসী তাঁকে "আল-আমীন" ও "আস-সাদিক" বলে বিশ্বাস করত।',
      'জিবরীল (আ.) প্রথম ওহী হিসেবে সূরা আল-আলাকের প্রথম পাঁচ আয়াত ("ইকরা") নিয়ে আসেন (সহীহ বুখারী ৩)।',
    ],
    keyTakeawaysAr: [
      'عُرف ﷺ قبل البعثة بالصادق الأمين.',
      'أول ما نزل من القرآن قوله تعالى: ﴿اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ﴾ (صحيح البخاري ٣).',
    ],
    sections: [
      {
        headingEn: 'The Night of First Revelation',
        headingBn: 'প্রথম ওহীর সূচনা',
        headingAr: 'بداية الوحي',
        bodyEn:
          'In Cave Hira on Jabal al-Nour, Angel Jibril (AS) revealed the opening five verses of Surah Al-Alaq. Khadijah bint Khuwaylid (RA) comforted the Prophet ﷺ immediately, affirming his honesty, hospitality, and care for the vulnerable (Sahih al-Bukhari 3).',
        bodyBn:
          'জাবালে নূরের হেরা গুহায় প্রথম ওহী অবতীর্ণ হওয়ার পর খাদিজা (রা.) নবী ﷺ-কে তাঁর সত্যবাদিতা, মেহমানদারি ও দরিদ্রদের সাহায্যের গুণের কথা স্মরণ করিয়ে সান্ত্বনা দেন (বুখারী ৩)।',
        bodyAr:
          'في غار حراء نزل جبريل بأوائل سورة العلق، وثبّتته خديجة رضي الله عنها ذاكرةً صدقه وصلته للرحم وإعانته للضعيف (البخاري ٣).',
        arabicQuote: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ۝ خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ',
        quoteSource: 'Surah Al-Alaq 96:1–2 · Sahih al-Bukhari 3',
      },
    ],
    primarySources: ['Surah Al-Alaq 96:1–5', 'Sahih al-Bukhari 3'],
  },
  {
    id: 'seerah-hijrah-madinah',
    categoryId: 'seerah',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'The Hijrah to Madinah & Brotherhood of Muhajirun and Ansar',
    titleBn: 'মদিনায় হিজরত এবং মুহাজির ও আনসারদের ভ্রাতৃত্ব',
    titleAr: 'الهجرة إلى المدينة والمؤاخاة بين المهاجرين والأنصار',
    summaryEn:
      'Study the trust in Allah inside Cave Thawr (9:40), arrival in Madinah, and how Mu’akhat forged a compassionate society.',
    summaryBn:
      'সওর গুহায় আল্লাহর ওপর ভরসা (৯:৪০), মদিনায় আগমন এবং মুহাজির-আনসার ভ্রাতৃত্ববোধের আদর্শ জানুন।',
    summaryAr:
      'تأمّل التوكل في غار ثور (٩:٤٠) وبناء مجتمع المدينة على الإخاء والعدل.',
    keyTakeawaysEn: [
      'Abu Bakr as-Siddiq (RA) accompanied the Prophet ﷺ in Cave Thawr, commemorated in Surah At-Tawbah 9:40 ("Do not grieve; indeed Allah is with us").',
      'Upon arriving in Madinah, the Prophet ﷺ built Masjid an-Nabawi and paired Muhajirun with Ansar in mutual brotherhood.',
    ],
    keyTakeawaysBn: [
      'হিজরতের সময় আবু বকর (রা.) নবী ﷺ-এর সফরসঙ্গী ছিলেন (সূরা আত-তাওবা ৯:৪০)।',
      'মদিনায় পৌঁছেই নবী ﷺ মসজিদে নববী নির্মাণ করেন এবং মুহাজির ও আনসারদের মধ্যে ভ্রাতৃত্বের বন্ধন (মুয়াখাত) স্থাপন করেন।',
    ],
    keyTakeawaysAr: [
      'صحب أبو بكر الصديق رضي الله عنه النبي ﷺ في غار ثور (التوبة ٩:٤٠).',
      'بنى ﷺ المسجد النبوي وآخى بين المهاجرين والأنصار.',
    ],
    sections: [
      {
        headingEn: 'Steadfastness in Cave Thawr',
        headingBn: 'সওর গুহায় অবিচলতা',
        headingAr: 'الثبات في غار ثور',
        bodyEn:
          'When pursuers reached the cave entrance, the Prophet ﷺ reassured Abu Bakr (RA): "What do you think of two whose third is Allah?" (Sahih al-Bukhari 3653; Surah At-Tawbah 9:40).',
        bodyBn:
          'শত্রুরা গুহার মুখে পৌঁছে গেলে নবী ﷺ আবু বকর (রা.)-কে বলেন: "এমন দুজন সম্পর্কে তোমার ধারণা কী, যাঁদের তৃতীয়জন স্বয়ং আল্লাহ!" (বুখারী ৩৬৫৩)।',
        bodyAr:
          'قال النبي ﷺ لأبي بكر في الغار: «ما ظنك باثنين الله ثالثهما» (البخاري ٣٦٥٣).',
        arabicQuote: 'لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا',
        quoteSource: 'Surah At-Tawbah 9:40 · Sahih al-Bukhari 3653',
      },
    ],
    primarySources: ['Surah At-Tawbah 9:40', 'Sahih al-Bukhari 3653'],
  },
  {
    id: 'seerah-hudaybiyyah-farewell',
    categoryId: 'seerah',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Treaty of Hudaybiyyah & the Farewell Sermon',
    titleBn: 'হুদায়বিয়ার সন্ধি ও বিদায় হজের ভাষণ',
    titleAr: 'صلح الحديبية وخطبة حجة الوداع',
    summaryEn:
      'Examine why the Quran named Hudaybiyyah a "Manifest Victory" (48:1) and review universal human rights from Khutbah al-Wada‘.',
    summaryBn:
      'হুদায়বিয়ার সন্ধিকে কেন কুরআন "সুস্পষ্ট বিজয়" (৪৮:১) বলেছে এবং বিদায় হজের ভাষণে ঘোষিত সার্বজনীন মানবাধিকার সম্পর্কে জানুন।',
    summaryAr:
      'تدبّر تسمية صلح الحديبية فتحاً مبيناً (٤٨:١) والمبادئ الإنسانية في خطبة حجة الوداع.',
    keyTakeawaysEn: [
      'Peaceful diplomacy at Hudaybiyyah opened Makkah and Arabia to unobstructed dialogue, leading to Fath Makkah.',
      'In the Farewell Sermon (10 AH), the Prophet ﷺ affirmed sanctity of life/property, ended usury (Riba), protected women’s rights, and declared equality regardless of race (Sahih Muslim 1218; Musnad Ahmad).',
    ],
    keyTakeawaysBn: [
      'হুদায়বিয়ার শান্তিপূর্ণ সন্ধি দাওয়াতের পথ প্রশস্ত করেছিল, যাকে কুরআনে "ফাতহুম মুবীন" বলা হয়েছে।',
      'বিদায় হজে নবী ﷺ জীবন-সম্পদের নিরাপত্তা, সুদ বিলুপ্তি, নারীর অধিকার ও বর্ণবৈষম্যহীন মানবিক সাম্যের ঘোষণা দেন (সহীহ মুসলিম ১২১৮)।',
    ],
    keyTakeawaysAr: [
      'مهّد صلح الحديبية للدعوة السلمية وسماه الله فتحاً مبيناً (الفتح ٤٨:١).',
      'أرسى ﷺ في خطبة الوداع حرمة الدماء والأموال وإلغاء الربا وحقوق النساء والمساواة بالتقوى.',
    ],
    sections: [
      {
        headingEn: 'Strategic Patience at Hudaybiyyah',
        headingBn: 'হুদায়বিয়ায় দূরদর্শী ধৈর্য',
        headingAr: 'الحكمة في صلح الحديبية',
        bodyEn:
          'Though some Companions initially found the treaty terms difficult, Allah revealed Surah Al-Fath (48:1): "Indeed, We have given you a clear conquest." Within two years, peace multiplied conversions.',
        bodyBn:
          'সন্ধির শর্ত আপাতদৃষ্টিতে কঠিন মনে হলেও আল্লাহ তাআলা একে "ফাতহুম মুবীন" বা সুস্পষ্ট বিজয় বলে ঘোষণা করেন (সূরা ফাতহ ৪৮:১)।',
        bodyAr:
          'أنزل الله بعد الصلح: ﴿إِنَّا فَتَحْنَا لَكَ فَتْحًا مُّبِينًا﴾ (الفتح ٤٨:١) لما حققه من أمن وانتشار للإسلام.',
      },
      {
        headingEn: 'Core Principles of the Farewell Sermon',
        headingBn: 'বিদায় হজের মূল বাণী',
        headingAr: 'وصايا خطبة الوداع',
        bodyEn:
          'On the 9th of Dhu al-Hijjah, 10 AH at Arafah, the Prophet ﷺ reminded Muslims to hold fast to the Book of Allah, honor trusts, treat spouses with kindness, and uphold equality measured solely by Taqwa.',
        bodyBn:
          '১০ম হিজরির ৯ জিলহজ আরাফার ময়দানে নবী ﷺ কুরআন আঁকড়ে ধরা, আমানত রক্ষা, স্ত্রীদের সাথে সদাচরণ এবং তাকওয়ার ভিত্তিতে সমতার উপদেশ দেন।',
        bodyAr:
          'أوصى ﷺ في عرفة بالتمسك بكتاب الله وأداء الأمانات والإحسان إلى النساء والمساواة في الكرامة الإنسانية.',
      },
    ],
    primarySources: [
      'Surah Al-Fath 48:1',
      'Sahih Muslim 1218 (Jabir’s narration of Farewell Hajj)',
      'Sahih al-Bukhari 1739',
    ],
  },

  // ===================== 6. ISLAMIC MANNERS & CHARACTER =====================
  {
    id: 'manners-truth-parents-neighbors',
    categoryId: 'manners',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Truthfulness, Kindness to Parents & Neighborly Care',
    titleBn: 'সত্যবাদিতা, পিতামাতার প্রতি সদাচরণ ও প্রতিবেশীর হক',
    titleAr: 'الصدق وبر الوالدين وحق الجار',
    summaryEn:
      'Discover core Islamic character pillars: truthfulness leading to righteousness (Bukhari 6094), honoring parents (17:23), and kindness to neighbors (Bukhari 6018).',
    summaryBn:
      'সত্যবাদিতা (বুখারী ৬০৯৪), পিতামাতার সেবা (১৭:২৩) এবং প্রতিবেশীর অধিকার (বুখারী ৬০১৮) সম্পর্কে জানুন।',
    summaryAr:
      'تعلّم ركائز الأخلاق الإسلامية: الصدق (البخاري ٦٠٩٤) وبر الوالدين (١٧:٢٣) وإكرام الجار (البخاري ٦٠١٨).',
    keyTakeawaysEn: [
      'Truthfulness leads to righteousness (Birr), and righteousness leads to Paradise (Sahih al-Bukhari 6094).',
      'Believing in Allah and the Last Day entails honoring guests, honoring neighbors, and speaking good or remaining silent (Sahih al-Bukhari 6018).',
    ],
    keyTakeawaysBn: [
      'সত্যবাদিতা নেকীর পথে এবং নেকী জান্নাতের দিকে নিয়ে যায় (সহীহ বুখারী ৬০৯৪)।',
      'আল্লাহ ও আখিরাতে ঈমানদার ব্যক্তি প্রতিবেশীর প্রতি সদাচরণ করে এবং ভালো কথা বলে অথবা নীরব থাকে (বুখারী ৬০১৮)।',
    ],
    keyTakeawaysAr: [
      'الصدق يهدي إلى البر والبر يهدي إلى الجنة (صحيح البخاري ٦٠٩٤).',
      'من كان يؤمن بالله واليوم الآخر فليكرم جاره وليقل خيراً أو ليصمت (صحيح البخاري ٦٠١٨).',
    ],
    sections: [
      {
        headingEn: 'Compassion Toward Parents',
        headingBn: 'পিতামাতার প্রতি সম্মান ও বিনয়',
        headingAr: 'الإحسان إلى الوالدين',
        bodyEn:
          'Right after commanding worship of Allah alone, Surah Al-Isra (17:23) instructs kindness to parents—forbidding even a sigh of impatience ("uff") and calling for gentle words.',
        bodyBn:
          'একমাত্র আল্লাহর ইবাদতের পরপরই সূরা বনী ইসরাঈলে (১৭:২৩) পিতামাতার প্রতি সদ্ব্যবহার এবং সামান্য বিরক্তি প্রকাশ না করার নির্দেশ দেওয়া হয়েছে।',
        bodyAr:
          'قرن الله توحيده بالإحسان إلى الوالدين ونهى عن قول أفٍّ لهما وأمر بالقول الكريم (الإسراء ١٧:٢٣).',
        arabicQuote: 'فَلَا تَقُل لَّهُمَا أُفٍّ وَلَا تَنْهَرْهُمَا وَقُل لَّهُمَا قَوْلًا كَرِيمًا',
        quoteSource: 'Surah Al-Isra 17:23',
      },
    ],
    primarySources: [
      'Surah Al-Isra 17:23',
      'Sahih al-Bukhari 6094',
      'Sahih al-Bukhari 6018',
    ],
  },
  {
    id: 'manners-anger-tongue-humility',
    categoryId: 'manners',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Controlling Anger, Guarding the Tongue & Humility',
    titleBn: 'ক্রোধ নিয়ন্ত্রণ, জিহ্বার হেফাজত ও বিনয়',
    titleAr: 'كظم الغيظ وحفظ اللسان والتواضع',
    summaryEn:
      'Practice Prophetic self-mastery: strength measured by restraining anger (Bukhari 6116) and avoiding backbiting and suspicion (49:11–12).',
    summaryBn:
      'রাগ নিয়ন্ত্রণের প্রকৃত শক্তি (বুখারী ৬১১৬) এবং গীবত ও কুধারণা পরিহারের (৪৯:১১-১২) শিক্ষা জানুন।',
    summaryAr:
      'تعلّم القوة الحقيقية في كظم الغيظ (البخاري ٦١١٦) وتجنب الغيبة وسوء الظن (الحجرات ٤٩:١١-١٢).',
    keyTakeawaysEn: [
      'True strength is controlling oneself in anger, not physical wrestling (Sahih al-Bukhari 6116).',
      'Surah Al-Hujurat (49:11–12) strictly prohibits mockery, spying, suspicion, and backbiting (Ghibah).',
    ],
    keyTakeawaysBn: [
      'প্রকৃত শক্তিশালী সেই ব্যক্তি যে রাগের সময় নিজেকে নিয়ন্ত্রণ করতে পারে (সহীহ বুখারী ৬১১৬)।',
      'সূরা আল-হুজুরাত (৪৯:১১-১২)-এ উপহাস, অহেতুক সন্দেহ, গোয়েন্দাগিরি ও গীবত সম্পূর্ণ হারাম করা হয়েছে।',
    ],
    keyTakeawaysAr: [
      'ليس الشديد بالصرعة وإنما الشديد الذي يملك نفسه عند الغضب (صحيح البخاري ٦١١٦).',
      'نهت سورة الحجرات (٤٩:١١-١٢) عن السخرية والتنابز وسوء الظن والتجسس والغيبة.',
    ],
    sections: [
      {
        headingEn: 'True Strength Is Self-Restraint',
        headingBn: 'রাগের সময় আত্মসংযম',
        headingAr: 'القوة في ملك النفس عند الغضب',
        bodyEn:
          'When a man repeatedly asked the Prophet ﷺ for life advice, he gave one concise counsel: "Do not become angry" (Sahih al-Bukhari 6116).',
        bodyBn:
          'এক ব্যক্তি নবী ﷺ-এর কাছে সংক্ষিপ্ত উপদেশ চাইলে তিনি বারবার বললেন: "রাগ করো না" (সহীহ বুখারী ৬১১৬)।',
        bodyAr:
          'أوصى النبي ﷺ رجلاً طلب النصيحة بقوله: «لا تغضب» وكررها مراراً (صحيح البخاري ٦١١٦).',
        arabicQuote: 'لَيْسَ الشَّدِيدُ بِالصُّرَعَةِ، إِنَّمَا الشَّدِيدُ الَّذِي يَمْلِكُ نَفْسَهُ عِنْدَ الْغَضَبِ',
        quoteSource: 'Sahih al-Bukhari 6114 & 6116',
      },
    ],
    primarySources: [
      'Surah Al-Hujurat 49:11–12',
      'Sahih al-Bukhari 6114 & 6116',
      'Sahih Muslim 2564',
    ],
  },
  {
    id: 'manners-ikhlas-forgiveness',
    categoryId: 'manners',
    difficulty: 'Advanced',
    estimatedMinutes: 5,
    titleEn: 'Ikhlas (Sincerity), Repelling Evil with Good & Adab of Counsel',
    titleBn: 'ইখলাস, মন্দের জবাবে উত্তম আচরণ ও নসীহার আদব',
    titleAr: 'الإخلاص ودفع السيئة بالحسنة وآداب النصيحة',
    summaryEn:
      'Reflect on Surah Fussilat (41:34) and how sincerity transforms daily habits and community disagreements into sources of reward.',
    summaryBn:
      'সূরা ফুসসিলাত (৪১:৩৪) অনুযায়ী মন্দের বিপরীতে উত্তম আচরণ এবং আন্তরিক নসীহার আদব জানুন।',
    summaryAr:
      'تدبّر قوله تعالى: ﴿ادْفَعْ بِالَّتِي هِيَ أَحْسَنُ﴾ (فصلت ٤١:٣٤) وضوابط النصيحة الصادقة.',
    keyTakeawaysEn: [
      'Allah looks at hearts and deeds rather than outward wealth or status (Sahih Muslim 2564).',
      'Repelling hostility with gracious conduct turns estrangement into reconciliation (Surah Fussilat 41:34).',
    ],
    keyTakeawaysBn: [
      'আল্লাহ মানুষের বাহ্যিক রূপ বা সম্পদ নয়, বরং অন্তর ও আমল দেখেন (সহীহ মুসলিম ২৫৬৪)।',
      'মন্দের জবাব উত্তম আচরণে দিলে শত্রুও অন্তরঙ্গ বন্ধুতে পরিণত হতে পারে (সূরা ফুসসিলাত ৪১:৩৪)।',
    ],
    keyTakeawaysAr: [
      'إن الله ينظر إلى قلوبكم وأعمالكم لا إلى صوركم وأموالكم (صحيح مسلم ٢٥٦٤).',
      'دفع الإساءة بالإحسان يحول العداوة إلى مودة (فصلت ٤١:٣٤).',
    ],
    sections: [
      {
        headingEn: 'Etiquette of Sincere Advice (Nasihah)',
        headingBn: 'নসীহা ও সংশোধনের ইসলামী আদব',
        headingAr: 'آداب النصيحة الصادقة',
        bodyEn:
          'Classical scholars emphasize that sincere advice should be offered gently and privately—protecting a fellow believer’s dignity rather than humiliating them publicly.',
        bodyBn:
          'সালাফ ও আলেমগণ বলেছেন, গোপনে ও কোমল ভাষায় উপদেশ দেওয়াই প্রকৃত নসীহা; প্রকাশ্যে লজ্জা দেওয়া নসীহার আদব নয়।',
        bodyAr:
          'النصيحة الصادقة تُقدّم برفق وسترٍ حفظاً لكرامة الأخ لا للتشهير والانتصار للنفس.',
        arabicQuote: 'ادْفَعْ بِالَّتِي هِيَ أَحْسَنُ فَإِذَا الَّذِي بَيْنَكَ وَبَيْنَهُ عَدَاوَةٌ كَأَنَّهُ وَلِيٌّ حَمِيمٌ',
        quoteSource: 'Surah Fussilat 41:34',
      },
    ],
    primarySources: ['Surah Fussilat 41:34', 'Sahih Muslim 2564', 'Sahih Muslim 55 (Ad-Din an-Nasihah)'],
  },

  // ===================== 7. RAMADAN & FASTING =====================
  {
    id: 'ramadan-basics-suhoor-iftar',
    categoryId: 'ramadan',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Purpose of Sawm, Suhoor & Iftar Sunnahs',
    titleBn: 'রোজার উদ্দেশ্য, সেহরি ও ইফতারের সুন্নত',
    titleAr: 'مقصد الصيام وسنن السحور والإفطار',
    summaryEn:
      'Learn why Ramadan fasting cultivates Taqwa (2:183), the blessing of Suhoor (Bukhari 1923), and hastening Iftar at sunset (Bukhari 1957).',
    summaryBn:
      'তাকওয়া অর্জনে রোজার উদ্দেশ্য (২:১৮৩), সেহরির বরকত (বুখারী ১৯২৩) এবং সূর্যাস্তের পর দ্রুত ইফতার করার সুন্নত (বুখারী ১৯৫৭) জানুন।',
    summaryAr:
      'تعرّف على ثمرة التقوى في الصيام (٢:١٨٣) وبركة السحور (البخاري ١٩٢٣) وتعجيل الفطر (البخاري ١٩٥٧).',
    keyTakeawaysEn: [
      'Sawm was prescribed to develop Taqwa (God-consciousness and self-discipline) in Surah Al-Baqarah 2:183.',
      'Taking Suhoor carries blessing (Sahih al-Bukhari 1923), and people remain in good so long as they hasten breaking the fast at confirmed sunset (Sahih al-Bukhari 1957).',
    ],
    keyTakeawaysBn: [
      'রোজা ফরজ করার মূল উদ্দেশ্য হলো তাকওয়া অর্জন (সূরা আল-বাকারা ২:১৮৩)।',
      'সেহরি খাওয়ায় বরকত রয়েছে (বুখারী ১৯২৩) এবং সূর্যাস্ত নিশ্চিত হওয়ার পর দেরি না করে ইফতার করা সুন্নত (বুখারী ১৯৫৭)।',
    ],
    keyTakeawaysAr: [
      'شُرع الصيام لتحقيق التقوى (البقرة ٢:١٨٣).',
      'في السحور بركة (البخاري ١٩٢٣)، وتعجيل الفطر عند غروب الشمس من السنة (البخاري ١٩٥٧).',
    ],
    sections: [
      {
        headingEn: 'Fasting Beyond Abstaining From Food',
        headingBn: 'পানাহার ত্যাগের পাশাপাশি চরিত্রের সংযম',
        headingAr: 'الصيام عن اللغو والرفث',
        bodyEn:
          'Fast runs from Fajr (true dawn) to Maghrib (sunset). In Sahih al-Bukhari 1903, the Prophet ﷺ taught that whoever does not leave false speech and deceitful action has missed the spirit of fasting.',
        bodyBn:
          'রোজা ফজর থেকে সূর্যাস্ত পর্যন্ত; তবে মিথ্যা ও অন্যায় আচরণ বর্জন না করলে রোজার মূল উদ্দেশ্য পূর্ণ হয় না (বুখারী ১৯০৩)।',
        bodyAr:
          'الصيام يمتد من الفجر إلى الغروب، ويشمل حفظ اللسان والجوارح عن قول الزور والعمل به (البخاري ١٩٠٣).',
        arabicQuote: 'يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ',
        quoteSource: 'Surah Al-Baqarah 2:183',
      },
    ],
    primarySources: [
      'Surah Al-Baqarah 2:183 & 2:185',
      'Sahih al-Bukhari 1903, 1923, 1957',
    ],
  },
  {
    id: 'ramadan-laylatul-qadr-fitr',
    categoryId: 'ramadan',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Laylat al-Qadr, Qiyam & Zakat al-Fitr',
    titleBn: 'লাইলাতুল কদর, কিয়ামুল লাইল ও যাকাতুল ফিতর',
    titleAr: 'ليلة القدر والقيام وزكاة الفطر',
    summaryEn:
      'Seek Laylat al-Qadr in the odd nights of the last ten days (Bukhari 2017) and learn the purpose and timing of Zakat al-Fitr (Bukhari 1503).',
    summaryBn:
      'শেষ দশকের বেজোড় রাতে লাইলাতুল কদরের অন্বেষণ (বুখারী ২০১৭) এবং যাকাতুল ফিতরের বিধান (বুখারী ১৫০৩) জানুন।',
    summaryAr:
      'تحرّي ليلة القدر في الوتر من العشر الأواخر (البخاري ٢٠١٧) وأحكام زكاة الفطر (البخاري ١٥٠٣).',
    keyTakeawaysEn: [
      'Worship on Laylat al-Qadr is better than a thousand months (Surah Al-Qadr 97:3); sought in the odd nights of Ramadan’s last ten nights (Sahih al-Bukhari 2017).',
      'Zakat al-Fitr is obligatory before the Eid al-Fitr prayer to purify the fasting person and feed the needy (Sahih al-Bukhari 1503).',
    ],
    keyTakeawaysBn: [
      'লাইলাতুল কদর হাজার মাসের চেয়েও উত্তম (সূরা কদর ৯৭:৩); যা রমজানের শেষ দশকের বেজোড় রাতে অনুসন্ধান করতে হয় (বুখারী ২০১৭)।',
      'ঈদের সালাতের পূর্বেই সদকাতুল ফিতর আদায় করা ফরজ (বুখারী ১৫০৩)।',
    ],
    keyTakeawaysAr: [
      'ليلة القدر خير من ألف شهر (القدر ٩٧:٣) وتُتحرى في الوتر من العشر الأواخر (البخاري ٢٠١٧).',
      'زكاة الفطر فريضة قبل صلاة العيد طهرةً للصائم وطعمةً للمساكين (البخاري ١٥٠٣).',
    ],
    sections: [
      {
        headingEn: 'The Night of Decree & Prophetic Supplication',
        headingBn: 'লাইলাতুল কদর ও মাসনূন দোয়া',
        headingAr: 'فضل ليلة القدر ودعاؤها',
        bodyEn:
          'When Aishah (RA) asked what to supplicate if she encountered Laylat al-Qadr, the Prophet ﷺ taught: "Allahumma innaka ‘Afuwwun tuhibbul-‘afwa fa‘fu ‘anni" (O Allah, You are Pardoning and love pardon, so pardon me).',
        bodyBn:
          'আয়েশা (রা.)-কে নবী ﷺ লাইলাতুল কদরে পড়ার জন্য শিখিয়েছেন: "আল্লাহুম্মা ইন্নাকা আফুউন তুহিব্বুল আফওয়া ফাফু আন্নী"।',
        bodyAr:
          'علّم النبي ﷺ عائشة رضي الله عنها الدعاء: «اللهم إنك عفو تحب العفو فاعف عني».',
        arabicQuote: 'لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ',
        quoteSource: 'Surah Al-Qadr 97:3',
      },
    ],
    primarySources: [
      'Surah Al-Qadr 97:1–5',
      'Sahih al-Bukhari 2017',
      'Sahih al-Bukhari 1503',
    ],
  },
  {
    id: 'ramadan-fiqh-exemptions',
    categoryId: 'ramadan',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Fasting Exemptions, Qada, Fidyah & Madhab Nuances',
    titleBn: 'রোজার ওজর, কাযা-ফিদইয়া ও ফিকহি মতপার্থক্য',
    titleAr: 'أعذار الفطر والقضاء والفدية وخلاف المذاهب',
    summaryEn:
      'Clarify Quranic exemptions for travelers and the ill (2:184–185), Qada vs. Fidyah, and how Madhabs differ on Ramadan Niyyah timing.',
    summaryBn:
      'অসুস্থতা ও সফরে রোজার ছাড় (২:১৮৪-১৮৫), কাযা বনাম ফিদইয়া এবং নিয়তের সময় নিয়ে মাযহাবের মতপার্থক্য জানুন।',
    summaryAr:
      'فهم رخصة المرض والسفر (٢:١٨٤-١٨٥) والفرق بين القضاء والفدية ووقت النية عند المذاهب.',
    keyTakeawaysEn: [
      'Temporary illness or travel requires making up missed days later (Qada); permanent inability due to chronic frailty requires Fidyah (feeding a needy person per missed day).',
      'Hanafi jurists permit forming Ramadan Niyyah until Islamic midday if no nullifier occurred since dawn, whereas Shafi‘i & Hanbali jurists require nighttime Niyyah before Fajr.',
    ],
    keyTakeawaysBn: [
      'সাময়িক অসুস্থতা বা সফরে রোজা ভাঙলে পরে কাযা করতে হয়; আর স্থায়ী বার্ধক্য বা অনারোগ্য রোগের কারণে অক্ষম হলে প্রতি রোজার বিনিময়ে ফিদইয়া দিতে হয়।',
      'হানাফি মাযহাবে ফজরের পর দ্বিপ্রহরের আগেও (কিছু না খেয়ে থাকলে) রমজানের রোজার নিয়ত করা যায়; শাফেয়ী ও হাম্বলি মাযহাবে রাতের মধ্যেই নিয়ত করা আবশ্যক।',
    ],
    keyTakeawaysAr: [
      'المريض مرضاً يُرجى برؤه والمسافر عليهما القضاء، والعاجز عجزاً دائماً عليه الفدية.',
      'يجيز الحنفية تبييت النية أو تجديدها قبل الضحوة الكبرى في رمضان إن لم يتناول مفطراً، بينما يشترط الشافعية والحنابلة تبييتها قبل الفجر.',
    ],
    sections: [
      {
        headingEn: 'Quranic Mercy & Ease',
        headingBn: 'কুরআনের সহজ বিধান',
        headingAr: 'التيسير القرآني للمعذورين',
        bodyEn:
          'Surah Al-Baqarah (2:185) concludes the fasting exemption with the universal legal maxim: "Allah intends for you ease and does not intend for you hardship."',
        bodyBn:
          'সূরা আল-বাকারায় (২:১৮৫) আল্লাহ ঘোষণা করেন: "আল্লাহ তোমাদের জন্য সহজতা চান এবং তোমাদের জন্য কষ্ট চান না।"',
        bodyAr:
          'ختم الله آية رخصة الصيام بقاعدة عظيمة: ﴿يُرِيدُ اللَّهُ بِكُمُ الْيُسْرَ وَلَا يُرِيدُ بِكُمُ الْعُسْرَ﴾ (البقرة ٢:١٨٥).',
      },
    ],
    primarySources: ['Surah Al-Baqarah 2:184–185'],
    scholarlyDifferenceNoteEn:
      'Schools also differ slightly on pregnancy/nursing exemptions: Hanafi jurists require Qada without Fidyah, while Shafi‘i and Hanbali jurists distinguish whether the fast was broken out of fear for the mother herself (Qada only) or solely for the baby (Qada plus Fidyah).',
    scholarlyDifferenceNoteBn:
      'গর্ভবতী বা স্তন্যদানকারিণী মায়ের রোজা ছাড়ার ক্ষেত্রে হানাফি মাযহাবে শুধু কাযা ওয়াজিব; অপরদিকে শাফেয়ী ও হাম্বলি মাযহাবে কেবল সন্তানের ক্ষতির আশঙ্কায় ভাঙলে কাযার পাশাপাশি ফিদইয়ার মতও রয়েছে।',
    scholarlyDifferenceNoteAr:
      'في إفطار الحامل والمرضع: يوجب الحنفية القضاء فقط، بينما يفرق الشافعية والحنابلة بين الخوف على النفس (القضاء فقط) والخوف على الولد فقط (القضاء مع الفدية).',
  },

  // ===================== 8. ZAKAT & HAJJ =====================
  {
    id: 'zakat-basics-nisab',
    categoryId: 'zakat_hajj',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'Zakat Essentials: Nisab, 2.5% Rate & Eight Asnaf',
    titleBn: 'যাকাতের মৌলিক বিধান: নিসাব, ২.৫% হার ও ৮ খাত',
    titleAr: 'أساسيات الزكاة: النصاب ونسبة ٢.٥٪ والمصارف الثمانية',
    summaryEn:
      'Learn what makes Zakat obligatory (Nisab + 1 lunar year Hawl), the 2.5% calculation, and the eight Quranic recipients (9:60).',
    summaryBn:
      'যাকাত ফরজ হওয়ার শর্ত (নিসাব ও এক চান্দ্র বছর), ২.৫% হিসাব এবং সূরা তাওবায় (৯:৬০) বর্ণিত ৮টি খাত জানুন।',
    summaryAr:
      'تعلّم شروط وجوب الزكاة (النصاب والحول) ونسبة ٢.٥٪ ومصارف الزكاة الثمانية (التوبة ٩:٦٠).',
    keyTakeawaysEn: [
      'Zakat is 2.5% (1/40th) on eligible net wealth meeting Nisab for one full lunar year (Hawl).',
      'Surah At-Tawbah (9:60) specifies eight eligible categories (Asnaf), beginning with the poor (Fuqara) and needy (Masakin).',
    ],
    keyTakeawaysBn: [
      'নিসাব পরিমাণ সম্পদ পূর্ণ এক চান্দ্র বছর (হাওল) অতিক্রান্ত হলে ২.৫% (চল্লিশ ভাগের এক ভাগ) যাকাত দিতে হয়।',
      'সূরা আত-তাওবার (৯:৬০) নির্দেশ অনুযায়ী যাকাত ৮টি নির্দিষ্ট খাতে ব্যয় করতে হয়।',
    ],
    keyTakeawaysAr: [
      'نسبة الزكاة الواجبة على النقدين وعروض التجارة هي ٢.٥٪ بعد بلوغ النصاب ومرور الحول.',
      'حددت سورة التوبة (٩:٦٠) ثمانية مصارف للزكاة أولها الفقراء والمساكين.',
    ],
    sections: [
      {
        headingEn: 'Purifying Wealth & Supporting Community',
        headingBn: 'সম্পদের পবিত্রতা ও সামাজিক সহানুভূতি',
        headingAr: 'تطهير المال والتكافل الاجتماعي',
        bodyEn:
          'Zakat means both purification and growth. Unlike voluntary Sadaqah, Zakat is a fixed right belonging to the poor within qualifying wealth (Surah Adh-Dhariyat 51:19).',
        bodyBn:
          'যাকাত অর্থ পবিত্রতা ও বৃদ্ধি। নফল সাদাকার বিপরীতে যাকাত হলো সম্পদশালীদের সম্পদে অভাবীদের নির্ধারিত অধিকার (৫১:১৯)।',
        bodyAr:
          'الزكاة طهارة ونماء، وهي حق معلوم للفقراء والمستحقين وليست مجرد تبرع اختياري (التوبة ٩:٦٠).',
        arabicQuote:
          'إِنَّمَا الصَّدَقَاتُ لِلْفُقَرَاءِ وَالْمَسَاكِينِ وَالْعَامِلِينَ عَلَيْهَا وَالْمُؤَلَّفَةِ قُلُوبُهُمْ',
        quoteSource: 'Surah At-Tawbah 9:60',
      },
    ],
    primarySources: [
      'Surah At-Tawbah 9:60',
      'Surah Al-Baqarah 2:110',
      'Sahih al-Bukhari 1454',
    ],
  },
  {
    id: 'hajj-pillars-stations',
    categoryId: 'zakat_hajj',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Pillars & Sacred Stations of Hajj',
    titleBn: 'হজের ফরজ ও পবিত্র স্থানসমূহের আমল',
    titleAr: 'أركان الحج ومناسكه',
    summaryEn:
      'Review the obligation of Hajj once in a lifetime for those able (3:97) and its core rites: Ihram, standing at Arafah, Tawaf al-Ifadah, and Sa‘i.',
    summaryBn:
      'সামর্থ্যবানদের জন্য জীবনে একবার হজের ফরজিয়াত (৩:৯৭) এবং ইহরাম, আরাফাহ, তাওয়াফে ইফাদা ও সাঈ-এর বিধান জানুন।',
    summaryAr:
      'تعلّم وجوب الحج على المستطيع مرة في العمر (٣:٩٧) وأركانه: الإحرام والوقوف بعرفة وطواف الإفاضة والسعي.',
    keyTakeawaysEn: [
      'Hajj is obligatory once in a lifetime for every adult Muslim with financial and physical ability (Istita‘ah — Surah Al-Imran 3:97).',
      'The Day of Arafah (9th Dhu al-Hijjah) is the central pillar of Hajj ("Al-Hajju ‘Arafah").',
    ],
    keyTakeawaysBn: [
      'আর্থিক ও শারীরিকভাবে সামর্থ্যবান মুসলিমের ওপর জীবনে একবার হজ ফরজ (সূরা আলে-ইমরান ৩:৯৭)।',
      'আরাফার ময়দানে অবস্থান (৯ জিলহজ) হজের সবচেয়ে বড় রুকন।',
    ],
    keyTakeawaysAr: [
      'الحج واجب مرة في العمر على المستطيع مالياً وبدنياً (آل عمران ٣:٩٧).',
      'الوقوف بعرفة في التاسع من ذي الحجة هو ركن الحج الأعظم («الحج عرفة»).',
    ],
    sections: [
      {
        headingEn: 'Unity at Makkah & Arafah',
        headingBn: 'মক্কা ও আরাফায় মুসলিম উম্মাহর ঐক্য',
        headingAr: 'وحدة الأمة في مكة وعرفة',
        bodyEn:
          'Wearing plain white Ihram garments removes distinctions of status and wealth as pilgrims recite the Talbiyah ("Labbayka Allahumma labbayk") in unified humility (Sahih Muslim 1218).',
        bodyBn:
          'সাদা ইহরাম পোশাক ধনী-দরিদ্র ও বর্ণের ভেদাভেদ ঘুচিয়ে দেয় এবং হাজিরা তালবিয়াহ পাঠ করে এক আল্লাহর দরবারে হাজির হন (মুসলিম ১২১৮)।',
        bodyAr:
          'يوحّد الإحرام والتلبية («لبيك اللهم لبيك») قلوب الحجاج ومظاهرهم في مشهد خاشع لله وحده.',
        arabicQuote:
          'وَلِلَّهِ عَلَى النَّاسِ حِجُّ الْبَيْتِ مَنِ اسْتَطَاعَ إِلَيْهِ سَبِيلًا',
        quoteSource: 'Surah Al-Imran 3:97',
      },
    ],
    primarySources: ['Surah Al-Imran 3:97', 'Sahih Muslim 1218'],
  },
  {
    id: 'zakat-hajj-advanced-fiqh',
    categoryId: 'zakat_hajj',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Zakat Jewelry Differences & Three Modes of Hajj (Nusuk)',
    titleBn: 'গহনার যাকাত ও হজের তিন প্রকার (তামাত্তু, কিরান, ইফরাদ)',
    titleAr: 'زكاة الحلي وأنواع الأنساك في الحج',
    summaryEn:
      'Compare scholarly views on Zakat for worn gold/silver jewelry and distinguish Tamattu‘, Qiran, and Ifrad Hajj rites.',
    summaryBn:
      'ব্যবহৃত সোনা-রুপার গহনার যাকাত নিয়ে মাযহাবগত মতপার্থক্য এবং তামাত্তু, কিরান ও ইফরাদ হজের পার্থক্য জানুন।',
    summaryAr:
      'قارن آراء المذاهب في زكاة الحلي الملبوس وتعرّف على أنساك الحج الثلاثة: التمتع والقران والإفراد.',
    keyTakeawaysEn: [
      'Three valid Hajj modes exist: Tamattu‘ (Umrah then Hajj with separate Ihram), Qiran (Umrah & Hajj combined), and Ifrad (Hajj alone).',
      'Hanafi school obligates Zakat on worn gold/silver jewelry above Nisab, whereas Shafi‘i, Maliki, and Hanbali relied-upon views generally exempt customary worn jewelry.',
    ],
    keyTakeawaysBn: [
      'হজের তিনটি বৈধ ধরন রয়েছে: তামাত্তু (উমরাহ শেষে হালাল হয়ে হজ), কিরান (একসাথে উমরাহ ও হজ) এবং ইফরাদ (শুধু হজ)।',
      'হানাফি মাযহাবে ব্যবহৃত গহনার ওপরও নিসাব পূর্ণ হলে যাকাত ফরজ; শাফেয়ী, মালিকী ও হাম্বলি মাযহাবে স্বাভাবিক ব্যবহৃত গহনায় যাকাত ফরজ নয়।',
    ],
    keyTakeawaysAr: [
      'أنساك الحج الثلاثة المشروعة: التمتع والقران والإفراد.',
      'يوجب الحنفية الزكاة في الحلي الملبوس إذا بلغ النصاب، بينما يعفي الجمهور (الشافعية والمالكية والحنابلة) الحلي المعتاد للاستعمال.',
    ],
    sections: [
      {
        headingEn: 'Understanding Tamattu‘, Qiran & Ifrad',
        headingBn: 'তামাত্তু, কিরান ও ইফরাদ হজের বিবরণ',
        headingAr: 'أنساك الحج الثلاثة',
        bodyEn:
          'Pilgrims arriving from outside Makkah commonly perform Hajj at-Tamattu‘ (completing Umrah during Hajj months, exiting Ihram, then entering Ihram for Hajj on 8th Dhu al-Hijjah, with an accompanying sacrificial offering / Hady).',
        bodyBn:
          'বাইরে থেকে আগত হাজিদের মধ্যে হজে তামাত্তু সর্বাধিক প্রচলিত—যেখানে হজের মাসে প্রথমে উমরাহ করে হালাল হয়ে ৮ জিলহজ হজের ইহরাম বাঁধা হয় ও হাদী (কুরবানি) দেওয়া হয়।',
        bodyAr:
          'في التمتع يؤدي الحاج العمرة في أشهر الحج ويتحلل، ثم يحرم بالحج يوم التروية ويلزمه هدي، وفي القران يجمعهما بإحرام واحد، وفي الإفراد يحرم بالحج وحده.',
      },
    ],
    primarySources: ['Surah Al-Baqarah 2:196', 'Sahih Muslim 1211 / 1218'],
    scholarlyDifferenceNoteEn:
      'For Zakat on mixed savings (cash + gold/silver), Hanafi scholars recommend the Silver Nisab so more needy families receive aid, while many contemporary scholars use the Gold Nisab or adjust by local economic conditions. Consult a trusted scholar for mixed portfolios.',
    scholarlyDifferenceNoteBn:
      'নগদ অর্থ ও সোনা-রুপা মিশ্রিত সম্পদের ক্ষেত্রে হানাফি ফিকহে গরিবদের কল্যাণে রুপার নিসাব অনুসরণ করা হয়, তবে অনেক সমকালীন আলেম স্বর্ণের নিসাবও বিবেচনা করেন।',
    scholarlyDifferenceNoteAr:
      'في نصاب الأموال المختلطة يوصي الحنفية بنصاب الفضة أنفعَ للفقراء، بينما يعتمد كثير من المعاصرين نصاب الذهب.',
  },

  // ===================== 9. ISLAMIC HISTORY =====================
  {
    id: 'history-rightly-guided-caliphs',
    categoryId: 'history',
    difficulty: 'Beginner',
    estimatedMinutes: 4,
    titleEn: 'The Four Rightly Guided Caliphs (Al-Khulafa ar-Rashidun)',
    titleBn: 'খুলাফায়ে রাশেদীন (চার খলিফা)',
    titleAr: 'الخلفاء الراشدون الأربعة',
    summaryEn:
      'Trace the stewardship of Abu Bakr, Umar, Uthman, and Ali (may Allah be pleased with them) following the passing of Prophet Muhammad ﷺ.',
    summaryBn:
      'রাসূলুল্লাহ ﷺ-এর ওফাতের পর আবু বকর, উমর, উসমান ও আলী (রা.)-এর ন্যায়পরায়ণ শাসনকাল সম্পর্কে জানুন।',
    summaryAr:
      'تعرّف على خلافة أبي بكر وعمر وعثمان وعلي رضي الله عنهم بعد وفاة النبي ﷺ.',
    keyTakeawaysEn: [
      'Abu Bakr as-Siddiq (11–13 AH), Umar ibn al-Khattab (13–23 AH), Uthman ibn Affan (23–35 AH), and Ali ibn Abi Talib (35–40 AH).',
      'Umar (RA) instituted the Hijri calendar starting from Year 1 AH (Sahih al-Bukhari 3934), and Uthman (RA) standardized the Mushaf.',
    ],
    keyTakeawaysBn: [
      'খুলাফায়ে রাশেদীন হলেন: আবু বকর (রা.), উমর (রা.), উসমান (রা.) এবং আলী (রা.)।',
      'উমর (রা.) হিজরি সনের প্রবর্তন করেন (বুখারী ৩৯৩৪) এবং উসমান (রা.) কুরআনের প্রামাণ্য কপি সংকলন ও প্রচার করেন।',
    ],
    keyTakeawaysAr: [
      'الخلفاء الراشدون: أبو بكر، وعمر، وعثمان، وعلي رضي الله عنهم.',
      'أرّخ عمر رضي الله عنه بالتقويم الهجري (البخاري ٣٩٣٤)، ونشر عثمان رضي الله عنه المصاحف الموحدة.',
    ],
    sections: [
      {
        headingEn: 'Foundations of Justice & Consultation (Shura)',
        headingBn: 'ন্যায়বিচার ও শূরাভিত্তিক শাসন',
        headingAr: 'العدل والشورى في الخلافة الراشدة',
        bodyEn:
          'Abu Bakr’s first address emphasized accountability before truth; Umar built public treasury records (Diwan) and courts; Uthman expanded peaceful outreach and standardized the Quran; Ali upheld wisdom and justice through turbulent trials.',
        bodyBn:
          'আবু বকর (রা.) সত্যের পথে জবাবদিহিতার ঘোষণা দেন; উমর (রা.) বিচারব্যবস্থা ও বাইতুল মাল সুসংগঠিত করেন; উসমান (রা.) মুসহাফ সুসংহত করেন; এবং আলী (রা.) প্রজ্ঞা ও ন্যায়ের আদর্শ স্থাপন করেন।',
        bodyAr:
          'رسّخ الخلفاء الراشدون الشورى وبيت المال والقضاء المستقل وحفظ القرآن الكريم.',
      },
    ],
    primarySources: ['Sahih al-Bukhari 3934 & 4987', 'Classical Historiography (At-Tabari / Ibn Kathir)'],
  },
  {
    id: 'history-centers-scholarship',
    categoryId: 'history',
    difficulty: 'Intermediate',
    estimatedMinutes: 5,
    titleEn: 'Early Centers of Islamic Knowledge & Preservation',
    titleBn: 'প্রাথমিক ইসলামী জ্ঞানচর্চার কেন্দ্র ও সংরক্ষণ',
    titleAr: 'مراكز العلم الأولى في الحضارة الإسلامية',
    summaryEn:
      'Follow how Companions and Tabi‘un carried Quran, Hadith, and learning from Madinah and Makkah to Kufah, Basra, Damascus, Baghdad, and Cordoba.',
    summaryBn:
      'মদিনা ও মক্কা থেকে কীভাবে সাহাবা ও তাবেঈগণ কূফা, বসরা, দামেস্ক, বাগদাদ ও কর্ডোভায় জ্ঞান ছড়িয়ে দেন তা জানুন।',
    summaryAr:
      'تتبّع انتشار العلم من المدينة ومكة إلى الكوفة والبصرة ودمشق وبغداد والقاهرة والأندلس.',
    keyTakeawaysEn: [
      'Masjid an-Nabawi in Madinah served as the first open academy of Quran, Hadith, and law.',
      'By the 2nd–5th Hijri centuries, scholars traveled vast distances ("ar-Rihlah fi Talab al-‘Ilm") to verify Hadiths directly from living chains.',
    ],
    keyTakeawaysBn: [
      'মদিনার মসজিদে নববী ছিল কুরআন, হাদীস ও ফিকহ শিক্ষার প্রথম মুক্ত বিদ্যাপীঠ।',
      'হাদীস যাচাইয়ের জন্য মুহাদ্দিসগণ দেশ-দেশান্তরে ভ্রমণ ("আর-রিহলাহ ফী তলাবিল ইলম") করতেন।',
    ],
    keyTakeawaysAr: [
      'كان المسجد النبوي أول مدرسة كبرى للقرآن والحديث والفقه.',
      'اشتهر العلماء بالرحلة في طلب العلم للتثبت من الأسانيد مباشرة.',
    ],
    sections: [
      {
        headingEn: 'Scholarship Powered by Verification',
        headingBn: 'তথ্য-যাচাইভিত্তিক জ্ঞানবিপ্লব',
        headingAr: 'نهضة علمية قائمة على التوثيق',
        bodyEn:
          'Across Baghdad’s Bayt al-Hikmah, Cairo’s Al-Azhar, and Andalusian Cordoba, Islamic civilization unified scriptural fidelity with mathematics, medicine, astronomy, and libraries open to seekers.',
        bodyBn:
          'বাগদাদের বায়তুল হিকমাহ, কায়রোর আল-আজহার ও কর্ডোভার গ্রন্থাগারে ধর্মীয় জ্ঞানের পাশাপাশি গণিত, চিকিৎসা ও জ্যোতির্বিদ্যার অসামান্য বিকাশ ঘটে।',
        bodyAr:
          'جمع المسلمون بين حفظ العلوم الشرعية والريادة في الرياضيات والطب والفلك في مراكز مثل بغداد والقاهرة وقرطبة.',
      },
    ],
    primarySources: ['Tarikh Baghdad', 'Al-Bidayah wan-Nihayah (Ibn Kathir)'],
  },
  {
    id: 'history-four-madhabs',
    categoryId: 'history',
    difficulty: 'Advanced',
    estimatedMinutes: 6,
    titleEn: 'Formation of the Four Sunni Legal Schools (Madhahib)',
    titleBn: 'চারটি সুন্নি ফিকহি মাযহাবের উৎপত্তি ও ইতিহাস',
    titleAr: 'نشأة المذاهب الفقهية الأربعة',
    summaryEn:
      'Understand the historical lives and Usul al-Fiqh methodologies of Imams Abu Hanifah, Malik, ash-Shafi‘i, and Ahmad ibn Hanbal.',
    summaryBn:
      'ইমাম আবু হানিফা, ইমাম মালিক, ইমাম শাফেয়ী ও ইমাম আহমাদ ইবনে হাম্বল (রহ.)-এর জীবনী এবং উসূলে ফিকহের মূলনীতি জানুন।',
    summaryAr:
      'تعرّف على سير الأئمة أبي حنيفة ومالك والشافعي وأحمد بن حنبل ومناهجهم في أصول الفقه.',
    keyTakeawaysEn: [
      'The four Imams lived in close scholarly respect (80 AH – 241 AH), studying with overlapping teachers (e.g., Ash-Shafi‘i studied under Malik and Hanafi jurist Muhammad al-Shaybani).',
      'Differences stem from structured principles (Usul al-Fiqh), not sectarianism.',
    ],
    keyTakeawaysBn: [
      'চার ইমাম (৮০ হি. – ২৪১ হি.) একে অপরের প্রতি গভীর শ্রদ্ধাশীল ছিলেন এবং একই শিক্ষক-ছাত্র পরম্পরায় যুক্ত ছিলেন।',
      'মাযহাবের মতপার্থক্য দলীয় বিভাজন নয়, বরং কুরআন-সুন্নাহ অনুধাবনের সুশৃঙ্খল পদ্ধতি (উসূলে ফিকহ)-এর ফল।',
    ],
    keyTakeawaysAr: [
      'عاش الأئمة الأربعة في القرن الثاني والثالث الهجري مع عميق الاحترام والتتلمذ المشترك.',
      'الاختلاف الفقهي ثمرة مناهج أصولية منضبطة وليس تعصباً أو انقساماً.',
    ],
    sections: [
      {
        headingEn: 'Chronology & Methodological Strengths',
        headingBn: 'ধারাবাহিকতা ও পদ্ধতির বৈশিষ্ট্য',
        headingAr: 'التسلسل الزمني ومناهج الأئمة',
        bodyEn:
          'Imam Abu Hanifah (80–150 AH, Kufah) pioneered systematic analogical legal reasoning (Qiyas) and council deliberation; Imam Malik (93–179 AH, Madinah) compiled Al-Muwatta and weighed the living practice of Madinah; Imam ash-Shafi‘i (150–204 AH) authored Ar-Risalah codifying Usul al-Fiqh; Imam Ahmad ibn Hanbal (164–241 AH, Baghdad) compiled Al-Musnad and grounded rulings closely in textual narrations.',
        bodyBn:
          'ইমাম আবু হানিফা (৮০-১৫০ হি.) কূফায় পদ্ধতিগত ফিকহ ও কিয়াস সুসংহত করেন; ইমাম মালিক (৯৩-১৭৯ হি.) মুওয়াত্তা রচনা ও আমলে আহলে মদিনাকে গুরুত্ব দেন; ইমাম শাফেয়ী (১৫০-২০৪ হি.) "আর-রিসালা" গ্রন্থে উসূলে ফিকহ প্রণয়ন করেন; এবং ইমাম আহমাদ ইবনে হাম্বল (১৬৪-২৪১ হি.) মুসনাদ সংকলন ও হাদীসনির্ভর ফিকহ প্রতিষ্ঠা করেন।',
        bodyAr:
          'أبو حنيفة (٨٠-١٥٠ هـ) بالكوفة، ومالك (٩٣-١٧٩ هـ) بالمدينة صاحب الموطأ، والشافعي (١٥٠-٢٠٤ هـ) واضع كتاب الرسالة في أصول الفقه، وأحمد بن حنبل (١٦٤-٢٤١ هـ) صاحب المسند.',
      },
    ],
    primarySources: [
      'Ar-Risalah (Imam ash-Shafi‘i)',
      'Al-Muwatta (Imam Malik)',
      'Classical Tabaqat al-Fuqaha',
    ],
  },
];

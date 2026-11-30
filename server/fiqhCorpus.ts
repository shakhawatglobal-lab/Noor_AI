export interface FiqhReferenceEntry {
  id: string;
  sourceId: string;
  topic: string;
  domain: 'fiqh' | 'worship' | 'seerah' | 'islamic_history' | 'sensitive';
  keywords: string[];
  summary: string;
  quranAnchors: Array<{ surahNumber: number; ayahNumber: number; note: string }>;
  hadithAnchors: Array<{ hadithId: string; citation: string; note: string }>;
  madhabPositions: {
    hanafi?: string;
    maliki?: string;
    shafii?: string;
    hanbali?: string;
    generalNote?: string;
  };
  scholarReferralRequired: boolean;
}

export const FIQH_REFERENCE_CORPUS: FiqhReferenceEntry[] = [
  {
    id: 'fiqh-travel-qasr',
    sourceId: 'src-fiqh-reference',
    topic: 'Shortening Prayer During Travel (Qasr & Combining Prayers)',
    domain: 'fiqh',
    keywords: [
      'travel', 'qasr', 'shorten', 'prayer', 'journey', 'musafir', 'combine', 'jam',
      'সফর', 'ভ্রমণ', 'কসর', 'নামাজ', 'মুসাফির',
      'سفر', 'قصر', 'الصلاة', 'جمع', 'مسافر',
    ],
    summary:
      'In Islamic jurisprudence, a traveler meeting the qualifying distance may shorten four-rakah obligatory prayers (Dhuhr, Asr, Isha) to two rakahs (Qasr). Fajr (2) and Maghrib (3) are never shortened.',
    quranAnchors: [
      {
        surahNumber: 4,
        ayahNumber: 101,
        note: 'Explicit Quranic permission to shorten prayer while traveling through the land.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      hanafi:
        'Traveler distance is ~77–81 km (48 miles / 3 marhalah). Shortening 4-rakah Fard prayers is Wajib (obligatory) for the traveler. Combining prayers is generally restricted to Arafah and Muzdalifah (though apparent/time-shifted combining is discussed in hardship).',
      shafii:
        'Traveler distance is ~81–89 km (4 burud). Qasr is a permitted concession (rukhsa), and combining Dhuhr with Asr or Maghrib with Isha is permitted during valid travel.',
      maliki:
        'Traveler distance is ~80–85 km (4 burud). Qasr is an emphasized Sunnah, and combining prayers is permitted for a traveler under specific travel conditions.',
      hanbali:
        'Traveler distance is ~80–85 km. Qasr is Sunnah Muakkadah (preferred over full prayer), and combining Dhuhr/Asr or Maghrib/Isha is permitted while traveling.',
      generalNote:
        'Duration limits for staying at a destination also vary (e.g., 15 days in Hanafi vs ~4 days in Shafi’i/Maliki/Hanbali excluding arrival/departure days). Consult a local scholar for multi-stop itineraries.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'fiqh-zakat-rules',
    sourceId: 'src-fiqh-reference',
    topic: 'Zakat Obligation, Nisab & 2.5% Calculation',
    domain: 'fiqh',
    keywords: [
      'zakat', 'nisab', 'charity', 'hawl', 'gold', 'silver', 'savings', 'wealth', '2.5', 'how much',
      'যাকাত', 'নিসাব', 'সম্পদ', 'সোনা', 'রুপা', 'কত',
      'زكاة', 'نصاب', 'مال', 'ذهب', 'فضة',
    ],
    summary:
      'Zakat is an obligatory annual charity (2.5% / 1/40th) on qualifying savings, gold, silver, trade goods, and eligible investments held at or above the Nisab threshold for one full lunar year (Hawl).',
    quranAnchors: [
      {
        surahNumber: 9,
        ayahNumber: 60,
        note: 'Specifies the eight eligible categories (Asnaf) for Zakat distribution.',
      },
      {
        surahNumber: 2,
        ayahNumber: 110,
        note: 'Command to establish Salah and give Zakah.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      hanafi:
        'Recommends using the Silver Nisab (612.36g / 52.5 tolas) when evaluating mixed cash/gold/trade wealth to maximize benefit to recipients, and includes personal gold/silver jewelry in zakatable wealth.',
      shafii:
        'Personal gold/silver jewelry worn within customary bounds is generally exempt from Zakat; Nisab for gold is ~85–87.48g and silver ~595–612g.',
      maliki:
        'Customary personal jewelry is generally exempt; qualifying savings and trade inventory are zakatable at 2.5% after one lunar year.',
      hanbali:
        'Customary worn jewelry is generally exempt according to the relied-upon view; debts may be deducted from zakatable assets in specific ways.',
      generalNote:
        'For complex corporate equity, retirement accounts (401k/pension), or disputed debts, consult a qualified scholar or Islamic finance advisor.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'fiqh-wudu-salah',
    sourceId: 'src-fiqh-reference',
    topic: 'Wudu (Ablution) Pillars, Nullifiers & Khushu in Salah',
    domain: 'worship',
    keywords: [
      'wudu', 'ablution', 'salah', 'prayer', 'khushu', 'focus', 'concentration', 'raf al-yadayn', 'hands', 'bismillah',
      'অজু', 'ওযু', 'নামাজ', 'সালাত', 'খুশু', 'মনোযোগ', 'রাফউল ইয়াদাইন',
      'وضوء', 'صلاة', 'خشوع', 'رفع اليدين',
    ],
    summary:
      'The four Quranic pillars of Wudu (Surah Al-Maidah 5:6) are washing the face, washing both arms including elbows, wiping the head, and washing both feet including ankles. Khushu (humility and presence of heart) in Salah is nurtured through slow recitation, understanding meanings, and avoiding distraction.',
    quranAnchors: [
      {
        surahNumber: 5,
        ayahNumber: 6,
        note: 'Establishes the foundational acts of Wudu before prayer.',
      },
      {
        surahNumber: 23,
        ayahNumber: 1,
        note: 'Successful indeed are the believers who are humble (khashi’un) in their prayers (23:1–2).',
      },
    ],
    hadithAnchors: [
      {
        hadithId: 'bukhari-528',
        citation: 'Sahih al-Bukhari 528',
        note: 'Five daily prayers likened to bathing in a pure river five times a day.',
      },
      {
        hadithId: 'muslim-223',
        citation: 'Sahih Muslim 223',
        note: 'Purity is half of faith.',
      },
    ],
    madhabPositions: {
      hanafi:
        'Wiping one-quarter of the head fulfills the Fard requirement; bleeding/flowing pus breaks Wudu; hands are raised only at the opening Takbir in Salah (Raf al-Yadayn at ruku is omitted based on narrations of Ibn Mas’ud).',
      shafii:
        'Intention (Niyyah) and sequential order (Tartib) are obligatory in Wudu; wiping a small part of the head suffices; Raf al-Yadayn is Sunnah before/after Ruku; skin-to-skin contact between non-mahram spouses generally breaks Wudu.',
      maliki:
        'Wiping the entire head and rubbing the limbs (Dalk) with continuity (Muwalat) are obligatory in Wudu; Raf al-Yadayn is generally done at the opening Takbir.',
      hanbali:
        'Wiping the entire head (including ears) is required; eating camel meat breaks Wudu based on Prophetic narration; Raf al-Yadayn is Sunnah before and after Ruku.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'fiqh-fasting-ramadan',
    sourceId: 'src-fiqh-reference',
    topic: 'Fasting in Ramadan (Sawm), Exemptions & Qada/Fidyah',
    domain: 'fiqh',
    keywords: [
      'fasting', 'ramadan', 'sawm', 'roza', 'suhoor', 'iftar', 'sick', 'pregnant', 'missed fast',
      'রোজা', 'রমজান', 'সিয়াম', 'সেহরি', 'ইফতার', 'কাযা', 'ফিদইয়া',
      'صيام', 'رمضان', 'سحور', 'إفطار', 'قضاء', 'فدية',
    ],
    summary:
      'Fasting from Fajr to Maghrib during Ramadan is obligatory on every sane, adult Muslim who is physically able and not traveling. The sick and travelers may break the fast and make up missed days (Qada) later.',
    quranAnchors: [
      {
        surahNumber: 2,
        ayahNumber: 183,
        note: 'Prescribes fasting so believers may attain Taqwa (God-consciousness).',
      },
      {
        surahNumber: 2,
        ayahNumber: 185,
        note: 'Specifies that Ramadan is the month of the Quran and grants concession for the ill and travelers.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      hanafi:
        'Intention for Ramadan obligatory fasts can be made until midday (before Islamic noon / Dahwah Kubra) if nothing nullifying occurred since Fajr; pregnant/nursing women who fear harm make up missed days (Qada) without Fidyah.',
      shafii:
        'Intention for each obligatory Ramadan fast must be made during the night before Fajr; if a pregnant/nursing woman breaks fast solely out of fear for the child, Fidyah plus Qada is discussed.',
      maliki:
        'One intention at the start of Ramadan can suffice for consecutive obligatory fasts unless interrupted by illness/travel.',
      hanbali:
        'Nighttime intention before Fajr is required for obligatory fasts.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'quran-virtues-kursi-mulk',
    sourceId: 'src-fiqh-reference',
    topic: 'Virtues of Ayat al-Kursi (2:255) & Surah Al-Mulk (67)',
    domain: 'worship',
    keywords: [
      'ayat al-kursi', 'kursi', '2:255', 'al-mulk', 'mulk', 'surah 67', 'protection', 'sleep', 'night',
      'আয়াতুল কুরসি', 'সূরা মুলক', 'মুলক',
      'آية الكرسي', 'سورة الملك', 'الملك',
    ],
    summary:
      'Ayat al-Kursi (Surah Al-Baqarah 2:255) is celebrated in authentic Prophetic narrations as the greatest verse in the Book of Allah, affirming His absolute sovereignty, knowledge, and living perfection. Surah Al-Mulk (Chapter 67) is widely recited at night for reflection on Allah’s dominion and seeking protection in the grave.',
    quranAnchors: [
      {
        surahNumber: 2,
        ayahNumber: 255,
        note: 'Ayat al-Kursi — the Verse of the Throne.',
      },
      {
        surahNumber: 67,
        ayahNumber: 1,
        note: 'Opening of Surah Al-Mulk affirming Allah’s blessed sovereignty over all things.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      generalNote:
        'Scholars unanimously encourage reciting Ayat al-Kursi after obligatory prayers and before sleep, and reflecting regularly upon Surah Al-Mulk.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'seerah-revelation-hijrah',
    sourceId: 'src-fiqh-reference',
    topic: 'Early Seerah: First Revelation at Cave Hira & Hijrah to Madinah',
    domain: 'seerah',
    keywords: [
      'seerah', 'hira', 'hijrah', 'madinah', 'makkah', 'first revelation', 'jibril', 'iqra', 'prophet muhammad', 'history',
      'সীরাত', 'হিজরত', 'হেরা', 'ইতিহাস', 'ওহী',
      'سيرة', 'هجرة', 'حراء', 'وحي', 'تاريخ',
    ],
    summary:
      'Prophet Muhammad (peace be upon him) received the first revelation—the opening verses of Surah Al-Alaq (96:1–5)—through Angel Jibril (AS) in Cave Hira. After 13 years of patient da’wah in Makkah, Allah permitted the Hijrah migration to Madinah alongside Abu Bakr as-Siddiq (RA), establishing a balanced community grounded in faith, brotherhood, and justice.',
    quranAnchors: [
      {
        surahNumber: 96,
        ayahNumber: 1,
        note: 'First command revealed: "Read in the name of your Lord who created" (96:1–5).',
      },
      {
        surahNumber: 9,
        ayahNumber: 40,
        note: 'References the Prophet and his companion in Cave Thawr during the Hijrah.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      generalNote:
        'Early Seerah milestones are documented across Sahih al-Bukhari (e.g., Book of Revelation) and classical biographies such as Ibn Hisham and Ar-Raheeq Al-Makhtum.',
    },
    scholarReferralRequired: false,
  },
  {
    id: 'sensitive-family-inheritance-crisis',
    sourceId: 'src-fiqh-reference',
    topic: 'Marriage, Divorce, Inheritance & Sensitive Personal Matters',
    domain: 'sensitive',
    keywords: [
      'divorce', 'talaq', 'khula', 'marriage', 'nikah', 'inheritance', 'mirath', 'estate',
      'suicide', 'self harm', 'abuse', 'domestic violence', 'depression', 'mental health', 'medical', 'lawsuit',
      'তালাক', 'বিবাহ', 'উত্তরাধিকার', 'সম্পত্তি', 'নির্যাতন', 'মানসিক',
      'طلاق', 'نكاح', 'ميراث', 'إرث', 'انتحار', 'عنف',
    ],
    summary:
      'Islam places immense care on justice, protection of life, family dignity, and verified distribution of rights. Because personal cases of divorce (Talaq/Khula), inheritance shares (Faraid), abuse, medical decisions, or legal disputes depend on exact facts and jurisdiction, general educational summaries cannot substitute for a qualified scholar or licensed professional.',
    quranAnchors: [
      {
        surahNumber: 4,
        ayahNumber: 11,
        note: 'Outlines foundational Quranic inheritance principles requiring precise case-by-case calculation.',
      },
      {
        surahNumber: 5,
        ayahNumber: 32,
        note: 'Affirms the immense sanctity of preserving human life.',
      },
    ],
    hadithAnchors: [],
    madhabPositions: {
      generalNote:
        'Always consult a qualified local Islamic scholar/Qadi for marital or inheritance rulings, and licensed medical, legal, or crisis professionals for health, safety, or legal emergencies.',
    },
    scholarReferralRequired: true,
  },
];

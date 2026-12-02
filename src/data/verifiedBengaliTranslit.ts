// Verified, reviewed Bengali-script pronunciation (উচ্চারণ) mapped Ayah-by-Ayah
// to the Hafs Uthmani Mushaf for commonly recited daily Surahs.
// Shared single source of truth for both offline client Quran cache and server enrichment.

export const VERIFIED_BENGALI_TRANSLITERATION: Record<number, string[]> = {
  // Surah 1: Al-Fatihah (7 Ayahs)
  1: [
    'বিসমিল্লা-হির রাহমা-নির রাহীম',
    'আলহামদু লিল্লা-হি রাব্বিল ‘আ-লামীন',
    'আর-রাহমা-নির রাহীম',
    'মা-লিকি ইয়াওমিদ্দীন',
    'ইয়্যা-কা না‘বুদু ওয়া ইয়্যা-কা নাসতা‘ঈন',
    'ইহদিনাস সিরা-তাল মুসতাক্বীম',
    'সিরা-তাল্লাযীনা আন‘আমতা ‘আলাইহিম গাইরিল মাগদূবি ‘আলাইহিম ওয়ালাদ দা-ল্লীন',
  ],
  // Surah 97: Al-Qadr (5 Ayahs)
  97: [
    'ইন্না আনযালনা-হু ফী লাইলাতিল ক্বাদর',
    'ওয়া মা আদরা-কা মা লাইলাতুল ক্বাদর',
    'লাইলাতুল ক্বাদরি খাইরুম মিন আলফি শাহর',
    'তানাযযালুল মালা-ইকাতু ওয়ার রূহু ফীহা বি-ইযনি রাব্বিহিম মিন কুল্লি আমর',
    'সালা-মুন হিয়া হাত্তা মাতলা‘ইল ফাজর',
  ],
  // Surah 103: Al-Asr (3 Ayahs)
  103: [
    'ওয়াল ‘আসর',
    'ইন্নাল ইনসা-না লাফী খুসর',
    'ইল্লাল্লাযীনা আ-মানূ ওয়া ‘আমিলুস সা-লিহা-তি ওয়া তাওয়া-সাও বিল হাক্কি ওয়া তাওয়া-সাও বিস-সাবর',
  ],
  // Surah 105: Al-Fil (5 Ayahs)
  105: [
    'আলাম তারা কাইফা ফা‘আলা রাব্বুকা বি-আসহা-বিল ফীল',
    'আলাম ইয়াজ‘আল কাইদাহুম ফী তাদলীল',
    'ওয়া আরসালা ‘আলাইহিম তাইরান আবা-বীল',
    'তারমীহিম বিহিজা-রাতিম মিন সিজ্জীল',
    'ফাজা‘আলাহুম কা‘আসফিম মা’কূল',
  ],
  // Surah 106: Quraysh (4 Ayahs)
  106: [
    'লি-ঈলা-ফি ক্বুরাইশ',
    'ঈলা-ফিহিম রিহলাতাশ-শিতা-ই ওয়াস-সাইফ',
    'ফালইয়া‘বুদূ রাব্বা হা-যাল বাইত',
    'আল্লাযী আত‘আমাহুম মিন জূ‘ইওঁ ওয়া আ-মানাহুম মিন খাওফ',
  ],
  // Surah 107: Al-Ma'un (7 Ayahs)
  107: [
    'আরা-আইতাল্লাযী ইউকাযযিবু বিদ্দীন',
    'ফাযা-লিকাল্লাযী ইয়াদু‘‘উল ইয়াতীম',
    'ওয়া লা ইয়াহুদ্দু ‘আলা তা‘আ-মিল মিসকীন',
    'ফাওয়াইলুল লিলমুসাল্লীন',
    'আল্লাযীনা হুম ‘আন সালা-তিহিম সা-হূন',
    'আল্লাযীনা হুম ইউরা-ঊন',
    'ওয়া ইয়ামনা‘ঊনাল মা-‘ঊন',
  ],
  // Surah 108: Al-Kawthar (3 Ayahs)
  108: [
    'ইন্না আ‘তাইনা-কাল কাওসার',
    'ফাসাল্লি লিরাব্বিকা ওয়ানহার',
    'ইন্না শা-নিআকা হুওয়াল আবতার',
  ],
  // Surah 109: Al-Kafirun (6 Ayahs)
  109: [
    'ক্বুল ইয়া আইয়্যুহাল কা-ফিরূন',
    'লা আ‘বুদু মা তা‘বুদূন',
    'ওয়া লা আনতুম ‘আ-বিদূনা মা আ‘বুদ',
    'ওয়া লা আনা ‘আ-বিদুম মা ‘আবাত্তুম',
    'ওয়া লা আনতুম ‘আ-বিদূনা মা আ‘বুদ',
    'লাকুম দীনুকুম ওয়ালিয়া দীন',
  ],
  // Surah 110: An-Nasr (3 Ayahs)
  110: [
    'ইযা জা-আ নাসরুল্লাহি ওয়াল ফাতহ',
    'ওয়া রা-আইতান না-সা ইয়াদখুলূনা ফী দীনিল্লা-হি আফওয়া-জা',
    'ফাসাব্বিহ বিহামদি রাব্বিকা ওয়াসতাগফিরহ, ইন্নাহূ কা-না তাওয়া-বা',
  ],
  // Surah 111: Al-Masad (5 Ayahs)
  111: [
    'তাব্বাত ইয়াদা আবী লাহাবিওঁ ওয়া তাব্ব',
    'মা আগনা ‘আনহু মা-লুহূ ওয়া মা কাসাব',
    'সাইয়াসলা না-রান যা-তা লাহাব',
    'ওয়ামরাআতুহূ হাম্মা-লাতাল হাতাব',
    'ফী জীদিহা হাবলুম মিম মাসাদ',
  ],
  // Surah 112: Al-Ikhlas (4 Ayahs)
  112: [
    'ক্বুল হুওয়াল্লা-হু আহাদ',
    'আল্লা-হুস সামাদ',
    'লাম ইয়ালিদ ওয়া লাম ইঊলাদ',
    'ওয়া লাম ইয়াকুল লাহূ কুফুওয়ান আহাদ',
  ],
  // Surah 113: Al-Falaq (5 Ayahs)
  113: [
    'ক্বুল আ‘ঊযু বিরাব্বিল ফালাক্ব',
    'মিন শাররি মা খালাক্ব',
    'ওয়া মিন শাররি গা-সিক্বিন ইযা ওয়াক্বাব',
    'ওয়া মিন শাররিন নাফফা-সা-তি ফিল ‘উক্বাদ',
    'ওয়া মিন শাররি হা-সিদিন ইযা হাসাদ',
  ],
  // Surah 114: An-Nas (6 Ayahs)
  114: [
    'ক্বুল আ‘ঊযু বিরাব্বিন না-স',
    'মালিকিন না-স',
    'ইলা-হিন না-স',
    'মিন শাররিল ওয়াসওয়া-সিল খান্না-স',
    'আল্লাযী ইউওয়াসউইসু ফী সুদূরিন না-স',
    'মিনাল জিন্নাতি ওয়ান না-স',
  ],
};

export const BENGALI_VERIFIED_SURAH_NUMBERS = Object.keys(VERIFIED_BENGALI_TRANSLITERATION).map(Number);

export const VERIFIED_BENGALI_NOTE_AVAILABLE =
  'Reviewed Ayah-by-Ayah Bengali pronunciation guide (বাংলা উচ্চারণ). Pronunciation aids are not a translation and do not replace reciting the Arabic Quran.';

export const VERIFIED_BENGALI_NOTE_MISSING =
  'Verified Bengali pronunciation is currently available for selected daily Surahs (Al-Fatihah, Al-Qadr, Al-Asr, and Al-Fil through An-Nas). To uphold Quranic integrity, Noor AI never generates unverified Bengali transliterations—switch on English Transliteration or listen to audio recitation below.';

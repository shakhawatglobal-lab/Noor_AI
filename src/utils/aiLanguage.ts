import type { AppLanguage } from '../types/noor';

export interface QuestionLanguageDetection {
  language: AppLanguage;
  isBanglish: boolean;
  reason:
    | 'explicit_bn'
    | 'explicit_en'
    | 'explicit_ar'
    | 'bengali_script'
    | 'arabic_script'
    | 'banglish_romanized'
    | 'default_english';
}

const EXPLICIT_BN_PATTERNS = [
  /\b(?:answer|reply|respond|explain|write|tell|say|translate|describe|summarize)\b.{0,80}\bin\s+(?:bangla|bengali)\b/i,
  /\bin\s+(?:bangla|bengali)\s*(?:please|pls)?\s*[.?!]*$/i,
  /\b(?:bangla|bengali)\s*(?:e|te|y|language)?\s*(?:bolo|bolun|bolen|uttor|answer|reply|explain|daw|dao|din)\b/i,
  /বাংলা(?:য়|য়|তে)?\s*(?:বলো|বলুন|বলেন|উত্তর|দাও|দিন|লিখো|লিখুন|ব্যাখ্যা)/,
];

const EXPLICIT_EN_PATTERNS = [
  /\b(?:answer|reply|respond|explain|write|tell|say|translate|describe|summarize)\b.{0,80}\bin\s+english\b/i,
  /\bin\s+english\s*(?:please|pls)?\s*[.?!]*$/i,
  /ইংরেজি(?:তে)?\s*(?:বলো|বলুন|উত্তর|লিখো|লিখুন|দাও|দিন)/,
  /(?:أجب|اشرح|اكتب)\s*بال(?:إ|ا)نجليزية/,
];

const EXPLICIT_AR_PATTERNS = [
  /\b(?:answer|reply|respond|explain|write|tell|say|translate|describe|summarize)\b.{0,80}\bin\s+arabic\b/i,
  /\bin\s+arabic\s*(?:please|pls)?\s*[.?!]*$/i,
  /আরবি(?:তে)?\s*(?:বলো|বলুন|উত্তর|লিখো|লিখুন|দাও|দিন)/,
  /(?:أجب|اشرح|اكتب)\s*بالعربية/,
];

/**
 * High-confidence Banglish (Romanized Bengali) tokens.
 * Deliberately excludes English words and standalone Islamic nouns shared with English
 * (e.g., "namaz", "fajr", "zakat", "quran", "dua", "hadith", "sunnah", "surah") so
 * English questions like "How do I pray Fajr?" or "What is Zakat?" never false-positive.
 */
const BANGLISH_STRONG_TOKENS = new Set([
  // Question words & core grammar
  'koto', 'koy', 'koyta', 'kibhabe', 'kivabe', 'kemon', 'keno', 'kothay', 'kothai', 'kokhon',
  'kon', 'kake', 'kar', 'kara', 'naki', 'ba', 'kimba', 'tahole', 'taile', 'jodi', 'kintu',
  'karon', 'mane', 'manei', 'hocche', 'hochhe', 'hobe', 'holo', 'hoy', 'hoi', 'hoye', 'hoyeche',
  'hoyese', 'hoyechhe', 'achhe', 'ache', 'achho', 'achhen', 'ase', 'asen', 'chilo', 'chhilo',
  'nei', 'nai', 'noy', 'noi', 'thake', 'thakle', 'thakbe', 'thaka', 'thakar', 'thakun',
  // Pronouns & determiners
  'ami', 'amra', 'amar', 'amader', 'amake', 'amke', 'tumi', 'tomar', 'tomader', 'apni', 'apnar',
  'apnara', 'apnader', 'tini', 'tar', 'tader', 'tara', 'uni', 'or', 'eita', 'eta', 'etake',
  'ota', 'sheita', 'seta', 'sheta', 'egula', 'egulo', 'gula', 'gulo', 'ekta', 'ekti', 'akta',
  'kono', 'sob', 'shob', 'shobai', 'sobai', 'onek', 'beshi', 'kom', 'aro', 'aaro', 'shudhu',
  'sudhu', 'shobcheye', 'sobcheye',
  // Common Bengali verbs & auxiliaries
  'kore', 'korte', 'korbo', 'korben', 'korbe', 'koren', 'koro', 'kora', 'korar', 'korle',
  'korleki', 'kori', 'korechi', 'koresi', 'korechhen', 'korechen', 'korish',
  'pare', 'parbo', 'parbe', 'parben', 'parina', 'pari', 'parle', 'parbona',
  'hote', 'hotei', 'hobar', 'holena',
  'dite', 'dibo', 'dibe', 'diben', 'dewa', 'deya', 'deyar', 'dile', 'dao', 'daw', 'din', 'diye', 'diya',
  'nite', 'nibo', 'nibe', 'niben', 'newa', 'ney', 'nile', 'nao', 'niye', 'niya',
  'jante', 'jabo', 'jabe', 'jaben', 'jawa', 'jay', 'jai', 'gele', 'jacche',
  'ashte', 'aste', 'ashbe', 'asbe', 'asha', 'ashe', 'ase', 'eshe',
  'porte', 'porbo', 'porbe', 'porben', 'pora', 'porar', 'porle', 'pori', 'pore', 'porechi',
  'bolun', 'bolen', 'bolo', 'bolte', 'bola', 'bolar', 'bole', 'bolechen', 'bolechhen', 'bujhte',
  'bujhbo', 'bujhi', 'bujhiye', 'bujhao', 'bujhan', 'bujhlen',
  'chai', 'chay', 'chao', 'chan', 'chaichi', 'chachhi',
  'lagbe', 'lage', 'lagle', 'dorkar', 'proyojon', 'uchit', 'jabe', 'jaina', 'jayna', 'hobe',
  'hobena', 'hobey', 'rakhte', 'rakhbo', 'rakha', 'rakhle', 'rakhi',
  'shunte', 'sunte', 'shona', 'dekhte', 'dekha', 'dekhbo', 'dekhle',
  'khawa', 'khaowa', 'khele', 'khete', 'khaibo', 'khabo', 'khai', 'kheye',
  'bhangar', 'bhenge', 'vangar', 'vange', 'bhange', 'noshto', 'nosto',
  'sikhte', 'shikhte', 'shikha', 'shekha', 'shikhbo',
  'joma', 'paowa', 'pabo', 'pabe', 'paben', 'pay', 'pawa', 'pele',
  // Postpositions, adjectives & nouns very common in Banglish
  'theke', 'teke', 'thekay', 'jonno', 'jono', 'jnno', 'sathe', 'shathe', 'sate', 'moddhe', 'modde',
  'upore', 'upor', 'niche', 'samne', 'pichone', 'pashe', 'bhetore', 'baire', 'age', 'aage',
  'pore', 'por', 'shomoy', 'somoy', 'shomoye', 'somoye', 'ekhon', 'akhon', 'ekhn', 'takhon', 'tokhon',
  'aaj', 'aajke', 'ajke', 'kal', 'kalke', 'raat', 'raate', 'rate', 'diner', 'din', 'shokale', 'sokale',
  'bikal', 'shondha', 'sondha', 'mash', 'mashe', 'bochor', 'bosor', 'shoptaho', 'tarikh',
  'valo', 'bhalo', 'kharap', 'baje', 'sundor', 'shundor', 'thik', 'bhul', 'vul', 'sothik', 'shothik',
  'sohoj', 'shohoj', 'kothin', 'boro', 'choto', 'chhoto', 'notun', 'puraton', 'manush', 'manusher',
  'chele', 'meye', 'meyera', 'ma', 'baba', 'vai', 'bhai', 'bon', 'stree', 'swami', 'shami',
  'kotha', 'kothay', 'kaj', 'kaaj', 'jinish', 'bishoy', 'bisoy', 'bepro', 'byapar', 'shomosya',
  'somossa', 'shomadhan', 'somadhan', 'uttor', 'proshno', 'prosno', 'niom', 'niyom', 'niyome',
  'niome', 'poddhoti', 'poddoti', 'dhoron', 'rokom', 'poriman', 'hisab', 'hishab', 'taka', 'poysa',
  'shuru', 'suru', 'shesh', 'sesh', 'ses', 'agei', 'ekdom', 'khub', 'ektu', 'akta', 'ebar', 'abar',
  'shei', 'sei', 'oita', 'oi', 'taholei', 'asole', 'ashole', 'sotti', 'shotti', 'oboshoy', 'obosshoi',
  // Bengali-distinctive Islamic spellings / phrases
  'roja', 'roza', 'rojar', 'rozar', 'oju', 'ojur', 'ozu', 'gosol', 'ghosol', 'goshl', 'tayammum',
  'namaj', 'namajer', 'namazer', 'namaje', 'namaze', 'saalat', 'shojda', 'sijda', 'ruku',
  'tarabi', 'tarabih', 'tahajjud', 'bitor', 'bitr', 'fojor', 'fojr', 'johor', 'zohr', 'asor',
  'magrib', 'maghrib', 'esha', 'ishaa', 'juma', 'jumma', 'jumar', 'khutba', 'imam', 'muazzin',
  'jakat', 'jakater', 'zakater', 'fitra', 'sadaka', 'kurbani', 'qurbani', 'kobul', 'qobul',
  'goonah', 'gunah', 'guna', 'soab', 'sowab', 'sawab', 'neki', 'jaez', 'jayez', 'najaiz', 'najayez',
  'makruh', 'foroj', 'foroz', 'wajib', 'wajeb', 'sunnat', 'nofol', 'nafil', 'nisf', 'momin',
  'monajat', 'munajat', 'doya', 'dowa', 'duya', 'zikir', 'jikir', 'tasbih', 'darood', 'dorud',
  'istighfar', 'estegfar', 'toba', 'tawba', 'kafara', 'fidya', 'kaaza', 'kaja', 'kaza', 'kaffara',
  'ayate', 'surah', 'shura', 'hadis', 'hadiser', 'hadise', 'quran', 'qurane', 'quraner',
  'koser', 'kosor', 'sofor', 'sofore', 'shafar', 'safare', 'janaja', 'janaza', 'kobor', 'qobor',
  'jannat', 'jahannam', 'keyamot', 'qiyamot', 'shoytan', 'shaitan', 'fereshta', 'nobiji', 'rasul',
  'allahr', 'allahor', 'allahke', 'inshallah', 'mashallah', 'assalamu', 'salam',
  'bangla', 'banglay', 'banglai',
]);

/** Common Banglish multi-word bigrams that confirm Romanized Bengali unambiguously. */
const BANGLISH_BIGRAMS = [
  'er koto', 'er niom', 'er niyom', 'er somoy', 'er shomoy', 'er fojilot', 'er fazilat',
  'er ortho', 'er mane', 'er dua', 'er doya', 'er por', 'er age', 'ki kore', 'ki hoy',
  'ki hobe', 'ki kora', 'ki ache', 'ki bole', 'ki jayez', 'ki jaez', 'ki halal', 'ki haram',
  'korar niom', 'korar niyom', 'korar dua', 'korar doya', 'bhangar karon', 'vangar karon',
  'porar niom', 'porar niyom', 'porar dua', 'koy rakat', 'koto rakat', 'korte parbo',
  'korte hoy', 'korte hobe', 'korte pari', 'hoye jay', 'hoye gele', 'hobe ki', 'hoy ki',
  'jante chai', 'bolte parben', 'ektu bolun', 'please bolun', 'amake bolun', 'kivabe porbo',
  'kibhabe porbo', 'kivabe korbo', 'kibhabe korbo', 'er jonno', 'er jono', 'ami ki',
  'namaz er', 'namajer', 'roja r', 'rojar', 'oju r', 'ojur', 'ramadan er', 'ramzan er',
  'ramjan er', 'zakat er', 'jakat er', 'hadis er', 'quran er', 'surah r', 'fajr er',
  'fojr er', 'magrib er', 'esha er', 'juma r', 'safar e', 'sofor e', 'ta koto', 'ta ki',
];

/** Short ambiguous words that only count as Banglish alongside other Bengali tokens. */
const BANGLISH_WEAK_TOKENS = new Set([
  'ki', 'er', 'e', 'ta', 'te', 'ke', 'na', 'ho', 'to', 'je', 'se', 'ar', 'oi', 'ei', 'ra',
  'r', 'o', 'de', 'di', 'ni', 'ne', 'k', 'b', 'ek',
]);

/** Common English stopwords used to guard against false positives in English prompts. */
const ENGLISH_STOPWORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
  'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must', 'what',
  'when', 'where', 'why', 'how', 'which', 'who', 'whom', 'whose', 'this', 'that', 'these',
  'those', 'about', 'from', 'with', 'without', 'into', 'over', 'under', 'after', 'before',
  'during', 'between', 'for', 'and', 'but', 'or', 'not', 'only', 'also', 'very', 'much',
  'many', 'some', 'any', 'there', 'their', 'they', 'them', 'your', 'you', 'our', 'we',
  'my', 'me', 'his', 'her', 'its', 'please', 'explain', 'tell', 'give', 'show', 'mean',
  'means', 'meaning', 'according', 'islam', 'islamic', 'prayer', 'fasting', 'charity',
  'allowed', 'permissible', 'forbidden', 'obligatory', 'recommended', 'difference', 'verse',
  'chapter', 'surah', 'ayah', 'prophet', 'allah',
]);

/**
 * Words that overlap between standard English Islamic vocabulary and Banglish.
 * They should NOT count as strong Banglish markers by themselves.
 */
const SHARED_ISLAMIC_ENGLISH_NOUNS = new Set([
  'surah', 'quran', 'hadith', 'sunnah', 'dua', 'salam', 'imam', 'makruh', 'wajib', 'nafil',
  'maghrib', 'tahajjud', 'tayammum', 'khutba', 'tasbih', 'istighfar', 'inshallah', 'mashallah',
  'assalamu', 'fidya', 'muazzin', 'qurbani', 'jannat', 'jahannam', 'rasul',
]);

function countScriptMatches(text: string): { bn: number; ar: number; latin: number } {
  const bn = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const ar = text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return { bn, ar, latin };
}

function isLikelyBanglish(normalizedLower: string): boolean {
  const words = normalizedLower
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return false;

  let bigramHits = 0;
  for (const bg of BANGLISH_BIGRAMS) {
    if (normalizedLower.includes(bg)) {
      bigramHits += 1;
    }
  }

  let strongHits = 0;
  let weakHits = 0;
  let englishHits = 0;

  for (const w of words) {
    if (SHARED_ISLAMIC_ENGLISH_NOUNS.has(w)) {
      // Do not inflate either side for neutral English/Banglish Islamic terms.
      continue;
    }
    if (BANGLISH_STRONG_TOKENS.has(w)) {
      strongHits += 1;
    } else if (BANGLISH_WEAK_TOKENS.has(w)) {
      weakHits += 1;
    }
    if (ENGLISH_STOPWORDS.has(w)) {
      englishHits += 1;
    }
  }

  // Morphological check: distinctive Bengali suffixes when combined with non-English phrasing
  const hasBengaliSuffix =
    words.length >= 2 &&
    words.some((w) =>
      /(?:er|ta|te|ti|gula|gulo|der|ke|korbo|korbe|korte|parbo|parbe|porbo|porbe|hobe|hoyeche|koreche|thake)$/.test(
        w
      ) && !ENGLISH_STOPWORDS.has(w) && w.length >= 5
    );

  // Explicit Banglish bigrams are decisive unless heavily outnumbered by English prose
  if (bigramHits >= 1 && englishHits <= strongHits + 2) {
    return true;
  }

  // Strong Banglish keywords clearly win over English stopwords
  if (strongHits >= 2 && strongHits >= englishHits) {
    return true;
  }

  // Single unambiguous Banglish word in a short phrase (e.g. "koto rakat?", "rojar niyat", "oju niom")
  if (strongHits === 1 && englishHits === 0) {
    if (words.length <= 4) return true;
    if (weakHits >= 1 || hasBengaliSuffix) return true;
  }

  // Single strong Banglish token + weak Bengali particle like "ki", "er", "na" with very little English
  if (strongHits >= 1 && weakHits >= 1 && englishHits <= 1) {
    return true;
  }

  // Ratio fallback for mixed Banglish sentences that sprinkle a couple English nouns
  const banglishScore = strongHits * 2 + weakHits * 0.75 + bigramHits * 2.5;
  const englishScore = englishHits * 1.4;
  return banglishScore >= 3.5 && banglishScore > englishScore;
}

export function detectQuestionLanguageDetails(text: string): QuestionLanguageDetection {
  const normalized = (text ?? '').normalize('NFC').trim();
  if (!normalized) {
    return { language: 'en', isBanglish: false, reason: 'default_english' };
  }

  // 1. Honor explicit user language instructions inside the question itself
  if (EXPLICIT_BN_PATTERNS.some((re) => re.test(normalized))) {
    return { language: 'bn', isBanglish: false, reason: 'explicit_bn' };
  }
  if (EXPLICIT_EN_PATTERNS.some((re) => re.test(normalized))) {
    return { language: 'en', isBanglish: false, reason: 'explicit_en' };
  }
  if (EXPLICIT_AR_PATTERNS.some((re) => re.test(normalized))) {
    return { language: 'ar', isBanglish: false, reason: 'explicit_ar' };
  }

  // 2. Script analysis (NFC-normalized for Android WebView compatibility)
  const { bn, ar, latin } = countScriptMatches(normalized);

  // Any meaningful Bengali Unicode script takes priority unless Arabic clearly dominates
  if (bn >= 1 && bn >= ar * 0.25) {
    return { language: 'bn', isBanglish: false, reason: 'bengali_script' };
  }

  // Arabic script must be dominant or substantial relative to Latin so English questions
  // that quote a short Arabic word/phrase (e.g., "What does بسم الله mean?") stay English.
  if (ar >= 3 && (latin === 0 || ar >= latin * 0.6)) {
    return { language: 'ar', isBanglish: false, reason: 'arabic_script' };
  }

  // 3. Banglish / Romanized Bengali detection
  const lower = normalized.toLowerCase();
  if (isLikelyBanglish(lower)) {
    return { language: 'bn', isBanglish: true, reason: 'banglish_romanized' };
  }

  // 4. Default to English
  return { language: 'en', isBanglish: false, reason: 'default_english' };
}

export function detectQuestionLanguage(text: string): AppLanguage {
  return detectQuestionLanguageDetails(text).language;
}

import type { HadithCategory, HadithCollection, HadithItem } from '../types/noor';

export const HADITH_CATEGORY_LABELS: Record<
  HadithCategory,
  { en: string; bn: string; ar: string }
> = {
  'Faith & Sincerity': {
    en: 'Faith & Sincerity',
    bn: 'ঈমান ও ইখলাস',
    ar: 'الإيمان والإخلاص',
  },
  'Prayer & Worship': {
    en: 'Prayer & Worship',
    bn: 'সালাত ও ইবাদত',
    ar: 'الصلاة والعبادة',
  },
  'Character & Manners': {
    en: 'Character & Manners',
    bn: 'উত্তম চরিত্র ও আদব',
    ar: 'الأخلاق والآداب',
  },
  'Charity & Kindness': {
    en: 'Charity & Kindness',
    bn: 'দান-সদকা ও দয়া',
    ar: 'الصدقة والإحسان',
  },
  Knowledge: { en: 'Knowledge', bn: 'জ্ঞান ও কুরআন', ar: 'العلم والقرآن' },
  'Family & Community': {
    en: 'Family & Community',
    bn: 'পরিবার ও সমাজ',
    ar: 'الأسرة والمجتمع',
  },
  'Dua & Dhikr': { en: 'Dua & Dhikr', bn: 'দোয়া ও জিকির', ar: 'الدعاء والذكر' },
  'Repentance & Patience': {
    en: 'Repentance & Patience',
    bn: 'তাওবা ও সবর',
    ar: 'التوبة والصبر',
  },
};

export const VERIFIED_HADITHS: HadithItem[] = [
  {
    id: 'bukhari-1',
    collection: 'Sahih al-Bukhari',
    book: 'Book 1: Revelation (Kitab al-Wahy)',
    chapter: 'Chapter 1: How the Divine Revelation started',
    hadithNumber: '1',
    crossReferences: 'Sahih Muslim 1907',
    category: 'Faith & Sincerity',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 1 (Darussalam / Al-Alamiya numbering)',
    narrator: 'Umar ibn al-Khattab (RA)',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    english:
      'Actions are judged by intentions, and every person shall have only that which they intended.',
    bengali:
      'নিশ্চয়ই সকল আমল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক ব্যক্তি তা-ই পাবে যা সে নিয়ত করেছে।',
    note: 'Foundational narration opening Sahih al-Bukhari; scholars emphasize purifying intention (ikhlas) before every act of worship and daily work.',
  },
  {
    id: 'muslim-2564',
    collection: 'Sahih Muslim',
    book: 'Book 45: Virtue, Enjoining Good Manners & Ties of Kinship',
    chapter: 'Forbidding Oppression of Muslims and Despising Them',
    hadithNumber: '2564',
    category: 'Faith & Sincerity',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam Muslim · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih Muslim, Hadith 2564 (Abd al-Baqi numbering)',
    narrator: 'Abu Hurairah (RA)',
    arabic:
      'إِنَّ اللَّهَ لَا يَنْظُرُ إِلَى صُوَرِكُمْ وَأَمْوَالِكُمْ، وَلَكِنْ يَنْظُرُ إِلَى قُلُوبِكُمْ وَأَعْمَالِكُمْ',
    english:
      'Verily, Allah does not look at your appearance or your wealth, but rather He looks at your hearts and your deeds.',
    bengali:
      'নিশ্চয়ই আল্লাহ তোমাদের বাহ্যিক অবয়ব ও সম্পদের দিকে তাকান না; বরং তিনি তোমাদের অন্তর ও আমলের দিকে তাকান।',
    note: 'Highlights spiritual sincerity and righteous action over outward status or material display.',
  },
  {
    id: 'bukhari-528',
    collection: 'Sahih al-Bukhari',
    book: 'Book 9: Times of the Prayers (Mawaqit as-Salah)',
    chapter: 'The five daily prayers are expiation for sins',
    hadithNumber: '528',
    crossReferences: 'Sahih Muslim 667',
    category: 'Prayer & Worship',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 528',
    narrator: 'Abu Hurairah (RA)',
    arabic:
      'أَرَأَيْتُمْ لَوْ أَنَّ نَهْرًا بِبَابِ أَحَدِكُمْ يَغْتَسِلُ فِيهِ كُلَّ يَوْمٍ خَمْسًا، مَا تَقُولُ ذَلِكَ يُبْقِي مِنْ دَرَنِهِ؟ قَالُوا: لَا يُبْقِي مِنْ دَرَنِهِ شَيْئًا. قَالَ: فَذَلِكَ مِثْلُ الصَّلَوَاتِ الْخَمْسِ يَمْحُو اللَّهُ بِهَا الْخَطَايَا',
    english:
      'If there were a river at the door of one of you in which he washed five times a day, would any of his filth remain? They said: Nothing of his filth would remain. He said: That is the likeness of the five daily prayers by which Allah erases sins.',
    bengali:
      'তোমাদের কারো দরজার সামনে যদি একটি নদী প্রবাহিত থাকে এবং সে তাতে প্রতিদিন পাঁচবার গোসল করে, তবে কি তার শরীরে কোনো ময়লা থাকবে? সাহাবাগণ বললেন, কোনো ময়লা থাকবে না। তিনি বললেন, পাঁচ ওয়াক্ত সালাতের উদাহরণও অনুরূপ; এর মাধ্যমে আল্লাহ গুনাহসমূহ মুছে দেন।',
    note: 'Encourages steadiness in performing all five obligatory prayers on time; scholars note minor sins are expiated while major sins require sincere Tawbah.',
  },
  {
    id: 'muslim-223',
    collection: 'Sahih Muslim',
    book: 'Book 2: Purification (Kitab at-Taharah)',
    chapter: 'The Virtue of Wudu and Dhikr',
    hadithNumber: '223',
    category: 'Prayer & Worship',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam Muslim · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih Muslim, Hadith 223',
    narrator: 'Abu Malik al-Ashari (RA)',
    arabic: 'الطُّهُورُ شَطْرُ الإِيمَانِ، وَالْحَمْدُ لِلَّهِ تَمْلأُ الْمِيزَانَ',
    english:
      'Purity is half of faith, and Alhamdulillah (all praise is for Allah) fills the scale.',
    bengali:
      'পবিত্রতা ঈমানের অর্ধেক, এবং আলহামদুলিল্লাহ (সকল প্রশংসা আল্লাহর) মীযান বা পাল্লাকে পূর্ণ করে দেয়।',
    note: 'Connects physical and spiritual cleanliness with daily remembrance and gratitude.',
  },
  {
    id: 'bukhari-6018',
    collection: 'Sahih al-Bukhari',
    book: 'Book 78: Good Manners and Form (Kitab al-Adab)',
    chapter: 'Whoever believes in Allah and the Last Day should not harm his neighbor',
    hadithNumber: '6018',
    crossReferences: 'Sahih Muslim 47',
    category: 'Character & Manners',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 6018',
    narrator: 'Abu Hurairah (RA)',
    arabic: 'مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ',
    english:
      'Whoever believes in Allah and the Last Day, let him speak good or remain silent.',
    bengali:
      'যে ব্যক্তি আল্লাহ ও শেষ দিবসের ওপর ঈমান রাখে, সে যেন ভালো কথা বলে অথবা চুপ থাকে।',
    note: 'Core prophetic principle on mindful, truthful, and non-harmful speech.',
  },
  {
    id: 'tirmidhi-2002',
    collection: "Jami' at-Tirmidhi",
    book: 'Chapters on Righteousness & Maintaining Good Relations',
    chapter: 'What has been related about Good Character',
    hadithNumber: '2002',
    category: 'Character & Manners',
    authenticity: 'Hasan Sahih',
    gradingScholarOrSource:
      'Imam at-Tirmidhi: Hasan Sahih · Graded Sahih by al-Albani (Sahih al-Jami’ 5726)',
    verificationStatus: 'verified_primary',
    provenance: "Jami' at-Tirmidhi, Hadith 2002 (Darussalam numbering)",
    narrator: 'Abu ad-Darda (RA)',
    arabic: 'مَا مِنْ شَيْءٍ أَثْقَلُ فِي مِيزَانِ الْمُؤْمِنِ يَوْمَ الْقِيَامَةِ مِنْ خُلُقٍ حَسَنٍ',
    english:
      'Nothing is heavier on the believer’s scale on the Day of Resurrection than good character.',
    bengali:
      'কিয়ামতের দিন মুমিনের মীযানে সুন্দর চরিত্রের চেয়ে ভারী আর কোনো জিনিস হবে না।',
    note: 'Emphasizes gentleness, honesty, patience, and dignity in everyday interactions.',
  },
  {
    id: 'muslim-2588',
    collection: 'Sahih Muslim',
    book: 'Book 45: Virtue, Enjoining Good Manners & Ties of Kinship',
    chapter: 'The Recommendation of Forgiving and Humility',
    hadithNumber: '2588',
    category: 'Charity & Kindness',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam Muslim · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih Muslim, Hadith 2588',
    narrator: 'Abu Hurairah (RA)',
    arabic: 'مَا نَقَصَتْ صَدَقَةٌ مِنْ مَالٍ، وَمَا زَادَ اللَّهُ عَبْدًا بِعَفْوٍ إِلَّا عِزًّا',
    english:
      'Charity does not decrease wealth, and no one forgives except that Allah increases them in honor.',
    bengali:
      'সদকা (দান) কখনো সম্পদ কমায় না, এবং ক্ষমা করার মাধ্যমে আল্লাহ বান্দার সম্মানই বৃদ্ধি করেন।',
    note: 'Reassures believers that generosity and forgiveness bring lasting barakah and dignity.',
  },
  {
    id: 'bukhari-2989',
    collection: 'Sahih al-Bukhari',
    book: 'Book 56: Fighting for the Cause of Allah (Al-Jihad)',
    chapter: 'The virtue of helping others and reconciled speech',
    hadithNumber: '2989',
    crossReferences: 'Sahih Muslim 1009',
    category: 'Charity & Kindness',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 2989',
    narrator: 'Abu Hurairah (RA)',
    arabic: 'الْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ',
    english: 'A good word is charity.',
    bengali: 'উত্তম ও সুন্দর কথা বলাও একটি সদকা (দান)।',
    note: 'Part of a longer narration teaching that kindness, reconciliation, and encouraging words are all forms of charity.',
  },
  {
    id: 'muslim-2699',
    collection: 'Sahih Muslim',
    book: 'Book 48: Remembrance of Allah, Supplication & Repentance',
    chapter: 'Virtue of Gathering for Reciting the Quran and Dhikr',
    hadithNumber: '2699',
    crossReferences: 'Riyad as-Salihin 1381',
    category: 'Knowledge',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam Muslim · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih Muslim, Hadith 2699',
    narrator: 'Abu Hurairah (RA)',
    arabic:
      'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا، سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    english:
      'Whoever treads a path seeking knowledge, Allah will make easy for him the path to Paradise.',
    bengali:
      'যে ব্যক্তি জ্ঞান অর্জনের উদ্দেশ্যে কোনো পথ অবলম্বন করে, আল্লাহ এর বিনিময়ে তার জন্য জান্নাতের পথ সহজ করে দেন।',
    note: 'Highlights the nobility of sincere learning, teaching, and reflection upon beneficial knowledge.',
  },
  {
    id: 'riyad-276',
    collection: 'Riyad as-Salihin',
    book: 'Book of Manners (Kitab al-Adab)',
    chapter: 'Dutifulness to Parents and Maintaining Ties of Kinship',
    hadithNumber: '276',
    crossReferences: 'Sahih al-Bukhari 5971 · Sahih Muslim 2548',
    category: 'Family & Community',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource:
      'Compiled by Imam an-Nawawi from Muttafaqun Alayh (Bukhari 5971 & Muslim 2548)',
    verificationStatus: 'verified_secondary_compilation',
    provenance: 'Riyad as-Salihin, Hadith 276 (citing Bukhari 5971 & Muslim 2548)',
    narrator: 'Abu Hurairah (RA)',
    arabic: 'أُمُّكَ، ثُمَّ أُمُّكَ، ثُمَّ أُمُّكَ، ثُمَّ أَبُوكَ',
    english:
      'When asked who is most deserving of good companionship, the Prophet (peace be upon him) replied: "Your mother," three times, and then "Your father."',
    bengali:
      'সাহাবী জিজ্ঞাসা করলেন, মানুষের মধ্যে আমার উত্তম আচরণের সবচেয়ে বেশি হকদার কে? নবীজী (সা.) তিনবার বললেন: "তোমার মা", এরপর চতুর্থবার বললেন: "তোমার পিতা"।',
    note: 'Demonstrates the immense station of kindness and service owed to mothers and fathers.',
  },
  {
    id: 'abudawud-4941',
    collection: 'Sunan Abi Dawud',
    book: 'Book 43: General Behavior (Kitab al-Adab)',
    chapter: 'Regarding Mercy',
    hadithNumber: '4941',
    crossReferences: "Jami' at-Tirmidhi 1924",
    category: 'Family & Community',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource:
      "Imam at-Tirmidhi (1924): Hasan Sahih · Graded Sahih by al-Albani & Shu'ayb al-Arna'ut",
    verificationStatus: 'verified_primary',
    provenance: 'Sunan Abi Dawud, Hadith 4941 (Darussalam numbering)',
    narrator: 'Abdullah ibn Amr (RA)',
    arabic:
      'الرَّاحِمُونَ يَرْحَمُهُمُ الرَّحْمَنُ، ارْحَمُوا مَنْ فِي الأَرْضِ يَرْحَمْكُمْ مَنْ فِي السَّمَاءِ',
    english:
      'The merciful are shown mercy by the All-Merciful. Show mercy to those on earth, and the One in heaven will show mercy to you.',
    bengali:
      'দয়ালু ব্যক্তিদের প্রতি পরম করুণাময় আল্লাহ দয়া করেন। তোমরা জমিনবাসীর প্রতি দয়া করো, আসমানের অধিপতি তোমাদের প্রতি দয়া করবেন।',
    note: 'Compassion extends broadly to all creation—family, neighbors, strangers, and animals alike.',
  },
  {
    id: 'bukhari-13',
    collection: 'Sahih al-Bukhari',
    book: 'Book 2: Belief (Kitab al-Iman)',
    chapter: 'To love for one’s brother what one loves for oneself is part of Faith',
    hadithNumber: '13',
    crossReferences: 'Sahih Muslim 45',
    category: 'Faith & Sincerity',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 13',
    narrator: 'Anas ibn Malik (RA)',
    arabic: 'لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ',
    english:
      'None of you truly believes until he loves for his brother what he loves for himself.',
    bengali:
      'তোমাদের কেউই প্রকৃত মুমিন হতে পারবে না, যতক্ষণ না সে নিজের জন্য যা পছন্দ করে, তার ভাইয়ের জন্যও তা-ই পছন্দ করে।',
    note: 'Refers to completeness of faith and cultivating genuine goodwill and empathy within society.',
  },
  {
    id: 'bukhari-5027',
    collection: 'Sahih al-Bukhari',
    book: 'Book 66: Virtues of the Quran',
    chapter: 'The best among you are those who learn the Quran and teach it',
    hadithNumber: '5027',
    category: 'Knowledge',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 5027',
    narrator: 'Uthman ibn Affan (RA)',
    arabic: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    english: 'The best among you are those who learn the Quran and teach it.',
    bengali: 'তোমাদের মধ্যে সর্বোত্তম সেই ব্যক্তি, যে নিজে কুরআন শেখে এবং অন্যকে শেখায়।',
    note: 'Applies to reciting, understanding, living by, and sharing the guidance of the Noble Quran.',
  },
  {
    id: 'bukhari-6406',
    collection: 'Sahih al-Bukhari',
    book: 'Book 80: Invocations (Kitab ad-Da’awat)',
    chapter: 'Virtue of Tasbih (Glorifying Allah)',
    hadithNumber: '6406',
    crossReferences: 'Sahih al-Bukhari 6682, 7563 · Sahih Muslim 2694',
    category: 'Dua & Dhikr',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam al-Bukhari · Muttafaqun Alayh (Agreed Upon)',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih al-Bukhari, Hadith 6406 (final Hadith of Sahih al-Bukhari at 7563)',
    narrator: 'Abu Hurairah (RA)',
    arabic:
      'كَلِمَتَانِ خَفِيفَتَانِ عَلَى اللِّسَانِ، ثَقِيلَتَانِ فِي الْمِيزَانِ، حَبِيبَتَانِ إِلَى الرَّحْمَنِ: سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    english:
      'There are two statements that are light on the tongue, heavy on the Scale, and beloved to the Most Merciful: SubhanAllahi wa bihamdihi, SubhanAllahil-Azim (Glory be to Allah and praise Him; Glory be to Allah, the Supreme).',
    bengali:
      'দুটি বাক্য যা জিহ্বায় উচ্চারণে অত্যন্ত হালকা, কিন্তু (আমলের) মীযানে অত্যন্ত ভারী এবং পরম করুণাময় আল্লাহর নিকট অতি প্রিয়: "সুবহানাল্লাহি ওয়া বিহামদিহি, সুবহানাল্লাহিল আজীম"।',
    note: 'A treasured daily Dhikr closing Sahih al-Bukhari.',
  },
  {
    id: 'muslim-2999',
    collection: 'Sahih Muslim',
    book: 'Book 55: Asceticism and Softening of Hearts (Kitab az-Zuhd)',
    chapter: 'The Believer’s Affair Is Always Good',
    hadithNumber: '2999',
    category: 'Repentance & Patience',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource: 'Imam Muslim · Authentic by scholarly consensus',
    verificationStatus: 'verified_primary',
    provenance: 'Sahih Muslim, Hadith 2999',
    narrator: 'Suhaib ibn Sinan ar-Rumi (RA)',
    arabic:
      'عَجَبًا لِأَمْرِ الْمُؤْمِنِ، إِنَّ أَمْرَهُ كُلَّهُ خَيْرٌ، وَلَيْسَ ذَاكَ لِأَحَدٍ إِلَّا لِلْمُؤْمِنِ: إِنْ أَصَابَتْهُ سَرَّاءُ شَكَرَ فَكَانَ خَيْرًا لَهُ، وَإِنْ أَصَابَتْهُ ضَرَّاءُ صَبَرَ فَكَانَ خَيْرًا لَهُ',
    english:
      'Wondrous is the affair of the believer, for there is good for him in every matter, and this is not the case for anyone except the believer. If prosperity reaches him, he gives thanks and that is good for him; and if adversity befalls him, he shows patience and that is good for him.',
    bengali:
      'মুমিনের বিষয়টি কতই না বিস্ময়কর! তার প্রতিটি কাজেই কল্যাণ রয়েছে, আর এটি একমাত্র মুমিন ছাড়া আর কারো জন্য নয়। যদি তার সুখ-সমৃদ্ধি আসে তবে সে কৃতজ্ঞতা প্রকাশ করে, ফলে তা তার জন্য কল্যাণকর হয়; আর যদি দুঃখ-কষ্ট আসে তবে সে ধৈর্য ধারণ করে, ফলে তাও তার জন্য কল্যাণকর হয়।',
    note: 'Combines gratitude (shukr) in ease and patience (sabr) in hardship as twin pillars of spiritual resilience.',
  },
  {
    id: 'nasai-4995',
    collection: "Sunan an-Nasa'i",
    book: 'Book 47: Faith and Its Signs (Kitab al-Iman)',
    chapter: 'Description of the Believer',
    hadithNumber: '4995',
    crossReferences: "Jami' at-Tirmidhi 2627 · cf. Sahih al-Bukhari 10",
    category: 'Character & Manners',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource:
      "Graded Sahih by al-Albani (Sahih Sunan an-Nasa'i 4995) & Darussalam",
    verificationStatus: 'verified_primary',
    provenance: "Sunan an-Nasa'i, Hadith 4995 (Darussalam numbering)",
    narrator: 'Abu Hurairah (RA)',
    arabic:
      'الْمُسْلِمُ مَنْ سَلِمَ الْمُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ، وَالْمُؤْمِنُ مَنْ أَمِنَهُ النَّاسُ عَلَى دِمَائِهِمْ وَأَمْوَالِهِمْ',
    english:
      'The Muslim is the one from whose tongue and hand the Muslims are safe, and the believer is the one whom people trust with their lives and their wealth.',
    bengali:
      'প্রকৃত মুসলিম সেই ব্যক্তি যার জিহ্বা ও হাত থেকে অন্য মুসলিমরা নিরাপদ থাকে, এবং প্রকৃত মুমিন সেই ব্যক্তি যার কাছ থেকে মানুষ তাদের জীবন ও সম্পদের ব্যাপারে নিরাপদ বোধ করে।',
    note: 'Defines social trustworthiness and safety from verbal or physical harm as essential marks of faith.',
  },
  {
    id: 'ibnmajah-224',
    collection: 'Sunan Ibn Majah',
    book: 'Introduction (Kitab as-Sunnah)',
    chapter: 'Virtue of Scholars and Seeking Knowledge',
    hadithNumber: '224',
    category: 'Knowledge',
    authenticity: 'Sahih (Authentic)',
    gradingScholarOrSource:
      'Graded Sahih by al-Albani (Sahih Ibn Majah 183 / Sahih al-Jami’ 3913)',
    verificationStatus: 'verified_primary',
    provenance: 'Sunan Ibn Majah, Hadith 224 (Darussalam numbering)',
    narrator: 'Anas ibn Malik (RA)',
    arabic: 'طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ',
    english: 'Seeking knowledge is an obligation upon every Muslim.',
    bengali: 'জ্ঞান অর্জন করা প্রত্যেক মুসলিমের ওপর ফরজ (আবশ্যক)।',
    note: 'Scholars explain this primarily encompasses obligatory sacred knowledge of faith and worship, alongside beneficial knowledge that serves the community.',
  },
  {
    id: 'ibnmajah-4251',
    collection: 'Sunan Ibn Majah',
    book: 'Book 37: Asceticism (Kitab az-Zuhd)',
    chapter: 'Mention of Repentance (At-Tawbah)',
    hadithNumber: '4251',
    crossReferences: "Jami' at-Tirmidhi 2499",
    category: 'Repentance & Patience',
    authenticity: 'Hasan (Sound)',
    gradingScholarOrSource:
      'Graded Hasan by al-Albani (Sahih Ibn Majah 3428) & Darussalam',
    verificationStatus: 'verified_primary',
    provenance: 'Sunan Ibn Majah, Hadith 4251 (Darussalam numbering)',
    narrator: 'Anas ibn Malik (RA)',
    arabic: 'كُلُّ ابْنِ آدَمَ خَطَّاءٌ وَخَيْرُ الْخَطَّائِينَ التَّوَّابُونَ',
    english:
      'Every son of Adam commits errors, and the best of those who err are those who constantly repent.',
    bengali:
      'প্রত্যেক আদম সন্তানই ভুলকারী, আর ভুলকারীদের মধ্যে সর্বোত্তম হলো তারা—যারা বেশি বেশি তাওবা (অনুশোচনা ও প্রত্যাবর্তন) করে।',
    note: 'Opens the door of hope so believers never despair of Allah’s mercy when turning back in sincere Tawbah.',
  },
];

const HADITH_CATEGORY_ORDER: HadithCategory[] = [
  'Faith & Sincerity',
  'Prayer & Worship',
  'Character & Manners',
  'Charity & Kindness',
  'Knowledge',
  'Family & Community',
  'Dua & Dhikr',
  'Repentance & Patience',
];

const HADITH_COLLECTION_ORDER: HadithCollection[] = [
  'Sahih al-Bukhari',
  'Sahih Muslim',
  "Jami' at-Tirmidhi",
  'Sunan Abi Dawud',
  "Sunan an-Nasa'i",
  'Sunan Ibn Majah',
  'Riyad as-Salihin',
];

export const HADITH_CATEGORIES: HadithCategory[] = HADITH_CATEGORY_ORDER.filter((cat) =>
  VERIFIED_HADITHS.some((h) => h.category === cat)
);

export const HADITH_COLLECTIONS: HadithCollection[] = HADITH_COLLECTION_ORDER.filter((col) =>
  VERIFIED_HADITHS.some((h) => h.collection === col)
);
